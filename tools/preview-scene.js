// Dev-only camera for the course picker. Uses exactly the same scenes as race day.
import * as T from 'three'
import { createTrack } from '../src/track.js'
import { preloadMedia } from '../src/media.js'
import { dressScene } from '../src/lighting.js'

const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const width = 1056,
  height = 432
renderer.setSize(width, height)

export async function shot(id, [d = 20, offset = -4, y = 3.4, x = 0, aim = 5, fov = 49, look = 45] = []) {
  await preloadMedia(id)
  const scene = new T.Scene()
  const track = createTrack(id)
  track.decorate(scene)
  const pos = track.at(d, offset)
  const target = track.at(d + look, x)
  const cam = new T.PerspectiveCamera(fov, width / height, 0.18, 2600)
  cam.position.set(pos.x, y, -pos.z)
  cam.lookAt(target.x, aim, -target.z)
  dressScene(scene, track, renderer).step(cam, 0, pos)
  renderer.render(scene, cam)
  const url = renderer.domElement.toDataURL(track.city ? 'image/webp' : 'image/png', 0.94)
  const resources = new Set([scene.background, scene.environment])
  scene.traverse(n => {
    if (n.isInstancedMesh) resources.add(n)
    if (n.shadow) resources.add(n.shadow)
    if (n.skeleton) resources.add(n.skeleton)
    if (n.geometry) resources.add(n.geometry)
    if (n.material)
      for (const m of [].concat(n.material)) {
        resources.add(m)
        for (const v of Object.values(m)) if (v?.isTexture) resources.add(v)
      }
  })
  resources.forEach(r => r?.dispose?.())
  return url
}
