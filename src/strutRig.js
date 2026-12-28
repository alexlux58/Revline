import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { halfTrack } from './clearance.js'
import { fitments } from './wheels.js'

const tau = 2 * Math.PI
const axisY = new T.Vector3(0, 1, 0)
const shortStroke = 0.055,
  longStroke = 0.48
const carbon = 0x262b35,
  blueSteel = 0x515f71,
  steel = 0xb2c0cc,
  polished = 0xe9f2ff,
  copper = 0xd87915

// Build the shortest and longest coil once. The same buffers serve all
// four stations. Interpolating the pitch leaves the wire diameter intact.
function springGeometry() {
  const turns = 5.25,
    rows = 126,
    cols = 10,
    radius = 0.061,
    wire = 0.007
  const index = []
  for (let row = 0; row < rows; row++)
    for (let k = 0; k < cols; k++) {
      const a = row * cols + k,
        b = row * cols + ((k + 1) % cols)
      index.push(a, b, a + cols, b, b + cols, a + cols)
    }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  function wind(length) {
    const rise = length / (tau * turns),
      normal = Math.hypot(radius, rise)
    const p = [],
      n = []
    for (let row = 0; row <= rows; row++) {
      const t = row / rows,
        c = Math.cos(t * tau * turns),
        s = Math.sin(t * tau * turns)
      for (let k = 0; k < cols; k++) {
        const u = Math.cos((tau * k) / cols),
          v = Math.sin((tau * k) / cols)
        const x = u * c + (v * s * rise) / normal,
          y = (v * radius) / normal,
          z = u * s - (v * c * rise) / normal
        n.push(x, y, z)
        p.push(radius * c + wire * x, length * t + wire * y, radius * s + wire * z)
      }
    }
    return { position: new T.Float32BufferAttribute(p, 3), normal: new T.Float32BufferAttribute(n, 3) }
  }
  const short = wind(shortStroke),
    long = wind(longStroke)
  for (const key of ['position', 'normal']) {
    g.setAttribute(key, short[key])
    g.morphAttributes[key] = [long[key]]
  }
  return g
}

// Each lathed stack, including its fasteners, is a single draw call.
// Local +Y follows the damper shaft. Dimensions in metres.
function machined(draw) {
  const sections = []
  function disk(tint, y, r, h, rTop = r, sides = 32, x = 0, z = 0) {
    const g = new T.CylinderGeometry(rTop, r, h, sides)
    g.translate(x, y, z)
    const colors = new Float32Array(g.attributes.position.count * 3)
    const color = new T.Color(tint)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    sections.push(g)
  }
  draw(disk)
  const result = mergeGeometries(sections)
  for (const g of sections) g.dispose()
  return result
}

export function makeStrutRig() {
  const group = new T.Group()
  group.name = 'Suspension cutaway'
  const alloy = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.29, metalness: 0.65 })
  const orange = new T.MeshStandardMaterial({
    color: 0xff9006,
    roughness: 0.25,
    metalness: 0.26,
    emissive: 0x471500
  })
  const spring = springGeometry()
  const upper = machined(d => {
    d(carbon, 0, 0.078, 0.013)
    d(steel, 0.01, 0.078, 0.007, 0.071)
    d(blueSteel, 0.019, 0.06, 0.012, 0.046)
    d(carbon, 0.027, 0.042, 0.008)
    d(polished, 0.033, 0.024, 0.009, 0.024, 6)
    d(blueSteel, 0.04, 0.011, 0.006)
    for (let j = 0; j < 3; j++)
      d(
        polished,
        0.019,
        0.007,
        0.011,
        0.007,
        6,
        0.061 * Math.cos((tau * j) / 3),
        0.061 * Math.sin((tau * j) / 3)
      )
  })
  const lower = machined(d => {
    d(blueSteel, -0.012, 0.046, 0.013, 0.08)
    d(polished, -0.005, 0.08, 0.004)
    d(carbon, 0, 0.078, 0.008)
    d(steel, 0.002, 0.081, 0.01, 0.081)
    d(carbon, 0.008, 0.053, 0.009)
    d(blueSteel, -0.058, 0.035, 0.084)
    for (let j = 0; j < 11; j++) d(steel, -0.034 - j * 0.005, 0.0365, 0.0019)
    for (let j = 0; j < 2; j++) d(copper, -0.025 - j * 0.014, 0.049, 0.011, 0.049, 14)
    d(polished, -0.092, 0.038, 0.008)
    d(steel, 0.024, 0.032, 0.024)
    d(carbon, 0.038, 0.033, 0.006)
  })
  // Reuse a unit-length rod for each articulated link. Flanged ends,
  // sleeves and hex end fittings keep the assembly legible at close range.
  const link = machined(d => {
    d(blueSteel, 0, 0.8, 0.98, 0.8, 16)
    for (const end of [-1, 1]) {
      d(carbon, end * 0.405, 1, 0.15, 1, 12)
      d(steel, end * 0.325, 0.89, 0.018, 0.89, 16)
      d(polished, end * 0.48, 0.69, 0.04, 0.69, 6)
    }
  })
  const post = machined(d => {
    d(carbon, 0, 1, 1, 1, 20)
    d(blueSteel, -0.12, 1.035, 0.64, 1.035, 20)
    d(steel, -0.45, 1.14, 0.064, 1.14, 20)
    d(copper, 0.172, 1.08, 0.041, 1.08, 20)
  })
  const chrome = machined(d => d(polished, 0, 1, 1))
  const rail = machined(d => {
    d(carbon, 0, 1, 1, 1, 8)
    for (const end of [-1, 1]) d(blueSteel, end * 0.467, 1.15, 0.066, 1.15, 8)
  })
  const beams = []
  const v = new T.Vector3()
  function part(name, geometry, material = alloy) {
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  function rods(name, geometry, count) {
    const batch = new T.InstancedMesh(geometry, alloy, count)
    batch.name = name
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.castShadow = batch.receiveShadow = true
    group.add(batch)
    beams.push(batch)
    const transform = new T.Object3D()
    return (index, radius, x, y, z, xx, yy, zz) => {
      transform.position.set((x + xx) / 2, (y + yy) / 2, (z + zz) / 2)
      v.set(xx - x, yy - y, zz - z)
      transform.scale.set(radius, v.length(), radius)
      transform.quaternion.setFromUnitVectors(axisY, v.normalize())
      transform.updateMatrix()
      batch.setMatrixAt(index, transform.matrix)
    }
  }
  const tube = rods('Damper bodies', post, 4)
  const piston = rods('Damper shafts', chrome, 4)
  const lowerArms = rods('Lower wishbones', link, 8)
  const links = rods('Steering links and rear control arms', link, 4)
  const carrier = rods('Hub carriers', post, 4)
  const knuckle = rods('Steering knuckles', link, 4)
  const frame = rods('Subframes and rails', rail, 12)
  const brace = rods('Tower braces', link, 2)
  const corners = ['FL', 'FR', 'RL', 'RR'].map(code => ({
    coil: part(code + ' spring', spring, orange),
    seat: part(code + ' lower perch', lower),
    cap: part(code + ' upper mount', upper)
  }))
  group.userData.update = (model, spec, pose) => {
    const r = spec.radius,
      span = spec.wheelbase * 0.5
    const truck = spec.body === 'truck',
      suv = spec.body === 'suv'
    const low = spec.mount !== 'front' || spec.id === 'viper' || spec.id === 'db11'
    const ride = model.children[0].position.y
    const size = truck ? 1.22 : suv ? 1.1 : 1
    const frameY = r + ride - 0.064 * size
    const railX = truck ? 0.42 : 0.34
    const railEnd = span + 0.26 * size
    for (let side = 0; side < 2; side++) {
      const x = (side ? 1 : -1) * railX
      frame(side, 0.041 * size, x, frameY, -railEnd, x, frameY, railEnd)
    }
    for (let axle = 0; axle < 2; axle++) {
      const z = axle ? span : -span
      const offset = spec.alignment?.[axle ? 'rear' : 'front']?.offset || 0
      const nominal = halfTrack(spec, axle) + offset * 0.001 - (spec.trackOut || 0)
      const half = (fitments[spec.id]?.[2 + axle] || 245) / 2000
      // The spring perch stays in chassis coordinates. Offset and wide
      // wheels move relative to the original spring-seat plane.
      const seatX = nominal - half - (truck ? 0.037 : axle ? 0.032 : 0.027) - 0.081 * size
      const capX = seatX - 0.021 * size
      const capZ = z + (axle ? -0.018 : 0.026) * size
      const extended = truck ? (axle ? 0.264 : 0.338) : suv ? 0.307 : low && !axle ? 0.208 : 0.251
      const capY = 1.69 * r + extended + ride
      brace(axle, 0.019 * size, -capX, capY + 0.014, capZ, capX, capY + 0.014, capZ)
      const depth = (axle ? 0.24 : 0.21) * size
      const rackY = frameY + 0.081 * size
      frame(6 + axle, 0.026 * size, -railX, rackY, z + depth, railX, rackY, z + depth)
      for (let i = 0; i < 2; i++) {
        const index = 2 * axle + i,
          side = i ? 1 : -1
        frame(2 + index, 0.035 * size, -railX, frameY, z + side * depth, railX, frameY, z + side * depth)
        frame(8 + index, 0.029 * size, side * railX, frameY, z + depth, side * railX, rackY, z + depth)
        const { coil, seat, cap } = corners[index]
        const center = model.children[2 + index].position
        const y = center.y
        const perchY = y + 0.69 * r
        // Project the lower eye from the neutral perch position. At a
        // different height the sleeve and piston still share one axis.
        const lowerY = y - 0.072 * size
        const ratio = (perchY - lowerY) / extended
        const kx = side * (seatX + (seatX - capX) * ratio)
        const kz = z + (z - capZ) * ratio
        cap.position.set(side * capX, capY, capZ)
        seat.position.set(kx, lowerY, kz).lerp(cap.position, (perchY - lowerY) / (capY - lowerY))
        v.subVectors(cap.position, seat.position)
        const length = v.length()
        seat.quaternion.setFromUnitVectors(axisY, v.normalize())
        cap.quaternion.copy(seat.quaternion)
        coil.quaternion.copy(seat.quaternion)
        coil.position.copy(seat.position)
        cap.scale.setScalar(size)
        seat.scale.setScalar(size)
        coil.scale.set(size, 1, size)
        coil.morphTargetInfluences[0] = T.MathUtils.clamp(
          (length - shortStroke) / (longStroke - shortStroke),
          0,
          1
        )
        piston(index, 0.017 * size, seat.position.x, perchY, seat.position.z, cap.position.x, capY, capZ)
        tube(index, 0.033 * size, kx, lowerY, kz, seat.position.x, perchY, seat.position.z)
        carrier(index, 0.042 * size, kx, lowerY, kz, center.x, y, center.z)
        for (let end = 0; end < 2; end++)
          lowerArms(
            index * 2 + end,
            0.028 * size,
            side * railX,
            frameY,
            z + (end ? depth : -depth),
            kx,
            lowerY,
            kz
          )
        const steer = pose?.contacts?.[index]?.turn || 0
        const arm = 0.102 * size
        const tieX = kx - arm * Math.sin(steer),
          tieZ = kz + arm * Math.cos(steer)
        knuckle(index, 0.025 * size, kx, lowerY, kz, tieX, y, tieZ)
        links(index, 0.018 * size, side * railX, rackY, z + depth, tieX, y, tieZ)
      }
    }
    for (const batch of beams) batch.instanceMatrix.needsUpdate = true
  }
  return group
}
