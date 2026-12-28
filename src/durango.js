// Original modeller's surface stations in metres, based on the 2023 Hellcat.
// Wheel hubs remain in Revline space. Negative Z points toward the grille.
import * as T from 'three'
const { lerp: mix, smoothstep: smooth } = T.MathUtils
const sides = [-1, 1],
  F = -2.14,
  R = 2.3,
  base = 0.232
const black = 0x07080a,
  carbon = 0x15171b,
  ink = 0x23262a,
  steel = 0x5a6068,
  bright = 0xc5cbd1
const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
const bell = (d, w) => Math.exp(-(d * d) / (w * w))
const band = (x, a, b, f) => smooth(x, a - f, a) * (1 - smooth(x, b, b + f))
// Hermite interpolation through the centre line of the hood, windscreen,
// roof and D-pillars. Station triples are Z, height, slope.
const section = [
  [-2.14, 1.039, 1.095],
  [-2.095, 1.086, 0.71],
  [-1.934, 1.155, 0.28],
  [-1.43, 1.219, 0.076],
  [-1.1, 1.235, 0.04],
  [-0.946, 1.257, 0.43],
  [-0.536, 1.536, 0.625],
  [-0.298, 1.659, 0.34],
  [-0.066, 1.717, 0.137],
  [0.525, 1.765, 0.027],
  [1.261, 1.778, 0],
  [1.885, 1.759, -0.09],
  [1.995, 1.723, -0.81],
  [2.24, 1.318, -1.64],
  [2.3, 1.248, -0.44]
]
function height(z) {
  let i = 1
  while (i < section.length - 1 && z > section[i][0]) i++
  const [a, y0, m] = section[i - 1],
    [b, y1, n] = section[i],
    d = b - a,
    t = (z - a) / d
  return y0 + (y1 - y0) * t * t * (3 - 2 * t) + t * (1 - t) * d * (m * (1 - t) - n * t)
}
const belt = z => 1.137 + 0.036 * z
const crown = z => 0.036 + 0.048 * band(z, -0.32, 1.87, 0.56)
const top = z => height(z) - crown(z)
function width(z, y) {
  const dz = Math.abs(Math.abs(z) - 1.521)
  const t = y - belt(z)
  const blend = band(z, -0.77, 0.954, 0.284)
  const swell = 0.0265 * bell(dz, 0.56) + 0.009 * bell(dz, 0.65) * bell(y - 0.868, 0.09)
  const mould = 0.021 * bell(y - (0.69 + 0.019 * z), 0.035) * blend - 0.018 * bell(y - 0.75, 0.069) * blend
  return (
    0.914 +
    swell +
    mould +
    0.01 * bell(t + 0.073, 0.037) -
    0.023 * bell(y - 0.327, 0.112) -
    0.032 * (1 - smooth(y, 0.242, 0.355)) -
    0.021 * bell(y - 0.499, 0.142) -
    0.042 * smooth(t, -0.137, 0.064) -
    0.245 * Math.max(0, t - 0.008) -
    0.036 * smooth(t, 0.413, 0.557) +
    0.018 * bell(z - 2.26, 0.21) * bell(y - 0.568, 0.214)
  )
}
function face(back, u, y, d = 0) {
  const a = Math.abs(u)
  const bend = 0.237 * a * a + 0.222 * a ** 6 + 0.541 * a ** 16
  const z = back ? R : F
  const nose =
    -2.422 +
    0.092 * (1 - smooth(y, 0.219, 0.389)) -
    0.027 * bell(y - 0.699, 0.08) +
    0.031 * bell(y - 0.582, 0.041) +
    0.011 * smooth(y, 0.77, 1)
  const hatch =
    2.586 -
    0.047 * (1 - smooth(y, 0.27, 0.506)) +
    0.036 * bell(y - 0.582, 0.074) -
    0.043 * band(y, 0.723, 0.891, 0.089) * (1 - smooth(a, 0.69, 0.82)) -
    0.052 * smooth(y, 1.04, 1.248)
  return [u * width(z, y), y, mix(back ? hatch : nose, z, bend) + (back ? d : -d)]
}
const flank = (s, z, y, d = 0) => [s * (width(z, y) + d), y, z]
function deck(z, u, d = 0) {
  const a = Math.abs(u)
  const hood = band(z, -1.927, -1.225, 0.142)
  const y =
    height(z) -
    crown(z) * (0.51 * a * a + 0.49 * a ** 12) +
    hood *
      (0.014 * bell(a - 0.707, 0.074) - 0.015 * bell(a - 0.557, 0.109) + 0.021 * (1 - smooth(a, 0.27, 0.457)))
  const x = u * width(z, top(z))
  const end = z < 0 ? F : R
  const falloff = z < 0 ? 1 - smooth(z, F, -1.281) : smooth(z, 1.861, R)
  const bevel = (z > 0 ? -0.039 : 0.036) * (1 - a ** 5)
  const q = z + (face(z > 0, u, top(end))[2] + bevel - end) * falloff
  return [x, y + d, q]
}
// Fill a curved panel from a closed edge. The local parametrisation places
// the light guides and louvres on the same surface as their housings.
function patch(batch, tint, project, outline, depth, origin, n = 4) {
  const edge = new T.CatmullRomCurve3(
    outline.map(([x, y]) => new T.Vector3(x, y, 0)),
    true,
    'catmullrom',
    0.22
  )
  const centre =
    origin || outline.reduce(([u, v], [x, y]) => [u + x / outline.length, v + y / outline.length], [0, 0])
  batch.panel(tint, outline.length * n, 7, (t, v) => {
    const p = edge.getPoint(t)
    return project(mix(centre[0], p.x, v), mix(centre[1], p.y, v), depth)
  })
}
function stripe(batch, tint, project, points, depth, radius, closed = false) {
  const guide = new T.CatmullRomCurve3(
    points.map(([a, b]) => new T.Vector3(a, b, 0)),
    closed,
    'catmullrom',
    0.22
  )
  const n = points.length * 6
  const section = Array.from({ length: closed ? n : n + 1 }, (_, i) => {
    const p = guide.getPoint(i / n)
    return project(p.x, p.y, depth)
  })
  batch.tube(tint, section, radius, closed)
}

export function fitDurango(body, spec, color, Batch, plate) {
  const shell = new Batch(),
    rim = new Batch(),
    trim = new Batch(),
    window = new Batch(),
    glass = new Batch(),
    polish = new Batch(),
    lens = new Batch(),
    marker = new Batch(),
    brake = new Batch()
  // Symmetric openings with a nearly vertical tangent at the rocker.
  const arch = 0.438,
    axle = spec.wheelbase * 0.5,
    hub = 0.375
  const archPoint = (z0, t, extra = 0) => {
    const phi = mix(-0.245, Math.PI + 0.245, t),
      r = arch + extra
    return [z0 + r * Math.cos(phi), hub + (r + 0.038) * Math.sin(phi)]
  }
  const low = z => {
    const dz = Math.abs(Math.abs(z) - axle)
    if (dz >= arch) return base
    return hub + (arch + 0.038) * Math.sqrt(Math.max(0, 1 - (dz / arch) ** 2))
  }
  // Sample close to each arch to maintain the same cut line as the lip.
  const stations = [F, R, ...samples(87, t => mix(F, R, t))]
  for (const s of sides) {
    stations.push(
      s * axle - arch,
      s * axle + arch,
      ...samples(52, t => s * axle + arch * Math.cos(t * Math.PI))
    )
  }
  const rails = [...new Set(stations)].sort((a, b) => a - b)
  for (const s of sides) {
    const start = shell.normals.length
    shell.panel(color, rails.length - 1, 58, (u, v) => {
      const z = rails[Math.round(u * (rails.length - 1))]
      // Place loops along the shoulder line. A uniform height grid moving
      // with the arches would pull specular highlights across the D-pillar.
      const floor = low(z),
        ceiling = top(z),
        shoulder = belt(z)
      const waist = shoulder - 0.16,
        seam = Math.min(shoulder + 0.016, ceiling - 0.036)
      const lower = Math.max(floor + 0.029, 0.609 + 0.019 * z)
      const row = v * 58
      const y =
        row < 14
          ? mix(floor, lower, row / 14)
          : row < 30
            ? mix(lower, waist, (row - 14) / 16)
            : row < 40
              ? mix(waist, seam, (row - 30) / 10)
              : mix(seam, ceiling, (row - 40) / 18)
      return flank(s, z, y)
    })
    // The vertical skin grid widens over the arches. Use surface derivatives
    // for the normals so the irregular triangles don't kink the reflections.
    for (let k = start; k < shell.normals.length; k += 3) {
      const y = shell.xyz[k + 1],
        z = shell.xyz[k + 2],
        step = 0.001
      const dy = (width(z, y + step) - width(z, y - step)) / (2 * step)
      const dz = (width(z + step, y) - width(z - step, y)) / (2 * step)
      const sign = 1 / Math.hypot(1, dy, dz)
      shell.normals[k] = -sign
      shell.normals[k + 1] = s * dy * sign
      shell.normals[k + 2] = s * dz * sign
    }
    for (const a of sides) {
      const centre = a * axle
      const lip = (u, t, d) => {
        const [z, y] = archPoint(centre, t, u)
        return flank(s, z, y, d)
      }
      shell.panel(color, 65, 10, (t, v) =>
        lip(-0.017 + 0.067 * v, t, 0.005 + 0.016 * Math.sin(Math.PI * Math.sqrt(v)))
      )
      trim.panel(black, 65, 3, (t, v) => lip(-0.021, t, mix(-0.316, 0.01, v)))
      trim.panel(black, 55, 3, (t, v) => {
        const p = lip(-0.021, t, -0.287)
        p[1] = mix(0.258, p[1], v)
        return p
      })
      trim.tube(
        ink,
        samples(54, t => lip(0.049, t, 0.005)),
        0.003
      )
      trim.tube(
        black,
        samples(54, t => lip(-0.02, t, 0.012)),
        0.006
      )
    }
    // Rocker blade, shut lines and flush handles.
    shell.panel(color, 52, 11, (u, v) =>
      flank(s, mix(-1.074, 1.073, u), 0.235 + 0.126 * v, 0.004 + 0.048 * bell(v - 0.544, 0.344))
    )
    trim.box(black, [s * 0.888, 0.24, 0], [0.097, 0.044, 2.116], 0.011)
    const side = (z, y, d) => flank(s, z, y, d)
    if (s < 0)
      stripe(
        trim,
        ink,
        side,
        [
          [1.247, 1.042],
          [1.27, 1.124],
          [1.291, 1.132],
          [1.442, 1.141],
          [1.457, 1.128],
          [1.421, 0.985],
          [1.401, 0.976],
          [1.255, 0.968],
          [1.237, 0.981]
        ],
        0.001,
        0.0024,
        true
      )
    const cuts = [
      [
        [-0.966, 0.348],
        [-0.927, 0.512],
        [-0.945, 0.849],
        [-0.949, 1.079],
        [-0.902, 1.204],
        [-0.768, 1.337]
      ],
      [
        [0.167, 0.354],
        [0.168, 0.674],
        [0.165, 0.966],
        [0.174, 1.162]
      ],
      [
        [1.012, 0.347],
        [0.974, 0.506],
        [0.993, 0.768],
        [1.119, 0.989],
        [1.146, 1.158],
        [1.103, 1.258],
        [0.87, 1.631],
        [0.811, 1.696]
      ]
    ]
    for (const points of cuts) {
      const path = new T.CatmullRomCurve3(points.map(([z, y]) => new T.Vector3(z, y, 0)))
      trim.tube(
        ink,
        samples(70, t => {
          const p = path.getPoint(t)
          return side(p.x, p.y, 0.001)
        }),
        0.0034
      )
    }
    for (const z of [-0.031, 0.931]) {
      const y = belt(z) - 0.093,
        x = width(z, y)
      trim.ball(ink, [s * x, y, z], [0.009, 0.037, 0.106])
      shell.box(color, [s * (x + 0.016), y, z], [0.034, 0.035, 0.219], 0.015)
      polish.box(steel, [s * (x + 0.034), y + 0.004, z], [0.008, 0.01, 0.172], 0.003)
      trim.box(black, [s * (x + 0.036), y + 0.005, z + 0.05], [0.006, 0.008, 0.015], 0.002)
    }
    trim.tube(
      black,
      samples(53, t => side(mix(-1.061, 1.079, t), 0.359, 0.007)),
      0.003
    )
  }
  // Sweep the metal around the actual opening for the windshield.
  const edge = (u, upper) => {
    const f = Math.min(1, Math.abs(u) / (upper ? 0.896 : 0.903))
    return upper ? -0.208 - 0.06 * f * f : -1.037 + 0.115 * f * f
  }
  shell.panel(color, 56, 82, (t, v) => deck(mix(F, edge(2 * v - 1, false), t), 2 * v - 1))
  shell.panel(color, 92, 82, (t, v) => deck(mix(edge(2 * v - 1, true), R, t), 2 * v - 1))
  for (const s of sides)
    shell.panel(color, 38, 7, (t, v) =>
      deck(mix(edge(s, false), edge(s, true), t), s * mix(mix(0.903, 0.896, t), 1, v))
    )
  for (const back of [false, true]) {
    const z = back ? R : F
    shell.panel(color, 108, 42, (u, v) => {
      const x = u * 2 - 1,
        y = mix(base, top(z), v)
      return face(back, x, y)
    })
    // Rounded transition from the roof and hood onto the end panels.
    shell.panel(color, 108, 8, (u, v) => {
      const x = u * 2 - 1,
        a = face(back, x, top(z)),
        b = deck(z, x)
      return [mix(a[0], b[0], v), mix(a[1], b[1], Math.sin(v * Math.PI * 0.5)), mix(a[2], b[2], v * v)]
    })
  }
  trim.box(black, [0, 0.383, 0], [1.399, 0.349, 4.33], 0.068)
  trim.box(black, [0, 0.226, 0], [1.625, 0.043, 2.23], 0.021)
  greenhouse(shell, trim, window, glass, polish, marker, color)
  hood(shell, trim, polish, color)
  fascia(trim, polish, lens, marker, rim)
  tail(shell, trim, polish, lens, brake, marker, color)
  const paint = new T.MeshPhysicalMaterial({
    roughness: 0.191,
    metalness: 0.63,
    clearcoat: 1,
    clearcoatRoughness: 0.057,
    envMapIntensity: 1.28
  })
  const tinted = new T.MeshPhysicalMaterial({
    roughness: 0.087,
    metalness: 0.49,
    clearcoat: 1,
    clearcoatRoughness: 0.036,
    envMapIntensity: 1.14
  })
  const tailLight = new T.MeshStandardMaterial({
    color: 0xff0710,
    emissive: 0xff0601,
    emissiveIntensity: 0.43
  })
  const panels = shell.mesh(paint)
  const { position: p, color: c } = panels.geometry.attributes
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      mul = 0.53 + 0.47 * smooth(y, 0.17, 0.92)
    c.setXYZ(i, c.getX(i) * mul, c.getY(i) * mul, c.getZ(i) * mul)
  }
  panels.name = '2023 Durango SRT Hellcat · body'
  body.add(
    panels,
    trim.mesh(new T.MeshStandardMaterial({ metalness: 0.31, roughness: 0.43 })),
    window.mesh(tinted),
    glass.mesh(
      new T.MeshPhysicalMaterial({
        roughness: 0.092,
        metalness: 0.43,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.19,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        forceSinglePass: true
      })
    ),
    polish.mesh(new T.MeshStandardMaterial({ metalness: 0.78, roughness: 0.22 })),
    lens.mesh(new T.MeshPhysicalMaterial({ roughness: 0.13, metalness: 0.34, clearcoat: 1 })),
    marker.mesh(new T.MeshBasicMaterial({ toneMapped: false })),
    brake.mesh(tailLight),
    rim.mesh(new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.39 }))
  )
  if (plate) {
    const badge = plate(body, 'Model', [-0.406, 0.842, -2.453], 0.157, 0.061, 'SRT', '#c6c8cf')
    if (badge) badge.rotation.y = Math.PI + 0.11
    plate(body, 'Emblem', [0, 1.106, 2.614], 0.391, 0.052, 'D  O  D  G  E', '#c9c9d0')
    plate(body, 'Plate', [0, 0.942, 2.598], 0.322, 0.146, 'REVLINE', '#f2f5f7', '#111216')
    plate(body, 'Model', [0.573, 0.812, 2.539], 0.159, 0.054, 'SRT', '#d9dadd')
    plate(body, 'Model', [-0.55, 0.817, 2.537], 0.241, 0.043, 'DURANGO', '#181b1f')
  }
  return on => {
    tailLight.emissiveIntensity = on ? 2.31 : 0.43
  }
}

function greenhouse(shell, trim, window, glass, polish, marker, color) {
  const blue = 0x101622
  // Simplified three-row cabin. The windshield and front side glass are
  // translucent, with darker privacy glass on the passenger and cargo rows.
  trim.box(ink, [0, 0.681, 0.431], [1.584, 0.122, 3.059], 0.033)
  trim.box(0x17181a, [0, 1.098, -0.777], [1.489, 0.178, 0.425], 0.067, [0.037, 0, 0])
  trim.box(0x17181d, [0, 1.529, -0.326], [0.212, 0.063, 0.038], 0.018)
  trim.box(0x21242a, [0, 1.574, -0.319], [0.022, 0.09, 0.019], 0.006)
  trim.box(0x24262a, [0, 0.952, -0.281], [0.304, 0.211, 0.734], 0.035)
  trim.ring(0x18191b, [-0.379, 1.113, -0.496], 0.165, 0.017)
  trim.box(ink, [-0.379, 1.12, -0.498], [0.275, 0.069, 0.047], 0.021)
  for (const s of sides) {
    trim.box(ink, [s * 0.756, 0.927, 0.252], [0.096, 0.409, 2.334], 0.044)
    for (const z of [0.037, 0.836, 1.683]) {
      const x = 0.39 * s
      trim.box(0x24272e, [x, 1.017, z], [0.458, 0.582, 0.153], 0.061, [0.159, 0, 0])
      trim.box(0x33353a, [x, 1.079, z - 0.057], [0.298, 0.388, 0.053], 0.031, [0.15, 0, 0])
      trim.box(0x212225, [x, 1.394, z + 0.048], [0.262, 0.179, 0.137], 0.053, [0.145, 0, 0])
      for (const side of sides) {
        trim.box(0x31343a, [x + side * 0.195, 1.037, z - 0.052], [0.091, 0.465, 0.164], 0.044, [
          0.143,
          -0.17 * side,
          0
        ])
        polish.box(steel, [x + side * 0.069, 1.301, z + 0.041], [0.011, 0.083, 0.011])
      }
    }
  }
  // Surface following side glass with a piano-black B-pillar and a canted
  // painted C-pillar separating the cargo window from the rear door.
  const frontLight = [
    [-0.916, 1.153],
    [-0.903, 1.197],
    [-0.757, 1.311],
    [-0.499, 1.473],
    [-0.289, 1.548],
    [-0.043, 1.586],
    [0.139, 1.603],
    [0.149, 1.569],
    [0.138, 1.17],
    [0.108, 1.149],
    [-0.696, 1.122],
    [-0.875, 1.117]
  ]
  const backLight = [
    [0.262, 1.159],
    [0.263, 1.604],
    [0.821, 1.619],
    [0.883, 1.571],
    [1.077, 1.253],
    [1.055, 1.207],
    [0.934, 1.189]
  ]
  const cargo = [
    [1.219, 1.227],
    [1.004, 1.575],
    [1.044, 1.621],
    [1.442, 1.623],
    [1.71, 1.595],
    [1.822, 1.528],
    [2.102, 1.264],
    [2.086, 1.244],
    [1.346, 1.214]
  ]
  // Delete only the faces underneath the driver's and front passenger's
  // panes. Centroid classification keeps the cut inside the rubber seal.
  const inner = (z, y) => {
    let hit = false
    for (let i = 0; i < frontLight.length; i++) {
      const a = frontLight[i],
        b = frontLight[(i + 1) % frontLight.length]
      if (a[1] > y !== b[1] > y && z < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])) hit = !hit
    }
    return hit
  }
  const pos = shell.xyz,
    idx = shell.indices
  let dst = 0
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3,
      b = idx[k + 1] * 3,
      c = idx[k + 2] * 3
    const y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3
    if (y > 1.11 && y < 1.61 && Math.abs(pos[a]) > 0.684) {
      const z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3
      if (z > -0.93 && z < 0.17 && inner(z, y)) continue
    }
    idx[dst++] = idx[k]
    idx[dst++] = idx[k + 1]
    idx[dst++] = idx[k + 2]
  }
  idx.length = dst
  for (const s of sides) {
    const side = (z, y, d) => flank(s, z, y, d)
    patch(
      trim,
      black,
      side,
      [
        [0.122, 1.139],
        [0.107, 1.607],
        [0.274, 1.613],
        [0.294, 1.147]
      ],
      0.004
    )
    for (const light of [frontLight, backLight, cargo]) {
      patch(light === frontLight ? glass : window, blue, side, light, 0.011)
      stripe(trim, black, side, light, 0.011, 0.012, true)
      stripe(polish, 0x363c45, side, light, 0.021, 0.003, true)
    }
    stripe(
      trim,
      ink,
      side,
      [
        [0.179, 1.144],
        [0.184, 1.492],
        [0.197, 1.602]
      ],
      0.015,
      0.004
    )
    // Mirrors and the thin amber side marker on the front wheel lip.
    trim.tube(
      black,
      [
        [s * 0.789, 1.178, -0.761],
        [s * 0.836, 1.129, -0.688],
        [s * 0.96, 1.154, -0.724]
      ],
      0.029
    )
    trim.box(black, [s * 0.9735, 1.193, -0.719], [0.217, 0.142, 0.158], 0.051, [0.05, 0.185 * s, 0.042 * s])
    shell.box(color, [s * 0.978, 1.219, -0.743], [0.209, 0.094, 0.127], 0.04, [0.05, 0.185 * s, 0.042 * s])
    window.ball(0x6c7480, [s * 0.98, 1.195, -0.647], [0.091, 0.048, 0.013], [0, 0.185 * s, 0])
    polish.tube(
      0x94979a,
      [
        [s * 1.077, 1.175, -0.707],
        [s * 1.07, 1.179, -0.764],
        [s * 1.049, 1.18, -0.781],
        [s * 0.972, 1.178, -0.797]
      ],
      0.004
    )
    marker.tube(
      0xf6972a,
      samples(10, t =>
        side(-1.521 - 0.465 * Math.cos(0.339 + 0.262 * t), 0.375 + 0.494 * Math.sin(0.339 + 0.262 * t), 0.03)
      ),
      0.008
    )
    // The lower windshield moulding wraps toward the mirrors.
    trim.tube(
      black,
      samples(55, t => {
        const z = mix(-0.31, 1.912, t)
        return deck(z, s * 0.913, 0.004)
      }),
      0.005
    )
    trim.box(carbon, [s * 0.806, 1.195, -0.848], [0.108, 0.139, 0.096], 0.032, [0.32, 0.15 * s, 0.28 * s])
    trim.box(ink, side(-1.08, 0.923, 0.006), [0.014, 0.064, 0.069], 0.012, [0, 0, 0.15 * s])
    for (const d of [-1, 1])
      polish.tube(
        steel,
        [
          side(-1.066 + d * 0.021, 0.945, 0.017),
          side(-1.074 + d * 0.011, 0.925, 0.019),
          side(-1.082 + d * 0.017, 0.897, 0.018)
        ],
        0.004
      )
  }
  for (const rear of [false, true]) {
    const pane = (u, v, d = 0.008) => {
      const f = 2 * u - 1,
        w = f * mix(rear ? 0.942 : 0.903, rear ? 0.888 : 0.896, v)
      const a = rear ? 2.266 - 0.028 * f * f : -1.037 + 0.115 * f * f
      const b = rear ? 2.014 + 0.022 * f * f : -0.208 - 0.06 * f * f
      return deck(mix(a, b, v), w, d)
    }
    const paneBatch = rear ? window : glass
    paneBatch.panel(blue, 58, 31, (u, v) => pane(u, v))
    for (const side of [0, 1]) {
      trim.tube(
        black,
        samples(35, t => pane(side, t, 0.01)),
        0.009
      )
      trim.tube(
        black,
        samples(42, t => pane(t, side, 0.01)),
        0.011
      )
    }
    if (rear) {
      trim.tube(
        black,
        samples(16, t => pane(0.5 + 0.281 * t, 0.063 + 0.054 * Math.sin(t * 2), 0.026)),
        0.014
      )
      trim.ball(carbon, pane(0.5, 0.052, 0.019), [0.037, 0.025, 0.039])
      shell.panel(color, 48, 13, (u, v) => {
        const f = u * 2 - 1
        return [
          f * (0.694 - 0.038 * v),
          1.757 - 0.064 * f * f - 0.019 * v + 0.018 * Math.sin(v * Math.PI),
          1.852 + 0.384 * v - 0.063 * v * f * f
        ]
      })
      trim.box(carbon, [0, 1.701, 2.122], [1.291, 0.067, 0.186], 0.029)
    } else
      for (const d of [0, 1]) {
        trim.tube(
          black,
          samples(24, t => pane(0.101 + 0.4 * d + 0.375 * t, 0.046 + 0.028 * Math.sin(t * 3.12), 0.018)),
          0.007
        )
      }
  }
  trim.box(black, [0, 1.788, 1.591], [0.068, 0.028, 0.165], 0.012)
  shell.ball(color, [0, 1.798, 1.593], [0.023, 0.03, 0.062], [0.28, 0, 0])
}

function hood(shell, trim, polish, color) {
  // Functional-looking forward scoop with twin finned extractor wells.
  const cap = (u, v, h = 0) => {
    const a = u * 2 - 1
    const z = mix(-1.838, -1.151, v)
    const w = a * mix(0.354, 0.416, v)
    const p = deck(z, w)
    p[1] += 0.087 * (1 - v ** 1.45) * (1 - smooth(Math.abs(a), 0.733, 1)) + 0.002 + h
    return p
  }
  shell.panel(color, 38, 18, cap)
  trim.panel(black, 32, 5, (u, v) => {
    const p = cap(u, 0)
    p[1] = mix(deck(-1.838, (u * 2 - 1) * 0.354)[1], p[1], v)
    return p
  })
  shell.tube(
    color,
    samples(37, t => cap(t, 0)),
    0.009
  )
  for (let n = 0; n < 3; n++) {
    trim.tube(
      0x32363a,
      samples(18, t => {
        const p = cap(0.15 + 0.7 * t, 0)
        p[1] -= 0.021 + n * 0.022
        p[2] -= 0.005
        return p
      }),
      0.003
    )
  }
  for (const s of sides) {
    trim.tube(
      ink,
      samples(43, t => deck(mix(-2.107, -1.02, t), s * (0.719 + 0.128 * t), 0.004)),
      0.003
    )
    const vent = (u, v, d = 0) =>
      deck(-1.827 + 0.374 * v, s * (0.424 + 0.049 * v + u * (0.181 - 0.032 * v)), 0.008 + d)
    trim.panel(black, 12, 12, (u, v) => vent(u, v))
    for (let j = 1; j <= 5; j++) {
      trim.tube(
        0x262930,
        samples(10, t => vent(t, j / 6, 0.011)),
        0.011
      )
      polish.tube(
        0x3b3e45,
        samples(10, t => vent(t, j / 6, 0.021)),
        0.002
      )
    }
  }
}

function fascia(trim, polish, lens, marker, rim) {
  const nose = (u, y, d) => face(false, u, y, d)
  const grille = [
    [0, 0.956],
    [0.327, 0.957],
    [0.509, 0.942],
    [0.577, 0.912],
    [0.667, 0.767],
    [0.643, 0.737],
    [0.478, 0.735],
    [0.301, 0.774],
    [0, 0.775]
  ]
  const lower = [
    [0, 0.499],
    [0.502, 0.499],
    [0.611, 0.465],
    [0.689, 0.319],
    [0.628, 0.289],
    [0, 0.279]
  ]
  const mirror = points =>
    points.concat(
      points
        .slice(1, -1)
        .reverse()
        .map(([u, y]) => [-u, y])
    )
  for (const [i, line] of [grille, lower].entries()) {
    const edge = mirror(line)
    patch(trim, black, nose, edge, 0.012, [0, i ? 0.381 : 0.857])
    stripe(trim, carbon, nose, edge, 0.023, 0.018, true)
    stripe(polish, 0x4b5159, nose, edge, 0.041, 0.004, true)
    if (i)
      patch(
        rim,
        0x282931,
        nose,
        mirror([
          [0, 0.504],
          [0.474, 0.496],
          [0.577, 0.469],
          [0.611, 0.409],
          [0, 0.418]
        ]),
        0.018
      )
    // Open honeycomb. Edges sit at the same depth as the bezel.
    for (let row = 0; row < (i ? 3 : 4); row++) {
      const y = (i ? 0.314 : 0.798) + row * 0.038
      for (let k = -10; k <= 10; k++) {
        const x = (k + (row % 2) * 0.5) * 0.062
        if (Math.abs(x) > (i ? 0.608 - row * 0.021 : 0.596 - row * 0.024)) continue
        if (i && Math.abs(x) < 0.098) continue
        const path = [
          [-0.03, 0],
          [-0.015, 0.018],
          [0.015, 0.018],
          [0.03, 0],
          [0.015, -0.018],
          [-0.015, -0.018]
        ].map(([dx, dy]) => nose(x + dx, y + dy, 0.027))
        rim.tube(0x323438, path, 0.0036, true)
      }
    }
  }
  trim.box(0x111417, [0, 0.361, -2.459], [0.189, 0.093, 0.021], 0.018)
  const sill = (u, t) => nose(u, 0.252 + 0.039 * t, 0.029)
  trim.panel(black, 54, 5, (u, t) => sill(u * 1.843 - 0.921, t))
  for (const s of sides) {
    const f = (u, y, d) => nose(u * s, y, d)
    const lights = [
      [0.569, 0.934],
      [0.727, 0.943],
      [0.876, 0.944],
      [0.958, 0.927],
      [0.973, 0.874],
      [0.963, 0.801],
      [0.884, 0.782],
      [0.661, 0.775]
    ]
    patch(lens, 0x12161b, f, lights, 0.016)
    stripe(trim, black, f, lights, 0.023, 0.007, true)
    const drl = [
      [0.602, 0.925],
      [0.75, 0.933],
      [0.878, 0.934],
      [0.937, 0.914],
      [0.958, 0.88],
      [0.952, 0.816],
      [0.917, 0.803],
      [0.819, 0.795],
      [0.68, 0.79]
    ]
    stripe(marker, 0xdfecf9, f, drl, 0.032, 0.007)
    for (const u of [0.728, 0.864]) {
      const p = f(u, 0.86, 0.033)
      const a = u === 0.864 ? 0.83 : 0.39
      const q = d => [p[0] + d * s * Math.sin(a), p[1], p[2] - d * Math.cos(a)]
      const turn = [0, -a * s, 0]
      trim.box(0x242730, q(0), [0.116, 0.104, 0.033], 0.014, turn)
      polish.ball(0x808b98, q(0.008), [0.052, 0.045, 0.016], turn)
      lens.ball(0x263343, q(0.019), [0.046, 0.041, 0.014], turn)
      marker.ball(u > 0.8 ? 0xf1f8ff : 0xb6c1cf, q(0.029), [0.032, 0.031, 0.009], turn)
    }
    const duct = [
      [0.711, 0.609],
      [0.89, 0.619],
      [0.939, 0.586],
      [0.935, 0.409],
      [0.896, 0.365],
      [0.862, 0.382],
      [0.844, 0.513],
      [0.751, 0.532]
    ]
    patch(trim, black, f, duct, 0.016, [0.873, 0.569])
    stripe(trim, carbon, f, duct, 0.023, 0.009, true)
    for (let j = 0; j < 7; j++) {
      const start = j < 3 ? 0.76 : 0.863
      rim.tube(
        0x323436,
        samples(5, t => f(mix(start, 0.917, t), 0.595 - j * 0.032, 0.032)),
        0.005
      )
    }
  }
}

function tail(shell, trim, polish, lens, brake, marker, color) {
  const rear = (u, y, d) => face(true, u, y, d)
  // Continuous lamp bridge, white reverse-light chambers and a separate
  // brake circuit. The inner edge leaves space for the licence plate.
  const bank = [
    [0, 1.143],
    [0.426, 1.141],
    [0.74, 1.141],
    [0.951, 1.14],
    [0.999, 1.115],
    [0.984, 0.969],
    [0.928, 0.919],
    [0.861, 0.909],
    [0.583, 0.914],
    [0.536, 0.941],
    [0.414, 1.053],
    [0.369, 1.072],
    [0, 1.073]
  ]
  const sweep = bank.concat(
    bank
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y])
  )
  patch(
    lens,
    0x3f0308,
    rear,
    [
      [0, 1.143],
      [0.362, 1.143],
      [0.382, 1.072],
      [0, 1.073],
      [-0.382, 1.072],
      [-0.362, 1.143]
    ],
    0.015
  )
  stripe(trim, black, rear, sweep, 0.021, 0.012, true)
  brake.box(0xff0612, [0, 1.712, 2.224], [0.394, 0.017, 0.018], 0.007)
  stripe(brake, 0xff0612, rear, sweep, 0.032, 0.009, true)
  for (const s of sides) {
    const f = (u, y, d) => rear(u * s, y, d)
    const lamp = bank.slice(1, -1).concat([
      [0.327, 1.071],
      [0.32, 1.14]
    ])
    patch(lens, 0x460209, f, lamp, 0.017, [0.706, 1.039])
    const reverse = [
      [0.477, 1.089],
      [0.603, 1.092],
      [0.867, 1.091],
      [0.945, 1.07],
      [0.91, 1.03],
      [0.54, 1.028]
    ]
    patch(lens, 0xb0aeaa, f, reverse, 0.027)
    for (const h of [0.974, 1.004])
      stripe(
        brake,
        0xff1821,
        f,
        [
          [0.579, h],
          [0.712, h],
          [0.879, h],
          [0.932, h + 0.014]
        ],
        0.03,
        0.006
      )
    const perimeter = [
      [0.791, 1.215],
      [0.815, 1.138],
      [0.806, 0.992],
      [0.788, 0.842],
      [0.734, 0.683],
      [0.674, 0.662],
      [0.399, 0.659],
      [0, 0.659]
    ]
    stripe(trim, carbon, f, perimeter, 0.006, 0.004)
    const tip = 0.645 * s
    trim.disc(black, [tip, 0.327, 2.456], 0.103, 0.162)
    polish.ring(0x55595f, [tip, 0.327, 2.543], 0.089, 0.008)
    trim.disc(0x030407, [tip, 0.327, 2.541], 0.084, 0.008)
    trim.panel(black, 17, 7, (u, v) => f(0.758 * u, 0.23 + v * (0.205 - 0.074 * smooth(u, 0.813, 1)), 0.029))
    stripe(
      polish,
      steel,
      f,
      [
        [0, 0.444],
        [0.245, 0.446],
        [0.496, 0.449],
        [0.598, 0.446],
        [0.681, 0.439],
        [0.776, 0.412],
        [0.829, 0.35]
      ],
      0.033,
      0.007
    )
    for (const x of [0.353, 0.731]) {
      trim.ball(0x363738, f(x, 0.579, 0.002), [0.014, 0.014, 0.009])
      shell.ball(color, f(x, 0.579, 0.008), [0.01, 0.01, 0.006])
    }
    rimGuide(trim, s)
  }
  trim.box(black, [0, 0.774, 2.566], [0.163, 0.036, 0.038], 0.011)
  marker.box(0x610409, [0, 0.52, 2.617], [0.117, 0.025, 0.013], 0.006)
  function rimGuide(batch, s) {
    for (const u of [0.149, 0.281, 0.383])
      batch.box(0x16181b, [s * u, 0.256, 2.453], [0.017, 0.112, 0.288], 0.007)
  }
}
