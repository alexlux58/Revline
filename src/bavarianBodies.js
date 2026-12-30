// Two original BMW bodies in metres. Each station t runs from the front
// bumper (0) to the rear (1), with asymmetric overhangs about the axles.
import * as T from 'three'
import { bavarianDetails } from './bavarianDetails.js'
import { surface } from './trim.js'
import { carPaint } from './bodywork.js'

const { lerp: mix, smoothstep: step, clamp } = T.MathUtils
const sides = [-1, 1]
const line = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
const black = 0x06070a,
  shadow = 0x111317,
  metal = 0x4e5562,
  chrome = 0xc2c9d2,
  white = 0xe6f4ff,
  red = 0xd3090a

export function fitBavarian(body, spec, color, Batch, plate) {
  const { id, radius: r, wheelbase: wb } = spec
  const x6 = id === 'x6m'
  const {
    shape: [L, W, H, deck, a, b, c, d],
    nose
  } = bavarianDetails[id]
  const paint = new Batch(),
    trim = new Batch(),
    glass = new Batch(),
    led = new Batch(),
    stop = new Batch()
  const low = x6 ? 0.21 : 0.14,
    tip = x6 ? 1.005 : 0.778
  const z = t => L * t - nose
  const arch = t => Math.abs(Math.abs(z(t)) - wb / 2)
  const flare = t => 1 - step(arch(t), 0.13, 0.791)
  const belt = t =>
    mix(tip, deck, 0.59 * step(t, 0, 0.31) + 0.41 * step(t, 0.14, 0.9)) +
    0.024 * flare(t) -
    0.018 * step(t, 0.94, 1)
  const width = t =>
    W / 2 - (1 - flare(t)) * (x6 ? 0.058 : 0.035) - 0.035 * (1 - step(t, 0, 0.117)) - 0.015 * step(t, 0.92, 1)
  const neck = t => width(t) - (x6 ? 0.107 : 0.079) - flare(t) * (x6 ? 0.045 : 0.025)
  function station(t, x, y) {
    const u = Math.abs(x / width(t)),
      h = (y - low) / (belt(t) - low)
    const sweep = 0.082 * u ** 2 + 0.132 * u ** 8 + 0.038 * (1 - step(h, 0, 0.27))
    return (
      z(t) +
      (sweep + 0.037 * step(h, 0.63, 1) + 0.018 * step(h, 0.92, 1.06)) * (1 - step(t, 0, 0.131)) -
      (sweep + 0.128 * step(h, 0.62, 1) + 0.077 * (1 - step(h, 0, 0.395))) * step(t, 0.872, 1)
    )
  }
  const side = (t, y, j, f = 0) => {
    const h = (y - low) / (belt(t) - low),
      peak = flare(t)
    const hollow = (center, spread) => Math.exp(-(((h - center) / spread) ** 2))
    const inward =
      0.063 * (1 - step(h, 0.04, 0.42)) +
      (1 - peak) * (0.024 * hollow(0.52, 0.17) + 0.017 * hollow(0.229, 0.063) + 0.008 * hollow(0.737, 0.061))
    const x = mix(width(t) - inward, neck(t), step(h, 0.836, 1))
    return [j * (x + f), y, station(t, x, y)]
  }
  const rise = t => {
    const u = clamp((t - a) / (b - a), 0, 1),
      v = clamp((d - t) / (d - c), 0, 1)
    return Math.min(u + u * u * (1 - u), v + v * v * (1 - v))
  }
  const glassWidth = t => mix(neck(t), W * (x6 ? 0.347 : 0.358), rise(t))
  function roof(t, u, off = 0) {
    const x = glassWidth(t) * u
    const cabin = H - 0.055 - 0.042 * ((t - 0.54) / 0.21) ** 2
    const dome = (1 - u * u) * mix(0.041, 0.055, rise(t))
    const ridge =
      0.022 *
      Math.exp(-(((Math.abs(u) - 0.692) / 0.12) ** 2)) *
      step(t, 0.007, 0.105) *
      (1 - step(t, 0.22, a))
    const y = mix(belt(t), cabin, rise(t)) + dome + ridge
    return [x, y + off, station(t, x, y)]
  }
  const pane = (t, v, j, off = 0) => {
    const y = mix(belt(t), roof(t, 1)[1], v)
    const x = mix(neck(t), glassWidth(t), v) + 0.022 * Math.sin(v * Math.PI) * rise(t)
    return [j * (x + off), y, station(t, x, y)]
  }
  // Give every panel a joint along the slope breaks in the glass.
  for (const [t1, t2] of [
    [0, a],
    [a, b],
    [b, c],
    [c, d],
    [d, 1]
  ])
    paint.panel(color, 40, 22, (u, v) => roof(mix(t1, t2, v), u * 2 - 1))
  for (const [start, end, span] of [
    [a + 0.003, b - 0.014, 0.948],
    [c + 0.042, d - 0.012, 0.908],
    [b + 0.006, c - 0.018, 0.784]
  ]) {
    trim.panel(black, 36, 12, (u, v) => roof(mix(start, end, v), (2 * u - 1) * span, 0.004))
    glass.panel(0x182131, 36, 12, (u, v) =>
      roof(mix(start + 0.008, end - 0.005, v), (2 * u - 1) * (span - 0.029), 0.008)
    )
  }
  trim.box(black, [0, low + 0.033, z(0.5)], [W - 0.46, 0.066, L - 0.605], 0.022)
  for (const j of sides) {
    const lip = t => {
      const rad = r + (x6 ? 0.082 : 0.055) + (z(t) > 0 ? 0.004 : 0)
      return (
        low +
        (r - low) * (1 - step(arch(t), rad, rad + 0.032)) +
        Math.sqrt(Math.max(0, rad ** 2 - arch(t) ** 2))
      )
    }
    paint.panel(color, 242, 27, (t, v) => side(t, mix(lip(t), belt(t), v), j))
    trim.panel(black, 242, 3, (t, v) => side(t, lip(t) - v * 0.015, j, -v * 0.223))
    // A recessed inner liner hides the opposite body skin at full lock.
    trim.panel(black, 242, 1, (t, v) => {
      const [x, y, z] = side(t, lip(t) - 0.015, j, -0.223)
      return [x, mix(y, low, v), z]
    })
    for (const axle of sides) {
      const rad = r + (x6 ? 0.082 : 0.055) + (axle > 0 ? 0.004 : 0)
      const crown = (u, depth, extra) => {
        const theta = (u - 0.5) * Math.PI
        const t = (nose + (axle * wb) / 2 + Math.sin(theta) * (rad + extra)) / L
        return side(t, r + Math.cos(theta) * (rad + extra), j, depth)
      }
      paint.panel(color, 58, 6, (u, v) => crown(u, 0.013 * Math.cos(v * 2), v * (x6 ? 0.057 : 0.036)))
      paint.tube(
        color,
        line(48, u => crown(u, 0.008, 0.006)),
        0.009
      )
    }
    // Chrome window frame with rising rear kick and split rear quarter glass.
    paint.panel(color, 98, 8, (u, v) => pane(mix(a, d, u), v, j))
    const start = a + 0.016,
      mid = x6 ? 0.546 : 0.534,
      end = x6 ? 0.802 : 0.792
    const panel = (t, v, off) =>
      pane(t, mix(0.058 + step(t, 0.665, end) * (x6 ? 0.136 : 0.024), 0.891, v), j, off)
    const lateral = (u, v) => mix(start + 0.018 * v, end - 0.027 * (1 - v) ** 4 - 0.007 * v ** 6, u)
    trim.panel(black, 86, 9, (u, v) => panel(lateral(u, v), v, 0.009))
    for (const [from, to] of [
      [start, mid - 0.009],
      [mid + 0.009, 0.706],
      [0.713, end]
    ]) {
      glass.panel(0x101a29, 31, 8, (u, v) => {
        const l = from === start ? lateral(0, v) + 0.008 : from
        const q = to === end ? lateral(1, v) - 0.008 : to
        return panel(mix(l, q, u), mix(0.05, 0.956, v), 0.013)
      })
    }
    const border = x6 ? shadow : chrome
    for (const end of [0, 1]) {
      trim.tube(
        border,
        line(64, u => panel(lateral(u, end), end, 0.014)),
        0.007
      )
      trim.tube(
        border,
        line(14, v => panel(lateral(end, v), v, 0.014)),
        0.007
      )
    }
    for (const t of [start + 0.008, mid, 0.711]) {
      trim.tube(
        shadow,
        line(28, u => {
          const pt = t + (t === 0.711 ? -0.071 : t === mid ? -0.008 : 0.008) * (1 - u) ** 2
          return side(pt, mix(Math.max(lip(pt), low + 0.052), belt(pt), u), j, 0.003)
        }),
        0.0026
      )
    }
    for (const t of [mid - 0.042, 0.667]) {
      const [x, y, q] = side(t, belt(t) - (x6 ? 0.119 : 0.099), j, 0.007)
      trim.ball(shadow, [x, y, q], [0.009, 0.022, 0.091])
      paint.box(color, [x + j * 0.011, y, q], [0.024, 0.023, 0.151], 0.01)
      if (!x6) trim.box(chrome, [x + j * 0.027, y, q], [0.005, 0.008, 0.131], 0.002)
    }
    const mirrorT = start + 0.041
    const x = j * (W / 2 + 0.072),
      y = belt(mirrorT) + 0.095,
      q = z(mirrorT)
    trim.tube(shadow, [pane(mirrorT, 0.18, j), [x - j * 0.05, y - 0.019, q]], 0.029)
    trim.ball(shadow, [x, y, q], [0.12, 0.066, 0.083])
    ;(x6 ? trim : paint).ball(x6 ? 0x191e26 : color, [x, y + 0.016, q - 0.012], [0.122, 0.057, 0.081])
    trim.ball(chrome, [x, y, q + 0.058], [0.095, 0.047, 0.027])
    trim.tube(
      chrome,
      line(10, u => [x + j * 0.105 * u, y + 0.004, q - 0.094 + 0.042 * u ** 2]),
      0.004
    )
    trim.tube(
      shadow,
      line(22, u => roof(mix(0.026, a - 0.002, u), j * mix(0.595, 0.836, u), 0.003)),
      0.0026
    )
    const sill = (wb - 2 * r - 0.246) / 2
    trim.box(shadow, [j * (W / 2 - 0.087), low + 0.034, 0], [0.119, 0.073, 2 * sill], 0.018)
    if (x6) {
      const vent = surface((t, y, e) => side(t, y, j, e))
      vent.fill(
        trim,
        shadow,
        [
          [0.288, 0.79],
          [0.336, 0.809],
          [0.318, 0.671],
          [0.287, 0.642]
        ],
        0.009,
        0.008
      )
      vent.stroke(
        trim,
        metal,
        [
          [0.29, 0.76],
          [0.322, 0.784]
        ],
        0.014,
        0.007
      )
    } else {
      trim.tube(
        chrome,
        [
          side(0.265, 0.512, j, 0.007),
          side(0.272, 0.32, j, 0.007),
          side(0.291, 0.267, j, 0.009),
          ...line(17, u => side(mix(0.305, 0.675, u), 0.271 + 0.018 * u, j, 0.009))
        ],
        0.012
      )
      for (const shift of [0, 0.011])
        trim.tube(
          0xc8b687,
          line(75, u => {
            const t = mix(0.088, 0.908, u)
            return side(t, belt(t) - 0.057 + shift, j, 0.006)
          }),
          0.0023
        )
    }
  }
  const face =
    t =>
    (x, y, f = 0) => [x, y, station(t, x, y) + (t ? f : -f)]
  for (const t of [0, 1]) {
    paint.panel(color, 88, 31, (u, v) => {
      const f = u * 2 - 1,
        y = mix(low, roof(t, f)[1], v)
      return face(t)(side(t, Math.min(y, belt(t)), 1)[0] * f, y)
    })
  }
  const front = surface(face(0)),
    rear = surface(face(1))
  // The main lamp lens lies on the fascia, with a tapered extension running
  // down the fender. Keep the lamp guides just clear of their backing panels.
  const headlights = tip - 0.038,
    tail = deck - 0.077
  function wing(t, j, top, height) {
    const point = (u, v, extra = 0) => {
      const y = top + (t ? 0.019 : 0.033) * u - height * (1 - u ** 2) * v
      // Curl the last 4 cm of the lens around the panel join.
      const k = clamp(u * 5, 0, 1)
      const q = side(t + (t ? -0.071 : 0.083) * Math.max(0, (u - 0.2) / 0.8), y, j, 0.012 + extra)
      if (k === 1) return q
      const x = side(t, top, j)[0] + j * (0.033 * v - 0.035)
      const p = face(t)(x, y, 0.019 + extra)
      return [
        mix(p[0], q[0], k) + j * 0.014 * Math.sin(Math.PI * k),
        y,
        mix(p[2], q[2], k) + (t ? 1 : -1) * 0.023 * Math.sin(Math.PI * k)
      ]
    }
    glass.panel(t ? 0x4e0712 : 0x12181e, 26, 6, (u, v) => point(u, v))
    ;(t ? stop : led).panel(t ? red : white, 26, 2, (u, v) => point(u * 0.875, 0.19 + 0.109 * v, 0.005))
    if (!t) trim.panel(0xff8621, 12, 2, (u, v) => point(0.58 + 0.34 * u, 0.47 + 0.19 * v, 0.005))
  }
  const grille = (f, points, finish = shadow, rad = 0.01) => {
    f.fill(trim, black, points, 0.009, 0.027)
    f.stroke(trim, finish, points, 0.016, rad, true)
  }
  const ductTop = x6 ? 0.638 : 0.354
  const ductW = x6 ? 0.404 : 0.456
  const ductBase = low + 0.052
  grille(front, [
    [-ductW, ductTop],
    [ductW, ductTop],
    [ductW + 0.067, ductBase],
    [-ductW - 0.067, ductBase]
  ])
  for (let k = 1; k < 6; k++) {
    const v = k / 6,
      y = mix(ductTop, ductBase, v),
      half = ductW + 0.067 * v - 0.013
    front.stroke(
      trim,
      0x252935,
      [
        [-half, y],
        [half, y]
      ],
      0.014,
      0.005
    )
  }
  front.stroke(
    trim,
    x6 ? shadow : metal,
    [
      [-0.804, low + 0.026],
      [-0.562, low + 0.015],
      [0, low + 0.013],
      [0.562, low + 0.015],
      [0.804, low + 0.026]
    ],
    0.025,
    0.019
  )
  // Diffuser, side reflectors and four rolled exhaust finishers.
  rear.fill(
    trim,
    shadow,
    [
      [-0.806, low + 0.162],
      [-0.335, low + 0.216],
      [0.335, low + 0.216],
      [0.806, low + 0.162],
      [0.761, low],
      [-0.761, low]
    ],
    0.009
  )
  const plateY = tail - (x6 ? 0.321 : 0.232)
  rear.fill(
    trim,
    0x171b20,
    [
      [-0.254, plateY + 0.098],
      [0.254, plateY + 0.098],
      [0.203, plateY - 0.098],
      [-0.203, plateY - 0.098]
    ],
    0.008
  )
  if (!x6) {
    rear.stroke(
      trim,
      chrome,
      [
        [-0.811, tail - 0.027],
        [0.811, tail - 0.027]
      ],
      0.023,
      0.011
    )
    rear.stroke(
      stop,
      red,
      [
        [-0.797, tail - 0.049],
        [0.797, tail - 0.049]
      ],
      0.024,
      0.007
    )
    rear.stroke(
      trim,
      chrome,
      [
        [-0.782, low + 0.18],
        [0, low + 0.219],
        [0.782, low + 0.18]
      ],
      0.016,
      0.008
    )
  }
  for (const j of sides) {
    const f = surface(face(0), j),
      h = surface(face(1), j)
    const top = headlights + 0.014
    const kidney = x6
      ? [
          [0.014, top - 0.009],
          [0.389, top],
          [0.458, top - 0.074],
          [0.401, top - 0.268],
          [0.31, top - 0.319],
          [0.052, top - 0.319],
          [0.014, top - 0.278]
        ]
      : [
          [0.012, top],
          [0.369, top - 0.009],
          [0.428, top - 0.058],
          [0.371, top - 0.292],
          [0.32, top - 0.324],
          [0.041, top - 0.324],
          [0.012, top - 0.28]
        ]
    grille(f, kidney, x6 ? 0x191c23 : chrome, x6 ? 0.018 : 0.015)
    if (x6) {
      for (let i = 1; i < 7; i++) {
        const y = top - 0.043 * i
        f.stroke(
          trim,
          0x363941,
          [
            [0.03, y],
            [0.39 - 0.011 * Math.abs(i - 3), y]
          ],
          0.022,
          0.008
        )
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const x = 0.044 + 0.036 * i
        f.stroke(
          trim,
          0x636b77,
          [
            [x, top - 0.014],
            [x - (0.017 * i) / 10, top - 0.308]
          ],
          0.018,
          0.006
        )
      }
    }
    const n = headlights,
      inner = x6 ? 0.448 : 0.413
    const outer = side(0, n, j)[0] * j + 0.006
    const drop = x6 ? 0.104 : 0.117
    const lens = [
      [inner, n - 0.042],
      [outer, n],
      [outer + 0.043, n - drop],
      [inner + 0.029, n - drop - 0.025]
    ]
    f.fill(glass, 0x0b1015, lens, 0.014)
    f.stroke(trim, shadow, lens, 0.018, 0.005, true)
    wing(0, j, n, drop)
    for (const i of [0, 1]) {
      const x = inner + 0.045 + i * 0.158,
        y = n - 0.068 + i * 0.016
      trim.disc(metal, f.at(x + 0.059, y - 0.01, 0.018), 0.028, 0.016)
      glass.disc(0x526b86, f.at(x + 0.059, y - 0.01, 0.03), 0.021, 0.013)
      const guide = x6
        ? [
            [x + 0.011, y + 0.027],
            [x + 0.092, y + 0.027],
            [x + 0.126, y - 0.016],
            [x + 0.105, y - 0.033]
          ]
        : [
            [x, y - 0.008],
            [x + 0.027, y - 0.04],
            [x + 0.091, y - 0.037],
            [x + 0.121, y - 0.004]
          ]
      f.stroke(led, white, guide, 0.038, 0.008)
    }
    if (!x6)
      f.stroke(
        led,
        white,
        [
          [inner + 0.035, n - 0.043],
          [outer - 0.017, n - 0.013]
        ],
        0.028,
        0.004
      )
    const l = x6 ? 0.537 : 0.574,
      right = x6 ? 0.851 : 0.804
    const high = x6 ? 0.72 : 0.456
    const corner = x6
      ? [
          [l + 0.092, high - 0.051],
          [right, high],
          [right - 0.01, ductBase + 0.059],
          [l + 0.074, ductBase + 0.013],
          [l - 0.031, 0.456]
        ]
      : [
          [l - 0.096, high - 0.044],
          [right, high],
          [right - 0.042, ductBase + 0.025],
          [l, ductBase + 0.033]
        ]
    grille(f, corner)
    if (x6) {
      f.stroke(
        trim,
        shadow,
        [
          [right - 0.02, high - 0.008],
          [l - 0.035, 0.427],
          [l + 0.045, ductBase]
        ],
        0.027,
        0.032
      )
      f.stroke(
        trim,
        metal,
        [
          [l - 0.014, 0.435],
          [right - 0.045, 0.468]
        ],
        0.032,
        0.009
      )
      f.stroke(
        trim,
        shadow,
        [
          [l + 0.066, ductBase + 0.046],
          [right - 0.046, ductBase + 0.088]
        ],
        0.032,
        0.023
      )
    } else {
      for (let i = 0; i < 3; i++)
        f.stroke(
          trim,
          i === 2 ? chrome : 0x363a40,
          [
            [l - 0.015, 0.27 + i * 0.052],
            [right - 0.031, 0.288 + i * 0.052]
          ],
          0.021,
          i === 2 ? 0.011 : 0.006
        )
    }
    f.stroke(
      trim,
      shadow,
      [
        [inner + 0.062, n - drop - 0.074],
        [0.792, n - drop - 0.038]
      ],
      0.006,
      0.0027
    )
    for (const x of [0.376, 0.785]) trim.disc(metal, f.at(x, high + 0.067, 0.008), 0.011, 0.008)
    const edge = side(1, tail + 0.016, j)[0] * j
    const start = x6 ? 0.262 : 0.326,
      ht = x6 ? 0.111 : 0.133
    const tailLamp = [
      [start, tail - 0.014],
      [edge, tail + 0.016],
      [edge + 0.032, tail - ht],
      [edge - 0.251, tail - ht],
      [start + 0.027, tail - 0.075]
    ]
    h.fill(glass, 0x510918, tailLamp, 0.015)
    h.stroke(trim, shadow, tailLamp, 0.017, 0.006, true)
    wing(1, j, tail + 0.016, ht + 0.016)
    h.stroke(
      stop,
      red,
      [
        [start + 0.028, tail - 0.039],
        [edge - 0.011, tail - 0.009],
        [edge - 0.034, tail - ht + 0.024],
        [edge - 0.204, tail - ht + 0.027]
      ],
      0.026,
      0.011
    )
    h.stroke(
      stop,
      0xb0090c,
      [
        [start + 0.047, tail - 0.061],
        [edge - 0.037, tail - 0.035]
      ],
      0.028,
      0.007
    )
    if (x6) {
      h.fill(
        trim,
        shadow,
        [
          [0.718, tail - 0.194],
          [0.861, tail - 0.151],
          [0.809, low + 0.239],
          [0.757, low + 0.209]
        ],
        0.011
      )
      h.stroke(
        trim,
        metal,
        [
          [0.837, tail - 0.216],
          [0.774, low + 0.232]
        ],
        0.019,
        0.007
      )
    }
    h.stroke(
      trim,
      0x7a0c16,
      [
        [0.527, low + 0.248],
        [0.755, low + 0.235]
      ],
      0.021,
      0.013
    )
    h.stroke(
      trim,
      shadow,
      [
        [0.412, tail + 0.028],
        [0.469, tail - 0.145],
        [0.554, plateY - 0.102],
        [0, plateY - 0.129]
      ],
      0.012,
      0.003
    )
    for (const x of [0.187, 0.313])
      trim.box(black, h.at(x, low + 0.068, 0.038), [0.017, 0.123, 0.103], 0.007, [-0.257, 0, 0])
    for (const x of [0.502, 0.627]) {
      const pos = h.at(x, low + 0.091, 0.039)
      trim.disc(black, pos, 0.055, 0.089)
      trim.ring(x6 ? metal : chrome, h.at(x, low + 0.091, 0.085), 0.054, 0.007)
      trim.ring(0x22252a, h.at(x, low + 0.091, 0.086), 0.046, 0.004)
    }
  }
  if (!spec.fitment?.spoiler || spec.fitment.spoiler === 'stock') {
    const blade = x6 ? trim : paint
    const p = (u, v) =>
      roof(0.961 + 0.032 * v, (u * 2 - 1) * 0.911, 0.005 + 0.039 * v * (1 - 0.91 * (2 * u - 1) ** 6))
    blade.panel(x6 ? shadow : color, 32, 6, p)
    blade.panel(x6 ? shadow : color, 32, 2, (u, v) => {
      const pt = p(u, 1)
      pt[1] -= v * 0.048
      return pt
    })
  }
  // Coupe SUV motorsport bars and small blue-and-white roundels.
  if (x6)
    for (let i = 0; i < 3; i++) {
      const x = 0.342 + 0.016 * i
      trim.tube(
        [0x81e4ff, 0x1f3bb1, 0xe43d33][i],
        [front.at(x, 0.83, 0.037), front.at(x + 0.016, 0.86, 0.037)],
        0.007
      )
    }
  function crest(point, angle) {
    const [x, y, q] = point
    const put = (dx, dy, f) => [
      x + dx,
      y + dy * Math.cos(angle) - f * Math.sin(angle),
      q + dy * Math.sin(angle) + f * Math.cos(angle)
    ]
    trim.add(new T.CylinderGeometry(0.049, 0.049, 0.011, 32), black, point, [angle + Math.PI / 2, 0, 0])
    trim.add(new T.TorusGeometry(0.048, 0.0035, 5, 32), chrome, put(0, 0, 0.006), [angle, 0, 0])
    for (let i = 0; i < 4; i++) {
      trim.panel(i % 2 ? 0xffffff : 0x0086da, 9, 1, (u, v) => {
        const theta = ((u + i) * Math.PI) / 2
        return put(Math.cos(theta) * v * 0.033, Math.sin(theta) * v * 0.033, 0.007)
      })
    }
  }
  crest(roof(0.017, 0, 0.006), -1.78)
  crest(rear.at(0, tail + 0.019, 0.037), 0.085)

  const lamps = new T.MeshStandardMaterial({ emissive: 0xff0803, emissiveIntensity: 0.23, roughness: 0.14 })
  for (const [name, part, finish] of [
    ['skin', paint, carPaint(0xffffff)],
    ['trim', trim, new T.MeshStandardMaterial({ metalness: 0.56, roughness: 0.264 })],
    [
      'glass',
      glass,
      new T.MeshPhysicalMaterial({
        metalness: 0.57,
        roughness: 0.138,
        clearcoat: 1,
        clearcoatRoughness: 0.073
      })
    ],
    ['lamps', stop, lamps],
    ['DRL', led, new T.MeshBasicMaterial({ toneMapped: false })]
  ]) {
    if (!part.indices.length) continue
    const mesh = part.mesh(finish)
    mesh.name = id + ' ' + name
    body.add(mesh)
  }
  plate(body, 'Plate', rear.at(0, plateY, 0.029), 0.323, 0.15, 'REVLINE', '#f2f2ef', '#111419')
  if (x6) {
    plate(body, 'Model', rear.at(0.336, tail - 0.132, 0.015), 0.124, 0.041, 'X6 M', '#f5f6f8')
  } else {
    plate(body, 'Model', rear.at(0.367, tail - 0.155, 0.019), 0.082, 0.041, 'B7', '#edf3ff')
    plate(body, 'Emblem', rear.at(-0.359, tail - 0.155, 0.019), 0.196, 0.039, 'A L P I N A', '#edf3ff')
    const lip = plate(body, 'Emblem', front.at(0, 0.401, 0.017), 0.286, 0.039, 'A L P I N A', '#edf3ff')
    if (lip) lip.rotation.y = Math.PI
  }
  return braking => {
    lamps.emissiveIntensity = braking ? 2.3 : 0.23
  }
}
