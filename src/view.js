import { guideMesh } from './drivingGuide.js'
import { chaseMotion, fieldOfView } from './chase.js'
import { wetPavement } from './wet.js'
import * as T from 'three'
import { makeCar } from './car.js'
import { makeCommuter } from './commuter.js'
import { specFor } from './catalog.js'
import { carById } from './economy.js'
import { dressScene, shadowObject } from './lighting.js'
import { createCrashVisuals } from './crashVisuals.js'
import { cameraPass } from './lens.js'
import { rearMirror } from './mirror.js'
import { createCockpit } from './cockpit.js'
import { tyreTracks } from './tyreTracks.js'

const liveries = [
  ['supra', '#1482fb'],
  ['mustang', '#ffb20a'],
  ['m3', '#77d721']
]
function vehicleModel(car, city) {
  if (car.kind === 'civilian') return makeCommuter(car.index, city)
  if (car.spec) return makeCar(car.spec, '#c2d0df')
  const [model, color] = liveries[car.index]
  return makeCar(specFor(carById(model)), color)
}
export function createView(
  root,
  track,
  player,
  cars,
  fast = false,
  metric = false,
  initialMode = 0,
  wet = false,
  preferences = {}
) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  root.prepend(renderer.domElement)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(59, 1, 0.06, 2600)
  scene.add(cam)
  track.decorate(scene)
  const environment = dressScene(scene, track, renderer, fast)
  const pavement = wet ? wetPavement(renderer, scene, fast) : null
  const lens = cameraPass(renderer, fast)
  const line = preferences.guide?.turns.length ? guideMesh(scene, track, preferences.guide.turns) : null
  const effects = createCrashVisuals(scene)
  const tyreFx = tyreTracks(scene, fast, wet)
  const me = makeCar(player.spec)
  shadowObject(me)
  scene.add(me)
  const actors = cars.map(car => {
    const obj = vehicleModel(car, track.city?.id)
    shadowObject(obj)
    scene.add(obj)
    let tag = null
    if (car.kind === 'rival' && !car.spec) {
      tag = document.createElement('span')
      tag.className = 'racer-label'
      tag.textContent = 'AI ' + (car.index + 1)
      root.querySelector('.hudui').prepend(tag)
    }
    return { car, obj, tag }
  })
  const marker = new T.Vector3()
  function drawTag({ obj, tag }) {
    if (!tag) return
    const d = obj.position.distanceTo(cam.position)
    marker.copy(obj.position)
    marker.y = 1.8 + d * 0.019
    marker.project(cam)
    tag.hidden =
      !obj.visible ||
      d > 65 ||
      marker.z < 0 ||
      marker.z > 1 ||
      Math.abs(marker.x) > 0.96 ||
      Math.abs(marker.y) > 0.88
    if (!tag.hidden) {
      tag.style.left = 50 + marker.x * 50 + '%'
      tag.style.top = 50 - marker.y * 50 + '%'
      tag.style.transform = 'translate(-50%,-100%)'
    }
  }
  // Refresh paint and glass reflections along the route. Keep the car out of its own probe.
  const target =
    fast || !renderer.extensions.has('EXT_color_buffer_float')
      ? null
      : new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType })
  const probe = target && new T.CubeCamera(0.45, 425, target)
  const lastProbe = new T.Vector3(1e4, 0, 0)
  let clock = 0,
    probeTime = -10,
    frameCost = 0,
    shock = 0,
    serial = -1
  function capture() {
    // A probe renders six additional views. On a busy GPU keep the
    // previous reflection instead of stalling keyboard input every second.
    if (probeTime >= 0 && frameCost > 0.036) return
    const range = frameCost > 0.021 ? 95 : 42
    if (!probe || me.position.distanceToSquared(lastProbe) < range ** 2 || clock - probeTime < 0.85) return
    const visible = me.visible
    me.visible = false
    probe.position.copy(me.position)
    probe.position.y = 1.5
    const shadow = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    probe.update(renderer, scene)
    renderer.shadowMap.autoUpdate = shadow
    me.visible = visible
    if (probeTime < 0)
      me.traverse(m => {
        if (m.material?.isMeshStandardMaterial && m.material.roughness < 0.25) {
          m.material.envMap = target.texture
          m.material.needsUpdate = true
        }
      })
    lastProbe.copy(me.position)
    probeTime = clock
  }
  let mode = initialMode,
    lookBack = false,
    cockpit,
    mirror
  const motion = chaseMotion(player.yaw)
  const high = ['truck', 'suv'].includes(player.spec.body)
  let scale = 1,
    checkAt = 3
  function resize() {
    const w = root.clientWidth,
      h = root.clientHeight
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(
      scale *
        Math.min(window.devicePixelRatio, fast ? 1 : 1.75, Math.sqrt((fast ? 1120000 : 3050000) / (w * h)))
    )
    renderer.setSize(w, h)
  }
  resize()
  window.addEventListener('resize', resize)
  function place(obj, v, dt, brake) {
    obj.position.set(v.x, 0, -v.z)
    obj.rotation.y = -v.yaw
    obj.userData.update(v, !!brake, dt)
    effects.apply(obj, v, dt)
  }
  function draw(dt, input, station, advice) {
    const v = player
    clock += dt
    frameCost += (dt - frameCost) * 0.07
    // Leave physics at 120 Hz. Change the render resolution in small
    // steps only when sustained frame times exceed the display budget.
    if (clock > checkAt) {
      checkAt = clock + 2.25
      const next =
        frameCost > 0.025
          ? Math.max(root.clientWidth < 1540 ? 0.84 : 0.72, scale - 0.1)
          : frameCost < 0.018
            ? Math.min(1, scale + 0.14)
            : scale
      if (next !== scale && renderer.domElement.width / scale > 1160) {
        scale = next
        resize()
      }
    }
    effects.step(dt)
    tyreFx(v, input, dt)
    if (v.impact && v.impact.serial !== serial) {
      serial = v.impact.serial
      shock = Math.min(1, shock + v.impact.severity + 0.04)
    }
    shock *= Math.exp(-dt * 5.5)
    place(me, v, dt, (v.brake ?? input.brake) > 0.06 || input.handbrake)
    for (const { obj, car } of actors) {
      obj.visible = !car.hidden && Math.hypot(car.x - v.x, car.z - v.z) < 320
      if (obj.visible) place(obj, car, dt, car.braking)
    }
    const steady = preferences.steady
    const movement = motion(v, dt, steady)
    const { heading, pace, lean, surge, turn, lift } = movement
    const seated = mode === 3 && !lookBack
    const near = seated || (mode === 1 && !lookBack)
    if (seated && !cockpit) {
      cockpit = createCockpit(v.spec, metric)
      cam.add(cockpit.group)
      if (!fast) mirror = rearMirror(cockpit.group, renderer)
    }
    if (cockpit) {
      cockpit.group.visible = seated
      if (seated) cockpit.update(v, dt)
    }
    const y = near ? v.yaw : heading + (lookBack ? Math.PI : 0),
      sn = Math.sin(y),
      cs = Math.cos(y)
    const narrow = Math.max(0, 1.2 - cam.aspect)
    const far = mode === 2
    const dist = seated
      ? -0.24
      : near
        ? -1.2
        : (far ? 9.2 : 5.98) + (high ? 1.35 : 0) + narrow * 2.5 + 0.48 * surge - 0.21 * pace
    const height =
      (near ? 1.24 : far ? 4.55 : 2.13) +
      (high ? 0.58 : 0) +
      lift -
      (near ? 0 : 0.09) * pace -
      0.11 * surge +
      (near ? 0 : 0.24) * Math.abs(lean)
    const gaze = near || lookBack ? 0 : turn * 1.93
    me.visible = !near
    cam.position.set(v.x - dist * sn, height, -v.z + dist * cs)
    cam.lookAt(
      v.x + 5 * sn + gaze * cs,
      near ? height - 0.16 : (far ? 1 : 0.93) + (high ? 0.45 : 0) + 0.4 * pace + 0.06 * surge,
      -v.z - 5 * cs + gaze * sn
    )
    cam.fov = fieldOfView(movement, lookBack ? 0 : mode)
    if (seated) {
      // A small shift against the harness during acceleration and braking.
      const drift = T.MathUtils.clamp(lean * 0.026, -0.03, 0.03)
      const pitch = T.MathUtils.clamp(surge * 0.015, -0.019, 0.019)
      cam.translateX(-0.34 - drift)
      cam.translateZ(pitch)
      cam.rotateX(pitch * 0.72)
      cockpit.group.position.set(drift, 0, -pitch)
      cockpit.group.rotation.x = -pitch * 0.72
    }
    const impact = steady ? 0 : shock
    cam.rotateZ(lean * (near ? 0.013 : 0.032) + impact * Math.cos(49 * clock) * 0.051)
    cam.rotateX(impact * Math.sin(57 * clock) * 0.046)
    cam.translateY(impact * Math.sin(63 * clock) * 0.094)
    cam.updateProjectionMatrix()
    environment.step(cam, dt, v)
    line?.(null)
    pavement?.draw(cam, clock, frameCost > 0.04)
    if (!near) capture()
    if (seated) mirror?.update(scene, cam, v, clock, frameCost > 0.042)
    if (preferences.line && !lookBack) line?.(station, advice, v.speed)
    lens.render(scene, cam, steady ? 0 : v.speed, near, environment.night || environment.late, turn, far)
    actors.forEach(drawTag)
  }
  function dispose() {
    pavement?.dispose()
    mirror?.dispose()
    lens.dispose()
    window.removeEventListener('resize', resize)
    const resources = new Set([scene.environment, scene.background, target])
    scene.traverse(n => {
      if (n.isInstancedMesh) resources.add(n)
      if (n.skeleton) resources.add(n.skeleton)
      if (n.shadow) resources.add(n.shadow)
      if (n.geometry) resources.add(n.geometry)
      if (n.material)
        for (const m of [].concat(n.material)) {
          for (const v of Object.values(m)) if (v?.isTexture) resources.add(v)
          resources.add(m)
        }
    })
    resources.forEach(r => r?.dispose?.())
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {
    draw,
    dispose,
    photo(turn, tilt, range) {
      line?.(null)
      const theta = player.yaw + turn
      const distance = range * Math.cos(tilt)
      if (cockpit) cockpit.group.visible = false
      me.visible = true
      cam.position.set(
        player.x - distance * Math.sin(theta),
        0.79 + (high ? 0.33 : 0) + range * Math.sin(tilt),
        -player.z + distance * Math.cos(theta)
      )
      cam.lookAt(player.x, 0.76 + (high ? 0.33 : 0), -player.z)
      cam.fov = 41
      cam.updateProjectionMatrix()
      environment.step(cam, 0, player)
      pavement?.draw(cam, clock, false, true)
      lens.render(scene, cam, 0, false, environment.night || environment.late)
    },
    gloves() {
      const arms = cockpit?.group.getObjectByName('Gloves')
      if (arms) arms.visible = !arms.visible
    },
    get seated() {
      return mode === 3 && !lookBack
    },
    rear(value) {
      lookBack = value
    },
    camera() {
      mode = (mode + 1) % 4
    }
  }
}
