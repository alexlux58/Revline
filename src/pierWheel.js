import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2
const v = (x, y, z) => new T.Vector3(x, y, z)
const up = v(0, 1, 0)
const white = '#e8e4d7',
  silver = '#a9b3b6',
  steel = '#40505b',
  gold = '#e7a72e'
const painted = new T.Color()

// Geometry for each rigid assembly is baked once in the hub's local frame.
// This permits many narrow braces and handrails without a draw call per strut.
function assembly() {
  const parts = []
  function add(g, tint) {
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    painted.set(tint)
    for (let i = 0; i < count; i++) painted.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
  }
  function tube(a, b, r, color, segments = 6) {
    const axis = b.clone().sub(a)
    const g = new T.CylinderGeometry(r, r, axis.length(), segments, 1, true)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    add(g.translate((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5), color)
  }
  function cylinder(y, top, bottom, h, color, n = 12) {
    add(new T.CylinderGeometry(top, bottom, h, n).translate(0, y, 0), color)
  }
  function rim(radius, thickness, z, color) {
    add(new T.TorusGeometry(radius, thickness, 6, 80).translate(0, 0, z), color)
  }
  function finish() {
    const geometry = mergeGeometries(parts)
    for (const g of parts) g.dispose()
    return geometry
  }
  return { add, tube, cylinder, rim, finish }
}

export function buildPierWheel(scene, p) {
  const root = new T.Group()
  root.position.set(p.x, 20.15, -p.z)
  root.rotation.y = -p.yaw
  const count = 20,
    radius = 15.92
  const rad = (t, r, z) => v(r * Math.cos(t), r * Math.sin(t), z)
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.24 })
  const supports = assembly(),
    wheel = assembly()
  for (const side of [-1, 1]) {
    const z = side * 1.44
    // Twin A-frames spread out from the axle to independent feet on the deck.
    for (const leg of [-1, 1]) {
      const foot = v(leg * 9.53, -18.39, side * 3.48)
      supports.tube(foot, v(0, 0, side * 2.21), 0.384, white, 10)
      supports.tube(v(leg * 8.38, -18.39, side * 3.48), v(0, -1.25, side * 2.32), 0.17, silver)
      supports.add(new T.BoxGeometry(2.42, 0.67, 1.62).translate(leg * 9.3, -18.1, side * 3.48), steel)
      for (let k = 0; k < 6; k++) {
        const a = (k + 1) / 8
        supports.tube(
          v(leg * 9.53 * a, -18.39 * a, side * (2.21 + 1.27 * a)),
          v(leg * 8.38 * a, -1.25 - 17.14 * a, side * (2.32 + 1.16 * a)),
          0.076,
          silver
        )
      }
    }
    supports.tube(v(-6.95, -13.4, side * 3.13), v(6.95, -13.4, side * 3.13), 0.123, silver)
    supports.tube(v(0, 0, side * 1.42), v(0, 0, side * 2.68), 0.71, steel, 16)
    supports.add(
      new T.CylinderGeometry(0.84, 0.84, 0.22, 24).rotateX(Math.PI / 2).translate(0, 0, side * 2.72),
      white
    )
    wheel.rim(radius, 0.121, z, white)
    wheel.rim(radius - 0.95, 0.074, z, gold)
    wheel.rim(3.19, 0.106, z, white)
    wheel.rim(1.4, 0.145, z, steel)
    for (let i = 0; i < count; i++) {
      const angle = (i * tau) / count,
        next = angle + tau / count,
        mid = (angle + next) / 2
      // Opposing tension rods and an open Warren truss around each hoop.
      wheel.tube(rad(angle, 1.37, z), rad(angle, radius, z), 0.065, white)
      for (const t of [angle, next]) {
        wheel.tube(rad(mid, radius - 0.95, z), rad(t, radius, z), 0.047, white)
        wheel.tube(rad(mid, 3.19, z), rad(t, radius - 0.95, z), 0.03, silver)
      }
      wheel.tube(rad(angle, 1.4, z), rad(mid, 3.19, z), 0.072, gold)
      wheel.tube(rad(angle, radius, z), rad(mid, radius, -z), 0.046, white)
      if (side > 0) wheel.tube(rad(angle, radius, -1.63), rad(angle, radius, 1.63), 0.109, steel)
    }
  }
  root.add(new T.Mesh(supports.finish(), material))
  const rotor = new T.Mesh(wheel.finish(), material)
  root.add(rotor)
  // The basket, screen, top and handrails hang from one transverse shaft.
  // Two instanced batches separate painted cabin colors from neutral metal.
  const basket = assembly(),
    trim = assembly()
  basket.cylinder(-1.82, 1.09, 0.83, 0.75, white)
  basket.cylinder(-0.38, 0.29, 1.12, 0.22, white)
  trim.cylinder(-0.52, 1.13, 1.13, 0.08, white)
  trim.cylinder(-2.24, 0.83, 0.8, 0.13, steel)
  trim.cylinder(-1.52, 0.75, 0.75, 0.42, '#402c2a')
  trim.add(new T.TorusGeometry(1.06, 0.049, 5, 16).rotateX(Math.PI / 2).translate(0, -1.4, 0), silver)
  trim.add(new T.TorusGeometry(1, 0.031, 5, 16).rotateX(Math.PI / 2).translate(0, -1.07, 0), white)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    const x = 0.99 * Math.cos(a),
      z = 0.99 * Math.sin(a)
    trim.tube(v(x, -1.48, z), v(x, -0.53, z), 0.035, white)
    if (i % 2 === 0) trim.tube(v(x, -0.55, z), v(0, 0, Math.sign(z) * 0.38), 0.05, steel)
  }
  const baskets = new T.InstancedMesh(basket.finish(), material, count)
  const frames = new T.InstancedMesh(trim.finish(), material, count)
  const colors = ['#b42f31', '#f0ac28', '#058490', '#c4452e', '#e7b64a']
  for (let i = 0; i < count; i++) baskets.setColorAt(i, new T.Color(colors[i % colors.length]))
  root.add(baskets, frames)
  scene.add(root)
  const matrix = new T.Matrix4()
  let phase = 0
  function tick(dt) {
    phase = (phase + (dt * tau) / 91) % tau
    rotor.rotation.z = phase
    for (let i = 0; i < count; i++) {
      const angle = phase + (i * tau) / count
      matrix.makeTranslation(radius * Math.cos(angle), radius * Math.sin(angle), 0)
      baskets.setMatrixAt(i, matrix)
      frames.setMatrixAt(i, matrix)
    }
    baskets.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true
  }
  tick(0)
  scene.userData.animateLandmarks = tick
}

// A compact return helix and two camelbacks set back from the wheel. All
// track supports run to a real footing on the amusement deck.
export function pierCoaster(scene) {
  const rails = assembly()
  const samples = 112
  const points = []
  for (let i = 0; i < samples; i++) {
    const a = (i * tau) / samples
    const y = 10.6 + 3.6 * Math.sin(2 * a + 0.77) + 2.46 * Math.sin(3 * a)
    points.push(v(-86 + 38 * Math.cos(a), y, -128 + 9.8 * Math.sin(a)))
  }
  for (let i = 0; i < samples; i++) {
    const point = points[i],
      next = points[(i + 1) % samples]
    const local = (j, side) => {
      const t = (j * tau) / samples
      const out = v(9.8 * Math.cos(t), 0, 38 * Math.sin(t)).normalize()
      return points[j % samples]
        .clone()
        .addScaledVector(out, side * 0.72)
        .add(v(0, side * 0.14, 0))
    }
    for (const side of [-1, 1]) rails.tube(local(i, side), local(i + 1, side), 0.098, gold)
    const girder = point.clone().add(v(0, -0.51, 0))
    rails.tube(girder, next.clone().add(v(0, -0.51, 0)), 0.19, '#d49226')
    for (const side of [-1, 1]) rails.tube(local(i, side), girder, 0.081, gold)
    if (i % 4 === 0) {
      const base = v(point.x, 1.76, point.z)
      const foot = base.clone().add(v(0, 2.67, 0))
      rails.tube(base, foot, 0.28, i % 12 === 0 ? '#348f9a' : '#98474e')
      rails.tube(foot, girder, 0.241, white)
      rails.tube(local(i, -1), local(i, 1), 0.15, white)
    }
  }
  scene.add(
    new T.Mesh(
      rails.finish(),
      new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.19, roughness: 0.44 })
    )
  )
}
