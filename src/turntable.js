import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { stage, viewport, releaseScene, releaseStage } from './studio.js'
import { photoBay } from './photoBay.js'
import { wetFloor } from './showroom.js'
import { alignmentRig } from './alignmentRig.js'
import { makeCar } from './car.js'
export function turntable(host, spec, look, fast, bodyShop = false) {
  const { renderer, environment } = stage('finish')
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 1, 0.04, 100)
  let model = makeCar(bodyShop ? spec : { ...spec, livery: look })
  const apply = model.children[0].userData.updateFinish
  let rig,
    active = spec
  const room = photoBay()
  const reflection = wetFloor(renderer, scene, fast)
  scene.add(room, model)
  scene.background = new T.Color(0x191c22)
  scene.environment = environment
  scene.environmentIntensity = 1.21
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = !fast
  renderer.shadowMap.type = T.PCFShadowMap
  const sky = new T.HemisphereLight(0xfff7ed, 0x9297ab, 0.61)
  scene.add(sky)
  const key = new T.DirectionalLight(0xfff8ef, 1.68)
  key.position.set(-5, 9, -3)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.1, far: 28 })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00018
  const rim = new T.DirectionalLight(0xc8defe, 0.76)
  rim.position.set(4, 3, 6)
  scene.add(key, rim)
  const shadows = obj =>
    obj.children[0].traverse(m => {
      if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true
    })
  shadows(model)
  const controls = new OrbitControls(cam, renderer.domElement)
  const size = spec.body === 'truck' ? 1.22 : spec.body === 'suv' ? 1.085 : 1
  const mid = spec.body === 'truck' ? 1 : spec.body === 'suv' ? 0.93 : 0.703
  const draw = () => {
    rig?.orient(cam)
    renderer.render(scene, cam)
  }
  controls.enablePan = false
  controls.maxPolarAngle = Math.PI * 0.488
  controls.minPolarAngle = 0.115
  controls.minDistance = 2.25
  controls.maxDistance = 10
  controls.rotateSpeed = 0.61
  controls.zoomSpeed = 0.68
  controls.target.set(0, mid, 0)
  const center = controls.target.clone()
  const wheelFocus = new T.Vector3(-0.76, spec.radius + 0.081, -spec.wheelbase / 2)
  let target = null
  const pose = (yaw, tilt, distance = 8.1 * size) => {
    cam.position.setFromSphericalCoords(distance, Math.PI / 2 - tilt, yaw).add(controls.target)
    controls.update()
  }
  pose(-2.31, 0.142)
  const stop = viewport(
    host,
    renderer,
    cam,
    () => {
      cam.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.187, 0.399 / cam.aspect)))
      cam.updateProjectionMatrix()
      draw()
    },
    2600000,
    1.22
  )
  controls.addEventListener('change', draw)
  let frame,
    spin = false,
    previous = 0
  const halt = () => {
    target = null
    spin = false
    cancelAnimationFrame(frame)
  }
  const toggle = host.querySelector('[data-look="orbit"]')
  const release = () => {
    halt()
    toggle.setAttribute('aria-pressed', 'false')
  }
  controls.addEventListener('start', release)
  function step(now) {
    const dt = Math.min((now - previous) * 0.001, 0.05)
    previous = now
    const y = controls.getAzimuthalAngle(),
      t = Math.PI / 2 - controls.getPolarAngle()
    if (spin) pose(y + 0.41 * dt, t, controls.getDistance())
    else if (target) {
      const error = Math.atan2(Math.sin(target[0] - y), Math.cos(target[0] - y))
      const f = 1 - Math.exp(-8 * dt)
      const distance = controls.getDistance()
      const destination = target[2] || 8.1 * size
      const focus = target[3] || center
      controls.target.lerp(focus, f)
      pose(y + error * f, T.MathUtils.lerp(t, target[1], f), T.MathUtils.lerp(distance, destination, f))
      if (
        Math.abs(error) +
          Math.abs(t - target[1]) +
          Math.abs(controls.getDistance() - destination) +
          controls.target.distanceTo(focus) <
        0.001
      )
        target = null
    }
    if (target || spin) frame = requestAnimationFrame(step)
  }
  function camera(key) {
    const was = spin
    release()
    if (typeof key === 'number') {
      const p = model.children[2 + key].position
      const position = p.clone()
      position.y += 0.06
      target = [(key % 2 === 0 ? -1 : 1) * (key < 2 ? 2.08 : 1.1), 0.142, 3.28 * size, position]
    } else if (key === 'orbit') {
      spin = !was
      toggle.setAttribute('aria-pressed', spin)
    } else
      target = {
        alignment: [-2.22, 0.126, 7.96 * size],
        stance: [-Math.PI, 0.078, 6.6 * size],
        rearstance: [0, 0.078, 6.6 * size],
        closeup: [-1.9, 0.144, 3.03 * size, wheelFocus],
        front: [-2.31, 0.142],
        side: [-Math.PI / 2, 0.069],
        rear: [-0.707, 0.135],
        hood: [-2.71, 0.59, 6.9 * size],
        top: host.closest('.aligning') ? [-Math.PI / 2, 1.445, 8.56 * size] : [-Math.PI, 1.193]
      }[key]
    previous = performance.now()
    frame = requestAnimationFrame(step)
  }
  return {
    alignment(next, pose) {
      if (!rig && !pose) return
      rig ??= alignmentRig(scene)
      active = next
      rig.show(model, next, pose)
      draw()
    },
    replace(next, rideOnly = false) {
      rig?.restore()
      active = next
      if (rideOnly) {
        model.children[0].position.y = next.rideMM / 1000
      } else {
        const replacement = makeCar(next)
        shadows(replacement)
        scene.remove(model)
        releaseScene(model)
        model = replacement
        scene.add(model)
      }
      if (rig && rideOnly) rig.show(model, next, null)
      draw()
    },
    update(v) {
      apply(v)
      draw()
    },
    camera,
    still() {
      draw()
      const a = document.createElement('a')
      a.download = 'Revline-' + spec.id + (bodyShop ? '-build.png' : '-paint.png')
      a.href = renderer.domElement.toDataURL('image/png')
      a.click()
    },
    thumbnail() {
      // The selected car also gets a real, transparent rendering in the garage strip.
      halt()
      rig?.show(model, active, null)
      room.visible = false
      if (reflection) reflection.visible = false
      scene.background = null
      renderer.setPixelRatio(1)
      renderer.setSize(432, 170, false)
      cam.aspect = 432 / 170
      cam.fov = 23
      cam.updateProjectionMatrix()
      cam.position.set(-4.58 * size, 1.34 * size, -3.88 * size)
      cam.lookAt(0, mid, 0)
      draw()
      return renderer.domElement.toDataURL('image/webp', 0.88)
    },
    dispose() {
      halt()
      rig?.dispose()
      controls.dispose()
      stop()
      reflection?.material.uniforms.wear.value?.dispose()
      reflection?.getRenderTarget().dispose()
      releaseScene(scene)
      releaseStage('finish')
    }
  }
}
