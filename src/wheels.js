import { additions, extraField } from './additions.js'
import { hubLift, wheelTurn } from './clearance.js'
// Local X points out of the car. Wheel and tire rotate about X. The caliper
// stays attached to the steering knuckle, even with the body lifted off.
import * as T from 'three'

const TAU = 2 * Math.PI
const ink = 0x0b0c0e,
  graphite = 0x25272c,
  slate = 0x464a51,
  alloy = 0xb0b5bd,
  bright = 0xd8dade
const colors = new Map()
function linear(hex) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
  return colors.get(hex)
}

// Cloned wheels on an axle share geometry. Tag only finishable vertices at
// assembly time, so a respray never touches the rotor, hub or hardware.
const coatings = new WeakMap()
export function colorWheels(wheels, look) {
  for (const { pivot, wheel } of wheels) {
    for (const part of pivot.children) {
      const coating = coatings.get(part.geometry)
      if (!coating) continue
      const value = part === wheel ? look?.rim : look?.caliper
      const next = typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : null
      if (coating.current === next) continue
      const color = next && new T.Color(next)
      const attribute = part.geometry.attributes.color
      for (const { factory, shade, vertices } of coating.zones) {
        const c = color ? color.clone().multiplyScalar(shade) : factory
        for (const index of vertices) attribute.setXYZ(index, c.r, c.g, c.b)
      }
      attribute.needsUpdate = true
      coating.current = next
    }
  }
}

// Indexed surfaces are packed by finish, so each wheel station uses three
// draws. Rings use a duplicate UV edge with continuous surface normals.
function batch() {
  const positions = [],
    colors = [],
    uv = [],
    indices = [],
    seams = [],
    zones = []
  function finish(hex, shade = 1) {
    const zone = { factory: linear(hex), shade, vertices: [] }
    zones.push(zone)
    return zone
  }
  function grid(rows, cols, point, loop = false) {
    for (let i = 0; i <= rows; i++) {
      const start = positions.length / 3
      for (let j = 0; j <= cols; j++) {
        const [x, y, z, color, v = 0] = point(i, j / cols)
        positions.push(x, y, z)
        const tagged = typeof color === 'object'
        if (tagged) color.vertices.push(colors.length / 3)
        const c = tagged ? color.factory : linear(color)
        colors.push(c.r, c.g, c.b)
        uv.push(j / cols, 1 - v)
        const a = start + j,
          b = a + cols + 1
        if (i < rows && j < cols) indices.push(a, b, a + 1, a + 1, b, b + 1)
      }
      if (loop) seams.push([start, start + cols])
    }
  }
  function lathe(profile, n = 56, y = 0, z = 0) {
    grid(
      profile.length - 1,
      n,
      (i, u) => {
        const [x, r, c, t] = profile[i]
        return [x, y + r * Math.cos(u * TAU), z - r * Math.sin(u * TAU), c, t]
      },
      true
    )
  }
  function stud(x, y, z, r, depth, c, n = 8) {
    lathe(
      [
        [x - depth, r, slate],
        [x - 0.001, r, c],
        [x, r * 0.82, c],
        [x, 0, c]
      ],
      n,
      y,
      z
    )
  }
  function mesh(name, params) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    if (zones.length) coatings.set(g, { current: null, zones })
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    const normals = g.attributes.normal
    const a = new T.Vector3(),
      b = new T.Vector3()
    for (const [x, y] of seams) {
      a.fromBufferAttribute(normals, x).add(b.fromBufferAttribute(normals, y)).normalize()
      for (const j of [x, y]) normals.setXYZ(j, a.x, a.y, a.z)
    }
    const model = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...params })
    )
    model.name = name
    return model
  }
  return { mesh, lathe, stud, grid, finish }
}

// A wraparound rubber height and tint map. Draw the transverse sipes on
// the curved tread, with the larger water channels formed in geometry.
function rubberMap(truck, track, summer, diameter) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 512
  const c = canvas.getContext('2d')
  if (!c) return null
  c.fillStyle = '#191a1c'
  c.fillRect(0, 0, 1536, 512)
  const step = truck ? 48 : track ? 64 : 24
  for (let i = -step; i < 1536 + step; i += step) {
    for (const d of [-1, 1]) {
      c.lineWidth = truck ? 8 : track ? 2 : 3
      c.lineJoin = 'round'
      c.strokeStyle = '#08090a'
      c.beginPath()
      c.moveTo(i, 256 + d * (truck ? 170 : 146))
      c.lineTo(i + step * 0.19, 256 + d * 97)
      if (!track) {
        c.lineTo(i + step * 0.58, 256 + d * 80)
        c.lineTo(i + step * 0.48, 256 + d * 56)
        if (!summer) c.lineTo(i + step * 0.84, 256 + d * 19)
      }
      c.stroke()
    }
  }
  for (const y of [415, 420, 472, 489, 496]) {
    c.fillStyle = '#101215'
    c.fillRect(0, y, 1536, 3)
    c.fillStyle = '#38393b'
    c.fillRect(0, y + 3, 1536, 2)
  }
  c.font = 'italic 900 31px Arial,sans-serif'
  c.textAlign = 'center'
  for (const i of [0, 768]) {
    c.fillStyle = '#2b2d2f'
    c.fillText('REVLINE', i + 197, 458, 151)
    c.font = 'bold 23px Arial,sans-serif'
    c.fillText(
      (track ? 'TRACK' : truck ? 'ALL TERRAIN' : summer ? 'SUMMER' : 'SPORT') + '    R' + diameter,
      i + 576,
      456,
      136
    )
    c.font = 'italic 900 31px Arial,sans-serif'
    for (let j = 0; j < 7; j++) {
      c.fillRect(i + 287 + j * 6, 430, 3, 29)
      c.fillRect(i + 385 + j * 6, 430, 3, 29)
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function tire(spec, rim, half, truck, diameter) {
  const r = spec.radius,
    track = spec.upgrades?.tires?.id === 'track'
  const summer = spec.upgrades?.tires?.id === 'tires'
  const shoulder = [
    [-0.92, rim * 0.985, 0],
    [-0.97, rim + 0.005, 0.034],
    [-1, rim + (r - rim) * 0.38, 0.11],
    [-0.995, r - 0.036, 0.154],
    [-0.94, r - 0.013, 0.19],
    [-0.87, r - 0.003, 0.213],
    [-0.79, r, 0.23]
  ]
  const section = shoulder.slice()
  const grooves = track ? [-0.32, 0.32] : truck ? [-0.48, 0, 0.48] : [-0.59, -0.209, 0.209, 0.59]
  for (const x of grooves) {
    const gap = truck ? 0.054 : 0.033
    const dip = track ? 0.003 : truck ? 0.01 : 0.006
    for (const [p, h] of [
      [-1, 0],
      [-0.72, -dip],
      [0.72, -dip],
      [1, 0]
    ]) {
      const y = x + p * gap
      section.push([y, r + h, 0.5 + y * 0.34])
    }
  }
  for (const [x, y, v] of [...shoulder].reverse()) section.push([-x, y, 1 - v])
  const m = batch()
  m.lathe(
    section.map(([x, y, v]) => [x * half, y, typeof document === 'undefined' ? 0x191a1c : 0xffffff, v]),
    64
  )
  const map = rubberMap(truck, track, summer, diameter)
  return m.mesh('Radial tire', { map, bumpMap: map, bumpScale: 0.0035, metalness: 0, roughness: 0.75 })
}

// Diameter, spoke groups, fork offset at the rim, sweep, width near
// the hub, width at the lip, machined face and recessed edge.
function design(id) {
  if (additions[id]?.rim) return [...additions[id].rim]
  switch (id) {
    case 'sxt':
      return [18, 5, 0.154, 0.036, 0.017, 0.012, 0x80858d, 0x25292c]
    case 'rt':
      return [20, 5, 0.06, 0.005, 0.015, 0.016, 0x818792, 0x303338]
    case 'hellcat':
    case 'chargerSrt':
      return [20, 5, 0.232, -0.017, 0.012, 0.012, 0x575962, 0x242428]
    case 'scat':
    case 'charger':
      return [20, 5, 0.16, 0.1, 0.013, 0.012, 0x757984, 0x303238]
    case 'gtr':
      return [20, 7, 0.103, 0.016, 0.011, 0.008, 0x888c91, 0x22252b]
    case 'skyline':
      return [18, 6, 0, 0, 0.021, 0.017, 0x92959b, 0x52535a]
    case 'supra':
      return [19, 5, 0.13, 0.23, 0.013, 0.012, 0xadb0b4, 0x24262b]
    case 'm2':
    case 'm3':
    case 'm4':
      return [19, 7, 0.17, 0.015, 0.01, 0.008, 0x868c94, 0x27292d]
    case 'm5':
      return [20, 5, 0.235, 0.042, 0.013, 0.008, 0x707583, 0x16181b]
    case 'amg':
      return [19, 10, 0.067, 0.08, 0.009, 0.0065, 0xa9afb2, 0x272a30]
    case 'raptor':
      return [17, 6, 0.175, -0.028, 0.016, 0.014, 0x484b52, 0x1d2026]
    case 'trx':
      return [18, 6, 0.139, 0.02, 0.019, 0.016, 0x50525a, 0x222527]
    case 'durango':
      return [20, 5, 0.102, 0.05, 0.019, 0.015, 0x6a7079, 0x34363a]
    case 'mustang':
      return [19, 5, 0.205, 0.055, 0.013, 0.01, 0x686c72, 0x2e2f35]
    case 'viper':
    case 'corvette':
      return [19, 5, 0.15, -0.15, 0.015, 0.012, 0x858993, 0x26292e]
    default:
      return [20, 5, 0.116, 0.064, 0.017, 0.015, 0x949aa2, 0x2f3235]
  }
}
// Group count, base finish, recessed shadow, and face setback at the outer lip.
const rims = {
  five: [5, 0xc4c9d0, 0x495057, 0.004],
  mesh: [12, 0xb18b53, 0x4e3723, 0.013],
  split: [5, 0x888f9c, 0x282d36, 0.004],
  dish: [8, 0x646a72, 0x272932, 0.022],
  rally: [15, 0xeff0e9, 0x666a71, 0.007]
}

function wheelFace(m, name, r, face, polish, shoulder, dark) {
  const [count, , , setback] = rims[name]
  const step = TAU / count
  const chrome = name === 'dish' || name === 'mesh'
  const outer = r - (chrome ? 0.025 : 0.012)
  if (chrome) {
    // Turned aluminum step, return lip and two-piece hardware.
    const seat = face - setback
    m.lathe(
      [
        [face + 0.002, r, bright],
        [face + 0.004, r - 0.004, alloy],
        [face + 0.003, r - 0.008, bright],
        [face - 0.002, r - 0.011, alloy],
        [seat + 0.003, r - 0.016, bright],
        [seat + 0.001, r - 0.019, slate],
        [seat + 0.001, r - 0.027, alloy],
        [seat, r - 0.03, dark],
        [seat - 0.009, r - 0.03, graphite]
      ],
      80
    )
    for (let i = 0; i < 32; i++) {
      const a = ((i + 0.5) * TAU) / 32
      m.stud(seat + 0.004, (r - 0.023) * Math.cos(a), (r - 0.023) * Math.sin(a), 0.0034, 0.006, bright, 6)
    }
  }
  if (name === 'rally') {
    m.lathe(
      [
        [face + 0.001, r - 0.006, polish],
        [face + 0.003, r - 0.016, polish],
        [face + 0.001, r - 0.022, polish],
        [face - 0.008, r - 0.025, shoulder]
      ],
      64
    )
  }

  // Each section follows a radial loft. Axial depths are measured from the
  // lip. The rear fillet turns toward the face, leaving room for the caliper.
  const groove = name === 'five' || name === 'dish'
  const cross = [
    [-0.84, -0.015, dark],
    [-1, -0.008, dark],
    [-0.94, -0.003, shoulder],
    [-0.77, 0, polish],
    [-0.48, 0.0009, polish],
    ...(groove
      ? [
          [-0.34, -0.0024, shoulder],
          [0.34, -0.0024, shoulder]
        ]
      : []),
    [0.48, 0.0009, polish],
    [0.77, 0, polish],
    [0.94, -0.0025, shoulder],
    [1, -0.008, dark],
    [0.84, -0.015, dark],
    [-0.84, -0.015, dark]
  ]
  function spoke(base, sections) {
    m.grid(sections.length - 1, cross.length - 1, (i, v) => {
      const [t, offset, width, depth] = sections[i]
      const [u, h, color] = cross[Math.round(v * (cross.length - 1))]
      const radius = 0.064 + (outer - 0.064) * t,
        angle = base + offset
      const cs = Math.cos(angle),
        sn = Math.sin(angle)
      const x = Math.max(depth + h, radius < 0.083 ? -0.046 : -0.032)
      return [face + x, radius * cs - width * u * sn, radius * sn + width * u * cs, color]
    })
  }
  for (let i = 0; i < count; i++) {
    const a = step * i
    if (name === 'five') {
      spoke(a, [
        [0, 0, 0.031, -0.031],
        [0.14, 0.008, 0.029, -0.019],
        [0.39, 0.026, 0.023, -0.008],
        [0.77, 0.055, 0.023, -0.002],
        [0.93, 0.065, 0.027, -0.002],
        [1, 0.068, 0.034, -setback]
      ])
    } else if (name === 'split') {
      spoke(a, [
        [0, 0, 0.028, -0.031],
        [0.14, 0.004, 0.024, -0.019],
        [0.32, 0.024, 0.018, -0.008],
        [0.43, 0.046, 0.019, -0.005]
      ])
      for (const s of [-1, 1])
        spoke(a, [
          [0.36, 0.033 + s * 0.065, 0.011, -0.007],
          [0.48, 0.057 + s * 0.095, 0.009, -0.004],
          [0.73, 0.102 + s * 0.206, 0.008, -0.001],
          [0.93, 0.13 + s * 0.26, 0.009, -0.001],
          [1, 0.132 + s * 0.27, 0.013, -setback]
        ])
    } else if (name === 'mesh') {
      for (const s of [-1, 1])
        spoke(a, [
          [0, s * 0.03, 0.009, -0.031],
          [0.12, s * 0.13, 0.008, -0.018],
          [0.32, s * 0.25, 0.006, -0.011],
          [0.65, s * 0.38, 0.006, -0.01],
          [0.91, s * 0.47, 0.007, -0.012],
          [1, s * 0.5, 0.01, -setback]
        ])
    } else if (name === 'dish') {
      spoke(a, [
        [0, 0, 0.019, -0.031],
        [0.17, 0, 0.023, -0.02],
        [0.36, 0, 0.021, -0.014],
        [0.69, 0, 0.018, -0.013],
        [0.89, 0, 0.024, -0.018],
        [1, 0, 0.033, -setback]
      ])
    } else {
      spoke(a, [
        [0, 0, 0.011, -0.031],
        [0.15, 0, 0.01, -0.016],
        [0.35, 0, 0.009, -0.005],
        [0.77, 0, 0.008, -0.002],
        [1, 0, 0.012, -setback]
      ])
    }
  }
}
function rimMesh(spec, r, face, rotor, truck, style) {
  const name = spec.fitment?.rim
  const custom = Object.hasOwn(rims, name)
  const [, , fork, sweep, root, tip] = style
  const [count, stockFace, stockEdge] = custom ? rims[name] : [style[1], style[6], style[7]]
  const m = batch()
  const polish = m.finish(stockFace)
  const dark = m.finish(stockEdge, 0.12)
  const shoulder = m.finish(slate, 0.32)
  const back = -face
  const rim = [
    [back + 0.008, r - 0.015, graphite],
    [back - 0.002, r - 0.012, slate],
    [back - 0.002, r, slate],
    [back + 0.005, r + 0.003, slate],
    [face - 0.004, r + 0.003, slate],
    [face, r + 0.002, polish],
    [face + 0.002, r, alloy],
    [face + 0.002, r - 0.005, dark],
    [face, r - 0.011, polish],
    [face - 0.003, r - 0.013, dark],
    [face - 0.017, r - 0.016, graphite],
    [face - 0.039, r - 0.018, ink],
    [back + 0.008, r - 0.015, graphite]
  ]
  m.lathe(rim, 64)
  if (truck && !custom) {
    m.lathe([
      [face, r - 0.015, graphite],
      [face + 0.005, r - 0.01, slate],
      [face + 0.005, r - 0.027, dark],
      [face + 0.001, r - 0.032, graphite]
    ])
    for (let i = 0; i < 20; i++) {
      const a = (TAU * i) / 20
      m.stud(face + 0.009, (r - 0.018) * Math.cos(a), (r - 0.018) * Math.sin(a), 0.005, 0.005, alloy, 6)
    }
  }
  // Recessed drilled rotor and a two-piece hat, inside the barrel.
  const disc = face - 0.084
  if (!spec.omitBrakes) {
    m.lathe(
      [
        [disc - 0.021, 0, ink],
        [disc - 0.021, rotor - 0.001, graphite],
        [disc - 0.016, rotor, slate],
        [disc - 0.014, rotor - 0.003, ink],
        [disc - 0.006, rotor - 0.003, ink],
        [disc - 0.005, rotor, slate],
        [disc, rotor, 0x595b5d],
        [disc + 0.001, rotor - 0.004, 0x55565a],
        [disc + 0.001, rotor - 0.012, 0x4c4d4f],
        [disc + 0.001, rotor - 0.013, 0x393839],
        [disc + 0.001, rotor - 0.014, 0x55565a],
        [disc + 0.001, 0.117, 0x55565a],
        [disc + 0.001, 0.116, 0x383839],
        [disc + 0.001, 0.115, 0x55565a],
        [disc + 0.001, 0.109, 0x454448],
        [disc, 0.099, graphite],
        [disc + 0.014, 0.085, 0x4a4b50],
        [disc + 0.016, 0.081, slate],
        [disc + 0.016, 0, graphite]
      ],
      48
    )
    for (let i = 0; i < 14; i++) {
      for (let q = 0; q < 3; q++) {
        const a = (TAU * i) / 14 + q * 0.058,
          offset = 0.111 + (rotor - 0.125) * (0.2 + 0.4 * q)
        m.lathe(
          [
            [disc + 0.0016, 0.003, ink],
            [disc + 0.0016, 0, ink]
          ],
          6,
          Math.cos(a) * offset,
          Math.sin(a) * offset
        )
      }
    }
  }
  const cap = face - 0.03
  // A small three-stroke centre cap echoes the garage sign.
  for (const i of [-1, 0, 1]) {
    m.grid(1, 1, (j, u) => [
      cap + 0.0067,
      0.011 * (2 * j - 1),
      i * 0.009 - 0.0045 * (2 * j - 1) + 0.0024 * (2 * u - 1),
      i === 1 ? 0xe05231 : alloy
    ])
  }
  // Valve stem and cap in the gap behind the front lip.
  const valve = TAU / (count * 2)
  m.stud(face - 0.002, (r - 0.025) * Math.cos(valve), (r - 0.025) * Math.sin(valve), 0.0045, 0.023, ink, 8)
  m.stud(face, (r - 0.025) * Math.cos(valve), (r - 0.025) * Math.sin(valve), 0.0038, 0.003, slate, 8)
  m.lathe(
    [
      [disc + 0.014, 0.072, graphite],
      [cap - 0.005, 0.079, stockEdge],
      [cap, 0.074, stockFace],
      [cap, 0.059, stockEdge],
      [cap, 0.043, stockEdge],
      [cap + 0.002, 0.032, alloy],
      [cap + 0.004, 0.03, slate],
      [cap + 0.004, 0.028, ink],
      [cap + 0.006, 0.024, graphite],
      [cap + 0.006, 0, ink]
    ],
    36
  )
  const lugs = truck ? 6 : 5
  for (let i = 0; i < lugs; i++) {
    const a = (TAU * (i + 0.5)) / lugs,
      y = 0.051 * Math.cos(a),
      z = 0.051 * Math.sin(a)
    m.stud(cap + 0.001, y, z, 0.013, 0.003, ink, 10)
    m.stud(cap + 0.007, y, z, 0.008, 0.008, 0x999ca1, 6)
  }
  if (custom) {
    wheelFace(m, name, r, face, polish, shoulder, dark)
    return m.mesh(name + ' wheel and vented disc', {
      metalness: name === 'rally' ? 0.4 : 0.71,
      roughness: 0.254
    })
  }
  // Loft each tapered spoke from separately shaded flank, shoulder, face
  // and rear sections, giving reflections a curved surface to trace.
  for (let i = 0; i < count; i++)
    for (const d of fork ? [-1, 1] : [1]) {
      const profile = [
        [0.061, -0.034, root, 0.0],
        [0.083, -0.029, root, 0.095],
        [0.112, -0.017, root * 0.83, 0.23],
        [r * 0.69, -0.006, tip, 0.51],
        [r * 0.86, -0.001, tip * 0.93, 0.8],
        [r - 0.012, -0.005, tip * 1.5, 1]
      ]
      const edgeColor = spec.id === 'supra' && d === -1 ? shoulder : polish
      const cross = [
        [-0.9, -0.026, graphite],
        [-1, -0.009, dark],
        [-0.82, -0.002, shoulder],
        [-0.72, 0, edgeColor],
        [0.25, 0.001, edgeColor],
        [0.72, 0, edgeColor],
        [1, -0.003, dark],
        [1, -0.023, graphite],
        [-0.9, -0.026, graphite]
      ]
      m.grid(profile.length - 1, cross.length - 1, (j, v) => {
        const [l, x, w, t] = profile[j]
        const [z, y, c] = cross[Math.round(v * (cross.length - 1))]
        const a = (TAU * i) / count + sweep * t + d * fork * (0.22 + 0.78 * t)
        const u = z * w
        return [face + x + y, l * Math.cos(a) - u * Math.sin(a), l * Math.sin(a) + u * Math.cos(a), c]
      })
    }
  return m.mesh('Forged wheel and vented disc', { metalness: 0.72, roughness: 0.295 })
}

function caliper(spec, face, r) {
  const m = batch()
  const red = spec.brake > 1 || !['sxt', 'rt', 'charger', 'raptor', 'trx', 'skyline'].includes(spec.id)
  const paint = m.finish(red ? 0xc31d10 : 0x35383c)
  // Curved casting straddles the two sides of the rotor.
  const profile = [
    [-0.1, 0.63, graphite],
    [-0.106, 0.69, paint],
    [-0.106, 1.03, paint],
    [-0.095, 1.06, paint],
    [-0.06, 1.06, paint],
    [-0.056, 1.01, paint],
    [-0.051, 0.95, paint],
    [-0.051, 0.7, paint],
    [-0.057, 0.62, paint],
    [-0.1, 0.63, ink]
  ]
  m.grid(profile.length - 1, 12, (i, t) => {
    const [x, d, c] = profile[i],
      a = (t - 0.5) * 1.07,
      edge = Math.abs(t - 0.5) ** 6 * 64
    return [
      face + x - 0.008 * edge * (i > 4 ? 1 : -1),
      r * (d + (0.85 - d) * edge * 0.31) * Math.sin(a),
      r * (d + (0.85 - d) * edge * 0.31) * Math.cos(a),
      c
    ]
  })
  // Piston bosses, retaining bridge and recessed guide fasteners.
  for (const p of [-1, 1]) {
    m.lathe(
      [
        [face - 0.053, 0.026, graphite],
        [face - 0.045, 0.025, paint],
        [face - 0.04, 0.023, paint],
        [face - 0.04, 0.017, paint],
        [face - 0.042, 0.015, paint],
        [face - 0.042, 0, paint]
      ],
      14,
      p * 0.039,
      r * 0.795
    )
    m.stud(face - 0.049, p * 0.056, r * 0.9, 0.006, 0.01, ink, 8)
    m.stud(face - 0.048, p * 0.056, r * 0.9, 0.004, 0.003, alloy, 6)
  }
  const band = [
    [-0.052, 0.68, graphite],
    [-0.039, 0.7, paint],
    [-0.036, 0.73, paint],
    [-0.036, 0.89, paint],
    [-0.039, 0.925, paint],
    [-0.052, 0.94, graphite]
  ]
  m.grid(band.length - 1, 1, (j, t) => [face + band[j][0], 0.064 * (2 * t - 1), r * band[j][1], band[j][2]])
  for (let i = 0; i < 3; i++)
    m.grid(1, 1, (j, t) => [
      face - 0.035,
      0.017 * (2 * j - 1),
      r * 0.81 + (i - 1) * 0.007 + 0.002 * (2 * t - 1) - j * 0.005,
      alloy
    ])
  return m.mesh('Fixed brake caliper', { metalness: 0.35, roughness: 0.34 })
}

// Visual front/rear fitments in inches and mm. The simulation's loaded
// rolling radius remains independent of the rim and sidewall geometry.
export const fitments = {
  ...extraField('fit'),
  m2: [19, 20, 275, 285],
  m3: [18, 19, 275, 285],
  m4: [19, 20, 275, 285],
  m5: [20, 20, 275, 285],
  amg: [19, 19, 255, 285],
  gtr: [20, 20, 255, 285],
  skyline: [18, 18, 245, 245],
  supra: [19, 19, 255, 275],
  sxt: [18, 18, 235, 235],
  rt: [20, 20, 245, 245],
  scat: [20, 20, 305, 305],
  hellcat: [20, 20, 305, 305],
  charger: [20, 20, 245, 245],
  chargerSrt: [20, 20, 305, 305],
  durango: [20, 20, 295, 295],
  trx: [18, 18, 325, 325],
  raptor: [17, 17, 315, 315],
  mustang: [18, 18, 255, 255],
  camaro: [20, 20, 245, 275],
  corvette: [19, 20, 245, 305],
  viper: [18, 19, 295, 355]
}
export function fittedSizes(spec) {
  const size = fitments[spec.id]
  if (!size) return null
  const { inch, wide } = spec.fitment || {}
  const add = inch === 1 || inch === 2 ? inch : 0
  const width = wide === 'smooth' ? 20 : wide === 'rivet' ? 30 : 0
  return [size[0] + add, size[1] + add, size[2] + width, size[3] + width]
}

// Retain original mounting positions for live adjustments. The car body
// and the bolt-on arches are built around these, never around a moved rim.
const mounts = new WeakMap()
export function poseWheels(group, spec, steer = 0, compression) {
  const stations = mounts.get(group)
  if (!stations) return
  const rack = Math.tan(steer)
  for (let i = 0; i < stations.length; i++) {
    const { pivot, front, baseX, baseZ } = stations[i]
    const alignment = spec.alignment?.[front ? 'front' : 'rear']
    const side = Math.sign(baseX)
    const camber = ((alignment?.camber || 0) * Math.PI) / 180
    const offset = (side * (alignment?.offset || 0)) / 1000
    const turn = wheelTurn(front ? rack : 0, spec.wheelbase, baseX - offset, alignment?.toe)
    const lift = hubLift(spec.radius * 1000, pivot.userData.widthMM * 0.5, camber)
    // Yaw about the knuckle after camber. The wheel spins independently
    // under this pivot. The brake caliper follows camber and steering only.
    pivot.rotation.set(0, -turn || 0, -side * camber || 0, 'YXZ')
    pivot.position.set(
      baseX - offset * Math.cos(turn),
      spec.radius + (lift + (compression?.[i] || 0)) / 1000,
      baseZ - offset * Math.sin(turn)
    )
  }
}

export function suspension(spec, group, width, wide, truck, fitBodyFirst = false) {
  const r = spec.radius,
    wheels = []
  const size = fittedSizes(spec)
  const stock = fitments[spec.id]
  const trackOut = spec.trackOut || 0
  const track = { durango: [1.637, 1.645], trx: [1.8923, 1.88214], raptor: [1.88, 1.869] }[spec.id]
  const pairs = new Map()
  for (const axle of [-1, 1]) {
    const i = axle > 0 ? 1 : 0
    const style = design(spec.id)
    if (size) style[0] = size[i]
    const half = size ? size[i + 2] / 2000 : truck ? 0.165 : wide ? 0.154 : 0.135
    const baseHalf = stock ? stock[i + 2] / 2000 : half
    const key = style[0] + '-' + half
    if (!pairs.has(key)) {
      const rim = style[0] * 0.0127 + 0.008
      const face = half * 0.936
      // A larger barrel exposes the same brake assembly through shorter tire sidewalls.
      const stockRim = stock ? stock[i] * 0.0127 + 0.008 : rim
      const rotor = Math.min(
        stockRim - 0.033,
        (spec.brake > 1 ? 0.85 : spec.id === 'sxt' ? 0.71 : 0.758) * stockRim
      )
      const wheel = rimMesh(spec, rim, face, rotor, truck, style)
      wheel.add(tire(spec, rim, half, truck, style[0]))
      pairs.set(key, { wheel, brake: spec.omitBrakes ? null : caliper(spec, face, rotor) })
    }
    const { wheel, brake } = pairs.get(key)
    for (const side of [-1, 1]) {
      const pivot = new T.Group()
      pivot.position.set(
        side * ((track ? track[i] * 0.5 : width - baseHalf - 0.013) + trackOut),
        r,
        axle * spec.wheelbase * 0.5
      )
      pivot.userData.rimInches = style[0]
      pivot.userData.rimDesign = Object.hasOwn(rims, spec.fitment?.rim) ? spec.fitment.rim : 'stock'
      pivot.userData.widthMM = Math.round(2000 * half)
      const rotating = wheel.clone()
      // Rotate the complete wheel by half a turn on the opposite side
      // to preserve sidewall lettering and the orientation of the hub.
      rotating.scale.set(side, 1, side)
      pivot.add(rotating)
      if (brake) {
        const fixed = brake.clone()
        fixed.scale.set(side, side, 1)
        if (axle > 0) fixed.rotation.x = Math.PI
        pivot.add(fixed)
      }
      group.add(pivot)
      wheels.push({
        pivot,
        wheel: rotating,
        front: axle < 0,
        baseX: pivot.position.x,
        baseZ: pivot.position.z
      })
    }
  }
  mounts.set(group, wheels)
  if (!fitBodyFirst) poseWheels(group, spec)
  return wheels
}
