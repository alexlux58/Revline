import * as T from 'three'
const { lerp, smoothstep } = T.MathUtils
const sides = [-1, 1]
const dark = 0x090b0e,
  graphite = 0x20242a,
  alloy = 0x8b939b
// Cowl, leading edge, rear and front hood half-widths, spoiler mount station.
// Distances measured from the axle midpoint on each Revline shell in metres.
const challenger = [1.19, 2.22, 0.704, 0.642, 2.37]
const charger = [1.24, 2.22, 0.712, 0.614, 2.38]
const anchors = {
  b7: [1.016, 2.237, 0.695, 0.554, 2.505],
  x6m: [1.07, 2.16, 0.71, 0.55, 2.302],
  crv: [1.047, 2.098, 0.66, 0.52, 1.655],
  civicR: [1.01, 2.024, 0.67, 0.53, 2.014],
  gti: [0.947, 1.88, 0.628, 0.475, 1.454],
  gt3rs: [1.02, 1.932, 0.615, 0.481, 1.859],
  lfa: [0.856, 1.93, 0.648, 0.486, 1.995],
  blackwing: [1.104, 2.216, 0.68, 0.54, 2.245],
  trackhawk: [1.052, 2.188, 0.722, 0.583, 1.686],
  sxt: challenger,
  rt: challenger,
  scat: challenger,
  hellcat: challenger,
  charger,
  chargerSrt: charger,
  gtr: [1.01, 2.105, 0.708, 0.451, 1.975],
  supra: [1.04, 1.945, 0.695, 0.431, 1.89],
  m2: [1.05, 2.045, 0.694, 0.564, 2.12],
  m3: [1.054, 2.093, 0.688, 0.58, 2.24],
  m4: [1.076, 2.116, 0.69, 0.58, 2.28],
  m5: [1.111, 2.147, 0.715, 0.628, 2.34],
  amg: [1.12, 2.075, 0.661, 0.498, 2.17],
  skyline: [0.983, 2.016, 0.648, 0.551, 2.012],
  durango: [1.27, 2.28, 0.75, 0.661, 2.11],
  viper: [0.896, 1.923, 0.7, 0.502, 2.037],
  trx: [1.532, 2.604, 0.829, 0.741, 2.944],
  raptor: [1.551, 2.58, 0.83, 0.754, 2.888],
  mustang: [1.04, 2.216, 0.631, 0.521, 2.075],
  camaro: [1.046, 2.146, 0.628, 0.532, 2.222],
  corvette: [1.354, 2.13, 0.586, 0.421, 1.981],
  svj: [1.493, 2.139, 0.562, 0.414, 2.007],
  '570s': [1.393, 2.149, 0.599, 0.401, 1.847],
  db11: [1.062, 2.138, 0.69, 0.518, 2.104],
  miata: [0.951, 1.716, 0.532, 0.386, 1.728],
  gt86: [0.999, 1.836, 0.645, 0.492, 1.856],
  z370: [1.061, 1.817, 0.629, 0.431, 1.802],
  nsx: [1.138, 1.915, 0.613, 0.457, 2.01],
  r8: [1.31, 2.065, 0.614, 0.402, 1.774],
  turboS: [1.089, 1.847, 0.579, 0.494, 1.999],
  one1: [1.369, 1.928, 0.52, 0.361, 1.827]
}
// Replace high factory blades instead of stacking a second wing onto them.
const blades = { gtr: [1.912, 1.044], skyline: [1.9, 1.03], svj: [1.827, 0.984], one1: [1.784, 0.818] }
function unbolt(body, [z, y]) {
  for (const m of body.children) {
    if (!m.isMesh || m.position.lengthSq() > 0) continue
    const g = m.geometry,
      p = g.attributes.position,
      idx = g.index?.array.slice()
    if (!idx) continue
    // The One:1 donor also has long dorsal carbon pylons.
    const cut = m.name === 'one1 · c' ? 1.515 : z
    const above = i => p.getZ(i) > cut && p.getY(i) > y
    let dst = 0
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k],
        b = idx[k + 1],
        c = idx[k + 2]
      if ((above(a) || above(b) || above(c)) && Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) > cut - 0.037)
        continue
      idx[dst++] = a
      idx[dst++] = b
      idx[dst++] = c
    }
    if (dst < idx.length) g.setIndex(new T.BufferAttribute(idx.slice(0, dst), 1))
  }
}

// Rasterize the upper surface of each actual chassis in metres. At 1 cm
// resolution this picks up factory power bulges, deck lips and curved cowls.
// Only the positive half is needed for these symmetric parts.
const grids = new Map()
const nx = 101,
  nz = 323
function contour(body, id) {
  if (grids.has(id)) return grids.get(id)
  const grid = new Float32Array(nx * nz * 2)
  for (const m of body.children) {
    if (!m.visible || !m.geometry || m.position.lengthSq() > 0) continue
    const p = m.geometry.attributes.position.array,
      index = m.geometry.index?.array
    for (let i = 0, n = index?.length ?? p.length / 3; i < n; i += 3) {
      const a = 3 * (index ? index[i] : i),
        b = 3 * (index ? index[i + 1] : i + 1),
        c = 3 * (index ? index[i + 2] : i + 2)
      const x = p[a] * 100,
        xx = p[b] * 100,
        xxx = p[c] * 100
      if (Math.max(x, xx, xxx) < 0 || Math.min(x, xx, xxx) > nx - 1) continue
      const z = p[a + 2] * 100,
        zz = p[b + 2] * 100,
        zzz = p[c + 2] * 100
      if (Math.abs(z) < 65 && Math.abs(zz) < 65 && Math.abs(zzz) < 65) continue
      const minX = Math.max(0, Math.ceil(Math.min(x, xx, xxx))),
        maxX = Math.min(nx - 1, Math.floor(Math.max(x, xx, xxx)))
      if (minX > maxX) continue
      const minZ = Math.max(1 - nz, Math.ceil(Math.min(z, zz, zzz))),
        maxZ = Math.min(nz - 1, Math.floor(Math.max(z, zz, zzz)))
      const dx = xx - x,
        dz = zz - z,
        ex = xxx - x,
        ez = zzz - z,
        det = dx * ez - ex * dz
      if (Math.abs(det) < 0.000001) continue
      for (let v = minZ; v <= maxZ; v++)
        for (let u = minX; u <= maxX; u++) {
          const f = ((u - x) * ez - ex * (v - z)) / det,
            g = (dx * (v - z) - (u - x) * dz) / det
          if (f < -0.0001 || g < -0.0001 || f + g > 1.0001) continue
          const h = p[a + 1] * (1 - f - g) + p[b + 1] * f + p[c + 1] * g
          const k = (v + nz) * nx + u
          grid[k] = Math.max(grid[k], h)
        }
    }
  }
  function get(x, z) {
    const X = Math.min(nx - 2, Math.abs(x) * 100),
      Z = nz + z * 100
    const i = Math.floor(X),
      j = Math.floor(Z),
      k = j * nx + i,
      u = X - i,
      v = Z - j
    return (
      (1 - v) * (grid[k] * (1 - u) + grid[k + 1] * u) + v * (grid[k + nx] * (1 - u) + grid[k + nx + 1] * u)
    )
  }
  grids.set(id, get)
  return get
}

// Two-over-two twill in local coordinates. UVs stay on the panel in a crash.
function composite(batch) {
  const n = 32,
    data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const row = Math.floor(i / n),
      x = i % n
    const a = (Math.floor(x / 8) - Math.floor(row / 8) + 4) % 4 < 2
    const f = a ? row : x
    const level = Math.round((a ? 47 : 29) * (1 + 0.14 * Math.sin((f * Math.PI) / 4) + 0.08 * (f % 2)))
    data.set([level, level + 2, level + 5, 255], i * 4)
  }
  const texture = new T.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.colorSpace = T.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  const m = batch.mesh(
    new T.MeshPhysicalMaterial({
      map: texture,
      metalness: 0.33,
      roughness: 0.28,
      clearcoat: 0.82,
      clearcoatRoughness: 0.12
    })
  )
  const p = m.geometry.attributes.position
  const uvs = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i) + p.getY(i) * 0.25
    uvs[i * 2] = x * 32 - z * 12
    uvs[i * 2 + 1] = z * 32 + x * 12
  }
  m.geometry.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  return m
}

function hoodParts(kind, anchors, height, carbon, paint, trim, color, id) {
  const [rear, front, wide, narrow] = anchors
  const high = ['trx', 'raptor', 'durango', 'crv', 'trackhawk', 'x6m'].includes(id)
  const width = t => lerp(narrow, wide, t)
  const zAt = t => lerp(-front, -rear, t)
  // Close gaps in stamped air intakes with a local surface envelope.
  function skin(x, z) {
    const a = Math.max(height(x, z), height(x - 0.016, z), height(x + 0.016, z))
    const b = Math.max(height(x, z - 0.021), height(x, z + 0.021))
    return Math.max(a, b - 0.008)
  }
  if (kind === 'carbon') {
    const sample = (u, t) => {
      const d = 2 * u - 1,
        x = d * width(t)
      const z = zAt(t) + d * d * (0.062 - 0.043 * t)
      const raised = 0.018 * (1 - smoothstep(Math.abs(d), 0.27, 0.64)) * Math.sin(Math.PI * t) ** 0.58
      return [x, skin(x, z) + 0.004 + raised, z]
    }
    carbon.panel(0xffffff, 70, 60, sample)
    // Hem the skin into the hood shut line.
    for (const edge of [u => sample(0, u), u => sample(1, u), u => sample(u, 0), u => sample(u, 1)]) {
      trim.panel(dark, 72, 1, (u, t) => {
        const [x, y, z] = edge(u)
        return [x, y - 0.026 * t, z]
      })
      trim.tube(
        dark,
        Array.from({ length: 65 }, (_, i) => edge(i / 64)),
        0.0025
      )
    }
    return
  }
  // A rigid insert needs its own plane. Fit the rake from both ends, then
  // shift it just clear of the highest ridge over the mounting footprint.
  function seat(axis) {
    function y(u, t) {
      const [x, z] = axis(u, t)
      return skin(x, z)
    }
    function average(t) {
      let v = 0
      for (let i = 0; i <= 8; i++) v += y(i / 8, t)
      return v / 9
    }
    const a = average(0),
      b = average(1)
    const slope = T.MathUtils.clamp(b - a, -0.04, 0.16)
    const tilt = T.MathUtils.clamp((y(1, 0.28) + y(1, 0.72) - y(0, 0.28) - y(0, 0.72)) * 0.5, -0.042, 0.042)
    const bow = T.MathUtils.clamp(average(0.5) - a - slope * 0.5, 0, 0.035)
    const crown = t => 4 * bow * t * (1 - t)
    let level = 0
    for (let i = 0; i <= 10; i++)
      for (let j = 0; j <= 18; j++) {
        const u = i * 0.1,
          t = j / 18
        level = Math.max(level, y(u, t) - slope * t - tilt * u - crown(t))
      }
    return (u, t, d) => {
      const [x, z] = axis(u, t)
      return [x, level + t * slope + u * tilt + d + crown(t), z]
    }
  }
  if (kind === 'vented') {
    // Locate the wells behind existing NACA ducts and outside raised intakes.
    const factoryDucts = id === 'scat' || id === 'rt'
    const offset = factoryDucts ? 0.73 : high ? 0.715 : 0.575
    const span = high || factoryDucts ? 0.225 : 0.327
    for (const side of sides) {
      const point = seat((u, t) => {
        const x =
          side * width(0.24 + t * 0.5) * (offset + span * (u - 0.5) * (0.9 + 0.1 * Math.sin(Math.PI * t)))
        const z = zAt(factoryDucts ? 0.389 + 0.401 * t : 0.22 + 0.487 * t) + 0.025 * (u - 0.5)
        return [x, z]
      })
      trim.panel(0x050609, 14, 21, (u, t) => point(u, t, 0.008))
      for (const edge of [u => [0, u], u => [1, u], u => [u, 0], u => [u, 1]]) {
        trim.panel(graphite, 20, 3, (u, t) => {
          const [x, v] = edge(u)
          const [X, Y, Z] = point(x, v, 0.014)
          const xEdge = x === 0 ? -1 : x === 1 ? 1 : 0
          const zEdge = v === 0 ? -1 : v === 1 ? 1 : 0
          const bx = X + xEdge * side * 0.022,
            bz = Z + zEdge * 0.024
          return [lerp(bx, X, t), lerp(skin(bx, bz) - 0.009, Y, t), lerp(bz, Z, t)]
        })
        trim.tube(
          graphite,
          Array.from({ length: 20 }, (_, i) => point(...edge(i / 19), 0.015)),
          0.005
        )
      }
      for (let i = 0; i < 5; i++) {
        const t = 0.06 + i * 0.185
        const blade = (u, f) => point(u, t + 0.101 * f, 0.012 + 0.022 * f + 0.004 * Math.sin(Math.PI * u))
        carbon.panel(0xffffff, 18, 4, blade)
        trim.tube(
          0x86898e,
          Array.from({ length: 11 }, (_, i) => blade(i / 10, 1)),
          0.003
        )
      }
    }
    return
  }
  if (kind !== 'scoop') return
  // A raised centre scoop with a recessed forward-facing mouth and grille.
  const base = seat((u, v) => {
    const f = 2 * u - 1
    return [f * width(0.29) * (0.54 - 0.12 * v), zAt((high ? 0.189 : 0.258) + 0.653 * v) + 0.036 * f * f]
  })
  const rim = (u, v) => {
    const f = 2 * u - 1
    const [x, y, z] = base(u, v, 0)
    const crown = (1 - smoothstep(Math.abs(f), 0.68, 1)) * (1 - smoothstep(v, 0.12, 0.974))
    const panel = skin(x, z)
    return [x, lerp(panel, y + 0.109 - 0.014 * f * f, crown) + 0.004, z]
  }
  paint.panel(color, 44, 34, rim)
  for (const side of sides) {
    const u = side > 0 ? 1 : 0
    paint.panel(color, 26, 1, (v, t) => {
      const [x, y, z] = rim(u, v)
      return [x + side * 0.011 * t, y - 0.023 * t, z]
    })
  }
  const mouth = (u, v, d = 0) => {
    const [x, y, z] = rim(u, 0)
    return [x, lerp(Math.min(y - 0.002, base(u, 0, -0.09)[1]), y, v), z + d]
  }
  trim.panel(dark, 44, 3, (u, v) => mouth(u, v))
  for (const v of [0.344, 0.462, 0.581, 0.695, 0.81, 0.92]) {
    trim.tube(
      0x41484f,
      Array.from({ length: 27 }, (_, i) => mouth(0.087 + (0.826 * i) / 26, v, -0.003)),
      0.0038
    )
  }
  for (let k = 1; k < 11; k++)
    trim.tube(graphite, [mouth(k / 12, 0.096, -0.004), mouth(k / 12, 0.94, -0.004)], 0.0027)
  paint.tube(
    color,
    Array.from({ length: 41 }, (_, i) => rim(i / 40, 0)),
    0.009
  )
}

function rearAero(kind, station, spec, W, H, carbon, trim) {
  const truck = spec.body === 'truck',
    roof = spec.body === 'suv'
  const mountX = truck ? 0.63 : roof ? 0.435 : W * 0.46
  const saddle = H(mountX, station)
  const rise = kind === 'gt' ? (truck ? 0.3 : roof ? 0.15 : 0.291) : roof ? 0.089 : 0.153
  const wingY = Math.max(saddle, H(0.025, station), H(0.62, station)) + rise
  if (kind === 'lip') {
    // Sweep the blade around the deck corners. The root follows the original
    // car's own shut line, including factory ducktail designs.
    const track = roof ? 0.67 : truck ? 0.81 : W * 0.731
    const root = x => station + (truck ? 0 : 0.047 - 0.12 * x * x)
    const profile = [
      [-0.064, -0.018],
      [-0.049, 0.011],
      [0.011, 0.047],
      [0.065, 0.098],
      [0.083, 0.098],
      [0.079, 0.049],
      [0.038, 0.001],
      [0.028, -0.027]
    ]
    const lip = (u, v) => {
      const x = u * 2 - 1,
        s = 1 - 0.89 * smoothstep(Math.abs(x), 0.78, 1),
        X = x * track,
        z = root(x)
      const [depth, rise] = profile[Math.round(v * (profile.length - 1))]
      // A breadth-wise sample keeps the wing out of deep panel gaps.
      const y = Math.max(H(X, z), H(X, z - 0.012), H(X, z - 0.021), H(X, z + 0.011))
      return [X, y + rise * s, z + depth * s]
    }
    carbon.panel(0xffffff, 94, profile.length - 1, lip)
    return
  }
  const gt = kind === 'gt'
  const span = W * (gt ? 0.975 : 0.833)
  const chord = gt ? 0.276 : 0.211
  const wingZ = station + (truck ? 0.025 : roof ? 0.123 : gt ? 0.171 : 0.127)
  // Cambered two-sided aerofoil with a taper, swept tips and a trailing lip.
  function section(x, a) {
    const q = x * x,
      t = (1 - Math.cos(a)) / 2
    const z = wingZ - 0.088 * q + (t - 0.5) * chord * (1 - 0.19 * q)
    const y =
      wingY + 0.027 * q + t * (gt ? 0.052 : 0.025) + 0.026 * Math.sin(Math.PI * t) + 0.017 * Math.sin(a)
    return [x * span, y, z]
  }
  carbon.panel(0xffffff, 44, 26, (u, v) => section(u * 2 - 1, v * Math.PI * 2))
  if (gt)
    trim.tube(
      graphite,
      Array.from({ length: 34 }, (_, i) => section((2 * i) / 33 - 1, Math.PI)),
      0.006
    )
  for (const side of sides) {
    const x = mountX * side
    const [, cap, topZ] = section(x / span, Math.PI * 1.5)
    const y = Math.max(saddle, H(mountX, station - 0.023), H(mountX, station + 0.017))
    // The broad mounting feet extend down into the deck.
    trim.box(dark, [x, y - 0.009, station], [0.098, 0.041, 0.152], 0.012)
    trim.box(0x2b2e35, [x, y + 0.014, station], [0.073, 0.01, 0.131], 0.004)
    for (const d of sides) {
      trim.box(alloy, [x + side * 0.023, y + 0.021, station + 0.042 * d], [0.009, 0.006, 0.009], 0.002)
    }
    const profile = [
      [station - 0.054, y],
      [station - 0.046, y + 0.043],
      [topZ - 0.056, cap - 0.02],
      [topZ - 0.06, cap + 0.005],
      [topZ + 0.064, cap + 0.005],
      [topZ + 0.052, cap - 0.039],
      [station + 0.057, y + 0.029],
      [station + 0.049, y]
    ]
    function extrusion(x, pts, thickness, col) {
      const shape = new T.Shape(pts.map(([z, y]) => new T.Vector2(-z, y)))
      const g = new T.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelSize: 0.002,
        bevelThickness: 0.002,
        bevelSegments: 2
      })
      g.rotateY(Math.PI / 2)
      trim.add(g, col, [x - thickness * 0.5, 0, 0])
    }
    extrusion(x, profile, 0.024, graphite)
    const [endX, endY, endZ] = section(side, Math.PI * 1.5)
    const h = gt ? 0.099 : 0.049,
      w = gt ? 0.179 : 0.107
    extrusion(
      endX,
      [
        [endZ - w, endY - 0.01],
        [endZ - 0.69 * w, endY + h * 0.5],
        [endZ + 0.79 * w, endY + h],
        [endZ + w, endY + h * 0.64],
        [endZ + w * 0.96, endY - h * 0.78],
        [endZ - 0.27 * w, endY - h * 0.85]
      ],
      0.012,
      0x14171b
    )
    for (const d of sides) {
      trim.disc(alloy, [side * (span + 0.009), endY + 0.011, endZ + d * 0.057], 0.006, 0.006, true)
    }
  }
}

export function fitAeroTrim(body, spec, color, Batch, { W }) {
  const { hood = 'stock', spoiler = 'stock' } = spec.fitment || {}
  const anchor = anchors[spec.id]
  if (!anchor || (hood === 'stock' && spoiler === 'stock')) return
  if (spoiler !== 'stock' && blades[spec.id]) unbolt(body, blades[spec.id])
  const height = contour(body, spec.id + (spoiler === 'stock' && blades[spec.id] ? 'OEM' : ''))
  const trim = new Batch(),
    paint = new Batch(),
    carbon = new Batch()
  if (hood !== 'stock') hoodParts(hood, anchor, height, carbon, paint, trim, color, spec.id)
  if (spoiler !== 'stock') rearAero(spoiler, anchor[4], spec, W, height, carbon, trim)
  const label = 'Aero · ' + hood + ' / ' + spoiler
  if (carbon.xyz.length) {
    const panel = composite(carbon)
    panel.name = label + ' · composite'
    body.add(panel)
  }
  if (trim.xyz.length) {
    const parts = trim.mesh(new T.MeshStandardMaterial({ metalness: 0.56, roughness: 0.361 }))
    parts.name = label + ' · hardware'
    body.add(parts)
  }
  if (paint.xyz.length) {
    const skin = paint.mesh(
      new T.MeshPhysicalMaterial({
        metalness: 0.69,
        roughness: 0.182,
        clearcoat: 1,
        clearcoatRoughness: 0.048
      })
    )
    skin.name = label + ' · intake'
    skin.userData.paint = true
    body.add(skin)
  }
}
