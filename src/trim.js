import * as euro from './euroDetails.js'
import * as japan from './japanDetails.js'
import * as exotic from './exoticDetails.js'
// Model-year changes applied to the licensed base shells. All parts are solid
// geometry in local metres. Keep them in body space so a hit moves them with
// the surrounding metal. Positive offset is outwards from each surface.
import * as T from 'three'
import { panel as hoodHeight } from './hood.js'
import { fitHeritage } from './heritage.js'

const sides = [-1, 1],
  black = 0x07090d,
  trim = 0x1d2026,
  dark = 0x101319,
  steel = 0x575c64,
  silver = 0xb7bfca,
  ivory = 0xe8f6ff,
  red = 0x961015
const { smoothstep: smooth, lerp: mix } = T.MathUtils

function rounded(points, r = 0.012) {
  const p = points.map(([x, y]) => new T.Vector2(x, y)),
    result = []
  for (let i = 0; i < p.length; i++) {
    const mid = p[i],
      from = p[(i + p.length - 1) % p.length],
      to = p[(i + 1) % p.length]
    const a = mid.clone().lerp(from, Math.min(0.45, r / mid.distanceTo(from)))
    const b = mid.clone().lerp(to, Math.min(0.45, r / mid.distanceTo(to)))
    const arc = new T.QuadraticBezierCurve(a, mid, b)
    result.push(...arc.getPoints(4))
    const end = to.clone().lerp(mid, Math.min(0.45, r / mid.distanceTo(to)))
    const pieces = Math.ceil(b.distanceTo(end) / 0.028)
    for (let j = 1; j < pieces; j++) result.push(b.clone().lerp(end, j / pieces))
  }
  return result
}
export function surface(point, sign = 1) {
  const at = (x, y, offset = 0) => point(sign * x, y, offset)
  function fill(mat, c, outline, z = 0, r = 0.015) {
    const ring = rounded(outline, r)
    const mid = ring.reduce((sum, v) => sum.add(v), new T.Vector2()).divideScalar(ring.length)
    const edges = ring.length
    mat.panel(c, edges, 7, (u, v) => {
      const q = ring[Math.round(u * edges) % edges]
      return at(mix(mid.x, q.x, v), mix(mid.y, q.y, v), z)
    })
  }
  function stroke(mat, c, pts, z, r, closed = false) {
    const p = closed ? rounded(pts, 0.018).map(q => [q.x, q.y]) : pts
    const verts = []
    for (const [i, a] of p.entries()) {
      const b = p[(i + 1) % p.length]
      verts.push(at(...a, z))
      if (!closed && i === p.length - 1) break
      const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.024)
      for (let k = 1; k < n; k++) verts.push(at(mix(a[0], b[0], k / n), mix(a[1], b[1], k / n), z))
    }
    mat.tube(c, verts, r, closed)
  }
  return { at, fill, stroke }
}

// Form a new curved bumper over the old face. Its rolled edge tucks back
// through the donor shell. Width measurements are half-widths.
function fascia(body, paint, color, depth, targetWidth, low, high, curve = 0.22, corner = 0.255) {
  const width = Math.min(0.9, targetWidth)
  const model = body.children[0].name.split(' ')[0]
  // Panel heights at a station 1.74 m ahead of the axle midpoint. The
  // rolled upper edge continues over the old headlight openings to this rail.
  const crown = {
    m2: [0.847, 0.829, 0.809, 0.774, 0.746, 0.607],
    m3: [0.868, 0.858, 0.836, 0.796, 0.772, 0.665],
    m4: [0.877, 0.869, 0.847, 0.809, 0.769, 0.681],
    camaro: [0.845, 0.844, 0.84, 0.831, 0.796, 0.63],
    mustang: [0.936, 0.937, 0.919, 0.898, 0.841, 0.7]
  }[model]
  const tuck = x => 0.065 - 0.037 * smooth(Math.abs(x), 0.83, 0.895)

  const profile = (x, y) => {
    const q = Math.abs(x)
    const sweep = 0.193 * Math.max(0, (q - 0.731) / 0.199) ** 3
    const lip = 0.012 * Math.exp(-((y - 0.474) ** 2) / 0.0019)
    const crease = 0.018 * smooth(q, 0.36, 0.67) * Math.exp(-((y - 0.299) ** 2) / 0.007)
    return depth - curve * x * x - corner * x ** 6 - 0.038 * ((y - 0.42) / 0.34) ** 2 - sweep + lip - crease
  }
  const point = (x, y, d = 0) => [x, y, -profile(x, y) - d]
  for (const mesh of body.children) {
    const p = mesh.geometry?.attributes.position
    if (!p || mesh.position.lengthSq() > 0) continue
    if (mesh.name.endsWith(' · h') && ['m3', 'm4', 'mustang', 'camaro'].some(id => mesh.name.startsWith(id)))
      mesh.visible = false
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      if (z > -1.6 || y < low || y > high || Math.abs(x) > width) continue
      const t = smooth(Math.min(Math.min(width, 0.866) - Math.abs(x), y - low, high - y), 0, 0.027)
      p.setZ(i, mix(z, Math.max(z, -profile(x, y) + 0.022), t))
    }
  }
  paint.panel(color, 148, 52, (u, v) => {
    const x = (u * 2 - 1) * width,
      y = mix(low, high, v)
    const edge = Math.min(width - Math.abs(x), y - low, high - y)
    return point(x, y, -tuck(x) * (1 - smooth(edge, 0, 0.026)))
  })
  paint.panel(color, 148, 20, (u, v) => {
    const x = (u * 2 - 1) * width,
      q = Math.abs(x),
      z = point(x, high, -tuck(x))[2]
    const xs = [0, 0.36, 0.55, 0.7, 0.8, 0.9]
    const i = Math.max(0, xs.findIndex(d => d >= q) - 1)
    const end = mix(crown[i], crown[i + 1], (q - xs[i]) / (xs[i + 1] - xs[i]))
    const rise = Math.min(0.024, (end - high) * 0.53)
    const y =
      mix(high, end, v) + rise * Math.sin(Math.PI * v) + 0.004 * Math.sin(Math.PI * v) * smooth(q, 0.33, 0.4)
    return [x, y, mix(z, -1.74, v)]
  })
  return point
}

export function fitTrim(body, spec, color, Batch, plate) {
  const id = spec.id
  if (euro.euroDetails[id]) return euro.euroTrim?.(body, spec, color, Batch, plate, surface)
  if (japan.japanDetails[id]) return japan.japanTrim?.(body, spec, color, Batch, plate, surface)
  if (exotic.exoticDetails[id]) return exotic.exoticTrim?.(body, spec, color, Batch, plate, surface)

  if (id === 'viper' || id === 'skyline') fitHeritage(body, spec, color, Batch, plate, surface)
  const paint = new Batch(),
    inlay = new Batch(),
    metal = new Batch(),
    led = new Batch(),
    glass = new Batch(),
    stop = new Batch()
  const badge = (text, x, y, z, w, h, col = '#d6dbe0') => {
    const mark = plate(body, 'Identification', [x, y, z], w, h, text, col)
    if (mark && z < 0) mark.rotation.y = Math.PI
    return mark
  }
  function intake(face, outline, edge = trim) {
    face.fill(inlay, black, outline, 0.003)
    face.stroke(inlay, edge, outline, 0.009, 0.008, true)
  }
  function roundel(point) {
    const p = point(0, 0.723, 0.012)
    inlay.disc(black, p, 0.043, 0.012)
    metal.ring(silver, [0, p[1], p[2] - 0.008], 0.041, 0.002)
    for (let j = 0; j < 4; j++) {
      led.panel(j % 2 ? 0xd9e1f2 : 0x2073bf, 9, 1, (u, v) => [
        0.027 * v * Math.cos(((u + j) * Math.PI) / 2),
        p[1] + 0.027 * v * Math.sin(((u + j) * Math.PI) / 2),
        p[2] - 0.01
      ])
    }
  }
  if (['m2', 'm3', 'm4'].includes(id)) {
    const compact = id === 'm2'
    const nose = fascia(
      body,
      paint,
      color,
      compact ? 2.22 : id === 'm4' ? 2.304 : 2.281,
      0.938,
      0.156,
      0.785,
      0.24,
      0.25
    )
    roundel(nose)
    const middle = surface(nose)
    if (compact) {
      intake(middle, [
        [-0.39, 0.201],
        [0.39, 0.201],
        [0.382, 0.408],
        [-0.382, 0.408]
      ])
      for (let i = 0; i < 5; i++)
        middle.stroke(
          inlay,
          trim,
          [
            [-0.37, 0.23 + i * 0.034],
            [0.37, 0.23 + i * 0.034]
          ],
          0.01,
          0.006
        )
    }
    for (const side of sides) {
      const face = surface(nose, side)
      const outline = compact
        ? [
            [0.016, 0.65],
            [0.356, 0.645],
            [0.391, 0.603],
            [0.372, 0.497],
            [0.041, 0.497],
            [0.016, 0.526]
          ]
        : [
            [0.016, 0.661],
            [0.335, 0.639],
            [0.391, 0.593],
            [0.398, 0.511],
            [0.339, 0.239],
            [0.276, 0.203],
            [0.052, 0.199],
            [0.016, 0.241]
          ]
      face.fill(inlay, black, outline, 0.005, 0.034)
      if (!compact) face.stroke(inlay, 0x111214, outline, 0.012, 0.012, true)
      const rows = compact ? 4 : 9
      for (let j = 0; j < rows; j++) {
        const y = compact ? 0.519 + j * 0.034 : 0.238 + j * 0.047
        const end = compact ? 0.359 : 0.322 + 0.053 * Math.sin((j * Math.PI) / 8)
        face.stroke(
          inlay,
          0x22252b,
          [
            [0.032, y],
            [end, y + 0.003]
          ],
          0.012,
          0.008
        )
        face.stroke(
          metal,
          0x494e58,
          [
            [0.032, y + 0.005],
            [end, y + 0.008]
          ],
          0.017,
          0.002
        )
      }
      if (side === -1) {
        const [x, y, z] = face.at(0.244, compact ? 0.604 : 0.565, 0.027)
        badge(id.toUpperCase(), x, y, z, 0.078, 0.034)
        for (let i = 0; i < 3; i++)
          face.stroke(
            led,
            [0x529ed9, 0x14449c, 0xc41d24][i],
            [
              [0.309 + i * 0.013, y - 0.012],
              [0.297 + i * 0.013, y + 0.012]
            ],
            0.03,
            0.005
          )
      }
      if (compact) {
        intake(face, [
          [0.468, 0.205],
          [0.798, 0.205],
          [0.798, 0.419],
          [0.468, 0.419]
        ])
        for (let j = 1; j < 4; j++)
          face.stroke(
            inlay,
            trim,
            [
              [0.478, 0.222 + j * 0.043],
              [0.789, 0.222 + j * 0.043]
            ],
            0.014,
            0.007
          )
      } else {
        intake(face, [
          [0.385, 0.202],
          [0.44, 0.44],
          [0.7, 0.412],
          [0.811, 0.28],
          [0.783, 0.193],
          [0.604, 0.202],
          [0.572, 0.264],
          [0.496, 0.22]
        ])
        face.stroke(
          metal,
          0x434853,
          [
            [0.407, 0.207],
            [0.571, 0.297],
            [0.608, 0.285],
            [0.664, 0.222],
            [0.798, 0.216]
          ],
          0.019,
          0.011
        )
        intake(face, [
          [0.758, 0.487],
          [0.842, 0.505],
          [0.834, 0.368],
          [0.808, 0.331]
        ])
      }
      const head = compact
        ? [
            [0.43, 0.644],
            [0.67, 0.673],
            [0.838, 0.691],
            [0.809, 0.539],
            [0.49, 0.539]
          ]
        : [
            [0.396, 0.621],
            [0.59, 0.659],
            [0.834, 0.689],
            [0.818, 0.569],
            [0.742, 0.525],
            [0.515, 0.517],
            [0.431, 0.541]
          ]
      face.fill(glass, 0x10151d, head, 0.007, 0.024)
      face.stroke(metal, 0x353842, head, 0.009, 0.004, true)
      for (const x of compact ? [0.645] : [0.531, 0.69]) {
        const y = 0.581 + (x - 0.53) * 0.124
        const p = face.at(x, y, 0.011)
        metal.ball(0x495264, p, [0.045, 0.034, 0.016], [0, -side * 0.43, 0])
        glass.ball(0x142030, face.at(x, y, 0.021), [0.033, 0.029, 0.019])
        led.ball(0xa3c2dd, face.at(x, y, 0.039), [0.013, 0.012, 0.008])
        face.stroke(
          led,
          ivory,
          [
            [x - 0.063, y + 0.005],
            [x - 0.039, y - 0.034],
            [x + 0.029, y - 0.031],
            [x + 0.058, y + 0.019]
          ],
          0.036,
          0.0064
        )
      }
      face.stroke(
        led,
        0xb4cce0,
        [
          [0.45, 0.631],
          [0.649, 0.661],
          [0.819, 0.682]
        ],
        0.016,
        0.0034
      )
      face.stroke(
        inlay,
        dark,
        [
          [0, 0.175],
          [0.354, 0.175],
          [0.645, 0.179],
          [0.866, 0.182]
        ],
        0.014,
        0.018
      )
      face.stroke(
        metal,
        steel,
        [
          [0.362, 0.192],
          [0.646, 0.188],
          [0.851, 0.193]
        ],
        0.022,
        0.004
      )
      for (let j = 0; j < 3 && !compact; j++) {
        face.stroke(
          inlay,
          0x2c2f33,
          [
            [0.466, 0.322 + j * 0.035],
            [0.709 - j * 0.022, 0.321 + j * 0.035]
          ],
          0.014,
          0.005
        )
      }
      face.stroke(
        inlay,
        trim,
        [
          [0.402, 0.66],
          [0.668, 0.68],
          [0.852, 0.71]
        ],
        0.012,
        0.003
      )
      face.stroke(
        metal,
        0x777c81,
        [
          [0.531, 0.533],
          [0.738, 0.538],
          [0.811, 0.574]
        ],
        0.025,
        0.003
      )
    }
  }

  if (id === 'camaro' || id === 'mustang') {
    const ss = id === 'camaro'
    const nose = ss
      ? fascia(body, paint, color, 2.35, 0.894, 0.167, 0.799, 0.279, 0.245)
      : fascia(body, paint, color, 2.367, 0.89, 0.181, 0.777, 0.182, 0.28)
    const front = surface(nose)
    const grille = ss
      ? [
          [-0.486, 0.689],
          [0.486, 0.689],
          [0.386, 0.565],
          [-0.386, 0.565]
        ]
      : [
          [-0.405, 0.674],
          [0.405, 0.674],
          [0.51, 0.552],
          [0.381, 0.393],
          [-0.381, 0.393],
          [-0.51, 0.552]
        ]
    const lower = ss
      ? [
          [-0.378, 0.486],
          [0.378, 0.486],
          [0.558, 0.221],
          [0.489, 0.194],
          [-0.489, 0.194],
          [-0.558, 0.221]
        ]
      : [
          [-0.416, 0.336],
          [0.416, 0.336],
          [0.489, 0.221],
          [-0.489, 0.221]
        ]
    intake(front, grille)
    intake(front, lower)
    // Mesh screen follows the bumper curve. Draw the top and bottom
    // edges of each row separately to keep the lower lip visible.
    function screen(y0, rows, width) {
      for (let j = 0; j < rows; j++) {
        const y = y0 + j * 0.034,
          w = width(j)
        const row = []
        for (let k = -Math.floor(w / 0.024); k <= Math.floor(w / 0.024); k++) {
          const x = k * 0.024
          row.push([x, y + ((k + j) % 2 ? 0.009 : 0)])
          if ((k + j) % 2)
            front.stroke(
              inlay,
              trim,
              [
                [x, y + 0.009],
                [x, y + 0.034]
              ],
              0.009,
              0.0028
            )
        }
        front.stroke(inlay, 0x25282f, row, 0.009, 0.0034)
      }
    }
    screen(ss ? 0.577 : 0.413, ss ? 3 : 7, j => (ss ? 0.374 + 0.027 * j : 0.372 + 0.022 * Math.min(j, 7 - j)))
    screen(ss ? 0.222 : 0.237, ss ? 7 : 3, j => (ss ? 0.502 - 0.022 * j : 0.449 - 0.016 * j))
    if (ss) {
      const bow = [
        [-0.088, 0.647],
        [-0.027, 0.647],
        [-0.027, 0.664],
        [0.027, 0.664],
        [0.027, 0.647],
        [0.092, 0.647],
        [0.067, 0.607],
        [0.027, 0.607],
        [0.027, 0.591],
        [-0.027, 0.591],
        [-0.027, 0.607],
        [-0.11, 0.607]
      ]
      front.fill(metal, 0x24252a, bow, 0.025, 0.001)
      front.stroke(metal, silver, bow, 0.029, 0.004, true)
      badge('SS', -0.342, 0.602, -2.33, 0.073, 0.038, '#ef2a23')
    } else {
      // Running-horse emblem with raised mane and swept-back tail.
      const horse = [
        [-0.116, 0.55],
        [-0.092, 0.579],
        [-0.061, 0.581],
        [-0.064, 0.597],
        [-0.016, 0.566],
        [0.033, 0.565],
        [0.057, 0.558],
        [0.084, 0.569],
        [0.127, 0.559],
        [0.093, 0.551],
        [0.053, 0.521],
        [0.099, 0.495],
        [0.057, 0.498],
        [0.022, 0.527],
        [-0.027, 0.531],
        [-0.061, 0.516],
        [-0.117, 0.496],
        [-0.075, 0.533],
        [-0.059, 0.543],
        [-0.074, 0.558]
      ]
      front.fill(metal, silver, horse, 0.023, 0.003)
    }
    for (const s of sides) {
      const face = surface(nose, s)
      const housing = ss
        ? [
            [0.387, 0.69],
            [0.609, 0.714],
            [0.845, 0.748],
            [0.85, 0.614],
            [0.663, 0.582],
            [0.422, 0.594]
          ]
        : [
            [0.437, 0.68],
            [0.604, 0.69],
            [0.837, 0.716],
            [0.806, 0.595],
            [0.546, 0.57]
          ]
      face.fill(glass, 0x080b11, housing, 0.008)
      face.stroke(metal, trim, housing, 0.012, 0.006, true)
      intake(
        face,
        ss
          ? [
              [0.495, 0.482],
              [0.77, 0.561],
              [0.811, 0.356],
              [0.766, 0.241],
              [0.629, 0.222]
            ]
          : [
              [0.491, 0.349],
              [0.668, 0.474],
              [0.807, 0.465],
              [0.797, 0.236],
              [0.589, 0.232]
            ]
      )
      for (let i = 0; i < 4; i++)
        face.stroke(
          inlay,
          0x292d35,
          [
            [0.617 - i * 0.022, 0.266 + i * 0.054],
            [0.769, 0.264 + i * 0.055]
          ],
          0.015,
          0.007
        )
      face.stroke(
        inlay,
        dark,
        [
          [0, 0.196],
          [0.464, 0.193],
          [0.671, 0.2],
          [0.873, 0.202]
        ],
        0.012,
        0.018
      )
      if (ss) {
        face.stroke(
          led,
          ivory,
          [
            [0.4, 0.674],
            [0.613, 0.69],
            [0.731, 0.71],
            [0.741, 0.656],
            [0.798, 0.665]
          ],
          0.023,
          0.007
        )
        face.stroke(
          led,
          ivory,
          [
            [0.527, 0.567],
            [0.668, 0.563],
            [0.771, 0.589]
          ],
          0.018,
          0.006
        )
      }
      for (let k = 0; k < (ss ? 1 : 3); k++) {
        const x = ss ? 0.626 : 0.549 + 0.088 * k,
          y = ss ? 0.634 : 0.61 + k * 0.008
        if (!ss)
          face.stroke(
            led,
            ivory,
            [
              [x - 0.038, y + 0.044],
              [x + 0.037, y + 0.05]
            ],
            0.02,
            0.008
          )
        metal.ball(steel, face.at(x, y, 0.017), [0.04, 0.031, 0.013], [0, -s * 0.58, 0])
        glass.ball(0x1c2635, face.at(x, y, 0.029), [0.028, 0.024, 0.014], [0, -s * 0.58, 0])
        led.ball(0xa7c4e3, face.at(x, y, 0.042), [0.014, 0.009, 0.009])
      }
      face.stroke(
        led,
        0xff9a41,
        [
          [0.807, 0.639],
          [0.822, 0.678]
        ],
        0.015,
        0.005
      )
      face.stroke(
        inlay,
        0x17191d,
        [
          [0, 0.709],
          [0.405, 0.707],
          [0.633, 0.72],
          [0.854, 0.758]
        ],
        0.006,
        0.0025
      )
    }
  }
  if (id === 'amg') {
    const nose = (x, y, d = 0) => [x, y, -2.272 + 0.33 * x * x + 0.36 * (y - 0.51) ** 2 - d]
    const grille = surface(nose)
    const cut = [
      [-0.424, 0.694],
      [-0.277, 0.707],
      [0, 0.712],
      [0.277, 0.707],
      [0.424, 0.694],
      [0.438, 0.61],
      [0.397, 0.485],
      [0.342, 0.457],
      [-0.342, 0.457],
      [-0.397, 0.485],
      [-0.438, 0.61]
    ]
    intake(grille, cut, steel)
    for (const s of sides)
      for (let i = 0; i < 7; i++) {
        const x = (i + 0.5) * 0.059
        const pts = [
          [x, 0.467 + (i === 6 ? 0.028 : 0)],
          [x * 1.018, 0.589],
          [x * 1.02, 0.7 - x * x * 0.09]
        ]
        const half = surface(nose, s)
        half.stroke(inlay, trim, pts, 0.015, 0.011)
        half.stroke(metal, silver, pts, 0.027, 0.004)
      }
    inlay.disc(black, [0, 0.583, -2.302], 0.099, 0.012)
    metal.ring(silver, [0, 0.583, -2.315], 0.096, 0.006)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      const p = (r, t) => [Math.sin(a + t) * r, 0.583 + Math.cos(a + t) * r]
      grille.fill(metal, silver, [p(0.093, 0), p(0.016, 1.047), p(0.016, -1.047)], 0.049, 0.0003)
    }
    badge('AMG', -0.249, 0.605, -2.29, 0.085, 0.026)
  }

  if (id === 'gtr') {
    // R35 facelift. The two grilles are separated by the painted bumper.
    const nose = (x, y, d = 0) => [x, y, -2.365 + 0.215 * x * x + 0.216 * x ** 6 + 0.15 * (y - 0.47) - d]
    const face = surface(nose)
    face.fill(
      paint,
      color,
      [
        [-0.52, 0.24],
        [-0.48, 0.681],
        [0.48, 0.681],
        [0.52, 0.24]
      ],
      0
    )
    intake(face, [
      [-0.472, 0.66],
      [0.472, 0.66],
      [0.452, 0.564],
      [0.347, 0.548],
      [-0.347, 0.548],
      [-0.452, 0.564]
    ])
    intake(face, [
      [-0.369, 0.449],
      [0.369, 0.449],
      [0.472, 0.25],
      [-0.472, 0.25]
    ])
    for (let i = 0; i < 5; i++) {
      const y = 0.568 + i * 0.018
      face.stroke(
        inlay,
        0x30343d,
        [
          [-0.443, y],
          [0.443, y]
        ],
        0.016,
        0.003
      )
      const w = 0.437 - 0.017 * i
      face.stroke(
        inlay,
        trim,
        [
          [-w, 0.272 + 0.037 * i],
          [w, 0.272 + 0.037 * i]
        ],
        0.017,
        0.005
      )
    }
    for (const s of sides) {
      const cheek = surface(nose, s)
      intake(cheek, [
        [0.546, 0.381],
        [0.766, 0.444],
        [0.787, 0.244],
        [0.572, 0.246]
      ])
      for (let i = 0; i < 6; i++) {
        const x = 0.592 + 0.058 * (i % 3) + 0.023 * Math.floor(i / 3),
          y = 0.3 + 0.05 * Math.floor(i / 3) + 0.012 * (i % 3)
        const pts = Array.from({ length: 6 }, (_, j) => [
          x + 0.023 * Math.sin((j * Math.PI) / 3),
          y + 0.024 * Math.cos((j * Math.PI) / 3)
        ])
        cheek.fill(led, ivory, pts, 0.018, 0.002)
        cheek.stroke(metal, steel, pts, 0.022, 0.002, true)
      }
      cheek.stroke(
        inlay,
        trim,
        [
          [0.544, 0.416],
          [0.77, 0.489]
        ],
        0.013,
        0.008
      )
    }
  }
  if (id === 'hellcat') {
    for (const side of sides) {
      const point = (u, v) => {
        const l = u * 2 - 1,
          x = side * (0.176 + l * (0.149 - 0.034 * v)),
          z = -1.98 + 0.711 * v + 0.022 * l * l
        const arch = (1 - smooth(Math.abs(l), 0.7, 1)) * (1 - 0.12 * l * l)
        return [
          x,
          hoodHeight(x, z) + spec.radius - 0.348 - 0.006 + (0.078 - 0.076 * smooth(v, 0, 0.99)) * arch,
          z
        ]
      }
      paint.panel(color, 36, 28, point)
      inlay.panel(black, 36, 6, (u, v) => {
        const [x, y, z] = point(u, 0)
        return [x, y - (y - hoodHeight(x, z) + 0.018) * v, z + 0.006]
      })
      inlay.tube(
        dark,
        Array.from({ length: 36 }, (_, i) => point((i + 1) / 37, 0)),
        0.005
      )
      for (let i = 0; i < 3; i++) {
        const x = 0.18 + 0.064 * (i - 1)
        inlay.box(trim, [side * x, hoodHeight(x, -1.98) + 0.022, -1.969], [0.006, 0.057, 0.012])
      }
    }
  }
  if (['sxt', 'rt', 'scat', 'hellcat'].includes(id)) {
    const text = { rt: 'R/T', scat: '392', hellcat: 'SRT', sxt: 'DODGE' }[id]
    badge(text, -0.324, 0.699, -2.228, 0.13, 0.049, id === 'rt' ? '#f52419' : '#dfe2e4')
    for (const s of sides) {
      const z = -2.274
      if (id === 'sxt' || id === 'rt') {
        inlay.disc(black, [s * 0.721, 0.342, z], 0.061, 0.021)
        metal.ring(steel, [s * 0.721, 0.342, z - 0.017], 0.05, 0.005)
        glass.ball(0x648097, [s * 0.721, 0.342, z - 0.023], [0.041, 0.042, 0.019])
      }
    }
  }
  if (id === 'charger' || id === 'chargerSrt') {
    const hot = id === 'chargerSrt'
    const nose = (x, y, d = 0) => [x, y, -2.41 + 0.37 * x * x + 0.337 * x ** 6 - d]
    const grille = surface(nose)
    intake(grille, [
      [-0.501, 0.758],
      [0.501, 0.758],
      [0.416, 0.61],
      [-0.416, 0.61]
    ])
    for (let i = 0; i < 4; i++) {
      const w = 0.416 + 0.013 * i,
        y = 0.636 + 0.03 * i
      grille.stroke(
        inlay,
        trim,
        [
          [-w, y],
          [w, y]
        ],
        0.016,
        0.004
      )
    }
    badge(hot ? 'SRT' : 'R/T', -0.273, 0.67, -2.421, 0.117, 0.048, hot ? '#ebefff' : '#fe3030')
    for (const s of sides) {
      const face = surface(nose, s)
      const cut = [
        [0.467, 0.737],
        [0.702, 0.765],
        [0.853, 0.769],
        [0.849, 0.643],
        [0.769, 0.605],
        [0.509, 0.611]
      ]
      face.fill(glass, 0x131823, cut, 0.009, 0.023)
      face.stroke(
        led,
        ivory,
        [
          [0.499, 0.731],
          [0.712, 0.747],
          [0.821, 0.741],
          [0.834, 0.713],
          [0.823, 0.662],
          [0.774, 0.625],
          [0.529, 0.626]
        ],
        0.022,
        0.0075
      )
      for (const x of [0.582, 0.719]) {
        metal.ball(0x797d85, face.at(x, 0.687, 0.023), [0.052, 0.043, 0.02], [0, -s * 0.56, 0])
        glass.ball(0x222630, face.at(x, 0.687, 0.034), [0.038, 0.034, 0.021])
        led.ball(0xb5cce5, face.at(x, 0.687, 0.057), [0.02, 0.018, 0.01])
      }
      if (hot)
        intake(
          face,
          [
            [0.347, 0.739],
            [0.474, 0.74],
            [0.437, 0.643],
            [0.35, 0.631]
          ],
          steel
        )
      else
        face.stroke(
          led,
          ivory,
          [
            [0.684, 0.297],
            [0.793, 0.319]
          ],
          0.048,
          0.009
        )
    }
  }
  if (id === 'camaro') {
    // The original custom build has a single flat brake material including
    // the deck centre. Recess it and form the paired 2019+ lamp bezels.
    for (const m of body.children) if (m.name === 'camaro · t') m.visible = false
    const rear = (x, y, d = 0) => [x, y, 2.463 - 0.069 * x * x - 0.55 * x ** 4 + d]
    paint.panel(color, 84, 12, (u, v) => {
      const x = (u * 2 - 1) * 0.821
      const roll = Math.max(Math.abs(x) - 0.787, 0) * 3
      return rear(x, 0.804 + 0.159 * v, -0.06 * (1 - smooth(Math.min(v, 1 - v), 0, 0.15)) - roll)
    })
    for (const s of sides) {
      const face = surface(rear, s)
      face.fill(
        inlay,
        black,
        [
          [0.348, 0.946],
          [0.774, 0.952],
          [0.783, 0.849],
          [0.391, 0.821]
        ],
        0.006
      )
      for (let j = 0; j < 2; j++) {
        const x = 0.462 + j * 0.212,
          y = 0.88 + j * 0.014
        const ring = [
          [x - 0.083, y + 0.043],
          [x + 0.09, y + 0.043],
          [x + 0.084, y - 0.039],
          [x - 0.068, y - 0.039]
        ]
        face.fill(glass, 0x4b070e, ring, 0.012, 0.027)
        face.stroke(stop, red, ring, 0.023, 0.01, true)
        face.stroke(
          led,
          0xd6c4bb,
          [
            [x - 0.045, y - 0.004],
            [x + 0.049, y - 0.004]
          ],
          0.02,
          0.007
        )
      }
      // Window sash and door pulls follow the beltline of the sixth-generation coupe.
      inlay.tube(
        black,
        [
          [0.776, 0.978, 0.606],
          [0.744, 1.036, 0.623],
          [0.716, 1.104, 0.646],
          [0.687, 1.166, 0.68],
          [0.654, 1.245, 0.716]
        ].map(([x, y, z]) => [s * x, y, z]),
        0.013
      )
      const line = [
        [0.79, 0.956, -0.596],
        [0.838, 0.905, -0.608],
        [0.872, 0.825, -0.645],
        [0.899, 0.695, -0.676],
        [0.919, 0.536, -0.699],
        [0.931, 0.393, -0.718],
        [0.938, 0.302, -0.729],
        [0.944, 0.285, 0.527],
        [0.943, 0.307, 0.581],
        [0.938, 0.39, 0.613],
        [0.938, 0.56, 0.651],
        [0.916, 0.691, 0.653],
        [0.871, 0.839, 0.648],
        [0.829, 0.911, 0.627],
        [0.782, 0.969, 0.607]
      ]
      for (let i = 1; i < line.length; i++) {
        inlay.tube(
          dark,
          [line[i - 1], line[i]].map(([x, y, z]) => [x * s, y, z]),
          0.0035
        )
      }
      inlay.ball(trim, [s * 0.867, 0.835, 0.456], [0.011, 0.026, 0.104])
      paint.box(color, [s * 0.884, 0.844, 0.461], [0.028, 0.026, 0.172], 0.012)
      metal.box(steel, [s * 0.899, 0.846, 0.461], [0.004, 0.006, 0.146], 0.002)
      inlay.tube(
        black,
        [
          [s * 0.903, 0.234, -0.98],
          [s * 0.948, 0.214, -0.827],
          [s * 0.952, 0.215, 0.616],
          [s * 0.947, 0.222, 0.998]
        ],
        0.018
      )
      led.box(0xffac4e, [s * 0.878, 0.492, -1.937], [0.013, 0.021, 0.097], 0.005, [0, 0.29 * s, 0])
      stop.box(red, [s * 0.857, 0.479, 2.023], [0.014, 0.026, 0.123], 0.005, [0, -s * 0.26, 0])
    }
    inlay.box(dark, [0, 0.906, 2.471], [0.144, 0.034, 0.01], 0.005)
    inlay.box(dark, [0, 0.906, 2.472], [0.051, 0.064, 0.01], 0.005)
    plate(body, 'Plate', [0, 0.538, 2.455], 0.309, 0.151, 'REVLINE', '#f2f4f7', '#12161d')
    badge('SS', 0.294, 0.855, 2.476, 0.076, 0.037, '#d92825')
  }

  if (id === 'gtr' || id === 'camaro') {
    const gt = id === 'gtr'
    // Low swept aerofoil on body-coloured pylons, plus the R35 stop strip.
    const span = gt ? 0.741 : 0.817
    const support = gt ? 0.574 : 0.538
    const blade = (u, v, h) => {
      const x = (u * 2 - 1) * span,
        k = x / span
      return [
        x,
        (gt ? 1.142 : 1.07) - 0.012 * k * k + 0.026 * v - 0.01 * Math.sin(v * Math.PI) + h,
        (gt ? 2.034 : 2.169) + v * (gt ? 0.195 : 0.185) - 0.104 * k * k
      ]
    }
    for (const rise of [-0.024, 0.008]) paint.panel(color, 60, 12, (u, v) => blade(u, v, rise))
    for (const edge of [0, 1]) {
      paint.panel(color, 60, 3, (u, v) => blade(u, edge, -0.024 + 0.032 * v))
      paint.panel(color, 12, 3, (u, v) => blade(edge, u, -0.024 + 0.032 * v))
    }
    for (const s of sides) {
      paint.box(
        color,
        [s * support, gt ? 1.053 : 1.03, gt ? 2.06 : 2.182],
        [gt ? 0.092 : 0.061, gt ? 0.22 : 0.126, 0.111],
        0.02,
        [0.39, 0, -s * 0.19]
      )
    }
    if (gt) stop.box(red, [0, 1.148, 2.232], [0.46, 0.012, 0.008], 0.005)
    else paint.box(color, [0, 1.014, 2.237], [0.094, 0.114, 0.13], 0.021, [0.389, 0, 0])
  }
  if (['m2', 'm3', 'm4', 'm5'].includes(id)) {
    const m2 = id === 'm2',
      m4 = id === 'm4',
      m5 = id === 'm5'
    const depth = m2 ? 2.237 : m4 ? 2.456 : m5 ? 2.531 : 2.386
    const rear = (x, y, d = 0) => [
      x,
      y,
      depth -
        0.105 * x * x -
        0.322 * x ** 6 -
        0.38 * (y - 0.815) * x * x -
        2.46 * Math.max(0, Math.abs(x) - 0.716) ** 2 +
        d
    ]
    for (const s of sides) {
      const face = surface(rear, s)
      const outline = m2
        ? [
            [0.449, 0.86],
            [0.638, 0.903],
            [0.8, 0.918],
            [0.809, 0.79],
            [0.762, 0.761],
            [0.55, 0.737],
            [0.464, 0.761]
          ]
        : [
            [0.291, 0.856],
            [0.459, 0.873],
            [0.569, 0.929],
            [0.787, 0.95],
            [0.839, 0.917],
            [0.82, 0.821],
            [0.713, 0.775],
            [0.403, 0.754],
            [0.309, 0.783]
          ]
      face.fill(glass, 0x4b0c16, outline, 0.003, 0.026)
      face.stroke(inlay, 0x171015, outline, 0.006, 0.004, true)
      const light = m2
        ? [
            [0.475, 0.83],
            [0.592, 0.85],
            [0.653, 0.881],
            [0.774, 0.892],
            [0.787, 0.824],
            [0.742, 0.793],
            [0.569, 0.776]
          ]
        : [
            [0.326, 0.822],
            [0.49, 0.814],
            [0.586, 0.822],
            [0.638, 0.879],
            [0.735, 0.896],
            [0.827, 0.898]
          ]
      face.stroke(stop, red, light, 0.017, m5 ? 0.016 : 0.012)
      if (!m2)
        face.stroke(
          stop,
          red,
          [
            [0.51, 0.851],
            [0.572, 0.892],
            [0.64, 0.912],
            [0.783, 0.922]
          ],
          0.015,
          0.0055
        )
      face.stroke(
        metal,
        steel,
        [
          [0.584, 0.783],
          [0.698, 0.799],
          [0.742, 0.812]
        ],
        0.015,
        0.006
      )
    }
    badge(id.toUpperCase(), 0.345, 0.927, depth - 0.008, 0.074, 0.038)
  }

  // Additional finishes participate in the same damage and light pass.
  for (const [name, b, config] of [
    ['skin', paint, { metalness: 0.675, roughness: 0.185, clearcoat: 1, clearcoatRoughness: 0.052 }],
    ['vents', inlay, { metalness: 0.19, roughness: 0.45 }],
    ['trim', metal, { metalness: 0.72, roughness: 0.24 }],
    ['projectors', glass, { metalness: 0.5, roughness: 0.16, clearcoat: 0.91 }],
    ['day lights', led, null],
    ['rear guides', stop, { emissive: 0xfa1711, emissiveIntensity: 0.36, metalness: 0.29, roughness: 0.26 }]
  ]) {
    if (!b.xyz.length) continue
    const mat = config ? new T.MeshPhysicalMaterial(config) : new T.MeshBasicMaterial({ toneMapped: false })
    const mesh = b.mesh(mat)
    mesh.name = spec.year + ' ' + spec.id + ' ' + name
    body.add(mesh)
    if (b === stop) body.userData.rearGuide = mat
  }
}
