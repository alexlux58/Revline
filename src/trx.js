// 2023 Ram 1500 TRX crew cab. Local metres, nose toward -Z.
// The stamped sides, cab, open box and fascias are original lofted surfaces.
// Coordinate references and the standard vs. optional trim choices are in docs/trx-notes.md.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const sides = [-1, 1]
const { abs, cos, sin, PI, exp, max, min, pow } = Math
const { lerp: mix, smoothstep: smooth } = T.MathUtils
const gauss = x => exp(-x * x)
const vec = p => new T.Vector3(...p)
const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
const black = 0x07080a,
  rubber = 0x111216,
  carbon = 0x1e2025,
  graphite = 0x333840,
  silver = 0xabb2bd,
  white = 0xf0f6ff

// Batch by finish. Keep panel vertices in body coordinates for local crash deformation.
function brush() {
  const positions = [],
    normals = [],
    colors = [],
    indices = [],
    tint = new T.Color()
  function add(g, color, pos, rot) {
    if (rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    if (pos) g.translate(...pos)
    const p = g.attributes.position,
      n = g.attributes.normal
    const start = positions.length / 3
    tint.set(color)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      positions.push(x, y, z)
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      colors.push(tint.r, tint.g, tint.b)
    }
    for (let i = 0; i < (g.index?.count || p.count); i++)
      indices.push(start + (g.index ? g.index.getX(i) : i))
    g.dispose()
  }
  function panel(color, rows, cols, sample, normalAt) {
    const g = new T.PlaneGeometry(1, 1, cols, rows)
    const p = g.attributes.position
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) p.setXYZ(i * (cols + 1) + j, ...sample(i / rows, j / cols))
    if (normalAt) {
      const normal = g.attributes.normal
      for (let i = 0; i < p.count; i++) {
        normal.setXYZ(i, ...normalAt(p.getY(i), p.getZ(i)))
      }
    } else g.computeVertexNormals()
    add(g, color)
  }
  function box(c, p, dim, r = 0, rot) {
    add(r ? new RoundedBoxGeometry(...dim, 1, r) : new T.BoxGeometry(...dim), c, p, rot)
  }
  function tube(c, points, r, closed = false, n = 0) {
    const rail = new T.CatmullRomCurve3(points.map(vec), closed)
    add(
      new T.TubeGeometry(rail, n || max(6, Math.ceil(points.length * 1.2)), r, r >= 0.013 ? 7 : 5, closed),
      c
    )
  }
  function build(material, name) {
    const g = new T.BufferGeometry()
    for (const [key, a] of [
      ['position', positions],
      ['normal', normals],
      ['color', colors]
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(a, 3))
    g.setIndex(indices)
    material.vertexColors = true
    material.side = T.DoubleSide
    const mesh = new T.Mesh(g, material)
    mesh.name = 'TRX · ' + name
    return mesh
  }
  return { add, panel, box, tube, build }
}

// Use raised block lettering on both ends. The front face follows the grille curvature.
function letters(b, p, w, h, front) {
  const depth = 0.013
  const outlines = [
    [
      [0, 0],
      [0, 1],
      [0.236, 1],
      [0.276, 0.95],
      [0.307, 0.76],
      [0.307, 0.58],
      [0.277, 0.4],
      [0.324, 0],
      [0.207, 0],
      [0.162, 0.31],
      [0.105, 0.31],
      [0.105, 0]
    ],
    [
      [0.333, 0],
      [0.44, 1],
      [0.56, 1],
      [0.665, 0],
      [0.555, 0],
      [0.536, 0.18],
      [0.455, 0.18],
      [0.437, 0]
    ],
    [
      [0.686, 0],
      [0.686, 1],
      [0.797, 1],
      [0.845, 0.55],
      [0.891, 1],
      [1, 1],
      [1, 0],
      [0.907, 0],
      [0.907, 0.513],
      [0.857, 0.077],
      [0.829, 0.077],
      [0.778, 0.513],
      [0.778, 0]
    ]
  ]
  const holes = [
    [
      [0.105, 0.57],
      [0.105, 0.742],
      [0.197, 0.742],
      [0.209, 0.658],
      [0.197, 0.57]
    ],
    [
      [0.471, 0.42],
      [0.521, 0.42],
      [0.497, 0.71]
    ]
  ]
  const path = points => points.map(([x, y]) => new T.Vector2(w * (x - 0.5), h * (y - 0.5)))
  for (const [i, points] of outlines.entries()) {
    const shape = new T.Shape(path(points))
    if (holes[i]) shape.holes.push(new T.Path(path(holes[i])))
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 2,
      bevelThickness: 0.0025,
      bevelSize: 0.0025
    })
    if (front) geo.rotateY(PI)
    const pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j)
      pos.setZ(j, pos.getZ(j) + (front ? 0.14 : -0.043) * x * x)
    }
    b.add(geo, front ? 0x777e87 : 0x292b30, p)
  }
}

const deck = z => 1.27 + 0.194 * smooth(z, -2.68, -1.14) + 0.068 * smooth(z, -1.1, 1.12)
const nose = x => -2.722 + 0.122 * x * x + 0.102 * abs(x) ** 10
const tail = x => 3.007 - 0.041 * x * x - 0.062 * abs(x) ** 12
const belt = z => 1.377 + 0.101 * smooth(z, -1.21, 1.02)
function sideX(z, y) {
  const dz = abs(z) - 1.843
  const wing = gauss(dz / 0.75)
  const cab = 1 - smooth(abs(z), 1.05, 1.51)
  return (
    0.999 +
    0.068 * wing -
    0.077 * smooth(y, deck(z) - 0.142, deck(z)) -
    0.048 * (1 - smooth(y, 0.44, 0.685)) -
    0.021 * gauss((y - 0.863) / 0.14) * cab +
    0.017 * gauss((y - belt(z) + 0.138) / 0.048) +
    0.01 * gauss((y - 0.722) / 0.031) * cab -
    0.036 * smooth(-z, 2.18, 2.57) -
    0.057 * smooth(z, 2.58, 2.954)
  )
}
function rocker(z) {
  return 0.635 + 0.047 * smooth(abs(z), 1, 1.52) + 0.116 * smooth(abs(z), 2.05, 2.67)
}
function lower(z) {
  return 0.456 + 0.236 * smooth(abs(z), 2.15, 2.72)
}
function sidesAndFlares({ paint, trim, lighting }, spec) {
  const axle = spec.wheelbase / 2
  // Sample the flared arch as an upper superellipse, with a flatter crown over the tire.
  const arch = (a, t, ex = 0) => [
    a + (a < 0 ? 0.534 : 0.558) * t + ex * t,
    0.495 + (a < 0 ? 0.509 : 0.555) * pow(max(0, 1 - pow(abs(t), 3.27)), 0.58) + ex * (1 - t * t)
  ]
  for (const s of sides) {
    const pos = (z, y, d = 0) => [s * (sideX(z, y) + d), y, z]
    // Shared derivatives prevent a reflection seam where the arch meets a door.
    const normalAt = (y, z) => {
      const dy = sideX(z, y + 0.005) - sideX(z, y - 0.005)
      const dz = sideX(z + 0.005, y) - sideX(z - 0.005, y)
      return new T.Vector3(-0.01, s * dy, s * dz).normalize().toArray()
    }
    // Carry the highlight across both arches with a continuous shoulder.
    const shoulder = 1.128
    paint.panel(
      0xffffff,
      159,
      16,
      (u, v) => {
        const z = mix(-2.536, 2.824, u)
        return pos(z, mix(shoulder, deck(z), v))
      },
      normalAt
    )
    for (const a of [-axle, axle]) {
      const [za] = arch(a, -1),
        [zb] = arch(a, 1)
      paint.panel(
        0xffffff,
        52,
        8,
        (u, v) => {
          const [z, y] = arch(a, 2 * u - 1)
          return pos(z, mix(y, shoulder, v))
        },
        normalAt
      )
      const lip = (u, v) => {
        const [z, y] = arch(a, 2 * u - 1, 0.132 * v)
        return [
          s * (mix(1.117, sideX(z, y) + 0.001, smooth(v, 0.47, 1)) - 0.011 * (1 - smooth(v, 0, 0.17))),
          y,
          z
        ]
      }
      trim.panel(0x25282d, 58, 9, lip)
      trim.panel(black, 54, 1, (u, v) => {
        const p = lip(u, 0)
        p[0] *= 1 - 0.41 * v
        return p
      })
      trim.tube(
        rubber,
        line(52, u => lip(u, 0.96)),
        0.006
      )
      trim.tube(
        0x3f4347,
        line(52, u => lip(u, 0.46)),
        0.004
      )
      trim.panel(black, 38, 1, (u, v) => {
        const [z, y] = arch(a, 2 * u - 1)
        return [s * 0.737, mix(y, 0.432, v), z]
      })
      for (const d of sides) {
        trim.box(carbon, [s * 1.033, 0.493, (d < 0 ? za : zb) + d * 0.061], [0.151, 0.071, 0.123], 0.015)
      }
      const marker = lip(a < 0 ? 0.02 : 0.975, 0.55)
      trim.box(black, marker, [0.014, 0.046, 0.088], 0.007)
      lighting.box(
        a < 0 ? 0xff7e16 : 0xff2807,
        [marker[0] + s * 0.009, marker[1], marker[2]],
        [0.005, 0.018, 0.062],
        0.002
      )
    }
    for (const [za, zb] of [
      [-2.536, -axle - 0.534],
      [-axle + 0.534, axle - 0.558],
      [axle + 0.558, 2.824]
    ]) {
      const side = (u, v) => {
        const z = mix(za, zb, u)
        return pos(z, mix(rocker(z), shoulder, v))
      }
      paint.panel(0xffffff, Math.ceil(26 * (zb - za)), 19, side, normalAt)
      trim.panel(carbon, Math.ceil(20 * (zb - za)), 7, (u, v) => {
        const z = mix(za, zb, u)
        return pos(z, mix(lower(z), rocker(z), v), 0.007)
      })
      trim.tube(
        black,
        line(28, u => side(u, 0)),
        0.006
      )
    }
    // Rock rails and double-walled steps.
    trim.box(rubber, [s * 0.938, 0.491, -0.012], [0.123, 0.102, 2.55], 0.02)
    trim.box(black, [s * 1.013, 0.437, -0.022], [0.135, 0.051, 2.38], 0.023)
    trim.tube(
      0x303238,
      [
        [s * 0.917, 0.401, -1.191],
        [s * 1.027, 0.401, -1.138],
        [s * 1.054, 0.401, -1.045],
        [s * 1.054, 0.401, 1.041],
        [s * 1.028, 0.401, 1.121],
        [s * 0.921, 0.401, 1.159]
      ],
      0.027
    )
    for (let j = 0; j < 4; j++) trim.box(black, [s * 0.932, 0.407, -0.994 + j * 0.65], [0.256, 0.05, 0.061])
    // Crew cab door seams, rear bed gap, handle pockets and extractor outlet.
    for (const [z, w] of [
      [-1.265, 0.005],
      [0.014, 0.0045],
      [1.012, 0.0045],
      [1.181, 0.012]
    ]) {
      trim.tube(
        black,
        line(24, t => {
          const y = mix(0.473, deck(z), t)
          return pos(z + (z < 0 ? 0.059 * (t - 0.21) ** 2 : 0.017 * (t - 0.73) ** 2), y, 0.006)
        }),
        w
      )
    }
    for (const z of [-0.208, 0.797]) {
      const y = belt(z) - 0.152
      const [x] = pos(z, y)
      trim.add(new T.SphereGeometry(1, 20, 10).scale(0.018, 0.044, 0.16), 0x260f12, [x, y, z])
      paint.box(0xffffff, [x + s * 0.035, y, z], [0.049, 0.044, 0.236], 0.016)
      for (const end of sides)
        paint.box(0xffffff, [x + s * 0.018, y, z + end * 0.106], [0.059, 0.054, 0.052], 0.017)
      trim.box(black, [x + s * 0.06, y, z + s * 0.07], [0.006, 0.012, 0.024])
    }
    const duct = (u, v) =>
      pos(-1.261 - (0.104 - 0.079 * v) * u - 0.016 * sin(PI * v), 1.159 - 0.316 * v, 0.01)
    trim.panel(black, 9, 16, duct)
    trim.tube(
      0x25272b,
      [duct(0, 0), duct(1, 0.02), duct(0.96, 0.28), duct(1, 0.67), duct(0.86, 0.96), duct(0, 1)],
      0.008
    )
    for (const v of [0.19, 0.4, 0.6, 0.8])
      trim.tube(graphite, [duct(0.04, v), duct(0.51, v), duct(0.95, v)], 0.006)
    // Rear-fender fuel door, trim and side marker.
    if (s < 0) {
      trim.tube(
        0x151519,
        line(39, i => {
          const angle = (i * 2 * PI * 39) / 40
          return pos(1.414 + 0.101 * cos(angle), 1.276 + 0.092 * sin(angle), 0.003)
        }),
        0.003,
        true
      )
    }
    // Real box with ribbed bed liner, cutouts and two arches inside.
    trim.box(0x1c1d21, [s * 0.848, 1.245, 2.038], [0.046, 0.545, 1.702], 0.015)
    trim.box(0x232529, [s * 0.761, 1.054, 1.843], [0.237, 0.207, 0.756], 0.077)
    trim.box(0x1e2023, [s * 0.902, 1.539, 2.077], [0.156, 0.029, 1.757], 0.011)
    paint.panel(0xffffff, 18, 7, (u, v) => {
      const z = 1.181 + 1.643 * u
      return [s * mix(sideX(z, deck(z)), 0.835, v), deck(z) + 0.005 * sin(PI * v), z]
    })
  }
  trim.box(0x131418, [0, 1.242, 2.865], [1.715, 0.587, 0.077], 0.019)
  trim.box(black, [0, 1.217, 1.207], [1.74, 0.53, 0.054], 0.021)
  trim.box(rubber, [0, 0.946, 2.08], [1.725, 0.067, 1.742], 0.021)
  for (let j = -12; j <= 12; j++) trim.box(0x25272c, [0.066 * j, 0.988, 2.086], [0.039, 0.017, 1.673])
  // Dark undertray, boxed rails, axle and differential.
  trim.box(black, [0, 0.654, -0.731], [1.53, 0.354, 3.901], 0.05)
  trim.box(black, [0, 0.825, 2.067], [1.622, 0.22, 1.719], 0.036)
  for (const s of sides) trim.box(0x222326, [s * 0.481, 0.47, 0.055], [0.109, 0.176, 5.014], 0.018)
  trim.add(new T.CylinderGeometry(0.066, 0.066, 1.82, 16).rotateZ(PI / 2), carbon, [0, 0.424, axle])
  trim.add(new T.SphereGeometry(0.137, 22, 14).scale(1.44, 1, 1), graphite, [0, 0.429, axle])
  trim.add(new T.CylinderGeometry(0.412, 0.407, 0.21, 42), rubber, [0, 0.588, 2.56])
}

function cabin({ paint, trim, metal, glass, brake }) {
  // Blend the cab’s transverse crown into the curved A and C pillars.
  const crown = (u, z) =>
    2.047 - 0.043 * u ** 4 - 0.019 * gauss((z + 0.506) / 0.218) - 0.009 * gauss((z - 1.023) / 0.173)
  const front = (u, v) => mix(-1.413 + 0.171 * u * u, -0.516 + 0.029 * u * u, v) - 0.081 * sin(PI * v)
  const back = (u, v) => mix(1.141 - 0.036 * u * u, 1.045 - 0.026 * u * u, v) + 0.014 * sin(PI * v)
  const width = (v, z) => mix(sideX(z, deck(z)), 0.714, v) - 0.016 * v * v + 0.017 * sin(PI * v)
  const side = (s, u, v, d = 0) => {
    const z = mix(front(1, v), back(1, v), u)
    return [s * (width(v, z) + d), mix(deck(z), crown(1, z), v), z]
  }
  const end = (at, u, v, d = 0) => {
    const z = at(u, v)
    const edgez = at(1, v)
    const rise = at === front ? 0.026 : 0.009
    return [
      u * width(v, edgez),
      mix(deck(edgez) + rise * (1 - u * u), crown(u, z), v),
      z + (at === front ? -d : d)
    ]
  }
  const endPanels = (at, lo, hi, opening) => {
    for (const sign of sides) {
      paint.panel(0xffffff, 8, 23, (u, v) => end(at, sign * mix(opening, 1, u), v))
      trim.tube(
        black,
        line(20, v => end(at, sign * opening, v, 0.004)),
        0.012
      )
    }
    for (const [a, b] of [
      [0, lo],
      [hi, 1]
    ])
      paint.panel(0xffffff, 34, 5, (u, v) => end(at, opening * (2 * u - 1), mix(a, b, v)))
    glass.panel(white, 34, 17, (u, v) => end(at, opening * (2 * u - 1), mix(lo, hi, v)))
    for (const v of [lo, hi])
      trim.tube(
        black,
        line(22, u => end(at, opening * (2 * u - 1), v, 0.003)),
        0.013
      )
  }
  endPanels(front, 0.035, 0.939, 0.928)
  endPanels(back, 0.008, 0.869, 0.91)
  for (const s of sides) {
    trim.tube(
      black,
      line(10, v => end(back, s * 0.281, mix(0.012, 0.88, v), 0.01)),
      0.019
    )
    // Side daylight opening is bounded by a rounded front corner and the curved header.
    const stop = (t, delta = 0) =>
      0.865 + 0.016 * sin(PI * t) - 0.018 * (1 - smooth(t, 0, 0.24)) - 0.017 * smooth(t, 0.7, 1) + delta
    const start = (t, delta = 0) =>
      0.033 + 0.013 * t + 0.017 * (1 - smooth(t, 0, 0.13)) + 0.025 * smooth(t, 0.68, 1) - delta
    const opening = (u, v, d = 0) => side(s, mix(start(v), stop(v), u), mix(0.045, 0.879, v), d)
    for (const [a, b] of [
      [0, 0.045],
      [0.879, 1]
    ])
      paint.panel(0xffffff, 42, 7, (u, v) => side(s, u, mix(a, b, v)))
    for (const left of [true, false])
      paint.panel(0xffffff, 7, 28, (u, v) =>
        side(s, left ? u * start(v) : mix(stop(v), 1, u), mix(0.045, 0.879, v))
      )
    glass.panel(white, 35, 18, (u, v) => opening(u, v))
    for (const edge of [0, 1]) {
      trim.tube(
        rubber,
        line(30, u => opening(u, edge, 0.002)),
        0.014
      )
      trim.tube(
        rubber,
        line(24, v => opening(edge, v, 0.002)),
        0.013
      )
    }
    // Fixed B-pillar separates the front and rear tinted panes.
    const pane = (z, v, d) => side(s, (z - front(1, v)) / (back(1, v) - front(1, v)), v, d)
    trim.panel(carbon, 4, 12, (u, v) =>
      pane(0.023 + (u - 0.5) * 0.14 - 0.041 * v, mix(0.045, 0.879, v), 0.006)
    )
    for (const z of [0.023, 0.944])
      trim.tube(
        black,
        line(20, v => pane(z - 0.041 * v, v, 0.008)),
        0.004
      )
    trim.tube(
      carbon,
      line(21, u => side(s, u, 0.941, 0.005)),
      0.004
    )
    trim.panel(black, 4, 5, (u, v) => opening(0.116 * u * (1 - v), v * 0.227, 0.009))
    // Extended two-piece mirror, molded cap, inset glass and marker strip.
    trim.tube(
      rubber,
      [
        [s * 0.897, 1.472, -0.941],
        [s * 0.992, 1.464, -0.892],
        [s * 1.102, 1.493, -0.854]
      ],
      0.047
    )
    trim.box(carbon, [s * 1.128, 1.531, -0.842], [0.253, 0.175, 0.154], 0.037, [0, -s * 0.226, 0])
    trim.box(0x37393d, [s * 1.129, 1.576, -0.849], [0.257, 0.091, 0.147], 0.033, [0, -s * 0.226, 0])
    metal.box(0x8b98a4, [s * 1.115, 1.539, -0.768], [0.211, 0.139, 0.012], 0.006, [0, -s * 0.226, 0])
    metal.box(silver, [s * 1.135, 1.519, -0.921], [0.197, 0.026, 0.01], 0.005, [0, -s * 0.226, 0])
    // Bolstered headrests and backrests give the smoked windows depth.
    for (const z of [0.012, 0.803]) {
      trim.box(0x24262b, [s * 0.409, 1.27, z], [0.441, 0.58, 0.183], 0.058, [0.16, 0, 0])
      trim.box(0x2a2c30, [s * 0.409, 1.615, z + 0.057], [0.229, 0.187, 0.129], 0.054)
      for (const q of sides) metal.box(silver, [s * 0.41 + q * 0.059, 1.529, z + 0.05], [0.011, 0.08, 0.011])
    }
  }
  trim.box(0x171920, [0, 1.376, -0.989], [1.667, 0.134, 0.437], 0.058)
  trim.add(new T.TorusGeometry(0.167, 0.017, 8, 44), rubber, [-0.43, 1.407, -0.682], [0.36, 0, 0])
  trim.box(0x151619, [0, 1.811, -0.669], [0.254, 0.071, 0.048], 0.015)
  paint.panel(0xffffff, 34, 22, (i, v) => {
    const u = 2 * i - 1
    const z = mix(front(u, 1), back(u, 1), v)
    return [u * width(1, z), crown(u, z), z]
  })
  for (const s of sides) {
    trim.tube(
      rubber,
      line(19, v => {
        const z = mix(-0.47, 1.028, v)
        return [s * 0.634, crown(0.902, z) + 0.003, z]
      }),
      0.008
    )
  }
  // Cab-mounted stop lamp and roof antenna.
  paint.panel(white, 44, 15, (u, v) => {
    const x = u * 2 - 1,
      y = crown(x, 1.028) - 0.005
    return [
      x * 0.696,
      y - 0.066 * v + 0.008 * sin(PI * v),
      1.036 - 0.02 * x * x + (0.111 - 0.076 * x ** 4) * sin(PI * v)
    ]
  })
  trim.box(black, [0, 2.001, 1.138], [0.397, 0.054, 0.028], 0.018)
  brake.box(white, [0, 2.003, 1.154], [0.264, 0.024, 0.011], 0.005)
  trim.add(new T.SphereGeometry(1, 20, 12).scale(0.043, 0.047, 0.091), carbon, [0, 2.032, 0.832])
}

function hood({ paint, trim, lighting }) {
  // The grille rolls back at its outer corners. The scoop and side scallops
  // have their own cross sections so highlight lines follow each opening.
  function hoodPoint(x, t) {
    const a = abs(x)
    const z = mix(nose(x) + 0.019, -1.413 + 0.171 * x * x, t)
    const y =
      deck(z) +
      0.031 * (1 - a * a) +
      0.068 * gauss((a - 0.558) / 0.122) * sin(PI * (0.195 + 0.74 * t)) +
      0.038 * (1 - smooth(a, 0.313, 0.525)) * sin(PI * t)
    return [x, y, z]
  }
  paint.box(white, [0, 1.198, -2.012], [1.891, 0.103, 1.193], 0.049)
  paint.panel(white, 62, 29, (i, v) => hoodPoint(0.98 * (2 * i - 1), v))
  paint.panel(white, 52, 5, (i, v) => {
    const x = 0.98 * (2 * i - 1),
      p = hoodPoint(x, 0)
    return [x, p[1] - 0.079 * v, p[2] - 0.037 * sin(PI * 0.58 * v)]
  })
  const scoop = (i, v) => {
    const u = i * 2 - 1
    const x = u * mix(0.394, 0.421, v)
    const [xx, y, z] = hoodPoint(x, 0.322 + 0.63 * v)
    return [xx, y + (0.093 - 0.067 * v) * smooth(1 - abs(u), 0, 0.185) * (1 - smooth(v, 0.82, 1)) + 0.003, z]
  }
  paint.panel(white, 42, 16, scoop)
  trim.panel(black, 26, 3, (i, v) => {
    const [x, y, z] = scoop(i, 0)
    return [x, y - 0.008 - (0.093 - 0.022 * abs(i * 2 - 1)) * v, z + 0.021 * v]
  })
  trim.tube(
    0x303237,
    line(24, i => scoop(i, 0)),
    0.009
  )
  trim.panel(0x181b21, 16, 5, (u, v) => {
    const x = (0.75 - 0.26 * v) * (u - 0.5)
    const p = hoodPoint(x, 0.332 - 0.201 * v)
    p[1] += 0.005
    return p
  })
  for (const s of [-1, 0, 1]) {
    const [x, y, z] = scoop(0.5 + 0.236 * s, 0)
    lighting.box(0xff8f25, [x, y - 0.022, z - 0.002], [0.039, 0.009, 0.014], 0.003)
  }
  for (const s of sides) {
    trim.tube(
      0x28181a,
      line(22, v => hoodPoint(s * (0.692 + 0.03 * v), v)),
      0.004
    )
    trim.panel(rubber, 12, 5, (u, v) => {
      const p = hoodPoint(s * (0.447 + 0.123 * u), 0.49 + 0.361 * v)
      p[1] += 0.008
      return p
    })
    for (let i = 0; i < 9; i++)
      trim.tube(
        graphite,
        line(5, u => {
          const p = hoodPoint(s * (0.459 + 0.101 * u), 0.515 + 0.037 * i)
          p[1] += 0.011
          return p
        }),
        0.006
      )
  }
}

function frontEnd({ paint, trim, metal, lighting }) {
  const face = (x, y, d = 0) => [x, y, nose(x) - d]
  const skin = (brush, c, left, right, base, high, depth) =>
    brush.panel(c, 41, 6, (u, v) => {
      const x = mix(left, right, u)
      return face(x, mix(base, high, v), depth)
    })
  // Black surround and deep central hex grille. The lower rim rises at the
  // skid plate before dropping back down to clear the tow points.
  const low = x => 0.82 + 0.125 * (1 - smooth(abs(x), 0.312, 0.483)) + 0.11 * smooth(abs(x), 0.624, 0.759)
  const edge = v => 0.642 + 0.108 * gauss((v - 0.35) / 0.32)
  const grid = (i, v, d = 0) => {
    const x = (i * 2 - 1) * edge(v)
    return face(x, mix(low(x), 1.226, v), 0.031 + d)
  }
  skin(paint, white, -0.966, 0.966, 0.758, 1.26, -0.031)
  skin(trim, black, -0.71, 0.71, 0.75, 1.217, 0.012)
  trim.panel(black, 52, 16, (u, v) => grid(u, v))
  // Diagonal grille web with actual depth, offset under the block letters.
  for (const row of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      const pts = []
      for (let k = 0; k <= 13; k++) {
        const v = k / 13
        const x = -0.876 + i * 0.065 + row * (v - 0.5) * 0.27
        if (abs(x) <= edge(v) - 0.024) pts.push(grid((x / edge(v) + 1) * 0.5, v, 0.006))
      }
      if (pts.length > 1) trim.tube(0x252930, pts, 0.003, false, pts.length)
    }
  }
  trim.tube(
    0x32363e,
    line(44, u => grid(u, 0, 0.017)),
    0.029
  )
  trim.tube(
    0x5e6368,
    line(44, u => grid(u, 0, 0.036)),
    0.006
  )
  trim.tube(
    0x24272a,
    line(42, u => face(0.957 * (u * 2 - 1), 1.261 - 0.037 * smooth(abs(u * 2 - 1), 0.6, 1), 0.028)),
    0.048
  )
  trim.tube(
    0x45494e,
    line(42, u => face(0.953 * (u * 2 - 1), 1.245 - 0.037 * smooth(abs(u * 2 - 1), 0.6, 1), 0.068)),
    0.007
  )
  letters(metal, [0, 1.096, -2.775], 0.731, 0.102, true)
  for (const s of sides) {
    trim.tube(
      0x292d32,
      line(14, v => grid(s > 0 ? 1 : 0, v, 0.016)),
      0.024
    )
    // Dual projectors, upper and lower light pipes and amber end reflector.
    const lamp = (u, v, d = 0) => {
      const x = s * (mix(0.684, 0.993, u) + 0.043 * (1 - v) * (1 - u))
      return face(x, mix(1.003 - 0.023 * sin(PI * u), 1.194 - 0.028 * u, v), 0.019 + d)
    }
    trim.panel(0x10141a, 17, 9, (u, v) => lamp(u, v))
    for (const k of [0.21, 0.272, 0.333])
      trim.tube(
        0x2a3039,
        line(10, u => lamp(0.14 + 0.794 * u, k, 0.009)),
        0.0035
      )
    metal.tube(
      0x838c95,
      line(9, u => lamp(0.078 + 0.819 * u, 0.844, 0.011)),
      0.007
    )
    for (const v of [0, 1]) {
      trim.tube(
        graphite,
        line(13, u => lamp(u, v, 0.007)),
        0.017
      )
      lighting.tube(
        white,
        line(13, u => lamp(u, v, 0.023)),
        0.007
      )
    }
    lighting.tube(
      0xff8e13,
      line(7, v => lamp(0.973, v, 0.011)),
      0.011
    )
    for (const q of [0.302, 0.701]) {
      const [x, y, z] = lamp(q, 0.55, 0.022)
      const rot = [0, -s * (q < 0.3 ? 0.37 : 0.66), 0]
      metal.box(0x596473, [x, y, z], [0.091, 0.084, 0.015], 0.007, rot)
      trim.box(0x1b2534, [x + s * 0.006, y, z - 0.009], [0.076, 0.061, 0.007], 0.003, rot)
      metal.box(0x677c96, [x + s * 0.009, y, z - 0.015], [0.059, 0.04, 0.009], 0.004, rot)
      lighting.box(0xc5daec, [x + s * 0.014, y, z - 0.021], [0.047, 0.014, 0.006], 0.003, rot)
    }
    trim.tube(
      0x555963,
      line(7, v => lamp(0.093, 0.227 + 0.554 * v, 0.006)),
      0.006
    )
    // The lower lamp surround follows the grille into the painted cheek.
    paint.panel(white, 14, 8, (u, v) => {
      const x = s * mix(0.718 + 0.038 * v, 0.979, u)
      return face(x, 0.78 + v * 0.196 - 0.016 * v * sin(PI * u), 0.017 - 0.022 * u + 0.008 * sin(PI * v))
    })
    // Wrap the two skin edges around the side scallop.
    paint.panel(white, 9, 18, (u, v) => {
      const p = face(s * 0.938, 0.765 + 0.5 * v, -0.031)
      const q = [s * sideX(-2.424, 0.766 + 0.5 * v), 0.766 + 0.5 * v, -2.424]
      return p.map((k, i) => mix(k, q[i], u))
    })
  }
  // Full-width stepped bumper, intake, fog light buckets, parking sensors.
  const bumper = (u, v, d = 0) => {
    const x = (u * 2 - 1) * 1.045
    const low = 0.48 + 0.103 * smooth(abs(x), 0.721, 1.04)
    const y = mix(low, 0.793, v)
    return [x, y, -2.764 + 0.123 * x * x + 0.078 * abs(x) ** 9 + 0.039 * (1 - sin(PI * v)) - d]
  }
  trim.panel(carbon, 49, 13, (u, v) => bumper(u, v))
  trim.tube(
    graphite,
    line(44, u => bumper(u, 0.932, 0.006)),
    0.019
  )
  trim.box(black, [0, 0.567, -2.591], [1.462, 0.277, 0.264], 0.055)
  trim.panel(0x1e2226, 28, 2, (u, v) => {
    const x = (u - 0.5) * 1.398
    return [x, 0.571 + 0.116 * v - 0.029 * x * x, -2.768 + 0.094 * x * x]
  })
  trim.box(black, [0, 0.602, -2.746], [1.34, 0.126, 0.044], 0.021)
  for (let i = 0; i < 3; i++) trim.box(0x2b2d33, [0, 0.59 + 0.026 * i, -2.77], [1.291, 0.008, 0.009])
  for (let i = -8; i <= 8; i++) trim.box(0x202226, [i * 0.074, 0.612, -2.769], [0.008, 0.083, 0.007])
  metal.box(0x777f89, [0, 0.47, -2.747], [1.452, 0.214, 0.106], 0.052)
  for (const s of [-1, 0, 1]) metal.box(0x626973, [s * 0.254, 0.433, -2.797], [0.151, 0.119, 0.022], 0.011)
  for (const s of sides) {
    trim.box(black, [s * 0.585, 0.482, -2.797], [0.206, 0.115, 0.029], 0.014)
    trim.tube(
      0x474d57,
      [
        [s * 0.521, 0.496, -2.809],
        [s * 0.54, 0.469, -2.819],
        [s * 0.622, 0.469, -2.819],
        [s * 0.645, 0.496, -2.809]
      ],
      0.015
    )
    trim.box(black, [s * 0.873, 0.649, -2.649], [0.219, 0.111, 0.081], 0.034, [0, -s * 0.369, 0])
    metal.box(0x969ba3, [s * 0.88, 0.65, -2.687], [0.164, 0.058, 0.018], 0.009, [0, -s * 0.369, 0])
    lighting.box(white, [s * 0.884, 0.65, -2.698], [0.14, 0.018, 0.011], 0.005, [0, -s * 0.369, 0])
    trim.add(new T.CylinderGeometry(0.016, 0.016, 0.024, 12).rotateX(PI / 2), 0x38393b, [
      s * 0.39,
      0.614,
      -2.769
    ])
    trim.panel(carbon, 9, 13, (u, v) => {
      const p = bumper(s > 0 ? 1 : 0, v)
      return [s * (1.045 + 0.024 * sin(PI * u)), mix(p[1], 0.548 + 0.226 * v, u), mix(p[2], -2.421, u)]
    })
    trim.panel(rubber, 29, 7, (u, v) => {
      const p = bumper(0.5 + s * 0.5 * u, 0)
      return [p[0], p[1] - 0.015 * v, mix(p[2], -2.415, v)]
    })
  }
}
function rearEnd({ paint, trim, brake, metal, lighting }) {
  const skin = (x, y, d = 0) => [
    x,
    y,
    tail(x) -
      0.061 * smooth(abs(x), 0.809, 0.88) * smooth(y, 0.897, 0.92) * (1 - smooth(y, 1.382, 1.41)) +
      0.026 * gauss((y - 1.381) / 0.06) -
      0.017 * gauss((y - 0.914) / 0.038) +
      d
  ]
  paint.panel(white, 56, 30, (u, v) => skin(0.89 * (2 * u - 1), mix(0.773, 1.531, v)))
  for (const s of sides) {
    paint.panel(white, 6, 31, (u, v) => {
      const y = 0.773 + 0.758 * v
      const p = skin(s * 0.89, y)
      const x = s * sideX(2.824, y)
      return [mix(p[0], x, 1 - (1 - u) ** 2), y, mix(p[2], 2.824, u * u)]
    })
  }
  trim.box(carbon, [0, 1.536, 2.939], [1.889, 0.033, 0.156], 0.015)
  trim.box(carbon, [0, 0.785, 2.879], [1.881, 0.059, 0.127], 0.023)
  trim.box(carbon, [0, 0.665, 2.885], [1.966, 0.251, 0.243], 0.063)
  trim.panel(0x26282e, 60, 11, (u, v) => {
    const x = 2 * u - 1
    const y = 0.536 + 0.044 * gauss((abs(x) - 0.634) / 0.127)
    return [
      x,
      mix(y, 0.796, v),
      3.099 - 0.241 * x ** 16 - 0.064 * (1 - smooth(abs(x), 0.26, 0.386)) - 0.049 * (1 - sin(PI * v))
    ]
  })
  for (let i = -12; i <= 12; i++) trim.box(0x292c32, [i * 0.065, 0.831, 2.989], [0.015, 0.009, 0.169])
  trim.box(black, [0, 0.806, 2.981], [1.658, 0.047, 0.217], 0.013)
  trim.box(black, [0, 0.525, 2.95], [1.033, 0.086, 0.241], 0.031)
  trim.box(carbon, [0, 0.483, 2.988], [0.172, 0.146, 0.121], 0.015)
  trim.box(0x36373a, [0, 0.68, 3.055], [0.502, 0.206, 0.039], 0.019)
  trim.box(black, [0, 0.68, 3.076], [0.473, 0.185, 0.012], 0.006)
  trim.box(black, [0, 0.472, 3.056], [0.114, 0.085, 0.107], 0.006)
  trim.box(0x303236, [0, 1.368, 3.034], [0.24, 0.059, 0.019], 0.009)
  trim.box(black, [0, 1.365, 3.046], [0.179, 0.03, 0.009], 0.004)
  letters(metal, [0, 1.151, 3.009], 0.745, 0.094, false)
  for (const s of sides) {
    trim.tube(
      0x211414,
      line(22, u => skin(s * 0.814, 0.79 + 0.72 * u, 0.005)),
      0.005
    )
    for (const x of [0.43, 0.829])
      trim.add(new T.CylinderGeometry(0.015, 0.015, 0.02, 12).rotateX(PI / 2), 0x45474c, [
        s * x,
        0.686,
        3.095 - 0.241 * x ** 16
      ])
    // Side-wrapping three-piece tail lamp with double running-light bars.
    const light = (q, v, d = 0) => {
      const x = 0.821 + 0.179 * (1 - (1 - min(1, q / 0.55)) ** 1.94) - 0.018 * q ** 6
      return [
        s * (x + d * min(1, q * 2)),
        0.92 + v * 0.47 - 0.013 * q,
        2.989 - 0.015 * q - 0.297 * q * q + d - 0.013 * v * q
      ]
    }
    trim.panel(0x180c10, 23, 7, (u, v) => light(u, v))
    trim.panel(black, 4, 12, (u, v) => {
      const [x, y, z] = light(0, v)
      return [x, y, z - 0.069 * u]
    })
    for (const v of [0, 1]) {
      trim.panel(0x21171c, 22, 1, (u, w) => {
        const p = light(u, v)
        return [p[0] * (1 - 0.078 * w), p[1], p[2] - 0.097 * w]
      })
    }
    for (const [start, end] of [
      [0.048, 0.34],
      [0.666, 0.957]
    ]) {
      trim.panel(0x670412, 21, 2, (u, v) => light(u, mix(start, end, v), 0.005))
      brake.tube(
        white,
        line(20, u => light(u * 0.888 + 0.03, (start + end) / 2, 0.011)),
        0.012
      )
    }
    brake.tube(
      white,
      line(12, u => light(0.918, 0.201 + 0.622 * u, 0.009)),
      0.012
    )
    brake.tube(
      white,
      line(12, u => light(0.034, 0.201 + 0.622 * u, 0.009)),
      0.01
    )
    metal.panel(0x484854, 12, 5, (u, v) => light(u * 0.44 + 0.06, 0.385 + v * 0.226, 0.009))
    lighting.tube(
      0x9fa4a8,
      line(9, u => light(u * 0.323 + 0.085, 0.483, 0.015)),
      0.008
    )
    trim.add(new T.CylinderGeometry(0.067, 0.067, 0.255, 32).rotateX(PI / 2), black, [
      s * 0.639,
      0.488,
      2.952
    ])
    metal.add(new T.TorusGeometry(0.066, 0.007, 7, 32), 0x8c9097, [s * 0.639, 0.488, 3.079])
    trim.box(0x202126, [s * 0.925, 0.667, 2.775], [0.155, 0.24, 0.332], 0.047)
    trim.box(black, [s * 0.942, 0.783, 2.796], [0.096, 0.032, 0.249], 0.013)
  }
}

function decals(body) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.lineJoin = 'round'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = 'italic 900 139px Arial,sans-serif'
  ctx.lineWidth = 16
  ctx.strokeStyle = '#131518'
  ctx.fillStyle = '#403b3b'
  ctx.strokeText('TRX', 512, 70)
  ctx.fillText('TRX', 512, 70)
  ctx.fillStyle = '#1a1b20'
  ctx.font = 'italic 900 120px Arial,sans-serif'
  ctx.fillText('4x4', 512, 201)
  ctx.fillStyle = '#08090b'
  ctx.font = '900 118px Arial,sans-serif'
  ctx.fillText('R A M', 512, 332)
  ctx.fillStyle = '#eef2f5'
  ctx.font = 'italic 900 108px Arial,sans-serif'
  ctx.fillText('REVLINE', 512, 452)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const pts = [],
    uv = [],
    idx = []
  function panel(row, start, end, w, h, point) {
    const k = pts.length / 3
    const cols = 16,
      rows = 6
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const v = i / rows,
          u = j / cols
        if (i < rows && j < cols) {
          const a = k + i * (cols + 1) + j,
            b = a + cols + 1
          idx.push(a, a + 1, b, b, a + 1, b + 1)
        }
        pts.push(...point((u - 0.5) * w, (v - 0.5) * h))
        uv.push(mix(start, end, u), 1 - (row + 1 - v) / 4)
      }
  }
  panel(0, 0.338, 0.662, 0.282, 0.071, (u, v) => [-0.611 + u, 0.994 + v, 2.993 + 0.043 * u])
  panel(1, 0.373, 0.627, 0.242, 0.082, (u, v) => [0.627 + u, 0.996 + v, 2.997 - 0.052 * u])
  panel(3, 0.213, 0.787, 0.377, 0.095, (u, v) => [u, 0.679 + v, 3.084])
  for (const s of sides) {
    const alongSide = (z0, y0) => (u, v) => {
      const y = y0 + v,
        z = z0 - s * u
      return [s * (sideX(z, y) + 0.005), y, z]
    }
    panel(2, 0.28, 0.72, 0.273, 0.068, alongSide(-0.974, 0.728))
    panel(0, 0.338, 0.662, 0.68, 0.151, alongSide(2.282, 1.294))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const model = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide })
  )
  model.name = 'TRX · badging'
  body.add(model)
}
let template
function create(spec) {
  const b = Object.fromEntries(
    ['paint', 'glass', 'trim', 'metal', 'lighting', 'brake'].map(k => [k, brush()])
  )
  sidesAndFlares(b, spec)
  cabin(b)
  hood(b)
  frontEnd(b)
  rearEnd(b)
  const physical = (metalness, roughness, coat = 0) =>
    new T.MeshPhysicalMaterial({ metalness, roughness, clearcoat: coat, clearcoatRoughness: 0.07 })
  return [
    b.paint.build(physical(0.68, 0.199, 1), 'paint'),
    b.trim.build(new T.MeshStandardMaterial({ metalness: 0.22, roughness: 0.451 }), 'trim'),
    b.glass.build(
      new T.MeshPhysicalMaterial({
        color: 0x0a111c,
        roughness: 0.087,
        metalness: 0.62,
        clearcoat: 1,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        forceSinglePass: true
      }),
      'glass'
    ),
    b.metal.build(physical(0.731, 0.26, 0.44), 'alloy'),
    b.lighting.build(new T.MeshBasicMaterial({ toneMapped: false }), 'running lamps'),
    b.brake.build(
      new T.MeshStandardMaterial({ color: 0x980610, emissive: 0xff1508, emissiveIntensity: 0.31 }),
      'brake lamps'
    )
  ]
}
export function fitTRX(body, spec, color) {
  template ??= create(spec)
  const panels = template.map(source => {
    const mesh = new T.Mesh(source.geometry.clone(), source.material.clone())
    mesh.name = source.name
    return mesh
  })
  panels[0].material.color.set(color)
  body.add(...panels)
  decals(body)
  return active => {
    panels[5].material.emissiveIntensity = active ? 2.7 : 0.31
  }
}
