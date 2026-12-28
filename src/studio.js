import * as T from 'three'
import { stripRoom } from './showroom.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Reuse one context per simultaneous viewport. Discard scene resources when
// changing vehicles without repeatedly allocating renderers in the parts list.
const stages = new Map()
export function stage(id) {
  if (stages.has(id)) return stages.get(id)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.NeutralToneMapping
  const pmrem = new T.PMREMGenerator(renderer)
  const shop = id !== 'bench'
  const showroom = shop ? stripRoom() : new RoomEnvironment()
  const image = pmrem.fromScene(showroom, shop ? 0.001 : 0.018, 0.1, 100, {
    size: id === 'garage' ? 512 : 256
  })
  showroom.dispose()
  pmrem.dispose()
  renderer.domElement.setAttribute('aria-label', '3D viewport')
  const resources = { renderer, environment: image.texture }
  stages.set(id, resources)
  return resources
}
export function releaseStage(id) {
  const s = stages.get(id)
  if (!s) return
  s.environment.renderTarget?.dispose()
  s.environment.dispose()
  s.renderer.dispose()
  s.renderer.forceContextLoss()
  stages.delete(id)
}
export function releaseScene(scene) {
  const resources = new Set()
  scene.traverse(o => {
    if (o.isInstancedMesh) resources.add(o)
    if (o.shadow) resources.add(o.shadow)
    if (o.skeleton) resources.add(o.skeleton)
    if (o.userData.reused) return
    if (o.geometry) resources.add(o.geometry)
    for (const m of [].concat(o.material || [])) {
      resources.add(m)
      for (const t of Object.values(m)) if (t?.isTexture) resources.add(t)
    }
  })
  resources.forEach(r => r.dispose())
  scene.clear()
}
export function lightStudio(scene, env, strength = 1) {
  scene.environment = env
  scene.environmentIntensity = 0.57 * strength
  scene.add(new T.HemisphereLight(0xfdfdff, 0x667080, 0.81 * strength))
  const beam = (color, exposure, x, y, z) => {
    const light = new T.DirectionalLight(color, exposure * strength)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  beam(0xfff4de, 2.32, 3, 6, -4)
  beam(0xbedbff, 2.08, -6, 3, 1)
  beam(0xfff9f8, 1.1, 4, 1, 3)
}
export function viewport(host, renderer, camera, onResize, budget = 1700000, minimumRatio = 1) {
  const canvas = renderer.domElement
  host.prepend(canvas)
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(
      Math.min(Math.max(minimumRatio, window.devicePixelRatio || 1), 1.8, Math.sqrt(budget / (w * h)))
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    onResize()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  return () => {
    observer.disconnect()
    canvas.remove()
  }
}
