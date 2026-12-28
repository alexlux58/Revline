// 2024 F-150 Raptor SuperCrew, standard 35-inch package. All points are
// in metres about the axle midpoint. The wheel assemblies live in wheels.js.
// See docs/raptor-notes.md for the dimensions, references and approximations.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const { sin, cos, abs, PI } = Math
const { lerp: mix, smoothstep: ease } = T.MathUtils
const sides = [-1, 1]
const trim = 0x23262b,
  dark = 0x0a0c0e,
  edge = 0x3b3d42,
  alloy = 0xa5a8ae,
  chrome = 0xb9c4cd,
  white = 0xffffff
const vec = p => new T.Vector3(...p)

// Compress only the overhangs and mirror housings to the production
// envelope. All attached lamps and decals use the same transformation.
function mount([x, y, z]) {
  return [
    x - Math.sign(x) * Math.max(0, abs(x) - 1.1) * 0.105,
    y,
    z - Math.max(0, z - 2.493) * 0.158 + Math.max(0, -2.516 - z) * 0.099
  ]
}
const blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t))
const series = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))

// Each finish is drawn in one pass. Keep positions and vertex colours local
// to each vehicle so that one dent or broken light cannot mark a second truck.
function builder() {
  const buckets = new Map()
  function part(name, c, g) {
    if (!buckets.has(name)) buckets.set(name, { points: [], indices: [], colors: [], normals: [] })
    const { points, indices, colors, normals } = buckets.get(name)
    const offset = points.length / 3
    const { position: p, normal: n } = g.attributes
    const tint = new T.Color(c)
    for (let i = 0; i < p.count; i++) {
      points.push(...mount([p.getX(i), p.getY(i), p.getZ(i)]))
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      colors.push(tint.r, tint.g, tint.b)
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      indices.push(offset + (g.index ? g.index.getX(i) : i))
    g.dispose()
  }
  function panel(name, c, nu, nv, point) {
    const g = new T.PlaneGeometry(1, 1, nu, nv)
    for (let y = 0; y <= nv; y++)
      for (let x = 0; x <= nu; x++) {
        g.attributes.position.setXYZ(y * (nu + 1) + x, ...point(x / nu, y / nv, x, y))
      }
    g.computeVertexNormals()
    part(name, c, g)
  }
  function box(name, c, at, sizes, r = 0, angles) {
    const g = r ? new RoundedBoxGeometry(...sizes, 1, r) : new T.BoxGeometry(...sizes)
    if (angles) g.rotateX(angles[0]).rotateY(angles[1]).rotateZ(angles[2])
    part(name, c, g.translate(...at))
  }
  function line(name, c, points, r, loop = false) {
    const p = new T.CatmullRomCurve3(points.map(vec), loop)
    part(name, c, new T.TubeGeometry(p, Math.max(4, points.length * 2), r, r < 0.01 ? 4 : 8, loop))
  }
  function disc(name, c, point, r, depth, axis = 'z', segments = 16) {
    const geo = new T.CylinderGeometry(r, r, depth, segments)
    if (axis === 'z') geo.rotateX(PI / 2)
    if (axis === 'x') geo.rotateZ(PI / 2)
    part(name, c, geo.translate(...point))
  }
  function badge(txt, point, w, h, ry, ink, background) {
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = Math.round((512 * h) / w)
    const ctx = canvas.getContext('2d')
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, 512, canvas.height)
      ctx.strokeStyle = '#85898c'
      ctx.lineWidth = 6
      ctx.strokeRect(6, 6, 500, canvas.height - 12)
    }
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 900 ' + Math.round(canvas.height * (background ? 0.63 : 1.07)) + 'px Arial, sans-serif'
    ctx.fillText(txt, 256, 0.52 * canvas.height, background ? 443 : 505)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const g = new T.PlaneGeometry(w, h, 20, 3).rotateY(ry).translate(...point)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      p.setXYZ(i, ...mount(ry ? flank(Math.sign(x), z, y, 0.004) : [x, y, z]))
    }
    g.computeVertexNormals()
    return new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        map,
        transparent: !background,
        depthWrite: !!background,
        roughness: 0.53,
        metalness: 0.36
      })
    )
  }
  function pack() {
    const geometry = new Map()
    for (const [name, { points, indices, colors, normals }] of buckets) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.setIndex(indices)
      geometry.set(name, g)
    }
    return geometry
  }
  return { part, panel, box, line, disc, badge, pack }
}

// The hood, doors and bed share a rolled beltline and a pair of folds
// along the rocker. The bed has its own return at the gap behind the cab.
const nose = -2.648,
  tail = 3.011,
  base = 0.502,
  hoodEnd = -1.36,
  bed = 1.141
const axle = 1.847
const hubDistance = z => abs(abs(z) - axle)
const fender = z => 1 - ease(hubDistance(z), 0.305, 0.815)
const rail = z =>
  1.419 - 0.108 * ease(-z, 1.22, 2.73) - 0.037 * ease(-z, 2.475, 2.656) - 0.021 * ease(z, 0.84, 2.96)
function width(z, y) {
  const h = rail(z)
  const rake = 1 - ease(y, 1.11, h)
  return (
    0.964 +
    0.066 * fender(z) * (1 - ease(y, h - 0.226, h + 0.075)) -
    0.031 * (1 - ease(y, 0.517, 0.585)) +
    0.014 * ease(y, 0.605, 0.685) -
    0.021 * ease(y, 0.688, 0.783) +
    0.021 * ease(y, 0.764, 1.157) -
    0.016 * ease(y, 1.18, 1.221) -
    0.026 * (1 - rake) -
    0.027 * ease(y, h - 0.045, h) -
    0.087 * ease(-z, 2.42, 2.654) -
    0.053 * ease(z, 2.83, 3.03) -
    0.008 * (1 - fender(z)) * Math.cos(3.5 * z)
  )
}
const flank = (s, z, y, dx = 0) => [s * (width(z, y) + dx), y, z]
const arch = (dz, r = 0.547, ry = 0.587) =>
  0.491 + ry * Math.pow(Math.max(0, 1 - (abs(dz) / r) ** 2.25), 1 / 2.25)
function apron(z) {
  const d = hubDistance(z)
  return Math.max(base + 0.263 * ease(-z, 2.345, 2.48) + 0.217 * ease(z, 2.35, 2.62), arch(d))
}
function hull(b) {
  const { box, panel, line, disc } = b
  for (const s of sides) {
    for (const [a, end] of [
      [nose, 1.108],
      [bed, tail]
    ]) {
      panel('p', white, 124, 40, (u, v) => {
        const z = mix(a, end, u)
        return flank(s, z, mix(apron(z), rail(z), v))
      })
    }
    // Extruded wheel-arch extensions. Return the inner edge into a black
    // liner so the opening stays solid from oblique and underside views.
    for (const q of sides) {
      const loop = (t, v) => {
        const a = (t - 0.5) * PI
        const dz = Math.sign(sin(a)) * abs(sin(a)) ** (2 / 2.25) * (0.533 + 0.117 * v)
        const z = q * axle + dz
        const y = Math.max(
          apron(z) - 0.033 - 0.11 * ease(v, 0, 0.55),
          0.47 + (0.567 + 0.136 * v) * Math.pow(Math.max(0, cos(a)), 2 / 2.25)
        )
        const lip = 1.079 + 0.021 * Math.sin(PI * ease(v, 0.02, 0.93)) - 0.016 * ease(v, 0.7, 1)
        const x = mix(lip, width(z, y) + 0.012, ease(v, 0.83, 1))
        return [x * s, y, z]
      }
      panel('trim', trim, 60, 12, (u, v) => loop(u, v))
      panel('trim', dark, 60, 2, (u, v) => {
        const p = loop(u, 0)
        p[0] = s * mix(0.575, abs(p[0]), v)
        return p
      })
      panel('trim', dark, 60, 1, (u, v) => {
        const [, y, z] = loop(u, 0)
        return [0.59 * s, mix(0.38, y, v), z]
      })
      line(
        'trim',
        dark,
        series(53, t => loop(t, 0.82)),
        0.005
      )
      for (const u of [0.035, 0.27, 0.48, 0.7, 0.938]) {
        const p = loop(u, 0.53)
        disc('trim', dark, p, 0.01, 0.006, 'x', 8)
      }
      const lamp = loop(q < 0 ? 0.075 : 0.925, 0.38)
      box(q < 0 ? 'amber' : 'red', white, lamp, [0.022, 0.093, 0.031], 0.009, [q * 0.425, 0, 0])
    }
    for (const z of [-1.202, 0.054, 1.072]) {
      line(
        'trim',
        0x08090a,
        series(44, v => {
          const y = mix(0.519, rail(z) - 0.002, v)
          return flank(s, z - 0.034 * ease(y, 1.17, 1.46), y, 0.001)
        }),
        0.0037
      )
    }
    line(
      'trim',
      dark,
      series(27, u => flank(s, mix(-1.218, 1.089, u), 0.542, 0.001)),
      0.004
    )
    for (const z of [-0.151, 0.827]) {
      const p = flank(s, z, 1.155, 0.005)
      box('trim', dark, p, [0.021, 0.098, 0.184], 0.042)
      box('trim', trim, [p[0] + 0.025 * s, p[1] + 0.009, z], [0.046, 0.05, 0.257], 0.021)
      box('metal', edge, [p[0] + 0.046 * s, p[1] + 0.02, z], [0.006, 0.009, 0.198], 0.003)
      disc('metal', alloy, [p[0] + 0.047 * s, p[1] + 0.008, z + 0.092], 0.008, 0.008, 'x')
    }
    box('trim', dark, [s * 0.949, 0.434, 0.01], [0.212, 0.063, 2.415], 0.025)
    for (let i = -2; i <= 2; i++)
      box('trim', edge, [s * 0.951 + i * 0.034, 0.461, 0], [0.009, 0.014, 2.348], 0.003)
    for (const z of [-0.992, -0.012, 0.95])
      box('trim', trim, [s * 0.794, 0.453, z], [0.417, 0.062, 0.087], 0.014)
    box('trim', 0x191c20, [s * 0.929, 0.488, 0], [0.075, 0.086, 2.37], 0.012)
    // Upper front fender extractor pocket.
    const vent = (u, v) => flank(s, mix(-1.564 - 0.137 * v, -1.236 - 0.117 * v, u), 1.247 + 0.119 * v, 0.012)
    panel('trim', trim, 15, 5, vent)
    for (const v of [0.18, 0.36, 0.54, 0.72])
      line(
        'trim',
        dark,
        series(5, u => vent(0.08 + 0.81 * u, v)),
        0.005
      )
    line(
      'metal',
      edge,
      series(9, u => vent(u, 0.96)),
      0.006
    )
  }
  // The full-size spare sits horizontally behind the rear axle.
  disc('trim', 0x161718, [0, 0.479, 2.476], 0.417, 0.239, 'y', 32)
  box('trim', dark, [0, 0.548, 0], [1.32, 0.259, 5.05], 0.055)
  box('trim', dark, [0, 0.803, -0.03], [1.81, 0.612, 2.256], 0.046)
  box('trim', dark, [0, 1.014, -1.975], [1.52, 0.375, 1.253], 0.045)
  box('trim', dark, [0, 0.883, 1.121], [1.823, 0.79, 0.058])
  for (const s of sides) {
    box('trim', trim, [s * 0.535, 0.494, 0], [0.105, 0.144, 4.454], 0.016)
    for (const q of sides) {
      const z = q * axle
      disc('trim', trim, [0, 0.447, z], 0.06, 1.76, 'x')
      box('trim', 0x1b1c20, [s * 0.726, 0.555, z], [0.132, 0.335, 0.19], 0.041)
    }
  }
}
function hood(b) {
  const { panel, line } = b
  const skin = (s, t, w) => {
    const z = mix(nose, hoodEnd, t)
    const h = rail(z)
    const x = w * width(z, h)
    const crown = 0.021 * (1 - w * w) + 0.052 * (1 - ease(w, 0.41, 0.535)) * ease(t, 0.042, 0.3)
    const ridge = 0.037 * ease(w, 0.559, 0.697) * (1 - ease(w, 0.703, 0.962))
    return [s * x, h + crown + ridge, z]
  }
  for (const s of sides) {
    panel('p', white, 41, 52, (u, v) => skin(s, u, v))
    line(
      'trim',
      dark,
      series(41, t => skin(s, t, 0.845)),
      0.0036
    )
    const aperture = (u, v) => {
      const p = skin(s, 0.439 + 0.321 * v, u * (0.398 - 0.044 * v))
      p[1] += 0.012 + 0.015 * Math.sin(PI * v)
      return p
    }
    panel('trim', trim, 23, 22, aperture)
    for (let i = 0; i < 8; i++)
      line(
        'trim',
        dark,
        series(10, u => aperture(u * 0.92, 0.1 + 0.112 * i)),
        0.01
      )
    panel('p', white, 32, 9, (u, v) => {
      const p = skin(s, 0, u)
      p[1] = mix(1.224, p[1], v)
      p[2] -= 0.038 * Math.sin(1.57 * (1 - v)) * (1 - 0.86 * u ** 6)
      return p
    })
  }
}

// The kicked lower front edge and the separate fixed rear-door quarter pane
// are distinctive on the SuperCrew. The glass shares edges with each pillar.
function cab(b) {
  const { box, panel, line, disc, part } = b
  const front = v => hoodEnd + 0.727 * v + 0.038 * v * v
  const rear = v => 1.108 - 0.041 * v - 0.038 * v * v
  const half = (v, z) => mix(width(z, rail(z)), 0.773, v) + 0.018 * sin(v * PI) - 0.015 * ease(v, 0.878, 1)
  const shoulder = (z, v) =>
    mix(rail(z), 1.961 - 0.045 * ease(-z, 0.395, 0.69) - 0.029 * ease(z, 0.803, 1.077), v)
  const side = (s, z, v, extra = 0) => [s * (half(v, z) + extra), shoulder(z, v), z]
  const wind = (x, v) => {
    const crown = 1 - x * x
    const p = side(1, front(v), v)
    return [x * p[0], p[1] + crown * (0.049 - 0.025 * v), p[2] - (0.075 + 0.064 * v) * crown]
  }
  const back = (x, v) => {
    const p = side(1, rear(v), v)
    return [x * p[0], p[1] + 0.029 * (1 - x * x), p[2] + 0.021 * (1 - x * x)]
  }
  const top = (x, v) => {
    const p = blend(wind(x, 1), back(x, 1), v)
    const crown = (1 - x * x) * (0.029 + 0.017 * sin(v * PI))
    p[1] = shoulder(p[2], 1) + crown + 0.017 * (1 - x ** 12)
    return p
  }
  panel('p', white, 42, 30, (u, v) => top(u * 2 - 1, v))
  for (const end of [wind, back]) {
    const face = end === wind ? -1 : 1
    const edgePt = (u, v) => {
      const p = end(u, v)
      return [p[0], p[1] + 0.015 * v, p[2] + face * 0.005]
    }
    panel('glass', white, 32, 15, (u, v) => edgePt(u * 2 - 1, v))
    panel('p', white, 32, 5, (u, v) => blend(end(2 * u - 1, 0.93), top(2 * u - 1, face === 1 ? 1 : 0), v))
    line(
      'trim',
      dark,
      series(32, u => edgePt(u * 2 - 1, 0.934)),
      0.013
    )
    line(
      'trim',
      trim,
      series(32, u => edgePt(u * 2 - 1, 0.04)),
      0.019
    )
    panel('trim', trim, 34, 5, (u, v) => {
      const p = edgePt(u * 2 - 1, 0.035)
      p[1] -= 0.085 * v
      return p
    })
  }
  for (const s of sides) {
    line(
      'trim',
      0x15181a,
      series(22, t => top(s * 0.908, t)),
      0.004
    )
    line(
      'trim',
      0x101215,
      series(24, t => wind(s * 0.974, t)),
      0.022
    )
    line(
      'p',
      white,
      series(24, t => side(s, front(t), t)),
      0.034
    )
    line(
      'trim',
      dark,
      series(15, u => wind(s * u * 0.904, 0.06 + 0.083 * u)),
      0.013
    )
    const rearWindow = (u, v) => {
      const p = back(s * (0.16 + 0.753 * u), 0.086 + 0.773 * v)
      p[2] += 0.009
      return p
    }
    panel('tint', white, 18, 7, rearWindow)
    for (const u of [0, 1])
      line(
        'trim',
        dark,
        series(10, v => rearWindow(u, v)),
        0.012
      )
    panel('p', white, 9, 10, (u, v) => back(s * (0.912 + 0.088 * u), v))
    const opening = (z, t, extra = 0) => {
      const sill = 1.343 - 0.102 * ease(-z, 0.343, 0.711)
      const upper = 1.871 - 0.031 * ease(z, 0.71, 0.898) - 0.025 * ease(-z, 0.389, 0.611)
      const y = mix(sill, upper, t)
      const f = (y - rail(z)) / (shoulder(z, 1) - rail(z))
      const x = half(Math.max(f, 0), z)
      return [s * (x + extra), y, z]
    }
    // Interpolate from a door sill below the shoulder to the roof. A dark
    // inner door skin keeps the step behind the glass from reading as paint.
    const pane = (u, v, extra = 0) => {
      const a = -1.149 + 0.012 * v + 0.672 * ease(v, 0.235, 1.26)
      const end = 0.892 - 0.03 * v - 0.026 * (1 - v) ** 9 - 0.031 * v ** 10
      const z = mix(a, end, u)
      const p = opening(z, v, extra)
      const topY = 1.432 + 0.733 * (z + 1.196)
      if (z < -0.54) p[1] = Math.min(p[1], topY - 0.017 * ease(-z, 0.56, 0.667))
      return p
    }
    panel('p', white, 18, 13, (u, v) => blend(side(s, front(v), v), pane(0, v), u))
    panel('p', white, 15, 17, (u, v) => blend(pane(1, v), side(s, rear(v), v), u))
    panel('p', white, 42, 6, (u, v) => blend(pane(u, 1), side(s, mix(front(1), rear(1), u), 1), v))
    panel('p', white, 38, 3, (u, v) => {
      const a = pane(u, 0)
      return blend(a, flank(s, a[2], rail(a[2])), v)
    })
    const sash = (u, v) => {
      const p = pane(u, v, 0.011)
      if (p[1] < rail(p[2])) p[0] = s * (width(p[2], p[1]) + 0.011)
      return p
    }
    panel('glass', white, 46, 22, sash)
    for (const k of [0, 1]) {
      line(
        'trim',
        dark,
        series(43, u => sash(u, k)),
        0.014
      )
      line(
        'trim',
        trim,
        series(22, v => sash(k, v)),
        0.016
      )
    }
    for (const z of [-0.053, 0.04, 0.149]) {
      line(
        'trim',
        dark,
        series(17, u => opening(z, u, 0.016)),
        0.009
      )
    }
    for (const [a, zz] of [
      [0.011, 0.123],
      [0.673, 0.689]
    ]) {
      panel('trim', 0x121518, 3, 15, (u, v) => opening(mix(a, zz, u), v, 0.018))
    }
    line(
      'trim',
      dark,
      series(16, u => side(s, 0.015, u, 0.002)),
      0.0038
    )
    const post = side(s, -1.039, 0.054)
    box('trim', dark, [post[0], 1.397, -1.051], [0.134, 0.161, 0.132], 0.038)
    box('trim', edge, [1.036 * s, 1.371, -1.032], [0.227, 0.061, 0.122], 0.015)
    box('trim', trim, [1.118 * s, 1.412, -1.016], [0.209, 0.175, 0.241], 0.043, [0, s * 0.112, 0])
    box('p', white, [1.129 * s, 1.459, -1.041], [0.194, 0.085, 0.219], 0.039, [0, s * 0.112, 0])
    box('metal', 0x667b89, [1.12 * s, 1.416, -0.901], [0.169, 0.131, 0.017], 0.014, [0, s * 0.112, 0])
    box('led', 0xffd89b, [1.19 * s, 1.417, -1.127], [0.049, 0.011, 0.022], 0.005)
    for (const i of [-0.383, 0.714]) {
      box('trim', 0x19191c, [s * 0.39, 1.311, i], [0.445, 0.465, 0.17], 0.068, [0.155, 0, 0])
      box('trim', 0x323439, [s * 0.39, 1.644, i + 0.054], [0.23, 0.208, 0.156], 0.065)
    }
  }
  // Dark leather binnacle, wheel and console visible through the windshield.
  const column = [-0.414, 1.421, -0.758]
  box('trim', 0x24262a, [-0.414, 1.415, -0.962], [0.443, 0.112, 0.307], 0.054)
  disc('trim', dark, [-0.414, 1.405, -0.803], 0.045, 0.174)
  part('trim', 0x24272c, new T.TorusGeometry(0.176, 0.021, 9, 36).rotateX(-0.34).translate(...column))
  box('trim', dark, column, [0.157, 0.118, 0.077], 0.044, [-0.34, 0, 0])
  box('trim', edge, column, [0.327, 0.042, 0.032], 0.015, [-0.34, 0, 0])
  box('trim', edge, [-0.414, 1.312, -0.72], [0.039, 0.148, 0.041], 0.014, [-0.34, 0, 0])
  box('trim', 0x444750, [0, 1.305, -0.746], [0.341, 0.256, 0.043], 0.016)
  box('tint', white, [0, 1.305, -0.721], [0.313, 0.231, 0.014], 0.01)
  box('trim', trim, [0, 1.31, -0.966], [1.61, 0.258, 0.456], 0.055)
  box('trim', dark, [0, 1.847, -0.537], [0.233, 0.064, 0.055], 0.022)
  box('trim', 0x111215, [0, 1.796, 1.049], [1.524, 0.261, 0.058], 0.033)
  box('trim', dark, [0, 1.937, 1.067], [0.486, 0.079, 0.056], 0.026)
  box('brake', white, [0, 1.937, 1.097], [0.278, 0.037, 0.014], 0.006)
  for (const s of sides) box('metal', alloy, [s * 0.18, 1.936, 1.097], [0.061, 0.034, 0.011], 0.004)
  box('p', white, [0.573, 1.994, 0.892], [0.097, 0.054, 0.151], 0.027, [-0.125, 0, 0])
}

function bedAndTail(b) {
  const { panel, box, line, disc, part } = b
  box('trim', dark, [0, 0.895, 2.06], [1.754, 0.095, 1.806], 0.02)
  for (let i = -9; i <= 9; i++) box('trim', trim, [i * 0.079, 0.947, 2.063], [0.044, 0.019, 1.684], 0.009)
  box('trim', trim, [0, 1.125, bed + 0.031], [1.72, 0.517, 0.071], 0.013)
  box('trim', edge, [0, 1.411, bed + 0.027], [1.849, 0.025, 0.069], 0.006)
  for (const s of sides) {
    box('trim', trim, [s * 0.866, 1.166, 2.036], [0.119, 0.455, 1.766], 0.013)
    box('trim', 0x202123, [s * 0.74, 0.987, axle], [0.239, 0.255, 0.874], 0.101)
    box('trim', edge, [s * 0.891, 1.411, 2.067], [0.173, 0.044, 1.889], 0.016)
    for (const z of [1.35, 2.78]) box('trim', dark, [s * 0.894, 1.432, z], [0.06, 0.008, 0.127], 0.004)
    panel('p', white, 5, 8, (u, v) => {
      const outside = flank(s, bed, mix(apron(bed), rail(bed), v))
      return blend(outside, [s * 0.809, outside[1], bed], u)
    })
  }
  // Sculpted gate applique and stepped corner lamps with white centre inserts.
  box('p', white, [0, 1.044, 2.946], [1.862, 0.674, 0.131], 0.046)
  box('trim', trim, [0, 1.396, 2.964], [1.893, 0.067, 0.13], 0.022)
  box('trim', dark, [0, 1.123, 3.013], [1.45, 0.44, 0.045], 0.018)
  box('trim', edge, [0, 1.123, 3.041], [1.423, 0.39, 0.017], 0.008)
  box('trim', dark, [0, 1.302, 3.052], [0.358, 0.073, 0.026], 0.011)
  box('trim', edge, [0, 1.317, 3.065], [0.234, 0.022, 0.013], 0.005)
  disc('metal', chrome, [0, 1.275, 3.066], 0.009, 0.012)
  lettering(b, 1, 1.084, 3.061, 0.97)
  box('trim', dark, [0, 0.669, 3.006], [1.91, 0.185, 0.241], 0.041)
  box('trim', edge, [0, 0.757, 3.061], [1.89, 0.037, 0.174], 0.015)
  box('trim', trim, [0, 0.561, 2.962], [1.721, 0.107, 0.109], 0.029)
  box('trim', 0x191b20, [0, 0.453, 3.041], [0.133, 0.124, 0.154], 0.012)
  box('trim', dark, [0, 0.453, 3.12], [0.08, 0.08, 0.01])
  for (const s of sides) {
    box('trim', dark, [s * 0.329, 0.671, 3.128], [0.058, 0.042, 0.012])
    box('red', white, [s * 0.347, 0.677, 3.135], [0.015, 0.018, 0.008])
    box('trim', dark, [s * 0.828, 1.034, 2.946], [0.241, 0.432, 0.177], 0.032)
    box('lens', 0x731125, [s * 0.831, 1.042, 2.968], [0.223, 0.404, 0.163], 0.021)
    const strip = [
      [0.778, 1.21],
      [0.912, 1.205],
      [0.915, 1.151],
      [0.915, 1.033],
      [0.913, 0.919],
      [0.901, 0.88],
      [0.788, 0.878]
    ]
    line(
      'brake',
      white,
      strip.map(([x, y]) => [s * x, y, 3.053]),
      0.014
    )
    box('metal', 0xc2c0b7, [s * 0.802, 1.004, 3.056], [0.115, 0.044, 0.011], 0.005)
    box('brake', white, [s * 0.798, 1.139, 3.058], [0.117, 0.018, 0.009], 0.004)
    for (let i = 0; i < 6; i++)
      box('lens', 0x510815, [s * 0.822, 1.032 + i * 0.012, 3.054], [0.15, 0.004, 0.009])
    // Tail lamp return on the bedside.
    panel('lens', 0x77151e, 12, 9, (u, v) =>
      flank(s, mix(2.764 - 0.076 * v, 3.011, u), 0.853 + 0.376 * v, 0.005)
    )
    for (const y of [0.878, 1.202])
      line(
        'brake',
        white,
        series(8, u => flank(s, mix(y > 1 ? 2.708 : 2.76, 3.011, u), y, 0.009)),
        0.011
      )
    box('trim', 0x24252a, [s * 0.717, 0.679, 3.061], [0.377, 0.119, 0.198], 0.023)
    for (const x of [0.481, 0.843]) disc('trim', trim, [s * x, 0.688, 3.163], 0.014, 0.008)
    // Dual round exhaust tips below the two bumper caps.
    disc('trim', dark, [s * 0.688, 0.505, 2.875], 0.071, 0.412)
    disc('metal', edge, [s * 0.688, 0.505, 3.07], 0.076, 0.081)
    disc('trim', 0x060708, [s * 0.688, 0.505, 3.115], 0.065, 0.012)
    part('metal', alloy, new T.TorusGeometry(0.07, 0.004, 7, 32).translate(s * 0.688, 0.505, 3.116))
  }
}

function lettering(b, dir, y, z, scale) {
  const { part } = b
  const octagon = (l, b, r, t, d) => [
    [l, b + d],
    [l + d, b],
    [r - d, b],
    [r, b + d],
    [r, t - d],
    [r - d, t],
    [l + d, t],
    [l, t - d]
  ]
  // Raised, angular letters, fitted to the steel grille and rear panel.
  const parts = [
    [
      [
        [0, 0],
        [0, 0.83],
        [0.13, 1],
        [1, 1],
        [1, 0.76],
        [0.22, 0.76],
        [0.22, 0.599],
        [0.96, 0.599],
        [0.96, 0.373],
        [0.22, 0.373],
        [0.22, 0]
      ]
    ],
    [octagon(0, 0, 1, 1, 0.146), octagon(0.208, 0.238, 0.792, 0.762, 0.059)],
    [
      [
        [0, 0],
        [0, 1],
        [0.869, 1],
        [1, 0.848],
        [1, 0.516],
        [0.891, 0.405],
        [1, 0.287],
        [1, 0],
        [0.785, 0],
        [0.785, 0.248],
        [0.722, 0.328],
        [0.211, 0.328],
        [0.211, 0]
      ],
      octagon(0.211, 0.55, 0.79, 0.763, 0.036)
    ],
    [
      [
        [0, 0],
        [0, 1],
        [0.839, 1],
        [1, 0.836],
        [1, 0.159],
        [0.839, 0]
      ],
      octagon(0.215, 0.23, 0.789, 0.768, 0.069)
    ]
  ]
  for (const [i, [outer, hole]] of parts.entries()) {
    const path = p =>
      p.map(
        ([u, v]) =>
          new T.Vector2((i - 1.5) * 0.279 * scale + (u - 0.5) * 0.251 * scale, (v - 0.5) * 0.133 * scale)
      )
    const shape = new T.Shape(path(outer))
    if (hole) shape.holes.push(new T.Path(path(hole)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.021,
      bevelSegments: 1,
      bevelSize: 0.0036,
      bevelThickness: 0.004
    })
    if (dir < 0) g.rotateY(PI)
    part('metal', dir < 0 ? 0x747981 : 0x17191d, g.translate(0, y, z))
  }
}
function face(b) {
  const { box, panel, line, disc } = b
  // The cooling opening continues through the inside edges of the 2024
  // headlight units. The thin horizontal centre bar supports the grille letters.
  box('trim', dark, [0, 1.019, -2.59], [1.815, 0.475, 0.156], 0.052)
  box('trim', 0x0e1013, [0, 1.04, -2.674], [1.231, 0.447, 0.044], 0.016)
  const grille = (s, t, v) => [s * (0.58 + 0.087 * ease(t, 0.69, 0.95)), 0.812 + 0.445 * t, -2.695 - v]
  for (let row = 0; row < 5; row++) {
    for (let col = -6; col <= 6; col++) {
      const x = (col + (row % 2) * 0.5) * 0.099
      if (abs(x) > 0.56 || row === 2) continue
      const y = 0.864 + row * 0.087
      const loop = [
        [-0.057, 0],
        [-0.037, 0.04],
        [0.037, 0.04],
        [0.057, 0],
        [0.037, -0.04],
        [-0.037, -0.04]
      ]
      panel('trim', 0x323337, 6, 1, (u, v, i) => {
        const [a, c] = loop[i % 6]
        return [x + a * (1 - 0.134 * v), y + c * (1 - 0.16 * v), -2.705 + 0.004 * v]
      })
    }
  }
  for (const x of [-0.254, 0, 0.254]) {
    box('trim', trim, [x, 1.227, -2.711], [0.136, 0.047, 0.03], 0.012)
    box('amber', white, [x, 1.226, -2.727], [0.079, 0.011, 0.009], 0.004)
  }
  box('trim', trim, [0, 1.029, -2.71], [1.314, 0.153, 0.04], 0.021)
  lettering(b, -1, 1.033, -2.729, 1.04)
  box('trim', trim, [0, 0.813, -2.634], [1.838, 0.067, 0.182], 0.026)
  box('p', white, [0, 0.792, -2.622], [1.839, 0.056, 0.174], 0.016)
  for (const s of sides) {
    panel('trim', edge, 16, 2, (u, v) =>
      blend(grille(s, u, 0.019), [s * (0.601 + 0.083 * ease(u, 0.67, 0.92)), 0.812 + 0.445 * u, -2.69], v)
    )
    // Vertical light pipes and stacked low/high beams.
    const light = (x, y, d) => [x * s, y, -2.695 + 0.051 * ease(x, 0.644, 0.946) - d]
    panel('lens', 0x12151a, 18, 11, (u, v) => light(0.577 + 0.35 * u, 0.844 + 0.385 * v, 0.002))
    for (const y of [0.933, 1.122]) {
      const [x, , z] = light(0.718, y, 0.008)
      box('lens', 0x354052, [x, y, z], [0.173, 0.114, 0.039], 0.017, [0, -s * 0.126, 0])
      for (const shift of [-0.044, 0.035]) {
        const at = light(0.718 + shift, y, 0.027)
        disc('metal', chrome, at, 0.032, 0.021)
        disc('lens', 0x788fa3, [at[0], y, at[2] - 0.012], 0.026, 0.014)
        if (y < 1) disc('led', 0xeaf4ff, [at[0], y, at[2] - 0.021], 0.014, 0.009)
      }
    }
    box('trim', edge, [s * 0.748, 1.032, -2.686], [0.216, 0.036, 0.045], 0.012, [0, -s * 0.106, 0])
    const drl = [
      [0.52, 1.186],
      [0.563, 1.192],
      [0.715, 1.192],
      [0.867, 1.193],
      [0.895, 1.184]
    ]
    const strip = drl.map(([x, y]) => light(x, y, 0.031))
    strip.push(...series(6, u => flank(s, mix(nose, -2.475, u), 1.172, 0.017)))
    line('led', 0xe8f2ff, strip, 0.013)
    line(
      'amber',
      white,
      [
        [0.855, 1.158],
        [0.854, 1.081],
        [0.852, 0.986],
        [0.847, 0.868]
      ].map(([x, y]) => light(x, y, 0.03)),
      0.014
    )
    line(
      'metal',
      alloy,
      [
        [0.813, 1.157],
        [0.818, 1.118],
        [0.822, 1.028],
        [0.825, 0.867]
      ].map(([x, y]) => light(x, y, 0.025)),
      0.005
    )
    panel('lens', 0x181d24, 11, 8, (u, v) =>
      flank(s, mix(nose, -2.436 - 0.122 * v, u), 1.193 - 0.332 * v, 0.007)
    )
    line(
      'amber',
      white,
      series(5, u => flank(s, -2.53 - 0.068 * u, 1.084 - 0.133 * u, 0.02)),
      0.015
    )
    panel('trim', dark, 7, 8, (u, v) =>
      blend(light(0.921, 0.842 + 0.37 * v, 0), flank(s, nose, 0.842 + 0.37 * v), u)
    )
    box('trim', edge, [0.774 * s, 0.679, -2.633], [0.49, 0.184, 0.189], 0.037, [0, -s * 0.176, 0])
    box('trim', dark, [0.816 * s, 0.665, -2.723], [0.273, 0.096, 0.032], 0.018, [0, -s * 0.176, 0])
    for (const d of [-0.069, 0.024, 0.094]) {
      box('lens', 0x485463, [s * (0.811 + d), 0.667, -2.739 + d * 0.17], [0.051, 0.048, 0.018], 0.008)
      if (d < 0) box('led', 0xfff7d7, [s * (0.811 + d), 0.667, -2.75 + d * 0.17], [0.03, 0.025, 0.011], 0.004)
    }
  }
  box('trim', dark, [0, 0.599, -2.605], [1.276, 0.312, 0.308], 0.083)
  box('trim', trim, [0, 0.628, -2.758], [1.089, 0.218, 0.064], 0.032)
  box('trim', dark, [0, 0.636, -2.789], [0.666, 0.16, 0.032], 0.006)
  for (const u of [-1, 0, 1]) box('trim', edge, [u * 0.17, 0.633, -2.806], [0.021, 0.144, 0.014])
  for (const s of sides) {
    const guard = [
      [0, 0.756],
      [0.317, 0.756],
      [0.505, 0.754],
      [0.556, 0.735],
      [0.634, 0.658],
      [0.647, 0.616],
      [0.646, 0.524],
      [0.569, 0.476],
      [0.409, 0.465]
    ]
    const inner = [
      [0, 0.701],
      [0.317, 0.701],
      [0.472, 0.696],
      [0.492, 0.686],
      [0.539, 0.635],
      [0.543, 0.618],
      [0.545, 0.557],
      [0.515, 0.545],
      [0.403, 0.535]
    ]
    panel('metal', 0x92969a, 8, 4, (u, v, i) => {
      const [x, y] = blend(guard[i], inner[i], v)
      return [x * s, y, -2.813 - 0.01 * sin(v * PI) + 0.047 * x * x]
    })
    for (const p of [guard, inner])
      line(
        'metal',
        0x919397,
        p.map(([x, y]) => [s * x, y, -2.813 + 0.047 * x * x]),
        0.008
      )
    box('trim', 0x17171a, [s * 0.441, 0.506, -2.785], [0.198, 0.072, 0.139], 0.024)
    box('metal', edge, [s * 0.439, 0.513, -2.858], [0.12, 0.026, 0.052], 0.012)
    for (const x of [0.372, 0.411]) disc('trim', dark, [s * x, 0.729, -2.819], 0.008, 0.012)
  }
  panel('metal', 0x888d91, 32, 12, (u, v) => {
    const x = u * 2 - 1
    return [
      x * (0.36 + 0.147 * v),
      mix(0.552, 0.317, v) + 0.027 * x * x,
      mix(-2.82, -2.298, v) + 0.048 * x * x
    ]
  })
  for (let i = -2; i <= 2; i++)
    box('metal', 0x52565a, [i * 0.126, 0.431, -2.559], [0.019, 0.023, 0.407], 0.009, [0.416, 0, 0])
}

let prototype
export function fitRaptor(body, spec, color) {
  const b = builder()
  if (!prototype) {
    hull(b)
    cab(b)
    hood(b)
    face(b)
    bedAndTail(b)
    prototype = b.pack()
  }
  const rough = (metalness, roughness) => new T.MeshStandardMaterial({ metalness, roughness })
  const lens = new T.MeshPhysicalMaterial({ metalness: 0.4, roughness: 0.141, clearcoat: 1 })
  const materials = {
    p: new T.MeshPhysicalMaterial({
      color,
      metalness: 0.66,
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.062,
      envMapIntensity: 1.21
    }),
    trim: rough(0.18, 0.45),
    metal: rough(0.7, 0.211),
    lens,
    glass: new T.MeshPhysicalMaterial({
      color: 0x142031,
      metalness: 0.5,
      roughness: 0.092,
      clearcoat: 1,
      opacity: 0.77,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true
    }),
    tint: rough(0.52, 0.12),
    led: new T.MeshBasicMaterial({ toneMapped: false }),
    amber: new T.MeshBasicMaterial({ color: 0xff962d, toneMapped: false }),
    red: new T.MeshBasicMaterial({ color: 0xfe3319, toneMapped: false }),
    brake: new T.MeshStandardMaterial({
      color: 0x821015,
      emissive: 0xff1305,
      emissiveIntensity: 0.37,
      roughness: 0.22
    })
  }
  materials.tint.color.setHex(0x101721)
  for (const [kind, mat] of Object.entries(materials)) {
    mat.side = T.DoubleSide
    mat.vertexColors = true
    const g = prototype.get(kind).clone()
    g.translate(0, spec.radius - 0.426, 0)
    const item = new T.Mesh(g, mat)
    item.name = 'raptor · ' + kind
    body.add(item)
  }
  const badges = [
    b.badge('REVLINE', [0, 0.657, 3.132], 0.288, 0.137, 0, '#f3f3f5', '#101319'),
    b.badge('F-150', [-0.55, 0.839, 3.017], 0.214, 0.042, 0, '#181b1d'),
    b.badge('RAPTOR', [0.535, 0.843, 3.017], 0.274, 0.047, 0, '#141619')
  ]
  for (const s of sides) {
    badges.push(b.badge('RAPTOR', flank(s, 2.217, 1.306, 0.009), 0.623, 0.082, (s * PI) / 2, '#121414'))
  }
  for (const item of badges)
    if (item) {
      item.position.y = spec.radius - 0.426
      body.add(item)
    }
  return braking => (materials.brake.emissiveIntensity = braking ? 2.5 : 0.37)
}
