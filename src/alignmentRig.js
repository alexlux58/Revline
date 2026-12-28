import * as T from 'three'
import { makeStrutRig } from './strutRig.js'
import { poseWheels } from './wheels.js'

// The test stands touch the tire at the selected travel. A depth-independent
// dot marks the estimated interference, including points hidden by bodywork.
export function alignmentRig(scene) {
  const rig = new T.Group()
  rig.name = 'Suspension test stands'
  scene.add(rig)
  const springs = makeStrutRig()
  rig.add(springs)
  const guideShape = new T.BoxGeometry(0.005, 0.003, 1.58)
  const dark = new T.MeshStandardMaterial({ color: 0x2f3339, roughness: 0.68, metalness: 0.44 })
  const pad = new T.CylinderGeometry(0.47, 0.48, 1, 56)
  const accent = new T.TorusGeometry(0.464, 0.006, 8, 72)
  const dot = new T.SphereGeometry(0.019, 16, 10)
  const aim = new T.RingGeometry(0.031, 0.038, 48)
  const stations = Array.from({ length: 4 }, () => {
    const signal = new T.MeshBasicMaterial({ color: 0x52ffba, toneMapped: false })
    const marker = signal.clone()
    marker.depthTest = false
    marker.depthWrite = false
    marker.transparent = true
    marker.side = T.DoubleSide
    const plate = new T.Mesh(pad, dark),
      rim = new T.Mesh(accent, signal),
      spot = new T.Mesh(dot, marker),
      ring = new T.Mesh(aim, marker)
    spot.renderOrder = 90
    ring.renderOrder = 91
    rim.rotation.x = Math.PI / 2
    const guide = new T.Mesh(guideShape, signal)
    rig.add(plate, rim, spot, ring, guide)
    return { signal, marker, plate, rim, spot, ring, guide }
  })
  let previous
  const ghost = new T.MeshBasicMaterial({
    color: 0xb7ceeb,
    transparent: true,
    opacity: 0.085,
    depthWrite: false
  })
  // Keep the original painted materials intact so Compare, exports and garage
  // thumbnails always go back to the same finish.
  const materials = new Map()
  function restore() {
    for (const [mesh, material] of materials) mesh.material = material
    materials.clear()
  }
  function show(model, spec, pose) {
    if (model !== previous) {
      restore()
      previous = model
    }
    rig.visible = !!pose
    if (pose?.cutaway && !materials.size) {
      model.children[0].traverse(m => {
        if (m.isMesh) {
          materials.set(m, m.material)
          m.material = ghost
        }
      })
    } else if (!pose?.cutaway) restore()
    poseWheels(model, spec, pose?.steer || 0, pose?.travel || [0, 0, 0, 0])
    if (!pose) return
    springs.visible = pose.cutaway
    if (springs.visible) springs.userData.update(model, spec, pose)
    stations.forEach(({ signal, marker, plate, rim, spot, ring, guide }, i) => {
      const point = pose.contacts[i],
        wheel = model.children[2 + i]
      const h = Math.max(0.004, pose.travel[i] / 1000)
      guide.visible = pose.cutaway
      guide.position.set(wheel.position.x, h + 0.002, wheel.position.z)
      guide.rotation.y = wheel.rotation.y
      plate.scale.y = h
      plate.position.set(wheel.position.x, h * 0.5, wheel.position.z)
      rim.position.set(wheel.position.x, h + 0.001, wheel.position.z)
      const rub = point.gap < 0
      signal.color.setHex(rub ? 0xff3630 : point.gap < 5 ? 0xffb336 : 0x42e8a4)
      marker.color.copy(signal.color)
      spot.visible = ring.visible = rub || i === pose.focus
      spot.position.set(point.x, point.y, point.z)
      ring.position.copy(spot.position)
    })
  }
  function orient(camera) {
    if (!rig.visible) return
    // Do not project a warning on the hood from a tire on the far side.
    stations.forEach(({ marker, spot, ring }) => {
      const p = spot.position,
        c = camera.position
      const behind =
        c.y < 4 &&
        ((Math.abs(c.x) > 1.1 && p.x * c.x < 0) ||
          (Math.abs(c.z) > 2.7 && Math.abs(c.x) < 2.3 && p.z * c.z < 0))
      marker.visible = !behind
      ring.quaternion.copy(camera.quaternion)
    })
  }
  return {
    show,
    restore,
    orient,
    dispose() {
      restore()
      ghost.dispose()
    }
  }
}
