import * as T from 'three'
import { createCrew } from './crew.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { preloadMedia, personModels, mediaURL } from './media.js'
import { photoBay } from './photoBay.js'
import { wetFloor } from './showroom.js'
import { softShade } from './garageGraphics.js'
import { buildGarageWorld } from './garageWorld.js'
import { stage, releaseScene, viewport } from './studio.js'
import { garageCar, lift } from './garageModel.js'
import { gap, slide, walkPath, navigable } from './garageNav.js'
import { specFor } from './catalog.js'
import { carById } from './economy.js'
import { icon, esc, carName } from './ui.js'
import './garage.css'

const clamp = T.MathUtils.clamp,
  V = T.Vector3
export const visitor = { walking: false, x: 2.3, z: -4.2, yaw: -0.48, tilt: 0.14, skin: 0 }
const flags = {
  workshop: 'Wrench',
  tools: 'Hammer',
  academy: 'GraduationCap',
  race: 'Race',
  tuning: 'Laptop',
  car: 'CarFront'
}
const isOpen = () => !!document.querySelector('dialog[open]') || document.hidden
const camColor = { gold: 0xffac55, blue: 0x64adff, violet: 0xaa75ff, studio: 0xf7fbff }
const crewFiles = ['crew-1.glb', 'crew-2.glb']
const crewModels = []
let crewReady
function loadCrew() {
  const loader = new GLTFLoader()
  return (crewReady ??= Promise.all(
    crewFiles.map(async (file, index) => {
      try {
        crewModels[index] = await loader.loadAsync(mediaURL(file))
      } catch (error) {
        console.warn('Crew model unavailable. Using a spectator.', file, error)
        await preloadMedia('spectators')
      }
    })
  ))
}
export function mountGarage(root, state, action, preview = false) {
  let disposed = false,
    end
  Promise.all([preloadMedia('garage'), preview ? null : loadCrew()])
    .then(() => {
      if (disposed) return
      end = launch(root, state, action, preview)
    })
    .catch(e => {
      console.error(e)
      if (!disposed)
        root.querySelector('.loadbay').textContent =
          'Garage unavailable. Enable hardware acceleration and reload Chrome.'
    })
  return () => {
    disposed = true
    end?.()
  }
}

function launch(root, state, action, preview) {
  const canvasBox = root.querySelector('.bay-stage')
  const walkHUD = root.querySelector('.walkHUD')
  const { renderer, environment } = stage('garage')
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(42, 1, 0.045, 80)
  renderer.shadowMap.enabled = !state.fast
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMappingExposure = 0.93
  scene.background = new T.Color(0x191d23)
  scene.environment = environment
  scene.environmentIntensity = 1.1
  const world = buildGarageWorld(scene, state)
  const workshop = [...scene.children]
  const accent = camColor[state.light] || camColor.studio
  const sky = new T.HemisphereLight(0xfcfdff, 0x737986, 0.54)
  scene.add(sky)
  const key = new T.DirectionalLight(0xfff6e4, 1.03)
  key.position.set(4, 10, -5)
  key.castShadow = !state.fast
  Object.assign(key.shadow.camera, { left: -12, right: 12, bottom: -12, top: 12, near: 0.1, far: 40 })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00018
  key.shadow.radius = 2
  scene.add(key)
  const bounce = new T.DirectionalLight(accent, 0.67)
  bounce.position.set(-7, 4, 3)
  scene.add(bounce)
  for (const x of [-3.6, 3.6]) {
    const light = new T.PointLight(accent, 14, 11, 2)
    light.position.set(x, 3.75, x > 0 ? 2 : -2.5)
    scene.add(light)
  }
  const reflection = wetFloor(renderer, scene, state.fast)
  const beforeLift = scene.children.length
  const bayLift = lift(scene)
  const hoist = scene.children.slice(beforeLift)
  const blocks = [...world.blocks],
    places = [...world.stations],
    cars = []
  const n = state.fleet.length
  for (const [index, x] of [
    [state.selected, 0],
    [(state.selected + 1) % n, -7],
    [(state.selected + n - 1) % n, 7]
  ]) {
    if (cars.some(c => c.index === index)) continue
    const unit = state.fleet[index],
      spec = specFor(carById(unit.id), unit.build)
    const built = garageCar(spec, unit.build, { full: x === 0 })
    const { car, shadow } = built
    car.traverse(m => {
      if (m.isMesh && !m.material.transparent) {
        m.castShadow = true
        m.receiveShadow = true
      }
    })
    car.position.set(x, x === 0 ? 0.047 : 0, 0)
    car.rotation.y = x === 0 ? 0 : x > 0 ? 0.12 : -0.12
    scene.add(car)
    const station = {
      id: 'car',
      x: x + (x > 0 ? -1 : 1) * 1.85,
      z: -1.9,
      index,
      label: carName(spec),
      bay: x
    }
    cars.push({ ...built, index, spec })
    blocks.push({ x, z: 0, w: x === 0 ? 2.36 : 2.78, d: spec.wheelbase + 2.21 })
    places.push(station)
    if (!x) {
      scene.attach(shadow)
      shadow.position.y = 0.009
    }
  }
  const active = cars[0]
  const size = active.spec.body === 'truck' ? 1.2 : active.spec.body === 'suv' ? 1.08 : 1
  const v = preview ? { ...visitor, walking: false } : visitor
  if (!navigable(v, blocks)) Object.assign(v, { x: 2.3, z: -4.35 })
  const actor = new T.Group()
  scene.add(actor)
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.5, 1.15),
    new T.MeshBasicMaterial({ map: softShade(), transparent: true, opacity: 0.83, depthWrite: false })
  )
  contact.rotation.x = -Math.PI / 2
  scene.add(contact)
  let mixer, clips, motion, crew
  function changeActor() {
    mixer?.stopAllAction()
    mixer = null
    if (crew) crew.dispose()
    else actor.traverse(m => m.skeleton?.dispose())
    actor.clear()
    crew = null
    const rig = crewModels[v.skin % 2]
    if (rig) {
      crew = createCrew(rig, v.skin % 4)
      actor.add(crew.skin)
      root.dataset.mechanic = 'crew-' + ((v.skin % 4) + 1)
      return
    }
    root.dataset.mechanic = 'fallback'
    const models = personModels().filter(Boolean)
    if (!models.length) return
    const asset = models[v.skin % models.length]
    const skin = clone(asset.scene)
    skin.traverse(m => {
      m.userData.reused = true
      if (m.isSkinnedMesh) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
      }
    })
    actor.add(skin)
    mixer = new T.AnimationMixer(skin)
    clips = ['Idle', 'Walk', 'Run'].map(name =>
      mixer.clipAction(asset.animations.find(a => a.name === name) || asset.animations[0])
    )
    motion = 0
    clips[0].play()
  }
  if (!preview) changeActor()
  actor.rotation.y = v.yaw
  const keys = new Set()
  let photo = false,
    booth,
    saved,
    angleTarget
  let spinning = false,
    speed = 0
  function studio(mode) {
    turntable(false)
    if (mode === photo) return
    photo = mode
    root.classList.toggle('photograph', mode)
    if (!booth) {
      booth = photoBay()
      scene.add(booth)
    }
    booth.visible = mode
    for (const o of [...workshop, ...hoist]) o.visible = !mode
    if (mode) {
      saved = { yaw, elevation, zoom, level, lifting }
      level = 0
      lifting = false
      yaw = -2.39
      elevation = 0.06
      zoom = 1
    } else {
      ;({ yaw, elevation, zoom, level, lifting } = saved)
    }
    renderer.toneMappingExposure = mode ? 0.85 : 0.93
    sky.intensity = mode ? 0.29 : 0.54
    bounce.intensity = mode ? 0.47 : 0.67
    active.body.visible = !uncovered && !state.fleet[active.index].build.base
    dirty = true
  }
  function preset(angle) {
    turntable(false)
    angleTarget = yaw + Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))
  }
  function turntable(on) {
    spinning = on
    if (!on) speed = 0
    angleTarget = null
    for (const el of root.querySelectorAll('[data-bay=spin]')) el.setAttribute('aria-pressed', on)
    dirty = true
  }
  let yaw = -2.397,
    elevation = 0.073,
    zoom = 1,
    dirty = true,
    frame,
    drag,
    path = [],
    goal,
    near,
    level = 0,
    lifting = false,
    uncovered = false
  const ctl = new AbortController()
  const on = (node, event, fn, opts = {}) => node.addEventListener(event, fn, { signal: ctl.signal, ...opts })
  const canvas = renderer.domElement
  const stopView = viewport(
    canvasBox,
    renderer,
    cam,
    () => {
      dirty = true
    },
    state.fast ? 1200000 : 3150000,
    state.fast ? 1 : 1.35
  )
  const badges = places
    .map(
      (s, i) =>
        `<button data-point="${i}" class="post-tag">${icon(flags[s.id], 15)}<span>${esc(s.label)}</span></button>`
    )
    .join('')
  walkHUD.innerHTML = `<div class="walk-top"><button data-bay="exit">${icon('ArrowLeft', 18)}Garage view</button><button data-bay="avatar" title="Switch character (V)" aria-label="Switch character">${icon('PersonStanding', 19)}</button></div>
 <div class="walk-help"><span><b>WASD</b> Move</span><span><b>Shift</b> Run</span><span>Drag to look</span></div>
 <div class="destinations"><b>Walk to</b>${places.map((s, i) => (s.id === 'car' && s.bay ? '' : `<button data-point="${i}">${icon(flags[s.id], 15)}${esc(s.label)}</button>`)).join('')}</div>
 ${badges}<div class="walk-prompt"></div>
 <div class="walk-pad">${['w', 'a', 's', 'd'].map((k, i) => `<button data-move="${k}" aria-label="Walk ${['forward', 'left', 'backward', 'right'][i]}">${icon('ChevronRight', 18)}</button>`).join('')}</div>`
  const tags = [...walkHUD.querySelectorAll('.post-tag')]
  const prompt = walkHUD.querySelector('.walk-prompt')
  const setWalk = walk => {
    turntable(false)
    if (reflection) reflection.visible = !walk
    v.walking = walk
    root.classList.toggle('walking', walk)
    actor.visible = walk
    contact.visible = walk
    prompt.replaceChildren()
    walkHUD.hidden = !walk
    cam.clearViewOffset()
    dirty = true
    keys.clear()
    goal = null
    path = []
    near = null
    window.scrollTo(0, 0)
  }
  setWalk(v.walking)
  if (preview) studio(true)
  const toggleLift = () => {
    lifting = !lifting
    dirty = true
    refresh()
  }
  const toggleBody = () => {
    uncovered = !uncovered
    active.cutaway(uncovered || !!state.fleet[active.index].build.base)
    refresh()
    dirty = true
  }
  function refresh() {
    for (const el of root.querySelectorAll('[data-bay=lift]')) {
      el.innerHTML = icon('ArrowUpDown', 16) + (lifting ? 'Lower' : 'Lift')
      el.setAttribute('aria-pressed', lifting)
    }
    for (const el of root.querySelectorAll('[data-bay=cut]')) {
      el.innerHTML = icon('Layers', 16) + (uncovered ? 'Body on' : 'Body off')
      el.setAttribute('aria-pressed', uncovered)
    }
  }
  function use(s) {
    if (!s) return
    keys.clear()
    path = []
    goal = null
    near = null
    if (s.id === 'car' && s.index !== state.selected) {
      v.x = 2.3
      v.z = -4.2
      v.yaw = -0.48
    }
    action(s.id, s.index)
  }
  function goTo(i) {
    const s = places[i]
    if (gap(v, s) < 1.2) {
      use(s)
      return
    }
    path = walkPath(v, s, blocks)
    goal = s
    near = null
    prompt.innerHTML = `<span>Walking to ${esc(s.label)}</span><button data-bay="stop">Stop</button>`
  }
  function stopPath() {
    path = []
    goal = null
    near = null
    prompt.replaceChildren()
  }
  on(root, 'click', e => {
    const link = e.target.closest('[data-point]')
    if (link) {
      goTo(+link.dataset.point)
      return
    }
    switch (e.target.closest('[data-bay]')?.dataset.bay) {
      case 'walk':
        setWalk(true)
        break
      case 'exit':
        setWalk(false)
        break
      case 'photo':
        studio(true)
        break
      case 'leave':
        if (!preview) studio(false)
        break
      case 'front':
        preset(-2.39)
        break
      case 'rear':
        preset(-0.69)
        break
      case 'profile':
        preset(-Math.PI / 2)
        break
      case 'export': {
        renderer.render(scene, cam)
        const link = document.createElement('a')
        link.download = 'Revline-' + active.spec.id + '.png'
        link.href = canvas.toDataURL('image/png')
        link.click()
        break
      }
      case 'spin':
        turntable(!spinning)
        break
      case 'reset':
        turntable(false)
        yaw = -2.397
        elevation = 0.073
        zoom = 1
        dirty = true
        break
      case 'activate':
        use(near)
        break
      case 'avatar':
        v.skin++
        changeActor()
        break
      case 'lift':
        toggleLift()
        break
      case 'cut':
        toggleBody()
        break
      case 'stop':
        stopPath()
        break
    }
  })
  refresh()
  const controls = {
    KeyW: 'w',
    KeyS: 's',
    KeyA: 'a',
    KeyD: 'd',
    ArrowUp: 'w',
    ArrowDown: 's',
    ArrowLeft: 'a',
    ArrowRight: 'd',
    ShiftLeft: 'shift',
    ShiftRight: 'shift'
  }
  on(window, 'keydown', e => {
    if (isOpen() || e.metaKey || e.ctrlKey || e.altKey) return
    if (photo) {
      if (e.key === 'Escape') {
        if (!preview) studio(false)
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        preset(yaw + ((e.key === 'ArrowLeft' ? -1 : 1) * Math.PI) / 4)
      }
      return
    }
    if (!v.walking) {
      if (e.code !== 'KeyW') return
      setWalk(true)
    }
    if (controls[e.code]) {
      e.preventDefault()
      if (goal) stopPath()
      keys.add(controls[e.code])
      return
    }
    if (e.repeat) return
    if (e.code === 'KeyE') use(near)
    if (e.code === 'Escape') setWalk(false)
    if (e.code === 'KeyV') {
      v.skin++
      changeActor()
    }
    if (e.code === 'KeyL' && near?.id === 'car' && !near.bay) toggleLift()
  })
  on(window, 'keyup', e => keys.delete(controls[e.code]))
  on(window, 'blur', () => {
    keys.clear()
    drag = null
  })
  walkHUD.querySelectorAll('[data-move]').forEach(b => {
    on(b, 'pointerdown', e => {
      b.setPointerCapture(e.pointerId)
      stopPath()
      keys.add(b.dataset.move)
    })
    on(b, 'lostpointercapture', () => keys.delete(b.dataset.move))
  })
  on(canvas, 'pointerdown', e => {
    if (isOpen()) return
    turntable(false)
    canvas.setPointerCapture(e.pointerId)
    drag = {
      x: e.clientX,
      y: e.clientY,
      az: v.walking ? v.yaw : yaw,
      tilt: v.walking ? v.tilt : elevation,
      id: e.pointerId
    }
  })
  on(canvas, 'pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    if (v.walking) {
      v.yaw = drag.az - (e.clientX - drag.x) * 0.006
      v.tilt = clamp(drag.tilt + (e.clientY - drag.y) * 0.004, -0.04, 0.72)
    } else {
      yaw = drag.az - (e.clientX - drag.x) * 0.008
      elevation = clamp(drag.tilt + (e.clientY - drag.y) * 0.005, 0.016, 1.38)
    }
    dirty = true
  })
  on(canvas, 'lostpointercapture', () => (drag = null))
  on(
    canvas,
    'wheel',
    e => {
      if (v.walking || isOpen()) return
      e.preventDefault()
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.54, 1.35)
      dirty = true
    },
    { passive: false }
  )
  const vec = new V(),
    ahead = new V()
  function follow(dt) {
    let f = Number(keys.has('w')) - Number(keys.has('s'))
    let r = Number(keys.has('d')) - Number(keys.has('a'))
    const sin = Math.sin(v.yaw),
      cos = Math.cos(v.yaw)
    let dx = sin * f - cos * r,
      dz = cos * f + sin * r
    let speed = keys.has('shift') ? 3.6 : 1.68
    if (path.length) {
      const target = path[0]
      dx = target.x - v.x
      dz = target.z - v.z
      speed = Math.min(3.65, Math.hypot(dx, dz) / Math.max(0.001, dt))
      const diff = Math.atan2(dx, dz) - v.yaw
      v.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 6))
    }
    const oldX = v.x,
      oldZ = v.z
    const run = Math.hypot(dx, dz)
    if (run > 0.001) {
      const target = Math.atan2(dx, dz) - actor.rotation.y
      actor.rotation.y += Math.atan2(Math.sin(target), Math.cos(target)) * (1 - Math.exp(-dt * 16))
      slide(v, (dx * speed * dt) / run, (dz * speed * dt) / run, blocks)
    }
    const travelled = Math.hypot(v.x - oldX, v.z - oldZ)
    const look = v.yaw - actor.rotation.y
    crew?.update(dt, travelled, Math.sin(look))
    const pose = travelled < 0.001 ? 0 : speed > 2 ? 2 : 1
    if (pose !== motion && mixer) {
      clips[motion].fadeOut(0.17)
      clips[pose].reset().fadeIn(0.17).play()
      motion = pose
    }
    mixer?.update(dt)
    actor.position.set(v.x, 0.008, v.z)
    if (path.length && gap(v, path[0]) < 0.075) {
      path.shift()
      if (!path.length) {
        const s = goal
        stopPath()
        if (gap(v, s) < 1.2) {
          // Face the station and wait for a deliberate interaction.
          v.yaw =
            s.id === 'car'
              ? Math.atan2(s.bay - v.x, -v.z)
              : { workshop: 0, tuning: 0, academy: -Math.PI / 2, tools: Math.PI / 2, race: Math.PI }[s.id]
          actor.rotation.y = v.yaw
        }
      }
    }
    const direction = new V(Math.sin(v.yaw), 0, Math.cos(v.yaw))
    ahead.copy(actor.position).addScaledVector(direction, 0.8)
    ahead.y = 1.15
    let distance = 3.43
    const back = direction.clone().multiplyScalar(-1)
    for (const axis of ['x', 'z']) {
      const d = back[axis],
        wall = axis === 'x' ? 11.68 : 9.64
      if (Math.abs(d) > 0.001)
        distance = Math.min(distance, Math.max(0.18, (wall * Math.sign(d) - v[axis]) / d))
    }
    cam.position.copy(actor.position).addScaledVector(back, distance)
    cam.position.y = 1.78 + distance * v.tilt + 0.35 * Math.max(0, 2.5 - distance)
    // Rise over a parked vehicle when it comes between the camera and the mechanic.
    for (const { car } of cars) {
      const t = clamp((car.position.x - v.x) * back.x + (car.position.z - v.z) * back.z, 0, distance)
      if (Math.abs(v.x + back.x * t - car.position.x) < 1.35 && Math.abs(v.z + back.z * t) < 3.05)
        cam.position.y = Math.max(cam.position.y, 2.87 + car.position.y)
    }
    cam.fov = 58
    cam.updateProjectionMatrix()
    cam.lookAt(ahead)
    actor.visible = distance > 0.78
    contact.visible = actor.visible
    contact.position.set(v.x, 0.013, v.z)
    cam.updateMatrixWorld()
    let closest = null,
      dist = Infinity
    for (let i = 0; i < places.length; i++) {
      const s = places[i],
        d = gap(v, s),
        tag = tags[i]
      const proxim =
        s.id === 'car'
          ? Math.hypot(Math.max(0, Math.abs(v.x - s.bay) - 1), Math.max(0, Math.abs(v.z) - 2.41))
          : d
      if (proxim < (s.id === 'car' ? 1.48 : 1.75) && proxim < dist) {
        closest = s
        dist = proxim
      }
      vec
        .set(s.bay ?? s.x, s.id === 'car' ? 1.84 + (s.bay === 0 ? level : 0) : 2.06, s.id === 'car' ? 0 : s.z)
        .project(cam)
      tag.hidden =
        d > 9.8 ||
        Math.abs(vec.x) > 0.82 ||
        vec.y < -0.58 ||
        vec.y > 0.74 ||
        vec.z > 1 ||
        vec.z < 0 ||
        s === closest ||
        cam.aspect < 1.05
      if (!tag.hidden) {
        tag.style.left = 50 + vec.x * 50 + '%'
        tag.style.top = 50 - vec.y * 50 + '%'
      }
    }
    if (!goal && near !== closest) {
      near = closest
      prompt.innerHTML = near
        ? `<button data-bay="activate"><kbd>E</kbd>${near.id === 'car' ? (near.bay ? 'Select ' : 'Inspect ') : ''}${esc(near.label)}</button>${near.id === 'car' && !near.bay ? '<button data-bay="lift"></button>' + (state.fleet[active.index].build.base ? '' : '<button data-bay="cut"></button>') : ''}`
        : ''
      refresh()
    }
  }
  let last = 0
  function animate(t) {
    frame = requestAnimationFrame(animate)
    const dt = clamp((t - last) / 1000, 0, 0.065)
    last = t
    if (isOpen()) {
      keys.clear()
      return
    }
    const goalY = lifting ? 1.42 : 0
    if (level !== goalY) {
      level += clamp(goalY - level, -dt * 0.74, dt * 0.74)
      dirty = true
    }
    if (angleTarget !== null && angleTarget !== undefined) {
      yaw = T.MathUtils.damp(yaw, angleTarget, 5, dt)
      if (Math.abs(yaw - angleTarget) < 0.0008) {
        yaw = angleTarget
        angleTarget = null
      }
      dirty = true
    }
    if (spinning) {
      speed = T.MathUtils.damp(speed, 0.38, 5, dt)
      yaw += speed * dt
      dirty = true
    }
    if (!dirty && !v.walking) return
    active.car.position.y = level + (photo ? 0 : 0.047)
    active.shadow.material.opacity = 1 - level * 0.36
    bayLift(level)
    if (v.walking) follow(dt)
    else {
      const mobile = canvasBox.clientWidth <= 760
      const desired = (photo ? 8.2 : mobile ? 7.45 : 8.56) * size * zoom
      const distance = clamp(desired, 3.5, Math.min(9.75, 7.86 / Math.abs(Math.cos(yaw))))
      const flat = Math.cos(elevation) * distance
      cam.position.set(
        flat * Math.sin(yaw),
        Math.min(4.68, 0.72 + level + distance * Math.sin(elevation)),
        flat * Math.cos(yaw)
      )
      cam.lookAt(0, 0.72 * size + level, 0)
      const fov = photo
        ? T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.164, 0.436 / cam.aspect)))
        : mobile
          ? 41
          : clamp(56 / cam.aspect, 20.4, 48)
      cam.fov = T.MathUtils.radToDeg(
        2 * Math.atan((Math.tan(T.MathUtils.degToRad(fov / 2)) * desired) / distance)
      )
      const w = canvasBox.clientWidth,
        h = canvasBox.clientHeight
      if (w && h) cam.setViewOffset(w, h, mobile || photo ? 0 : -w * 0.158, 0, w, h)
      cam.updateProjectionMatrix()
    }
    // Keep the active vehicle unobstructed when orbiting past another parking bay.
    for (const { car } of cars.slice(1)) {
      car.visible = v.walking
    }
    world.update?.(dt)
    renderer.render(scene, cam)
    dirty = false
    root.querySelector('.loadbay')?.remove()
  }
  frame = requestAnimationFrame(animate)
  return () => {
    ctl.abort()
    cancelAnimationFrame(frame)
    stopView()
    mixer?.stopAllAction()
    if (crew) {
      crew.dispose()
      actor.clear()
    }
    reflection?.material.uniforms.wear.value?.dispose()
    reflection?.getRenderTarget().dispose()
    releaseScene(scene)
  }
}
