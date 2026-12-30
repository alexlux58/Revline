import * as T from 'three'

// Fitting stations measured on the in-game shells, in centimetres. Along
// each bumper, measure the leading edge at the centre, shoulder and corner.
// [sill height, front depth/shoulder/corner/base, rear depth/base,
//  front/rear arch crown, front/rear shoulder half-width].
// Keep the original bumper attached. These are bolt-on lower extensions.
const challenger = [17, 240, 234, 227, 19, 247, 29, 75, 75, 95, 96]
const hellcat = [16, 241, 234, 221, 18, 247, 28, 74, 74, 102, 102]
const templates = {
  b7: [14, 247, 243, 229, 14, 267, 14, 77, 77, 95, 95],
  x6m: [21, 237, 233, 219, 21, 244, 21, 83, 84, 101, 101],
  crv: [21, 232, 228, 214, 21, 232, 21, 81, 81, 93, 93],
  civicR: [14, 227, 223, 208, 14, 227, 14, 71, 71, 95, 95],
  gti: [14, 212, 207, 192, 14, 212, 14, 68, 68, 89, 89],
  gt3rs: [12, 226, 217, 195, 12, 225, 18, 69, 72, 93, 95],
  lfa: [11, 222, 218, 203, 11, 222, 11, 73, 73, 95, 95],
  blackwing: [14, 247, 243, 228, 14, 247, 14, 73, 73, 94, 94],
  trackhawk: [21, 240, 236, 221, 21, 240, 21, 82, 82, 98, 98],
  gtr: [21, 242, 237, 226, 19, 233, 14, 75, 75, 93, 96],
  m3: [19, 231, 225, 211, 16, 250, 28, 70, 69, 94, 96],
  supra: [15, 220, 208, 194, 17, 217, 23, 68, 69, 91, 93],
  sxt: challenger,
  rt: challenger,
  scat: hellcat,
  hellcat,
  m2: [15, 224, 218, 205, 16, 230, 24, 65, 65, 94, 96],
  m4: [19, 234, 227, 213, 16, 253, 27, 70, 71, 94, 98],
  m5: [17, 240, 234, 217, 16, 258, 27, 67, 67, 95, 95],
  amg: [18, 229, 223, 204, 19, 242, 23, 68, 68, 94, 93],
  skyline: [20, 227, 218, 205, 12, 226, 23, 65, 67, 89, 89],
  charger: [16, 252, 248, 234, 17, 261, 23, 72, 75, 96, 97],
  chargerSrt: [15, 252, 246, 231, 16, 261, 22, 71, 74, 103, 104],
  durango: [23, 247, 240, 229, 23, 260, 20, 82, 82, 97, 97],
  viper: [14, 222, 215, 195, 16, 214, 21, 69, 72, 92, 95],
  trx: [38, 284, 282, 263, 36, 311, 41, 100, 105, 112, 112],
  raptor: [42, 284, 280, 259, 46, 303, 43, 104, 104, 110, 110],
  mustang: [15, 239, 237, 222, 15, 235, 17, 72, 69, 96, 95],
  camaro: [14, 238, 231, 216, 14, 243, 19, 67, 67, 94, 94],
  corvette: [15, 241, 232, 208, 17, 213, 23, 70, 72, 96, 96],
  svj: [10, 258, 246, 206, 10, 208, 24, 66, 74, 99, 102],
  '570s': [12, 241, 229, 205, 15, 205, 16, 67, 69, 96, 97],
  db11: [9, 236, 228, 196, 10, 236, 23, 70, 71, 97, 98],
  miata: [16, 187, 177, 158, 20, 190, 20, 62, 62, 86, 86],
  gt86: [18, 212, 207, 195, 15, 205, 20, 69, 67, 89, 89],
  z370: [15, 218, 216, 200, 18, 210, 17, 69, 67, 98, 93],
  nsx: [13, 215, 209, 191, 12, 216, 19, 62, 64, 90, 90],
  r8: [14, 232, 218, 195, 14, 205, 19, 67, 68, 97, 97],
  turboS: [12, 226, 217, 195, 12, 225, 18, 69, 72, 93, 95],
  one1: [16, 228, 225, 218, 14, 204, 16, 68, 73, 97, 99]
}

const { lerp: mix, smoothstep: smooth } = T.MathUtils
const clamp = T.MathUtils.clamp
const carbon = 0x191c22,
  edge = 0x393e49,
  rubber = 0x090b0e,
  metal = 0x969ea9
const sides = [-1, 1],
  white = 0xffffff
const curve = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))

// Loft consecutive rows of a cross-section onto a curved path. The last
// section folds back into the existing bodywork. Keep this in body axes,
// including fasteners, so crash deformation moves the whole assembly.
function loft(batch, tint, count, profile, point) {
  batch.panel(tint, count, profile.length - 1, (u, v) =>
    point(u, ...profile[Math.round(v * (profile.length - 1))])
  )
}

export function fitBodyKit(body, spec, color, Batch, { W, wheels }) {
  const { kit = 'stock', wide = 'stock' } = spec.fitment || {}
  if ((kit === 'stock' && wide === 'stock') || !templates[spec.id]) return
  const [sill, nose, cheek, corner, front, tail, rear, frontArch, backArch, frontWidth, backWidth] =
    templates[spec.id].map(n => n * 0.01)
  const truck = spec.body === 'truck',
    suv = spec.body === 'suv',
    race = kit === 'race',
    exposed = wide === 'rivet'
  const r = spec.radius,
    wb = spec.wheelbase * 0.5,
    black = new Batch(),
    shell = new Batch(),
    alloy = new Batch()
  const extra = spec.trackOut || 0
  const low = Math.min(front, sill) < 0.12
  const step = low
    ? race
      ? 0.018
      : 0.012
    : truck
      ? race
        ? 0.071
        : 0.043
      : Math.min(race ? 0.044 : 0.027, Math.min(front, sill) - 0.088)
  const sideY = sill - step
  const bumperY = front - step
  const flareWidth = extra + (exposed ? 0.023 : 0.016)
  const noseWidth = W + (race ? 0.039 : 0.018) + extra * 0.55
  const shoulder = clamp((nose - cheek) / 0.57 ** 2, 0.02, 0.42)
  const arc = clamp((nose - corner - shoulder * 0.85 ** 2) / 0.85 ** 7, 0.055, 0.51)
  const protrusion = spec.id === 'svj' ? (race ? 0.06 : 0.032) : race ? 0.113 : 0.048
  const axleSpan = r + (truck ? 0.131 : suv ? 0.07 : 0.047)
  const tailY = rear - Math.min(step, 0.029)
  const lower = race ? black : shell,
    lowerTint = race ? carbon : white
  if (kit !== 'stock') {
    const nosePoint = (u, off, y) => {
      const t = 2 * u - 1,
        q = Math.abs(t)
      const extension = protrusion * (1 - 0.46 * smooth(q, 0.79, 1))
      const station = nose - shoulder * t * t - arc * q ** 7 + extension
      // The inward return of the tray stops ahead of the tyre on short
      // overhangs. Its outer edge is softened to avoid a square corner.
      const depth = Math.max(
        station - 0.028 * q ** 18 - off,
        wb + axleSpan + 0.045 + (1 - off / 0.31) * 0.096
      )
      return [noseWidth * t, bumperY + y + 0.015 * q ** 4, -depth]
    }
    // Twin layer splitter. A continuous painted airdam mounts behind the
    // horizontal carbon tray. The tray rolls up at the ends to follow the tyre.
    loft(
      black,
      carbon,
      66,
      [
        [0.29, 0.004],
        [0.012, 0],
        [0.002, 0.003],
        [0, 0.009],
        [0.005, 0.016],
        [0.013, 0.018],
        [0.31, 0.019],
        [0.29, 0.004]
      ],
      nosePoint
    )
    loft(
      lower,
      lowerTint,
      66,
      [
        [0.28, 0.019],
        [protrusion * 0.65, 0.017],
        [protrusion * 0.49, 0.023],
        [protrusion * 0.58, 0.03],
        [protrusion * 0.85, step + 0.013],
        [0.162, step + 0.028],
        [0.29, step + 0.031]
      ],
      nosePoint
    )
    // A dark duct backing and vertical dividers close the void inside the
    // donor's unmodeled radiator cavity when viewed under the projecting nose.
    if (spec.id === 'svj') {
      const duct = (u, v) => [(u - 0.5) * 1.28, front - 0.01 + v * 0.21, -2.331 + 0.22 * (u - 0.5) ** 2]
      black.panel(rubber, 24, 1, duct)
      for (let n = 0; n < 24; n++) {
        const [x, y, z] = duct((n + 0.5) / 24, 0.5)
        black.box(carbon, [x, y, z - 0.005], [0.011, 0.21, 0.016])
      }
    }
    // The race splitter has a paint-colour reveal between the two dark lips.
    if (race)
      shell.tube(
        white,
        curve(58, u => nosePoint(u, 0.057, 0.026)),
        0.004
      )
    black.tube(
      edge,
      curve(46, u => nosePoint(u, 0.002, 0.011)),
      0.0027
    )
    for (const side of sides) {
      const wingPoint = (u, dx, f) => {
        const p = nosePoint(side > 0 ? 1 : 0, 0.002, 0)
        const length = clamp(-p[2] - wb - axleSpan - 0.004, 0.085, 0.36)
        const rise = (race ? 0.118 : 0.054) * smooth(u, 0, 0.94)
        return [p[0] + (dx - 0.012 - 0.036 * u) * side, p[1] + 0.003 + f * (rise + 0.014), p[2] + u * length]
      }
      loft(
        black,
        carbon,
        12,
        [
          [-0.065, 0],
          [0.002, 0],
          [0.009, 0.17],
          [0.009, 1],
          [-0.009, 1],
          [-0.009, 0.16],
          [-0.067, 0.13]
        ],
        wingPoint
      )
      if (race) {
        // Two splitter struts with contrasting sleeves turn back to the bumper.
        const u = 0.5 + 0.29 * side
        const a = nosePoint(u, 0.028, 0.02)
        const b = nosePoint(u, 0.218, 0.161)
        const along = f => a.map((x, i) => mix(x, b[i], f))
        alloy.tube(metal, [a, b], 0.005)
        black.tube(rubber, [along(0.13), along(0.37)], 0.008)
        alloy.ball(edge, a, [0.015, 0.011, 0.015])
      }
      // The side sill runs between the two arch openings. The rear kick
      // keeps a little clearance around the running board on the trucks.
      const half = wb - axleSpan - 0.004
      const sidePoint = (u, dx, h) => {
        const q = 2 * u - 1
        const tip = smooth(u, 0.77, 0.985)
        const width = W - 0.012 + flareWidth * (0.22 + 0.66 * q ** 4) + (race ? 0.038 : 0.021) + tip * 0.017
        const rise = tip * (race ? 0.05 : 0.016)
        return [side * (width + dx), sideY + h + rise * clamp(1 + dx * 9, 0, 1), q * half]
      }
      loft(
        black,
        carbon,
        29,
        [
          [-0.183, 0.002],
          [-0.011, 0],
          [0, 0.004],
          [0.004, 0.013],
          [0, 0.019],
          [-0.167, 0.019]
        ],
        sidePoint
      )
      loft(
        shell,
        white,
        29,
        [
          [-0.168, 0.016],
          [-0.042, 0.015],
          [-0.023, 0.021],
          [-0.026, 0.029],
          [-0.054, step + 0.028],
          [-0.095, step + 0.076],
          [-0.25, step + 0.102]
        ],
        sidePoint
      )
      if (race) {
        // Curved sill blade with an upswept end block ahead of the rear arch.
        const blade = (u, dx, f) =>
          sidePoint(u, dx, 0.009 + f * (0.011 + 0.054 * smooth(u, 0.72, 0.94)) * smooth(u, 0, 0.16))
        loft(
          black,
          carbon,
          30,
          [
            [-0.11, 0.05],
            [-0.009, 0.28],
            [-0.003, 0.78],
            [-0.012, 1],
            [-0.045, 0.89],
            [-0.072, 0.22]
          ],
          blade
        )
      }
      if (race)
        black.tube(
          edge,
          curve(23, u => sidePoint(u, 0, 0.016)),
          0.003
        )
      for (const u of [0, 1])
        black.panel(carbon, 1, 1, (p, v) =>
          sidePoint(u, mix(-0.14, -0.026, p), 0.007 + v * (0.025 + (1 - p) * 0.059))
        )
    }
    // Upswept rear undertray and stepped longitudinal strakes.
    const half = (truck ? 0.745 : 0.71) * W
    const hub = wheels.find(w => !w.front).pivot
    const inside = Math.abs(hub.position.x) - hub.userData.widthMM * 0.0005
    const aft = (x, z, h) => {
      const q = x / half
      const raise = spec.id === 'gtr' ? 0.105 * smooth(Math.abs(q), 0.72, 1) : 0.024 * q * q
      // Tuck the tray behind the rear tyre on short overhangs. The
      // inner section can reach further forward along the underfloor.
      const depth = tail - 0.46 + 0.51 * z - 0.112 * q * q
      const cutout = smooth(Math.abs(x), inside - 0.12, inside - 0.012)
      const lip = tail + 0.05 - 0.112 * q * q
      const mount = Math.min(wb + r + 0.04, lip - 0.038)
      return [x, tailY + h - 0.02 * (1 - z) + raise, mix(depth, mix(mount, lip, z), cutout)]
    }
    loft(
      black,
      carbon,
      28,
      [
        [0, 0.024],
        [0, 0],
        [0.985, 0],
        [1, 0.007],
        [1, 0.023],
        [0.88, 0.037],
        [0.64, 0.104],
        [0.52, 0.129],
        [0, 0.089],
        [0, 0.024]
      ],
      (u, z, h) => aft((2 * u - 1) * half, z, h)
    )
    for (const sign of sides) {
      // The outer channels double as brackets at the bumper corners.
      loft(
        black,
        carbon,
        11,
        [
          [-0.15, 0.04],
          [0, 0],
          [0.006, 0.008],
          [0.006, 0.05],
          [-0.035, 0.123],
          [-0.071, 0.112],
          [-0.127, 0.037]
        ],
        (u, x, y) => aft(sign * (half + x), 0.05 + 0.94 * u, y * (1 - 0.8 * smooth(u, 0.73, 1)))
      )
    }
    const count = race ? 6 : 4
    for (let i = 0; i < count; i++) {
      const x = (i / (count - 1) - 0.5) * half * 1.79
      const depth = Math.min(tailY - 0.116, race ? 0.106 : 0.059)
      const fin = (u, dx, v) =>
        aft(
          x + dx,
          0.24 + 0.82 * u,
          0.021 - v * (0.026 + Math.max(0.012, depth) * smooth(u, 0, 0.81)) + 0.014 * smooth(u, 0.81, 1)
        )
      loft(
        black,
        carbon,
        10,
        [
          [-0.009, 0],
          [-0.009, 0.98],
          [0, 1],
          [0.009, 0.98],
          [0.009, 0]
        ],
        fin
      )
      black.panel(edge, 1, 1, (u, v) => fin(1, (u - 0.5) * 0.018, v))
    }
  }
  if (wide !== 'stock') {
    for (const { pivot, front: isFront } of wheels) {
      const { x, z } = pivot.position,
        side = Math.sign(x)
      const tire = Math.abs(x) + pivot.userData.widthMM * 0.0005
      const baseWidth = isFront ? frontWidth : backWidth
      const archTop = isFront ? frontArch : backArch
      const crown = Math.max(r * 2 + (truck ? 0.126 : suv ? 0.066 : 0.047), archTop - 0.01)
      const span = axleSpan
      const half = truck ? 0.115 : suv ? 0.095 : exposed ? 0.077 : 0.092
      const skirt = kit === 'stock' ? sill + 0.026 : sideY + 0.014
      const offEnd = (isFront ? front : rear) + 0.061
      const width = Math.max(baseWidth + flareWidth, tire + 0.016)
      const height = truck ? r + 0.054 : r + 0.012
      const shape = (t, off, rad) => {
        const s = clamp((t - 0.117) / 0.766, 0, 1)
        const theta = s * Math.PI
        const h = Math.sin(theta),
          q = -Math.cos(theta)
        const extremity = isFront ? -q : q
        const end = extremity > 0 ? offEnd : skirt
        // The front tire sweeps back toward the upper inside lip at full
        // steering lock. Recess the liner and blend into the outer panel.
        const clearance =
          isFront && !truck && (!suv || ['crv', 'trackhawk', 'x6m'].includes(spec.id))
            ? 0.021 * (1 - smooth(rad, 0, 0.95))
            : 0
        const y = height + (crown - height + half * rad + clearance) * h
        const factor = clamp(Math.min(t, 1 - t) / 0.117, 0, 1)
        // The outward shoulder thins as it wraps behind the bumper.
        const flare = flareWidth * (0.44 + 0.56 * factor)
        const taper = (0.011 + 0.067 * smooth(extremity, 0.51, 1)) * q * q
        const xp = width - taper - (1 - factor) * (extremity > 0 ? 0.076 : 0.025) + off * flare
        return [side * xp, mix(end, y, factor), z + (span + half * rad + clearance * 0.62) * q]
      }
      // Sculpted shoulder with a narrow bead and folded inner lip.
      loft(
        shell,
        white,
        62,
        [
          [-1.45, 0.015],
          [-0.19, 0.011],
          [-0.054, 0.019],
          [-0.008, 0.05],
          [0, 0.116],
          [-0.012, 0.219],
          [-0.087, 0.32],
          [-0.25, 0.49],
          [-0.61, 0.749],
          [-0.899, 0.9],
          [-1.19, 0.97],
          [-1.6, 1],
          [-2.33, 1.02]
        ],
        shape
      )
      loft(
        black,
        rubber,
        62,
        [
          [-2.25, 0.011],
          [-0.052, 0],
          [-0.012, 0.024],
          [-0.2, 0.046]
        ],
        shape
      )
      for (const end of [0, 1])
        black.panel(rubber, 1, 4, (u, v) => shape(end, -2.25 + 2.158 * v, u * (1 - v * 0.67)))
      if (exposed) {
        black.tube(
          rubber,
          curve(62, t => shape(t, -0.825, 0.852)),
          0.0042
        )
        for (const t of [0.074, 0.185, 0.282, 0.39, 0.5, 0.61, 0.718, 0.815, 0.926]) {
          const at = shape(t, -0.275, 0.489)
          const n = ((t - 0.117) / 0.766) * Math.PI
          const axis = new T.Vector3(side, 0.77 * Math.sin(n), -0.77 * Math.cos(n)).normalize()
          const bolt = (radius, len, offset, c) => {
            const geo = new T.CylinderGeometry(radius, radius, len, radius > 0.006 ? 10 : 6)
            geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis))
            alloy.add(
              geo,
              c,
              at.map((v, i) => v + axis.getComponent(i) * offset)
            )
          }
          bolt(0.01, 0.007, 0.002, rubber)
          bolt(0.0058, 0.008, 0.005, metal)
        }
      }
    }
  }
  const add = (batch, material, label, paint = false) => {
    if (!batch.xyz.length) {
      material.dispose()
      return
    }
    const mesh = batch.mesh(material)
    mesh.name = label
    mesh.userData.paint = paint
    body.add(mesh)
  }
  add(
    shell,
    new T.MeshPhysicalMaterial({
      color,
      metalness: 0.69,
      roughness: 0.182,
      clearcoat: 1,
      clearcoatRoughness: 0.048,
      envMapIntensity: 1.21
    }),
    'Fitted body panels',
    true
  )
  add(black, new T.MeshStandardMaterial({ metalness: 0.19, roughness: 0.39 }), 'Carbon trim')
  add(alloy, new T.MeshStandardMaterial({ metalness: 0.76, roughness: 0.23 }), 'Fitting hardware')
}
