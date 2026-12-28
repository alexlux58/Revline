import * as T from 'three'
import { photoTexture } from './media.js'
import { plantTrees } from './foliage.js'
import { spectators } from './spectators.js'

// These are local tourism posters set back behind the barrier, not a flat image of the road.
function photoSigns(scene, track) {
  const photo = photoTexture('location-' + track.city.id + '.jpg')
  if (!photo) return
  const aspect = photo.image.width / photo.image.height
  const width = Math.min(5.7, 3 * aspect),
    height = width / aspect
  const steel = new T.MeshStandardMaterial({ color: 0x323638, metalness: 0.52, roughness: 0.48 })
  const display = new T.MeshBasicMaterial({ map: photo, color: 0xc7c9d0, toneMapped: false })
  const panel = new T.BoxGeometry(width + 0.13, height + 0.14, 0.13)
  const post = new T.BoxGeometry(0.12, 2.8, 0.12)
  const paper = new T.PlaneGeometry(width, height)
  let count = 0
  for (const piece of track.pieces) {
    if (piece.r || piece.limit - piece.start < 94) continue
    const d = piece.start + Math.min(95, (piece.limit - piece.start) * 0.61),
      side = track.city.water ? 1 : count % 2 ? -1 : 1
    const p = track.at(d, side * (track.width / 2 + 8.65))
    if (Math.abs(track.nearest(p.x, p.z).offset) < track.width / 2 + 8.5) continue
    const group = new T.Group()
    group.position.set(p.x, 0, -p.z)
    group.rotation.y = -p.yaw - side * 0.89
    const frame = new T.Mesh(panel, steel)
    frame.position.y = 2.64 + height / 2
    const image = new T.Mesh(paper, display)
    image.position.set(0, frame.position.y, 0.068)
    group.add(frame, image)
    for (const s of [-1, 1]) {
      const leg = new T.Mesh(post, steel)
      leg.position.set(s * width * 0.33, 1.4, 0)
      group.add(leg)
    }
    scene.add(group)
    if (++count >= 3) break
  }
}

function panorama(file) {
  const texture = photoTexture('sky-' + file + '.jpg')
  if (texture) texture.mapping = T.EquirectangularReflectionMapping
  return texture
}
export function shadowObject(root) {
  root.traverse(m => {
    if (!m.isMesh || m.material?.isMeshBasicMaterial || m.material?.transparent) return
    m.receiveShadow = true
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    const box = m.geometry.boundingBox
    if (box.max.y - box.min.y > 0.08 || m.isInstancedMesh) m.castShadow = true
  })
}
export function dressScene(scene, track, renderer, fast = false) {
  const sky = scene.userData.sky || 'clear'
  const night = sky === 'night',
    late = sky === 'dusk' || sky === 'sunset'
  const cloudy = sky === 'mist'
  const env = panorama(night ? 'city' : late ? sky : 'day')
  const bg = panorama(night ? 'night' : cloudy ? 'mist' : late ? sky : 'clear')
  if (bg && env) {
    scene.background?.dispose?.()
    scene.background = bg
    scene.backgroundIntensity = night ? 0.55 : late ? 1.06 : 1.2
    scene.environment = env
    scene.environmentIntensity = night ? 0.56 : late ? 0.69 : 0.64
    scene.backgroundRotation.y = night ? 0.75 : late ? 1.25 : -0.56
  }
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = night ? 1.3 : late ? 1.11 : 1.03
  if (track.city) {
    scene.fog = new T.FogExp2(
      night ? 0x232f47 : sky === 'dusk' ? 0xdba7a5 : sky === 'sunset' ? 0xf4cea8 : 0xd3dbe2,
      cloudy ? 0.0046 : night ? 0.00295 : 0.00244
    )
  }
  const sun = scene.children.find(l => l.isDirectionalLight)
  const hemi = scene.children.find(l => l.isHemisphereLight)
  if (hemi) hemi.intensity = night ? 0.55 : cloudy ? 1.39 : late ? 0.87 : 0.93
  if (track.city) photoSigns(scene, track)
  plantTrees(scene)
  shadowObject(scene)
  const crowd = spectators(scene, track, fast)
  const sunlight = new T.Vector3(-75, cloudy ? 155 : night ? 140 : late ? 52 : 103, -49)
    .normalize()
    .multiplyScalar(300)
  if (sun) {
    sun.intensity = night ? 0.64 : cloudy ? 1.65 : late ? 3.67 : 4.8
    if (!fast) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFShadowMap
      sun.castShadow = true
      sun.shadow.mapSize.set(2048, 2048)
      Object.assign(sun.shadow.camera, { left: -50, right: 50, bottom: -50, top: 50, near: 2, far: 460 })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.bias = -0.00013
      sun.shadow.normalBias = 0.026
      sun.shadow.radius = 2.35
      scene.add(sun.target)
    }
  }
  let light
  if ((night || sky === 'dusk') && !fast) {
    light = new T.SpotLight(0xf4f7ff, 545, 44, 0.56, 0.87, 1.7)
    scene.add(light, light.target)
  }
  const surfaceWater = scene.children.find(o => o.position.y === -0.27)?.material?.map
  const step = (cam, dt, p) => {
    if (sun && !fast) {
      const anchor = sun.target.position
      anchor.set(Math.round(p.x + 19 * Math.sin(p.yaw)), 0, -Math.round(p.z + 19 * Math.cos(p.yaw)))
      sun.position.copy(anchor).add(sunlight)
    }
    if (light) {
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw)
      light.position.set(p.x + 2.15 * s, 0.8, -p.z - 2.15 * c)
      light.target.position.set(p.x + 16 * s, -0.24, -p.z - 16 * c)
    }
    if (surfaceWater) surfaceWater.offset.x += dt * 0.0055
    scene.userData.animateLandmarks?.(dt)
    scene.userData.animateCrowd?.(cam, dt, p)
    crowd(cam, dt, p)
  }
  return { step, night, late }
}
