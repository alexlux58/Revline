// Original vehicle lofts. Coordinates in metres. The axial station runs
// from the nose (0) to the tail (1), independent of each car's wheelbase.
import * as T from 'three'
import { surface } from './trim.js'
import { lineupDetails } from './lineupDetails.js'
import { fitBody } from './bodywork.js'
import { bavarianDetails } from './bavarianDetails.js'
import { fitBavarian } from './bavarianBodies.js'

const { lerp: mix, smoothstep: s } = T.MathUtils
const sides = [-1, 1],
  carbon = 0x16181c,
  black = 0x080a10,
  alloy = 0xa7adb9,
  steel = 0x414852
const graphite = () => new T.MeshStandardMaterial({ metalness: 0.47, roughness: 0.29 })
function wing(part, width, deck, height, z, rs) {
  for (const j of sides) {
    const x = j * width
    part.box(carbon, [x, height, z], [0.024, rs ? 0.25 : 0.093, rs ? 0.43 : 0.25], 0.011, [-0.13, 0, 0])
    const leg = 0.44 * x
    part.tube(
      black,
      [
        [leg, deck, z + 0.018],
        [leg, height - 0.08, z - 0.139],
        [leg, height + 0.016, z - 0.127],
        [leg, height + 0.022, z - 0.046],
        [leg, height - 0.004, z]
      ],
      0.026
    )
    part.box(carbon, [leg, deck, z], [0.076, 0.032, 0.215], 0.012)
  }
  part.box(carbon, [0, height, z], [2 * width, 0.037, rs ? 0.31 : 0.228], 0.015, [-0.115, 0, 0])
  if (rs) part.box(steel, [0, height + 0.08, z + 0.127], [2 * width, 0.033, 0.165], 0.015, [-0.36, 0, 0])
}
function gt3(body, spec, color, Batch) {
  const bind = fitBody(body, spec, color)
  const aero = new Batch()
  if (!spec.fitment?.spoiler || spec.fitment.spoiler === 'stock') wing(aero, 0.89, 0.855, 1.333, 1.97, true)
  for (const j of sides) {
    for (let i = 0; i < 5; i++)
      aero.box(carbon, [0.777 * j, 0.846 - i * 0.004, -1.264 + 0.05 * i], [0.126, 0.029, 0.037], 0.009, [
        0.16,
        0,
        -j * 0.16
      ])
    aero.box(black, [j * 0.894, 0.205, -0.007], [0.123, 0.098, 1.719], 0.035)
    aero.box(black, [j * 0.904, 0.373, -0.731], [0.053, 0.406, 0.1], 0.017, [-0.18, 0, 0])
  }
  const mesh = aero.mesh(graphite())
  mesh.name = 'RS · fixed aero'
  body.add(mesh)
  return bind
}

export function fitLineup(body, spec, color, Batch, plate) {
  const { id, wheelbase: wb, radius: r } = spec
  if (bavarianDetails[id]) return fitBavarian(body, spec, color, Batch, plate)
  if (id === 'gt3rs') return gt3(body, spec, color, Batch)
  const [L, W, H, deck, a, b, c, d] = lineupDetails[id].shape
  const crv = id === 'crv',
    jeep = id === 'trackhawk',
    suv = crv || jeep,
    gti = id === 'gti',
    lex = id === 'lfa',
    caddy = id === 'blackwing',
    civic = id === 'civicR'
  const paint = new Batch(),
    details = new Batch(),
    glass = new Batch(),
    stop = new Batch(),
    light = new Batch()
  const low = suv ? 0.206 : lex ? 0.105 : 0.14,
    nose = jeep ? 1.085 : crv ? 1.057 : lex ? 0.699 : caddy ? 0.816 : 0.789
  const wheel = r + (suv ? 0.068 : 0.046)
  const station = t => L * (t - 0.5)
  const arch = t => Math.abs(Math.abs(station(t)) - wb * 0.5)
  const flare = t => 1 - s(arch(t), 0.08, 0.76)
  const lip = t =>
    low +
    (r - low) * (1 - s(arch(t), wheel, wheel + 0.03)) +
    Math.sqrt(Math.max(0, wheel ** 2 - arch(t) ** 2))
  const width = t => W * 0.5 - 0.047 * (1 - flare(t)) - 0.045 * (1 - s(t, 0, 0.12)) - 0.008 * s(t, 0.92, 1)
  const round = (t, u, y) => {
    const h = (y - low) / (shoulder(t) - low)
    const forward = 1 - s(t, 0, 0.119),
      aft = s(t, 0.877, 1)
    const bevel = 0.067 * u ** 2 + 0.137 * u ** 8
    const upper = s(h, 0.659, 1)
    const chin = 0.044 * (1 - s(h, 0, 0.22))
    return (
      station(t) +
      forward * (bevel + chin + (lex ? 0.159 : suv ? 0.071 : 0.108) * upper) -
      aft * (bevel + chin + 0.085 * upper)
    )
  }
  const shoulder = t =>
    mix(nose, deck, s(t, 0, 0.88)) + 0.053 * flare(t) + 0.036 * s(t, 0.02, 0.2) - 0.045 * s(t, 0.9, 1)
  // The sides rise from the rocker or wheel arch up to the belt line.
  // Keep their highlights stable as the lower boundary moves under them.
  function side(t, y, j, depth = 0) {
    const h = (y - low) / (shoulder(t) - low)
    const u =
      1 -
      0.05 * (1 - s(h, 0, 0.37)) -
      0.054 * s(h, 0.85, 1) -
      (0.023 * Math.exp(-((h - 0.55) ** 2) / 0.024) +
        0.011 * Math.exp(-((h - 0.238) ** 2) / 0.004) +
        0.012 * Math.exp(-((h - 0.781) ** 2) / 0.004)) *
        (1 - flare(t))
    return [j * (width(t) * u + depth), y, round(t, u, y)]
  }
  const canopy = t => {
    const ascent = T.MathUtils.clamp((t - a) / (b - a), 0, 1),
      descent = T.MathUtils.clamp((d - t) / (d - c), 0, 1)
    const v = Math.min(ascent, descent)
    return v + v * v * (1 - v)
  }
  const shoulderWidth = t => width(t) * 0.946
  const roofWidth = t => mix(shoulderWidth(t), W * (suv ? 0.386 : 0.354), canopy(t))
  function roof(t, u, off = 0) {
    const rise = canopy(t),
      x = u * roofWidth(t)
    const crown = (1 - u * u) * (0.037 + 0.024 * rise)
    const bulge =
      0.025 * Math.exp(-((Math.abs(u) - 0.72) ** 2) / 0.009) * (1 - s(t, 0.12, a)) * s(t, 0.01, 0.105)
    const y = mix(shoulder(t), H - 0.061, rise) + crown + bulge
    return [x, y + off, round(t, x / width(t), y)]
  }
  const window = (t, v, j, off = 0) => [
    j * (mix(shoulderWidth(t), roofWidth(t), v) + canopy(t) * 0.013 * Math.sin(v * Math.PI) + off),
    mix(shoulder(t), roof(t, 1)[1], v),
    round(t, mix(0.946, roofWidth(t) / width(t), v), mix(shoulder(t), roof(t, 1)[1], v))
  ]
  const line = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n))
  const band = (part, tint, start, end, w, off) =>
    part.panel(tint, 30, 16, (u, v) => roof(mix(start, end, v), (2 * u - 1) * w, off))
  for (const [start, end] of [
    [0, a],
    [a, b],
    [b, c],
    [c, d],
    [d, 1]
  ]) {
    paint.panel(color, 36, 24, (u, v) => roof(mix(start, end, v), 2 * u - 1))
  }
  for (const [start, end] of [
    [a + 0.004, b - 0.001],
    [c + 0.003, d - 0.011]
  ]) {
    band(details, black, start, end, 0.942, 0.006)
    band(glass, 0x1d2636, start + 0.007, end - 0.005, 0.915, 0.009)
  }
  for (const j of sides) {
    paint.panel(color, 214, 17, (u, v) => side(u, mix(lip(u), shoulder(u), v), j))
    // Wheel wells, painted flares and sill trim.
    details.panel(black, 212, 2, (u, v) => side(u, lip(u), j, -0.202 * v))
    for (const axle of sides) {
      const path = line(48, u => {
        const t = 0.5 + (axle * wb * 0.5 + Math.sin(Math.PI * (u - 0.5)) * wheel) / L
        return side(t, lip(t), j, 0.004)
      })
      for (const end of [0, 1]) {
        const t = 0.5 + (axle * wb * 0.5 + (end ? 1 : -1) * (wheel + 0.025)) / L
        const p = side(t, low + 0.02, j)
        if (end) path.push(p)
        else path.unshift(p)
      }
      if (crv) details.tube(carbon, path, 0.028)
      else paint.tube(color, path, 0.013)
    }
    details.box(carbon, [j * (W / 2 - 0.082), low + 0.023, 0], [0.105, 0.069, wb - 2 * wheel - 0.069], 0.018)
    paint.panel(color, 90, 6, (u, v) => window(mix(a, d, u), v, j))
    const st = a + 0.019,
      en = d - (suv ? 0.046 : gti ? 0.043 : 0.067)
    const pane = (mat, tint, first, last, margin, depth) =>
      mat.panel(tint, 63, 7, (u, v) => window(mix(first, last, u), mix(margin, 1 - margin, v), j, depth))
    pane(details, black, st, en, 0.051, 0.009)
    const mid = suv ? 0.566 : lex ? 0.64 : 0.57
    pane(glass, 0x111928, st + 0.011, mid - 0.011, 0.085, 0.013)
    pane(glass, 0x121a26, mid + 0.012, en - 0.01, 0.085, 0.013)
    if (suv) details.tube(black, [window(0.73, 0.056, j, 0.011), window(0.718, 0.945, j, 0.011)], 0.022)
    details.tube(
      alloy,
      line(42, u => window(mix(st, en, u), 0.049, j, 0.014)),
      0.004
    )
    // Door cuts, recessed pulls, pedestal mirrors and mirror lenses.
    const endDoor = lex ? mid : 0.722
    for (const t of [a + 0.028, mid, ...(lex ? [] : [endDoor])]) {
      details.tube(
        black,
        line(26, u => {
          const pt = t - (t === endDoor ? 0.084 : 0.012) * (1 - u) ** 2
          return side(pt, mix(Math.max(lip(pt) + 0.02, low + 0.072), shoulder(pt), u), j, 0.002)
        }),
        0.003
      )
    }
    for (const t of lex ? [mid - 0.035] : [mid - 0.044, endDoor - 0.039]) {
      const p = side(t, shoulder(t) - 0.077, j, 0.008)
      details.ball(black, p, [0.016, 0.024, 0.084])
      paint.box(color, [p[0] + j * 0.017, p[1], p[2]], [0.023, 0.023, 0.157], 0.009)
    }
    details.tube(
      black,
      [window(a + 0.075, 0.16, j), [j * W * 0.525, shoulder(a + 0.075) + 0.095, station(a + 0.078)]],
      0.027
    )
    const x = j * W * 0.532,
      y = shoulder(a + 0.078) + 0.108,
      z = station(a + 0.078)
    details.ball(carbon, [x, y, z], [0.112, 0.065, 0.083])
    details.ball(alloy, [x, y, z + 0.043], [0.096, 0.052, 0.051])
    if (suv)
      details.tube(
        carbon,
        line(26, u => roof(mix(b + 0.006, c - 0.018, u), 0.887 * j, 0.022)),
        0.02
      )
    details.tube(
      black,
      line(30, u => roof(mix(0.035, a - 0.002, u), j * mix(0.61, 0.845, u), 0.003)),
      0.003
    )
    if (lex) {
      const duct = surface((t, h, depth) => side(t, h, j, depth))
      duct.fill(
        details,
        black,
        [
          [0.586, 0.84],
          [0.687, 0.89],
          [0.65, 0.689],
          [0.627, 0.36]
        ],
        0.013,
        0.021
      )
      duct.stroke(
        details,
        steel,
        [
          [0.612, 0.82],
          [0.667, 0.862],
          [0.64, 0.694]
        ],
        0.018,
        0.009
      )
    }
  }
  details.box(black, [0, low + 0.054, 0], [W - 0.46, 0.109, L - 0.45], 0.05)
  if (jeep || civic)
    for (const j of jeep ? sides : [0]) {
      details.panel(black, 22, 5, (u, v) =>
        roof(0.153 + 0.071 * v, j * 0.429 + (2 * u - 1) * (j ? 0.131 : 0.294), 0.009)
      )
      for (let l = 1; l < 5; l++)
        details.tube(
          steel,
          line(12, u => roof(0.153 + 0.013 * l, j * 0.429 + (2 * u - 1) * (j ? 0.124 : 0.285), 0.016)),
          0.005
        )
    }
  const stockSpoiler = !spec.fitment?.spoiler || spec.fitment.spoiler === 'stock'
  if (civic && stockSpoiler) wing(details, 0.718, deck + 0.004, deck + 0.186, station(0.942), false)
  if (caddy && stockSpoiler)
    details.box(carbon, [0, deck + 0.034, station(0.967)], [1.49, 0.05, 0.125], 0.019, [-0.178, 0, 0])
  if (suv || gti) {
    const e = roof(c, 0)
    paint.box(color, [0, e[1] - 0.042, e[2] + 0.095], [1.39, 0.054, 0.226], 0.022)
    stop.box(0xaf070a, [0, e[1] - 0.053, e[2] + 0.208], [0.433, 0.021, 0.008])
  }

  // Both fasciae follow the shell's leading / trailing edge. Project their
  // cut lines, grilles, light guides and reflectors onto that same surface.
  const face =
    t =>
    (x, y, depth = 0) => [x, y, round(t, x / width(t), y) + (t ? depth : -depth)]
  for (const t of [0, 1]) {
    paint.panel(color, 76, 23, (u, v) => {
      const f = 2 * u - 1,
        y = mix(low, roof(t, f)[1], v)
      return face(t)(f * side(t, Math.min(y, shoulder(t)), 1)[0], y)
    })
  }
  const front = surface(face(0)),
    rear = surface(face(1))
  const intake = (part, points, border = steel) => {
    part.fill(details, black, points, 0.008, 0.024)
    part.stroke(details, border, points, 0.013, 0.009, true)
  }
  const vent = (part, w, top, btm, h, taper) => {
    intake(part, [
      [-w, top],
      [w, top],
      [w - taper, btm],
      [-w + taper, btm]
    ])
    for (let k = 1; k < h; k++) {
      const half = w - (taper * k) / h - 0.018
      part.stroke(
        details,
        0x242931,
        [
          [-half, mix(top, btm, k / h)],
          [half, mix(top, btm, k / h)]
        ],
        0.014,
        0.005
      )
    }
  }
  // Light guides sweep around the corners from each fascia onto
  // the fenders, tapering before the front and rear wheel arches.
  function lampWing(t, j, x, y, distance, height, tilt) {
    const front = t === 0,
      sign = front ? 1 : -1
    const point = (u, v, extra) => {
      const h = y + tilt * u - v * height * (1 - u ** 2 * 0.982)
      const end = side(t + sign * distance * Math.max(0, (u - 0.29) / 0.71), h, j, 0.012 + extra)
      if (u >= 0.29) return end
      const pt = face(t)(x * j, h, 0.015 + extra)
      const k = u / 0.29
      return [
        mix(pt[0], end[0], k) + j * 0.018 * Math.sin(k * Math.PI),
        h,
        mix(pt[2], end[2], k) - sign * 0.015 * Math.sin(k * Math.PI)
      ]
    }
    details.panel(front ? 0x131825 : 0x3e0c0f, 24, 6, (u, v) => point(u, v, 0))
    const mat = front ? light : stop
    mat.panel(front ? 0xe2edff : 0xb41217, 24, 2, (u, v) => point(u * 0.926, 0.127 + v * 0.161, 0.003))
    if (!front || jeep)
      mat.panel(front ? 0xdce2ff : 0xb00c0d, 24, 2, (u, v) => point(u * 0.78, 0.739 + v * 0.152, 0.004))
    if (front) details.panel(0xf0782a, 4, 2, (u, v) => point(0.65 + 0.29 * u, 0.31 + v * 0.32, 0.004))
  }
  const n = nose - 0.022
  if (jeep) {
    for (let i = -3; i <= 3; i++) {
      const l = i * 0.125 - 0.049,
        q = i * 0.125 + 0.049
      intake(front, [
        [l, n - 0.043],
        [q, n - 0.043],
        [q, n - 0.217],
        [l, n - 0.217]
      ])
      for (let k = 1; k < 4; k++)
        front.stroke(
          details,
          0x30333a,
          [
            [mix(l, q, k / 4), n - 0.054],
            [mix(l, q, k / 4), n - 0.205]
          ],
          0.012,
          0.004
        )
    }
  } else if (caddy) {
    intake(front, [
      [-0.458, n - 0.047],
      [0, n - 0.028],
      [0.458, n - 0.047],
      [0.353, n - 0.285],
      [0, n - 0.367],
      [-0.353, n - 0.285]
    ])
    for (const j of sides)
      for (let k = -4; k <= 4; k++) {
        const x = k * 0.077
        front.stroke(
          details,
          0x23272d,
          [
            [x, n - 0.064],
            [x + j * 0.044, n - 0.263]
          ],
          0.013,
          0.006
        )
      }
  } else if (crv || civic) vent(front, 0.448, n - 0.028, n - (crv ? 0.353 : 0.194), crv ? 7 : 4, 0.089)
  else vent(front, lex ? 0.443 : 0.517, n - 0.028, n - (lex ? 0.077 : 0.118), 2, 0.027)
  if (!gti)
    vent(
      front,
      caddy ? 0.384 : lex ? 0.344 : 0.469,
      lex ? 0.472 : crv ? 0.573 : jeep ? 0.75 : caddy ? 0.36 : 0.54,
      low + 0.069,
      5,
      lex ? 0.131 : -0.044
    )
  else vent(front, 0.641, 0.55, low + 0.052, 8, -0.134)
  if (gti)
    front.stroke(
      details,
      0xce071e,
      [
        [-0.738, n - 0.037],
        [0.738, n - 0.037]
      ],
      0.018,
      0.011
    )
  front.stroke(
    details,
    carbon,
    [
      [-0.774, low + 0.009],
      [-0.555, low],
      [0.555, low],
      [0.774, low + 0.009]
    ],
    0.024,
    0.021
  )
  const tail = deck - 0.077
  rear.fill(
    details,
    carbon,
    [
      [-0.781, low + 0.165],
      [-0.474, low + 0.221],
      [0.474, low + 0.221],
      [0.781, low + 0.165],
      [0.741, low],
      [-0.741, low]
    ],
    0.009
  )
  rear.fill(
    details,
    0x18191d,
    [
      [-0.246, tail - 0.162],
      [0.246, tail - 0.162],
      [0.214, tail - 0.344],
      [-0.214, tail - 0.344]
    ],
    0.006
  )
  for (const j of sides) {
    const f = surface(face(1), j)
    // Split lines and lower bumper contours pick up the race camera lighting.
    f.stroke(
      details,
      carbon,
      [
        [0.151, tail + 0.054],
        [0.302, tail + 0.018],
        [0.322, tail - 0.157],
        [0.507, tail - 0.212],
        [0.454, tail - (suv ? 0.524 : 0.392)],
        [0, tail - (suv ? 0.524 : 0.392)]
      ],
      0.007,
      0.0035
    )
    f.stroke(
      details,
      steel,
      [
        [0.339, low + 0.202],
        [0.55, low + 0.189],
        [0.721, low + 0.157]
      ],
      0.017,
      0.008
    )
    for (const x of [0.277, 0.37, 0.452])
      details.box(carbon, face(1)(j * x, low + 0.073, 0.024), [0.016, 0.133, 0.095], 0.005, [-0.235, 0, 0])
  }
  const pipe = (x, y, radius) => {
    const pt = rear.at(x, y, 0.04)
    details.disc(black, pt, radius, 0.072)
    details.ring(alloy, [pt[0], y, pt[2] + 0.036], radius, 0.006)
  }
  for (const j of sides) {
    const f = surface(face(0), j),
      h = surface(face(1), j)
    const l = jeep ? 0.451 : gti ? 0.405 : lex ? 0.383 : 0.443,
      right = width(0) * 0.918
    const drop = jeep ? 0.184 : lex ? 0.199 : gti ? 0.14 : 0.119
    lampWing(
      0,
      j,
      right - 0.018,
      n - 0.011,
      lex ? 0.087 : jeep ? 0.046 : gti ? 0.051 : 0.062,
      jeep ? 0.163 : 0.123,
      lex ? 0.077 : 0.036
    )
    if (lex) {
      // Staggered optics sit in a swept triangular cutout.
      f.fill(
        glass,
        black,
        [
          [l, n - 0.175],
          [right - 0.183, n - 0.026],
          [right, n - 0.014],
          [right - 0.018, n - 0.124],
          [l + 0.053, n - 0.193]
        ],
        0.012
      )
      for (let i = 0; i < 3; i++) {
        const x = l + 0.149 + i * 0.087,
          y = n - 0.129 + 0.024 * i
        details.disc(alloy, f.at(x, y, 0.022), 0.038, 0.012)
        light.disc(0xe3eafb, f.at(x, y, 0.032), 0.025, 0.013)
      }
      f.stroke(
        light,
        0xe9f3ff,
        [
          [l + 0.043, n - 0.179],
          [right - 0.027, n - 0.114]
        ],
        0.02,
        0.008
      )
    } else {
      f.fill(
        glass,
        0x0a0d11,
        [
          [l, n - 0.039],
          [right, n - 0.012],
          [right - 0.011, n - 0.13],
          [l + 0.028, n - drop]
        ],
        0.011
      )
      f.stroke(
        light,
        0xf3f9ff,
        [
          [l + 0.014, n - 0.048],
          [right - 0.015, n - 0.028]
        ],
        0.022,
        0.01
      )
      f.stroke(
        light,
        0xdce5ff,
        [
          [l + 0.048, n - drop + 0.019],
          [l + 0.089, n - drop + 0.019],
          [right - 0.024, n - 0.105]
        ],
        0.02,
        0.009
      )
      for (let k = 0; k < 4; k++) {
        const x = l + 0.072 + k * 0.056
        const p = f.at(x, n - 0.077, 0.018)
        details.disc(steel, p, 0.023, 0.009)
        light.disc(0xe3eeff, f.at(x, n - 0.077, 0.023), 0.012, 0.01)
      }
    }
    if (caddy) {
      f.fill(
        details,
        carbon,
        [
          [right - 0.07, n - 0.066],
          [right, n - 0.072],
          [right - 0.008, low + 0.121],
          [right - 0.063, low + 0.15]
        ],
        0.009
      )
      f.stroke(
        light,
        0xf5f8ff,
        [
          [right - 0.048, n - 0.083],
          [right - 0.035, low + 0.145]
        ],
        0.022,
        0.015
      )
    }
    if (!gti) {
      const left = lex ? 0.415 : 0.532,
        top = jeep ? 0.785 : crv ? 0.66 : lex ? 0.46 : 0.484
      intake(
        f,
        [
          [left, top - 0.049],
          [right - (caddy ? 0.092 : 0.033), top],
          [right - (caddy ? 0.099 : 0.063), low + 0.066],
          [left + 0.012, low + 0.079]
        ],
        carbon
      )
      for (let k = 0; k < 3; k++)
        f.stroke(
          details,
          0x282c35,
          [
            [left + 0.027, low + 0.109 + k * 0.047],
            [right - (caddy ? 0.104 : 0.086), low + 0.118 + k * 0.047]
          ],
          0.014,
          0.008
        )
    } else
      for (const [x, y] of [
        [0.488, 0.267],
        [0.532, 0.313],
        [0.573, 0.361],
        [0.563, 0.263],
        [0.491, 0.369]
      ])
        light.disc(0xf1f3fb, f.at(x, y, 0.024), 0.013, 0.012)
    const x = width(1) * 0.929
    if (lex)
      intake(
        h,
        [
          [0.319, tail - 0.144],
          [x, tail - 0.122],
          [x - 0.045, tail - 0.316],
          [0.403, tail - 0.341]
        ],
        carbon
      )
    const start = caddy ? 0.475 : lex ? 0.293 : jeep ? 0.405 : 0.321
    const height = jeep ? 0.185 : caddy ? 0.09 : lex ? 0.119 : 0.139
    const base = tail - height
    lampWing(
      1,
      j,
      x - 0.019,
      tail + 0.016,
      caddy ? 0.061 : suv ? 0.052 : gti ? 0.064 : 0.08,
      height,
      caddy ? 0.023 : 0.038
    )
    h.fill(
      details,
      0x310911,
      [
        [start, tail - 0.011],
        [x, tail + 0.021],
        [x - 0.012, base],
        [start + (jeep ? 0.041 : 0.159), base],
        [start + 0.036, base + 0.032]
      ],
      0.012
    )
    if (jeep) {
      h.stroke(
        stop,
        0xdc140e,
        [
          [start + 0.029, tail - 0.028],
          [x - 0.022, tail - 0.009],
          [x - 0.022, base + 0.027],
          [start + 0.065, base + 0.027]
        ],
        0.02,
        0.017,
        true
      )
      h.stroke(
        details,
        alloy,
        [
          [start + 0.071, tail - 0.081],
          [x - 0.073, tail - 0.076]
        ],
        0.017,
        0.013
      )
    } else if (lex) {
      h.stroke(
        stop,
        0xc70312,
        [
          [start + 0.023, tail - 0.028],
          [x - 0.018, tail - 0.008]
        ],
        0.022,
        0.014
      )
      for (let i = 0; i < 6; i++)
        h.stroke(
          stop,
          0xb60312,
          [
            [start + 0.098 + 0.067 * i, base + 0.061],
            [start + 0.132 + 0.067 * i, base + 0.026]
          ],
          0.02,
          0.011
        )
      for (let i = 0; i < 5; i++)
        h.stroke(
          details,
          steel,
          [
            [0.424, tail - 0.176 - 0.034 * i],
            [x - 0.078, tail - 0.16 - 0.034 * i]
          ],
          0.015,
          0.005
        )
    } else if (gti) {
      for (let i = 0; i < 3; i++) {
        const left = start + 0.077 + i * 0.143
        h.stroke(
          stop,
          0xd0121a,
          [
            [left, base + 0.056],
            [left + 0.041, tail - 0.016],
            [left + 0.119, tail - 0.014]
          ],
          0.024,
          0.014
        )
      }
      h.stroke(
        stop,
        0xe30814,
        [
          [start + 0.048, base + 0.049],
          [x - 0.026, base + 0.027]
        ],
        0.02,
        0.009
      )
    } else {
      h.stroke(
        stop,
        0xc31712,
        [
          [start + 0.018, tail - 0.029],
          [x - 0.016, tail - 0.009],
          [x - 0.02, base + 0.018],
          [start + 0.129, base + 0.025]
        ],
        0.022,
        0.014
      )
      if (!caddy)
        h.stroke(
          stop,
          0xb70c0b,
          [
            [start + 0.075, tail - 0.067],
            [x - 0.083, tail - 0.057]
          ],
          0.022,
          0.009
        )
    }
    h.stroke(
      details,
      0x7c0c15,
      [
        [0.546, low + 0.25],
        [0.733, low + 0.246]
      ],
      0.012,
      0.014
    )
    if (caddy)
      h.stroke(
        stop,
        0xc30b0e,
        [
          [x - 0.029, tail - 0.033],
          [x - 0.061, tail - 0.331]
        ],
        0.023,
        0.022
      )
    if (crv) {
      const path = line(19, u => window(mix(c + 0.004, d - 0.015, u), 0.75, j, 0.025))
      path.push(h.at(x - 0.008, tail - 0.047, 0.014))
      details.tube(black, path, 0.036)
      stop.tube(
        0xcb0d08,
        path.map(([x, y, z]) => [x + j * 0.019, y, z + 0.018]),
        0.024
      )
    }
    if (lex || civic) pipe(j * (lex ? 0.067 : 0.129), low + 0.091, lex ? 0.052 : 0.047)
    else {
      pipe(j * 0.63, low + 0.105, 0.053)
      if (caddy || jeep) pipe(j * 0.507, low + 0.105, 0.053)
    }
  }
  if (lex || civic) pipe(0, low + (lex ? 0.194 : 0.093), 0.059)
  if (civic)
    rear.stroke(
      stop,
      0xe6151d,
      [
        [-0.34, tail - 0.028],
        [0.34, tail - 0.028]
      ],
      0.019,
      0.009
    )
  const badge = jeep ? 'Jeep' : gti ? 'VW' : lex ? 'L' : caddy ? 'V' : 'H'
  const badgeY = n - (jeep ? -0.007 : lex ? 0.105 : crv ? 0.143 : caddy ? 0.161 : 0.078)
  if (!jeep) {
    details.disc(civic ? 0xb61022 : black, front.at(0, badgeY, 0.024), 0.054, 0.017)
    details.ring(alloy, front.at(0, badgeY, 0.036), 0.052, 0.004)
  }
  const lamps = new T.MeshStandardMaterial({ emissive: 0xff0602, emissiveIntensity: 0.23, roughness: 0.15 })
  for (const [kind, part, finish] of [
    [
      'skin',
      paint,
      new T.MeshPhysicalMaterial({
        metalness: 0.59,
        roughness: 0.201,
        clearcoat: 1,
        clearcoatRoughness: 0.063
      })
    ],
    ['trim', details, graphite()],
    [
      'glass',
      glass,
      new T.MeshPhysicalMaterial({ metalness: 0.64, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })
    ],
    ['lamps', stop, lamps],
    ['DRL', light, new T.MeshBasicMaterial({ toneMapped: false })]
  ]) {
    const mesh = part.mesh(finish)
    mesh.name = id + ' ' + kind
    body.add(mesh)
  }
  const emblem = plate(
    body,
    'Emblem',
    front.at(0, badgeY, 0.042),
    jeep ? 0.158 : 0.079,
    0.059,
    badge,
    '#eef0ef'
  )
  if (emblem) emblem.rotation.y = Math.PI
  plate(body, 'Plate', rear.at(0, tail - 0.249, 0.015), 0.32, 0.151, 'REVLINE', '#e7ebee', '#111316')
  plate(
    body,
    'Model',
    rear.at(0, tail - 0.092, 0.017),
    0.243,
    0.05,
    jeep ? 'Jeep' : lex ? 'L E X U S' : gti ? 'G T I' : caddy ? 'V' : civic ? 'TYPE R' : 'CR-V',
    '#d7deeb'
  )
  return braking => {
    lamps.emissiveIntensity = braking ? 2.3 : 0.23
  }
}
