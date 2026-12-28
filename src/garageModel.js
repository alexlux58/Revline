import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeCar } from './car.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const alloy = 0x929eaa,
  black = 0x191e23,
  steel = 0x414751,
  copper = 0xd88344,
  red = 0xe93616
function batch(parent) {
  const items = []
  function mesh(g, col, x = 0, y = 0, z = 0) {
    const geo = g.index ? g.toNonIndexed() : g
    geo.translate(x, y, z)
    const count = geo.attributes.position.count,
      c = new T.Color(col)
    const color = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) c.toArray(color, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(color, 3))
    items.push(geo)
  }
  const box = (col, x, y, z, w, h, d, angle = 0) =>
    mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(0.021, h / 3)).rotateZ(angle), col, x, y, z)
  const rod = (col, a, b, r = 0.022, r2 = r) => {
    const normal = b.clone().sub(a)
    const g = new T.CylinderGeometry(r2, r, normal.length(), 14)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), normal.normalize()))
    const center = a.clone().lerp(b, 0.5)
    mesh(g, col, center.x, center.y, center.z)
  }
  const pipe = (col, points, r = 0.02) =>
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => V(...p))), 36, r, 8, false), col)
  function finish() {
    if (!items.length) return
    const model = new T.Mesh(
      mergeGeometries(items),
      new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.46, roughness: 0.36 })
    )
    parent.add(model)
    items.forEach(g => g.dispose())
  }
  return { box, rod, pipe, finish }
}

// A service layout in metres. The teaching cutaway separates the painted
// shell from representative subframes and purchased systems underneath.
function structure(spec, b) {
  const inside = new T.Group()
  const { box, rod, pipe, finish } = batch(inside)
  const has = k => !b?.base || b.base.includes(k)
  const l = spec.wheelbase * 0.5,
    h = spec.radius,
    w = (spec.body === 'truck' ? 0.98 : 0.81) + (spec.trackOut || 0)
  const aft = spec.mount === 'mid' || spec.mount === 'rear',
    axle = aft ? l : -l
  const motor = axle + (spec.mount === 'rear' ? 0.291 : aft ? -0.34 : 0.14)
  for (const s of [-1, 1]) {
    const x = s * 0.51
    box(steel, x, h - 0.048, 0, 0.104, 0.13, 2 * l + 0.69)
    box(steel, s * 0.7, h - 0.05, 0, 0.09, 0.12, l * 1.26)
    box(steel, 0, h - 0.04, s * (l + 0.36), 1.38, 0.12, 0.11)
    box(steel, 0, h + 0.015, s * (l - 0.45), 1.14, 0.12, 0.11)
    for (const z of [-l, l]) {
      if (has('rolling')) {
        for (const a of [-1, 1]) {
          rod(alloy, V(s * 0.4, h - 0.05, z + a * 0.24), V(s * (w - 0.2), h - 0.074, z), 0.038)
          rod(steel, V(s * 0.4, h + 0.18, z + a * 0.21), V(s * (w - 0.2), h + 0.055, z), 0.027)
        }
        rod(steel, V(s * (w - 0.15), h - 0.08, z), V(s * 0.51, h + 0.41, z), 0.042)
        const coil = []
        for (let i = 0; i <= 94; i++)
          coil.push([
            s * (w - 0.19 - ((w - 0.7) * i) / 94) + 0.06 * Math.sin(i * 0.47),
            h + 0.003 + i * 0.00342,
            z + 0.059 * Math.cos(i * 0.47)
          ])
        pipe(b?.parts?.includes('suspension') ? red : 0xf7aa22, coil, 0.011)
        box(steel, s * 0.52, h + 0.36, z, 0.19, 0.035, 0.28)
      }
      const x = s * (w - 0.164)
      if (has('stopping')) {
        rod(alloy, V(x, h, z), V(x + 0.029 * s, h, z), spec.brake > 1 ? 0.166 : 0.145)
        box(spec.brake > 1 ? red : 0xb44825, x, h + 0.019, z + 0.116, 0.075, 0.17, 0.069)
        rod(steel, V(x, h, z), V(x + s * 0.05, h, z), 0.074)
      }
    }
    if (has('wiring')) {
      const exhaust = b?.parts?.includes('exhaust') ? copper : alloy
      const line = aft
        ? [
            [s * 0.27, h, motor],
            [s * 0.39, 0.23, l],
            [s * 0.54, 0.25, l + 0.29],
            [s * 0.57, 0.236, l + 0.73]
          ]
        : [
            [s * 0.27, h, motor],
            [s * 0.36, 0.221, motor + 0.28],
            [s * 0.29, 0.192, 0.1],
            [s * 0.28, 0.22, l - 0.34],
            [s * 0.54, 0.25, l + 0.29],
            [s * 0.57, 0.236, l + 0.73]
          ]
      pipe(exhaust, line, b?.parts?.includes('exhaust') ? 0.041 : 0.032)
      if (!aft) {
        rod(steel, V(s * 0.305, 0.194, -0.6), V(s * 0.29, 0.194, -0.27), 0.065)
        for (const z of [-0.6, -0.27]) rod(alloy, V(s * 0.305, 0.19, z), V(s * 0.305, 0.19, z + 0.021), 0.072)
      }
      box(steel, s * 0.54, 0.257, l + 0.23, 0.265, 0.141, 0.416)
      pipe(
        0xeb5520,
        [
          [s * 0.36, h + 0.15, axle],
          [s * 0.44, h + 0.155, axle * 0.51],
          [s * 0.42, h + 0.056, 0.35],
          [s * 0.454, h + 0.07, l + 0.18]
        ],
        0.013
      )
    }
  }
  box(0x30343b, 0, h + 0.034, 0, 1.316, 0.047, 2 * l - 1.02)
  for (let i = -4; i <= 4; i++) box(steel, 0.13 * i, h - 0.004, 0, 0.038, 0.032, l)
  if (has('plumbing')) {
    box(alloy, 0, h + 0.125, -l - 0.49, 0.98, 0.42, 0.067)
    for (let i = -9; i <= 9; i++) box(black, 0, h + 0.124 + i * 0.019, -l - 0.53, 0.91, 0.01, 0.016)
    box(black, 0.308, h + 0.066, l - 0.49, 0.52, 0.157, 0.384)
    pipe(
      0x3c91ce,
      [
        [0.4, h, -l - 0.49],
        [0.44, h + 0.2, -l - 0.33],
        [0.347, h + 0.35, motor]
      ],
      0.021
    )
  }
  if (has('axles')) {
    for (const z of spec.drive === 'AWD' ? [l, -l] : [spec.drive === 'FWD' ? -l : l]) {
      rod(steel, V(0, h, z - 0.19), V(0, h, z + 0.15), 0.124, 0.093)
      rod(alloy, V(-w + 0.08, h, z), V(w - 0.08, h, z), 0.035)
      for (const s of [-1, 1]) rod(black, V(s * 0.43, h, z), V(s * 0.54, h, z), 0.07, 0.048)
    }
    if (spec.drive === 'AWD' || (!aft && spec.drive !== 'FWD'))
      rod(alloy, V(0, h - 0.084, -l + 0.45), V(0, h - 0.084, l - 0.08), 0.05)
  }
  if (b?.engine || !b?.base) {
    box(0x484e57, 0, h + 0.06, motor, 0.47, 0.37, 0.66)
    const flat = spec.engine.layout.startsWith('F')
    const v = spec.engine.layout.startsWith('V') || flat
    for (const s of v ? [-1, 1] : [0]) {
      box(
        alloy,
        s * (flat ? 0.292 : 0.18),
        h + (flat ? 0.085 : 0.25),
        motor,
        0.22,
        0.21,
        0.69,
        -s * (flat ? Math.PI / 2 : 0.68)
      )
      box(
        b?.parts?.includes('boost') ? red : 0x282e35,
        s * (flat ? 0.426 : 0.231),
        h + (flat ? 0.085 : 0.317),
        motor,
        0.186,
        0.081,
        0.695,
        -s * (flat ? Math.PI / 2 : 0.68)
      )
      for (let i = 0; i < 6; i++)
        box(
          alloy,
          s * (flat ? 0.426 : 0.231),
          h + (flat ? 0.183 : 0.356),
          motor + i * 0.115 - 0.28,
          0.15,
          0.014,
          0.024,
          -s * (flat ? Math.PI / 2 : 0.68)
        )
    }
    box(black, 0, h + 0.362, motor, 0.233, 0.094, 0.566)
    for (let i = 0; i < 7; i++) box(alloy, 0, h + 0.41, motor - 0.21 + i * 0.07, 0.18, 0.017, 0.021)
    if (spec.induction !== 'na')
      rod(copper, V(-0.37, h + 0.15, motor - 0.23), V(-0.37, h + 0.15, motor - 0.04), 0.102)
  }
  if (b?.gearbox || !b?.base) {
    const z = spec.id === 'gtr' ? l - 0.58 : spec.mount === 'rear' ? motor - 0.825 : motor + 0.29
    rod(alloy, V(0, h, z), V(0, h, z + 0.54), 0.21, 0.092)
    for (let i = 0; i < 8; i++)
      rod(steel, V(0, h, z + i * 0.06), V(0, h, z + i * 0.06 + 0.018), 0.219 - i * 0.013)
  }
  finish()
  return inside
}

export function garageCar(spec, build, { studio = false, full = true } = {}) {
  const car = makeCar({ ...spec, omitBrakes: build?.base && !build.base.includes('stopping') })
  const [body, shadow, ...wheels] = car.children
  const interior = full || build?.base ? structure(spec, build) : null
  if (interior) car.add(interior)
  shadow.visible = !studio
  if (build?.base && !build.base.includes('running')) wheels.forEach(w => (w.visible = false))
  const shell = !!build?.base
  function cutaway(on) {
    body.visible = !on
    if (interior) interior.visible = on || studio || shell
  }
  cutaway(shell)
  return { car, body, shadow, cutaway, interior }
}

export function lift(scene) {
  const steel = new T.MeshStandardMaterial({ color: 0x373c44, roughness: 0.32, metalness: 0.45 })
  const paint = new T.MeshStandardMaterial({ color: 0xd33a14, roughness: 0.29, metalness: 0.35 })
  const deck = new T.Group()
  const bars = []
  scene.add(deck)
  for (const s of [-1, 1]) {
    const pad = new T.Mesh(new RoundedBoxGeometry(0.57, 0.067, 4.25, 1, 0.018), steel)
    pad.position.set(s * 0.786, 0.012, 0)
    deck.add(pad)
    const rail = new T.Mesh(new T.BoxGeometry(0.045, 0.047, 4.21), paint)
    rail.position.set(s * 1.06, 0.008, 0)
    deck.add(rail)
    for (const side of [-1, 1]) {
      const arm = new T.Mesh(new T.BoxGeometry(0.1, 0.092, 2.51), paint)
      arm.position.x = s * (0.775 + side * 0.066)
      scene.add(arm)
      bars.push({ arm, side })
    }
  }
  return y => {
    deck.position.y = y
    for (const { arm, side } of bars) {
      arm.position.y = y / 2
      arm.rotation.x = side * Math.asin(y / 2.51)
    }
  }
}
