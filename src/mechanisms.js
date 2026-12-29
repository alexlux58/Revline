import * as T from 'three'
import {
  kit,
  tau,
  pi,
  steel,
  alloy,
  iron,
  black,
  brass,
  orange,
  cyan,
  red,
  green,
  wave,
  point
} from './mechanicalParts.js'
import { instrumentModel } from './instrumentModels.js'
import { instrumentsById } from './instruments.js'
import { engineModel } from './engineModel.js'

function gear(p, k, material, n, r, d) {
  const shape = new T.Shape(),
    step = tau / n,
    h = (1.6 * r) / n
  for (let i = 0; i < n; i++) {
    for (const [fraction, radius] of [
      [-0.47, r - h],
      [-0.29, r + 0.15 * h],
      [-0.17, r + h],
      [0.17, r + h],
      [0.29, r + 0.15 * h],
      [0.47, r - h]
    ]) {
      const a = (i + fraction) * step
      shape[i === 0 && fraction === -0.47 ? 'moveTo' : 'lineTo'](Math.cos(a) * radius, Math.sin(a) * radius)
    }
  }
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelSegments: 1,
    bevelThickness: 0.008,
    bevelSize: 0.003
  }).translate(0, 0, -d / 2)
  k.mesh(p, g, material)
  for (const s of [-1, 1]) k.ring(p, iron, 0, 0, s * (d / 2 + 0.007), r * 0.72, 0.018)
  k.cyl(p, alloy, 0, 0, 0, 0.154, d + 0.08)
}

function gearbox(spec) {
  const k = kit(),
    { part, box, group, cyl, ring, move, mat } = k
  const gears = spec.ratios || spec.gearbox?.ratios || [3.4, 2.1, 1.5, 1, 0.76]
  const span = gears.length * 0.55 + 0.82
  const collar = part(group, 0, -0.91, 0)
  cyl(collar, orange, 0, 0, 0, 0.287, 0.12, 'x')
  ring(collar, black, 0, 0, 0, 0.274, 0.024, 'x')
  // The selector fork runs between adjacent pairs. The rail sits outside
  // the addendum circles, behind the gear stack.
  box(collar, brass, 0, 0, -0.884, 0.061, 0.106, 1.413)
  cyl(collar, brass, 0, 0, -1.588, 0.103, 0.186, 'x')
  for (const s of [-1, 1]) {
    cyl(group, steel, 0, 0.91 * s, 0, 0.123, span + 0.53, 'x')
    for (const side of [-1, 1]) {
      const x = (side * span) / 2
      cyl(group, iron, x, s * 0.91, 0, 0.294, 0.168, 'x')
      ring(group, alloy, x + side * 0.09, s * 0.91, 0, 0.21, 0.054, 'x')
      box(group, iron, x, 0, 0, 0.127, 1.79, 0.227)
      cyl(group, side < 0 ? cyan : orange, x + side * 0.19, s * 0.91, 0, 0.133, 0.119, 'x')
    }
  }
  cyl(group, alloy, 0, -0.91, -1.588, 0.049, span, 'x')
  const pairs = gears.map((r, i) => {
    const a = Math.round(64 / (1 + r)),
      b = 64 - a
    const x = (i - (gears.length - 1) / 2) * 0.55
    const materials = [mat(steel).clone(), mat(iron).clone()]
    for (const [j, teeth] of [a, b].entries()) {
      const base = part(group, x, j ? -0.91 : 0.91, 0)
      base.rotation.y = pi / 2
      const wheel = part(base)
      wheel.name = (j ? 'Driven ' : 'Drive ') + (i + 1)
      wheel.userData.teeth = teeth
      gear(wheel, k, materials[j], teeth, (1.82 * teeth) / 64, 0.292)
      move(
        wheel,
        u => (wheel.rotation.z = j ? pi / 2 + pi / b - (tau * 3 * u * a) / b : -pi / 2 + tau * 3 * u)
      )
    }
    return { x, materials, ratio: b / a }
  })
  function setGear(number) {
    const choice = Math.max(1, Math.min(pairs.length, Math.round(number) || 1)) - 1
    for (const [i, { materials }] of pairs.entries()) {
      for (const [j, m] of materials.entries()) {
        m.color.setHex(i === choice ? (j ? orange : cyan) : j ? steel : iron)
        m.emissive.copy(m.color)
        m.emissiveIntensity = i === choice ? 0.32 : 0.045
      }
    }
    collar.position.x = pairs[choice].x + 0.204
    return pairs[choice].ratio
  }
  setGear(1)
  return k.finish({ gearCount: pairs.length, ratios: pairs.map(p => p.ratio), setGear })
}

function brakes() {
  const k = kit(),
    { group, part, cyl, box, move, spin, bolts, ring } = k
  let pressure
  const hub = part(group)
  move(hub, u => (hub.rotation.z = tau * 2 * u + 0.72 * Math.sin(2 * tau * u)))
  cyl(hub, iron, 0, 0, 0, 0.57, 0.54)
  cyl(hub, steel, 0, 0, 0.26, 0.45, 0.12)
  cyl(hub, iron, 0, 0, 0.33, 0.18, 0.045)
  bolts(hub, 0.32, 0.349, 5, 0.063)
  for (const s of [-1, 1]) {
    cyl(hub, steel, 0, 0, s * 0.086, 1.32, 0.077, 'z', 64)
    for (let i = 0; i < 6; i++) ring(hub, i % 2 ? alloy : iron, 0, 0, s * 0.124, 0.66 + i * 0.124, 0.004)
    const pad = part(group, 1, 0, 0)
    box(pad, brass, 0, 0, 0, 0.429, 0.91, 0.077, 0.034)
    box(pad, iron, 0, 0, s * 0.053, 0.45, 0.947, 0.057)
    for (const y of [-0.227, 0.227]) cyl(pad, steel, 0, y, s * 0.152, 0.168, 0.168)
    // At rest there is a small pad gap. In the pressure experiment the
    // pad takes up that gap, then extra pressure changes force, not travel.
    const arrow = part(group)
    arrow.name = 'Clamping force ' + s
    arrow.rotation.x = (s * pi) / 2
    cyl(arrow, cyan, 0, 0.17, 0, 0.041, 0.28, 'y')
    k.mesh(arrow, new T.ConeGeometry(0.093, 0.14, 20).rotateX(pi), cyan)
    move(pad, (u, e) => {
      const stroke = pressure == null ? wave(u * 2) : Number(pressure > 0)
      pad.position.z = s * (0.242 - 0.078 * stroke + e * 0.6)
      arrow.position.set(1, 0, s * (0.69 + e * 0.6))
      arrow.visible = pressure > 0
      arrow.scale.y = pressure > 0 ? pressure * 0.23 : 0.01
    })
  }
  for (let i = 0; i < 32; i++) {
    const p = part(hub)
    p.userData.fixed = true
    p.rotation.z = (tau * i) / 32
    box(p, iron, 0.968, 0, 0, 0.657, 0.034, 0.104, 0)
    for (const r of [0.78, 1.067, 1.21]) cyl(p, black, r, 0.12 * (r - 0.9), 0.126, 0.021, 0.012, 'z', 8)
  }
  box(group, red, 1.416, 0, 0, 0.32, 1.24, 0.92, 0.084)
  for (const y of [-0.501, 0.501]) box(group, red, 1.126, y, 0.405, 0.796, 0.26, 0.175, 0.059)
  for (const y of [-0.229, 0.229]) {
    cyl(group, red, 1.055, y, 0.463, 0.202, 0.146)
    cyl(group, 0x982315, 1.055, y, 0.537, 0.145, 0.017)
    cyl(group, brass, 1.055, y, 0.552, 0.07, 0.03, 'z', 6)
    box(group, red, 1.361, y, 0.453, 0.336, 0.219, 0.173, 0.043)
  }
  for (const y of [-0.51, 0.51]) cyl(group, alloy, 1.376, y, 0.503, 0.041, 0.052, 'z', 6)
  k.tube(group, black, 0.044, [
    [1.49, 0.51, -0.32],
    [1.63, 0.96, -0.44],
    [1.15, 1.31, -0.63]
  ])
  return k.finish({
    explode: true,
    setPressure: mpa => {
      pressure = mpa == null ? undefined : T.MathUtils.clamp(mpa, 0, 10)
    }
  })
}

function suspension() {
  const k = kit(),
    { group, part, cyl, ring, box, move } = k
  for (const s of [-1, 1]) {
    box(group, iron, s * 0.49, 1.58, 0, 0.183, 0.13, 0.52, 0.047)
    cyl(group, alloy, s * 0.49, 1.69, 0, 0.062, 0.128, 'y', 6)
  }
  cyl(group, steel, 0, 1.52, 0, 0.594, 0.12, 'y')
  cyl(group, black, 0, 1.373, 0, 0.424, 0.176, 'y')
  cyl(group, alloy, 0, 0.722, 0, 0.101, 1.366, 'y')
  const lower = part(group)
  cyl(lower, brass, 0, 0, 0, 0.247, 1.393, 'y')
  cyl(lower, iron, 0, 0.482, 0, 0.503, 0.092, 'y')
  for (let i = 0; i < 9; i++) ring(lower, steel, 0, 0.284 + i * 0.02, 0, 0.25, 0.009, 'y')
  cyl(lower, iron, 0, -0.76, 0, 0.211, 0.412)
  cyl(lower, alloy, 0, -0.76, 0, 0.123, 0.478)
  const coil = part(group)
  coil.name = 'Compression spring'
  k.tube(
    coil,
    orange,
    0.047,
    Array.from({ length: 156 }, (_, i) => [
      0.406 * Math.cos(0.237 * i),
      i / 155,
      0.406 * Math.sin(0.237 * i)
    ]),
    200
  )
  move(lower, u => {
    lower.position.y = -0.89 + wave(2 * u) * 0.55
    coil.position.y = lower.position.y + 0.542
    coil.scale.y = 1.28 - coil.position.y
  })
  return k.finish()
}

function fan(k, p, x, y, z, n, color, turns = 4) {
  const f = k.part(p, x, y, z)
  k.cyl(f, iron, 0, 0, 0, 0.22, 0.25)
  k.bolts(f, 0.126, 0.125, 5, 0.025)
  for (let i = 0; i < n; i++) {
    const blade = k.part(f)
    blade.userData.fixed = true
    blade.rotation.z = (tau * i) / n
    k.box(blade, color, 0.565, 0.057, 0, 0.728, 0.185, 0.048, 0.021).rotation.set(0.614, 0, 0.177)
  }
  k.spin(f, turns)
  return f
}
function cooling() {
  const k = kit(),
    { group, box, ring, cyl, tube, flow, mat } = k
  for (const side of [-1, 1]) {
    box(group, iron, 1.57 * side, 0, -0.3, 0.287, 2.5, 0.449, 0.072)
    box(group, steel, 0, side * 1.19, -0.3, 3.18, 0.105, 0.479)
  }
  for (let j = -10; j <= 10; j++) {
    box(group, steel, 0, j * 0.103, -0.299, 2.971, 0.053, 0.353, 0.006)
    if (j % 5 === 0) {
      const z = -0.117
      flow(
        group,
        [orange, cyan],
        tube(
          group,
          iron,
          0.021,
          [
            [-1.45, j * 0.103, z],
            [1.45, j * 0.103, z]
          ],
          8
        ),
        8,
        3,
        0.026
      )
    }
  }
  for (let i = -27; i <= 27; i++) box(group, alloy, i * 0.05, 0, -0.209, 0.012, 2.28, 0.146, 0)
  cyl(group, black, -1.57, 1.321, -0.31, 0.197, 0.118, 'y')
  ring(group, iron, 0, 0, 0.202, 1.027, 0.068)
  for (const s of [-1, 1]) {
    box(group, iron, s * 1.264, 0, 0.202, 0.514, 0.094, 0.094)
    box(group, iron, s * 1.501, 0, 0.091, 0.113, 0.132, 0.309)
    box(group, iron, 0.51 * s, 0, 0.376, 1.02, 0.064, 0.061)
  }
  cyl(group, steel, 0, 0, 0.371, 0.165, 0.192)
  fan(k, group, 0, 0, 0.19, 7, 0x586a7a)
  for (const side of [-1, 1]) {
    const path = tube(group, mat(steel, 0.28), 0.107, [
      [-1.58 * side, 0.89 * side, -0.15],
      [-1.886 * side, 0.944 * side, 0.245],
      [-1.906 * side, 0.819 * side, 0.782],
      [-1.55 * side, 0.651 * side, 0.902]
    ])
    flow(group, side === 1 ? orange : cyan, path, 6, side === 1 ? -4 : 4, 0.064)
  }
  return k.finish()
}

function air(spec, key) {
  const k = kit(),
    { group, box, cyl, ring, tube, flow, mat, part, move } = k
  const out = key === 'exhaust',
    color = out ? orange : cyan
  const layout = (spec.engine?.layout || spec.engine?.name)?.match(/([IV])(\d+)/)
  const n = layout ? Number(layout[2]) / (layout[1] === 'V' ? 2 : 1) : 4
  const glass = mat(steel, 0.32)
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * 0.449
    cyl(group, iron, -1.48, 0, z, 0.22, 0.117, 'x')
    const path = tube(group, glass, 0.167, [
      [-1.47, 0, z],
      [-1.147, 0.235, z],
      [-0.822, 0.683, z],
      [-0.36, 0.712, z * 0.67],
      [0.101, 0.272, z * 0.199]
    ])
    flow(group, color, path, 5, out ? 3 : -3, 0.042)
  }
  cyl(group, iron, 0.078, 0.268, 0, 0.319, 0.59, 'x')
  const path = tube(group, glass, 0.237, [
    [0.329, 0.268, 0],
    [0.701, 0.244, 0],
    [0.97, 0.005, 0],
    [1.4, -0.286, 0],
    [2.447, -0.286, 0]
  ])
  flow(group, color, path, 9, out ? 4 : -4, 0.076)
  if (out) {
    cyl(group, glass, 1.65, -0.28, 0, 0.466, 1.21, 'x')
    for (const x of [1.064, 1.729, 2.258]) ring(group, alloy, x, -0.28, 0, 0.46, 0.027, 'x')
    for (let i = 0; i < 9; i++) ring(group, iron, 1.23 + i * 0.103, -0.28, 0, 0.239, 0.015, 'x')
    cyl(group, steel, 2.542, -0.28, 0, 0.26, 0.387, 'x')
    cyl(group, black, 2.744, -0.28, 0, 0.212, 0.046, 'x')
  } else {
    const valve = part(group, 1.399, -0.284, 0)
    cyl(valve, brass, 0, 0, 0, 0.229, 0.022, 'x')
    cyl(valve, iron, 0, 0, 0, 0.027, 0.647, 'y')
    move(valve, u => (valve.rotation.y = 0.09 + wave(u) * 1.413))
    ring(group, steel, 1.295, -0.276, 0, 0.258, 0.022, 'x')
    for (let i = 0; i < 22; i++)
      cyl(group, i % 2 ? red : 0x7d211b, 1.85 + i * 0.033, -0.286, 0, 0.295 + 0.007 * i, 0.033, 'x')
    cyl(group, black, 2.601, -0.286, 0, 0.467, 0.103, 'x')
    ring(group, iron, 1.835, -0.286, 0, 0.28, 0.044, 'x')
  }
  return k.finish()
}

function boost(spec) {
  const k = kit(),
    { group, cyl, ring, box, part, spin, tube, mat, flow } = k
  if (spec.induction === 'supercharged') {
    for (const s of [-1, 1]) {
      const rotor = part(group, 0.49 * s, 0, 0)
      spin(rotor, 2 * s)
      cyl(rotor, steel, 0, 0, 0, 0.175, 2.81)
      for (let i = 0; i < 3; i++) {
        const phase = (tau * i) / 3 + (s > 0 ? pi / 3 : 0)
        const pts = Array.from({ length: 28 }, (_, j) => {
          const f = j / 27,
            a = phase + s * (f - 0.5) * 1.53
          return [0.38 * Math.sin(a), 0.38 * Math.cos(a), f * 2.29 - 1.145]
        })
        tube(rotor, s < 0 ? cyan : steel, 0.17, pts)
      }
      cyl(group, mat(alloy, 0.16), s * 0.49, 0, 0, 0.599, 2.392)
      ring(group, iron, s * 0.49, 0, 1.241, 0.54, 0.044)
      gear(part(rotor, 0, 0, 1.245), k, brass, 21, 0.49, 0.171)
    }
    for (const y of [-1, 1]) box(group, iron, 0, y * 0.668, 0, 1.91, 0.102, 2.222)
    return k.finish({ kind: 'supercharged' })
  }
  cyl(group, brass, 0, 0, 0, 0.164, 2.15)
  for (const s of [-1, 1]) {
    const color = s > 0 ? cyan : orange
    const volute = Array.from({ length: 30 }, (_, i) => point(i, 32, 1.041, s * 0.911))
    volute.push([1.024, -0.359, s * 0.911], [1.029, -1.52, s * 0.911])
    const p = tube(group, mat(color, 0.41), 0.218, volute, 64)
    flow(group, color, p, 15, 3 * s, 0.066)
    ring(group, steel, 1.029, -1.49, s * 0.911, 0.235, 0.044, 'y')
    ring(group, iron, 0, 0, s * 0.91, 0.89, 0.063)
    fan(k, group, 0, 0, s * 0.913, 12, s > 0 ? alloy : brass, 5)
  }
  return k.finish({ kind: 'turbo' })
}
function wheelModel(k, parent, x, r, width, track = false) {
  const { part, cyl, box, ring, bolts } = k,
    w = part(parent, x, 0, 0)
  // Revolve a tire section with squared shoulders and drainage channels.
  const section = [
    [0.656, 0.33],
    [0.69, 0.441],
    [0.794, 0.5],
    [0.911, 0.493],
    [0.981, 0.426],
    [0.995, 0.343],
    [0.995, 0.247],
    [0.97, 0.231],
    [0.97, 0.206],
    [0.995, 0.195],
    [0.995, 0.044],
    [0.974, 0.033],
    [0.974, 0]
  ]
  const profile = section.concat(
    section
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [x, -y])
  )
  const tire = new T.LatheGeometry(
    profile.reverse().map(([x, y]) => new T.Vector2(r * x, width * y)),
    64
  ).rotateX(pi / 2)
  k.mesh(w, tire, 0x1c2229)
  for (let i = 0; i < (track ? 0 : 52); i++) {
    const p = part(w)
    p.userData.fixed = true
    p.rotation.z = (tau * i) / 52
    for (const s of [-1, 1])
      box(p, iron, r * 0.985, 0, s * width * 0.214, 0.032 * r, 0.084 * r, width * 0.33, 0.009).rotation.x =
        s * 0.35
  }
  for (const s of [-1, 1]) {
    ring(w, steel, 0, 0, s * width * 0.321, r * 0.656, 0.056 * r)
    ring(w, track ? brass : black, 0, 0, s * width * 0.497, r * 0.832, 0.008 * r)
    ring(w, iron, 0, 0, s * width * 0.49, r * 0.764, r * 0.006)
    ring(w, alloy, 0, 0, s * width * 0.367, r * 0.638, r * 0.019)
  }
  for (let i = 0; i < 5; i++) {
    const p = part(w)
    p.userData.fixed = true
    p.rotation.z = (i * tau) / 5
    box(p, alloy, r * 0.38, 0, 0, 0.562 * r, 0.098 * r, width * 0.59, 0.021)
  }
  cyl(w, iron, 0, 0, 0, r * 0.207, width * 0.8)
  cyl(w, steel, 0, 0, -width * 0.124, r * 0.47, width * 0.087)
  ring(w, iron, 0, 0, -width * 0.078, r * 0.378, r * 0.013)
  bolts(w, r * 0.128, width * 0.422, 5, r * 0.032)
  return w
}
function wheels(spec, drive) {
  const k = kit(),
    { group, part, cyl, ring, spin, box, bolts, move } = k
  if (!drive) {
    const track = spec.upgrades?.tires?.id === 'track'
    const w = wheelModel(k, group, 0, 1.39, track ? 0.96 : 0.836, track)
    spin(w, -1)
    box(group, iron, 0, -1.448, 0, 3.02, 0.083, 1.22)
    cyl(group, brass, 0, 0, 0, 0.175, 0.983)
    return k.finish()
  }
  let difference = 0.33
  const axles = spec.drive === 'AWD' ? [1, -1] : [0]
  for (const z of axles) {
    const carrier = part(group, 0, 0, z * 1.379)
    carrier.rotation.y = pi / 2
    const diff = part(carrier)
    spin(diff, 1)
    gear(diff, k, brass, 36, 0.444, 0.137)
    bolts(diff, 0.25, 0.077)
    cyl(carrier, steel, 0, 0, 0, 0.096, 3.01)
    for (const s of [-1, 1]) {
      const tire = wheelModel(k, carrier, 0, 0.687, 0.386)
      tire.position.z = s * 1.56
      // During a bend the two axle rates differ while their mean tracks
      // the carrier. The bend reverses over this demonstration cycle.
      tire.name = 'Axle ' + z + ' ' + s
      move(tire, u => (tire.rotation.z = tau * u + s * difference * (1 - Math.cos(tau * u))))
      for (let i = 0; i < 5; i++) ring(carrier, black, 0, 0, s * (0.92 + i * 0.054), 0.11 + 0.009 * i, 0.029)
    }
  }
  const shaft = part(group, 0, 0, spec.drive === 'AWD' ? 0 : -1.18)
  cyl(shaft, iron, 0, 0, 0, 0.192, 2.213)
  for (const s of [-1, 1]) {
    cyl(shaft, steel, 0, 0, s * 1.059, 0.253, 0.174)
    bolts(shaft, 0.189, s * 1.16, 6, 0.029)
  }
  box(shaft, orange, 0.193, 0, 0, 0.014, 0.033, 1.896)
  spin(shaft, -3)
  return k.finish({
    setBend: rpm => {
      difference = 1 - T.MathUtils.clamp(rpm, 250, 500) / 500
    }
  })
}

function wiring() {
  const k = kit(),
    { group, box, cyl, tube, flow, mat } = k
  box(group, iron, -1.122, 0, 0, 1.153, 1.46, 0.433, 0.079)
  box(group, 0x195942, -1.122, 0, 0.23, 1.036, 1.318, 0.081)
  for (let i = 0; i < 8; i++) box(group, steel, -1.685 + i * 0.154, 0.801, 0.023, 0.057, 0.169, 0.314)
  box(group, black, -1.143, 0.153, 0.308, 0.514, 0.547, 0.089)
  for (const s of [-1, 1])
    for (let j = 0; j < 9; j++) {
      box(group, brass, -1.143 + s * 0.294, -0.067 + j * 0.054, 0.317, 0.093, 0.021, 0.024, 0)
    }
  for (const [i, color] of [red, cyan, brass, green].entries()) {
    const y = (i - 1.5) * 0.316
    const path = tube(group, color, 0.038, [
      [-0.616, y, 0.313],
      [-0.121, y * 0.386, 0.283],
      [0.437, y * 0.479, 0.212],
      [0.905, y * 1.31, 0.108]
    ])
    flow(group, color, path, 4, i === 0 ? 2 : -2, 0.057)
    box(group, black, 1.161, y * 1.31, 0.121, 0.464, 0.285, 0.281)
    cyl(group, mat(color, 1, 0.79), 1.286, y * 1.31, 0.32, 0.077, 0.134)
    box(group, steel, 1.456, y * 1.31, 0.121, 0.18, 0.121, 0.127)
    box(group, alloy, -1.466 + i * 0.236, -0.456, 0.344, 0.149, 0.138, 0.115)
  }
  return k.finish()
}

function computer(suite) {
  const k = kit(),
    { group, box, ring, part, move, mat, cyl } = k
  const screen = part(group, 0, 0, -0.421)
  screen.rotation.x = -0.137
  box(screen, iron, 0, 0.904, 0, 2.889, 1.85, 0.121, 0.056)
  box(screen, black, 0, 0.896, 0.064, 2.719, 1.653, 0.025, 0.009)
  for (let i = 0; i < 7; i++) box(screen, iron, 0, 0.278 + 0.172 * i, 0.084, 2.461, 0.007, 0.009, 0)
  if (suite) {
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 6; j++) {
        const p = (i / 11) * (j / 5)
        const color = new T.Color(cyan).lerp(new T.Color(orange), p)
        box(screen, color, -1.142 + 0.204 * i, 0.422 + j * 0.186, 0.095, 0.19, 0.169, 0.013, 0.004)
      }
    const cell = box(screen, mat(alloy, 0.51, 0.8), 0, 0, 0.111, 0.195, 0.178, 0.013)
    move(cell, u =>
      cell.position.set(
        -1.142 + 0.204 * Math.round(11 * wave(u)),
        0.422 + 0.186 * Math.round(5 * wave(u * 2)),
        0.111
      )
    )
  } else {
    for (let i = 0; i < 24; i++) {
      const bar = box(
        screen,
        mat(i > 19 ? orange : cyan, 1, 0.46),
        -1.177 + 0.101 * i,
        0,
        0.101,
        0.067,
        1,
        0.015,
        0.006
      )
      move(bar, u => {
        const h = 0.114 + 0.885 * Math.sin((i * pi) / 28) * (0.36 + 0.64 * wave(u * 2 - i / 36))
        bar.scale.y = h
        bar.position.y = 0.329 + h / 2
      })
    }
  }
  const cursor = box(screen, mat(brass, 1, 0.64), 0, 1.546, 0.11, 0.277, 0.041, 0.013)
  move(cursor, u => (cursor.position.x = 2.147 * wave(u) - 1.073))
  box(group, steel, 0, -0.012, 0.391, 2.906, 0.128, 1.777, 0.045)
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 5; j++)
      box(group, black, (i - 6.5) * 0.189, 0.077, -0.256 + j * 0.177, 0.171, 0.051, 0.153, 0.014)
  box(group, iron, 0, 0.059, 0.89, 0.872, 0.015, 0.497)
  if (suite) {
    for (const side of [-1, 1]) {
      k.tube(group, iron, 0.031, [
        [1.21 * side, 0, 0.524],
        [1.523 * side, 0, 0.721],
        [1.748 * side, 0.061, 0.68],
        [1.748 * side, 0.12, 0.424]
      ])
      box(group, black, 1.77 * side, 0.136, 0.017, 0.39, 0.421, 0.938)
      for (let i = 0; i < 4; i++)
        cyl(
          group,
          i < 3 ? green : orange,
          1.77 * side + 0.078 * (i % 2 ? 1 : -1),
          0.153 + (i < 2 ? 0.084 : -0.084),
          0.46,
          0.042,
          0.11
        )
    }
  }
  return k.finish()
}
function shop(crane) {
  const k = kit(),
    { group, part, box, ring, cyl, move } = k
  const base = crane ? 1.94 : 0.19
  for (const s of [-1, 1]) {
    box(group, red, 0.072, 0.119, 0.42 * s, 3.19, 0.155, 0.171)
    for (const x of [-1.226, 1.36]) {
      cyl(group, black, x, 0, 0.438 * s, 0.171, 0.225)
      cyl(group, steel, x, 0, 0.559 * s, 0.088, 0.041)
    }
  }
  box(group, iron, -0.945, 0.165, 0, 0.213, 0.16, 0.916)
  if (crane) box(group, red, -0.945, 1, 0, 0.21, 2.08, 0.266)
  else box(group, steel, -1.31, 0.976, 0, 0.084, 1.79, 0.099).rotation.z = 0.37
  if (!crane) {
    // Stand beside the moving jack shows the separate mechanical support.
    const stand = part(group, -0.32, 0, -0.888)
    box(stand, iron, 0, -0.12, 0, 0.826, 0.093, 0.54)
    for (const s of [-1, 1]) box(stand, red, s * 0.185, 0.262, 0, 0.133, 0.85, 0.258).rotation.z = 0.33 * s
    box(stand, red, 0, 0.561, 0, 0.331, 0.267, 0.35)
    box(stand, iron, 0, 0.867, 0, 0.179, 0.438, 0.184)
    for (let i = 0; i < 4; i++) box(stand, steel, 0.082, 0.737 + 0.081 * i, 0, 0.094, 0.027, 0.158)
    box(stand, iron, 0, 1.105, 0, 0.49, 0.104, 0.266)
  }
  const boom = part(group, -0.945, base, 0)
  box(boom, red, 0.763, 0, 0, 1.767, 0.239, 0.24)
  box(boom, iron, 1.834, 0, 0, 0.868, 0.15, 0.148)
  cyl(boom, alloy, 0, 0, 0, 0.093, 0.32)
  for (const s of [-1, 1]) {
    box(group, red, -0.944, 0.238, 0.323 * s, 0.641, 0.064, 0.256).rotation.z = 0.12
    cyl(group, alloy, -0.936, base, s * 0.183, 0.066, 0.055, 'z', 6)
  }
  for (let i = 0; i < 4; i++) cyl(boom, black, 1.789 + i * 0.105, 0.01, 0.075, 0.017, 0.013)
  box(boom, black, 0.588, 0, 0.121, 0.756, 0.148, 0.014, 0.005)
  for (let i = 0; i < 5; i++)
    box(boom, brass, 0.293 + i * 0.147, 0, 0.131, 0.061, 0.145, 0.009, 0.001).rotation.z = -0.55
  const lift = part(group)
  if (crane) {
    for (let i = 0; i < 6; i++) ring(lift, steel, 0, -0.076 * i, 0, 0.052, 0.013, i % 2 ? 'z' : 'x')
    k.tube(lift, brass, 0.035, [
      [0, -0.424, 0],
      [0, -0.536, 0],
      [0.12, -0.583, 0],
      [0.182, -0.46, 0]
    ])
  } else cyl(lift, iron, 0, 0.135, 0, 0.263, 0.122, 'y')
  const ram = part(group, -0.675, 0.196, 0)
  const rod = cyl(ram, alloy, 0, 0, 0, 0.048, 1, 'y')
  cyl(ram, iron, 0, crane ? 0.596 : 0.174, 0, 0.079, crane ? 1.23 : 0.364, 'y')
  move(boom, u => {
    const a = crane ? 0.583 - 0.793 * wave(u) : 0.061 + 0.648 * wave(u)
    boom.rotation.z = a
    lift.position.set(-0.945 + 2.173 * Math.cos(a), base + 2.173 * Math.sin(a), 0)
    const dx = 1.061 * Math.cos(a) - 0.27,
      dy = base - 0.196 + 1.061 * Math.sin(a)
    ram.rotation.z = -Math.atan2(dx, dy)
    rod.scale.y = Math.hypot(dx, dy)
    rod.position.y = rod.scale.y / 2
  })
  return k.finish()
}

function nitrous() {
  const k = kit(),
    { group, cyl, ring, box, ball, tube, flow, part } = k
  const bottle = part(group, -1.4, -0.22, 0)
  const blue = 0x136bdf
  cyl(bottle, blue, 0, 0, 0, 0.46, 1.74, 'y')
  for (const sign of [-1, 1]) {
    ball(bottle, blue, 0, sign * 0.87, 0, 0.46).scale.y = 0.52
    cyl(bottle, alloy, 0, sign * 0.64, 0, 0.47, 0.106, 'y')
    ring(bottle, black, 0, sign * 0.64, 0, 0.47, 0.014, 'y')
  }
  cyl(bottle, brass, 0, 1.2, 0, 0.13, 0.34, 'y')
  ring(bottle, red, 0, 1.39, 0, 0.2, 0.036, 'y')
  for (let i = 0; i < 3; i++) box(bottle, red, 0, 1.39, 0, 0.38, 0.04, 0.036).rotation.y = (i * pi) / 3
  cyl(bottle, iron, 0, 1.06, 0.22, 0.16, 0.11, 'z')
  cyl(bottle, alloy, 0, 1.06, 0.28, 0.135, 0.02, 'z')
  box(bottle, red, 0.027, 1.1, 0.3, 0.014, 0.117, 0.01).rotation.z = -0.56
  const intake = part(group, 1.18, -0.76, 0)
  cyl(intake, iron, 0, 0, 0, 0.34, 2.1, 'x')
  for (const x of [-1, -0.72, 0.68, 1]) ring(intake, alloy, x, 0, 0, 0.347, 0.035, 'x')
  cyl(intake, brass, 0, 0.4, 0, 0.094, 0.52, 'y')
  for (const [color, z] of [
    [cyan, 0.14],
    [red, -0.14]
  ]) {
    const x = color === cyan ? -0.28 : 0.64
    cyl(group, iron, x, 0.78, z, 0.16, 0.48, 'y')
    for (const y of [0.55, 0.99]) cyl(group, brass, x, y, z, 0.19, 0.062, 'y')
    const path = tube(group, black, 0.056, [
      [color === cyan ? -1.34 : 1.97, 0.94, z],
      [x, 1.22, z],
      [x, 0.36, z],
      [1.17, 0.16, z],
      [1.18, -0.23, 0]
    ])
    flow(group, color, path, 11, 3, 0.076)
  }
  return k.finish()
}
const factories = {
  nitrous,
  engine: engineModel,
  gearbox,
  brakes,
  suspension,
  cooling,
  intake: spec => air(spec, 'intake'),
  exhaust: spec => air(spec, 'exhaust'),
  boost,
  tires: spec => wheels(spec, false),
  driveline: spec => wheels(spec, true),
  wiring,
  laptop: () => computer(false),
  suite: () => computer(true),
  jack: () => shop(false),
  crane: () => shop(true)
}
export function mechanism(key, spec = {}) {
  if (Object.hasOwn(instrumentsById, key)) return instrumentModel(key, spec)
  if (!Object.hasOwn(factories, key)) throw new RangeError('Unknown mechanism ' + key)
  return factories[key](spec)
}
