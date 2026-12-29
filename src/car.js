import { lineupDetails } from './lineupDetails.js'
import { fitLineup } from './lineupBodies.js'
import { fitBodyKit } from './aeroBody.js'
import { fitAeroTrim } from './aeroTrim.js'
import { paintPanels } from './livery.js'
import { extraField } from './additions.js'
// Revline vehicle assembly and procedural silhouettes. Metres, +Y up, -Z forward.
// The four wheels share one geometry. Each finish batches all its details in a
// single mesh so a row of vents or a cluster of fasteners costs no extra calls.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { suspension, colorWheels, poseWheels } from './wheels.js'
import { fitDurango } from './durango.js'
import { fitTrim } from './trim.js'
import { fitBody } from './bodywork.js'
import { cars } from './catalog.js'

const PI = Math.PI,
  TAU = PI * 2,
  sides = [-1, 1]
const mix = (a, b, f) => a + (b - a) * f
const sat = x => Math.max(0, Math.min(1, x))
const smooth = t => sat(t) ** 2 * (3 - 2 * sat(t))
const vector = p => new T.Vector3(...p)
const carbon = 0x15181e,
  seam = 0x251f21,
  rubber = 0x16171a,
  black = 0x08090c
const chrome = 0xa4adbb,
  gunmetal = 0x434951,
  lens = 0x630915

// Styling envelopes [length, width, roof, rear deck, front glass, roof start,
// roof end, rear glass]. Wheel size and axle spacing come from the build.
const muscle = [5.02, 1.93, 1.45, 1.06, 0.29, 0.46, 0.65, 0.83]
const sedan = [4.8, 1.91, 1.44, 1.02, 0.27, 0.43, 0.69, 0.86]
const charger = [5.1, 1.92, 1.46, 1.08, 0.27, 0.43, 0.68, 0.86]
const truck = [5.9, 2.2, 2.02, 1.37, 0.24, 0.365, 0.645, 0.67]
const shapes = {
  ...extraField('shape'),
  gtr: [4.71, 1.9, 1.374, 1.01, 0.295, 0.485, 0.641, 0.865],
  supra: [4.38, 1.86, 1.29, 0.955, 0.34, 0.535, 0.66, 0.905],
  skyline: [4.6, 1.795, 1.36, 1, 0.316, 0.46, 0.65, 0.819],
  sxt: muscle,
  rt: muscle,
  scat: muscle,
  hellcat: muscle,
  charger,
  chargerSrt: charger,
  m2: [4.58, 1.88, 1.4, 1, 0.31, 0.48, 0.66, 0.84],
  m3: sedan,
  m4: [4.79, 1.89, 1.395, 1, 0.29, 0.461, 0.624, 0.86],
  m5: [4.98, 1.91, 1.47, 1.03, 0.275, 0.425, 0.688, 0.84],
  amg: [4.75, 1.88, 1.4, 0.96, 0.3, 0.47, 0.65, 0.856],
  trx: [5.916, 2.235, 2.055, 1.37, 0.24, 0.365, 0.645, 0.67],
  raptor: truck,
  durango: [5.104, 1.94, 1.8, 1.2, 0.24, 0.38, 0.88, 0.961],
  mustang: [4.81, 1.916, 1.4, 1.01, 0.3, 0.48, 0.62, 0.877],
  camaro: [4.78, 1.9, 1.34, 1.03, 0.31, 0.484, 0.654, 0.85],
  corvette: [4.63, 1.94, 1.23, 0.935, 0.2, 0.41, 0.545, 0.85],
  viper: [4.46, 1.94, 1.245, 0.9, 0.4, 0.58, 0.69, 0.88]
}

class Batch {
  constructor() {
    this.xyz = []
    this.normals = []
    this.colors = []
    this.indices = []
  }
  add(geometry, tint, center, angles) {
    const offset = this.xyz.length / 3
    if (angles) geometry.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)))
    if (center) geometry.translate(...center)
    const color = new T.Color(tint)
    const { position, normal } = geometry.attributes
    for (let i = 0; i < position.count; ++i) {
      this.xyz.push(position.getX(i), position.getY(i), position.getZ(i))
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      this.colors.push(color.r, color.g, color.b)
    }
    const idx = geometry.index
    for (let i = 0; i < (idx?.count ?? position.count); ++i)
      this.indices.push(offset + (idx ? idx.getX(i) : i))
    geometry.dispose()
  }
  box(c, center, size, radius = 0, rotation) {
    this.add(
      radius ? new RoundedBoxGeometry(...size, 1, radius) : new T.BoxGeometry(...size),
      c,
      center,
      rotation
    )
  }
  ball(c, center, size, rotation) {
    this.add(new T.SphereGeometry(1, 16, 9).scale(...size), c, center, rotation)
  }
  ring(c, center, radius, thickness, side = false) {
    this.add(
      new T.TorusGeometry(radius, thickness, thickness < 0.01 ? 4 : 5, radius > 0.08 ? 26 : 18),
      c,
      center,
      side ? [0, PI / 2, 0] : null
    )
  }
  disc(c, center, radius, depth, side = false, segments = 24) {
    this.add(
      new T.CylinderGeometry(radius, radius, depth, segments),
      c,
      center,
      side ? [0, 0, PI / 2] : [PI / 2, 0, 0]
    )
  }
  tube(c, points, radius, closed = false) {
    const path = new T.CatmullRomCurve3(points.map(vector), closed)
    const segments = radius <= 0.012 ? points.length : points.length * 2
    this.add(new T.TubeGeometry(path, Math.max(4, segments), radius, radius < 0.02 ? 4 : 6, closed), c)
  }
  // A rectangular parameter grid lofted onto a vehicle panel.
  panel(c, nu, nv, sample) {
    const verts = [],
      idx = []
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const p = verts.length / 3,
          q = p + nv + 1
        verts.push(...sample(i / nu, j / nv))
        if (i < nu && j < nv) idx.push(p, q, p + 1, q, q + 1, p + 1)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    this.add(geo, c)
  }
  mesh(material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.indices)
    material.vertexColors = true
    material.side = T.DoubleSide
    return new T.Mesh(geo, material)
  }
}

function shadow(width, length, axle) {
  const w = width + 1.3,
    l = length * 0.5 + 0.89
  const a = new Uint8Array(128 * 256 * 4)
  for (let i = 0; i < 128; i++)
    for (let j = 0; j < 256; j++) {
      const sx = (i / 127 - 0.5) * 2 * w,
        sz = (0.5 - j / 255) * 2 * l
      const x = Math.abs(sx),
        z = Math.abs(sz)
      const d = Math.hypot(Math.max(0, x - width * 0.72), Math.max(0, z - length * 0.465))
      const sun = Math.hypot(
        Math.max(0, Math.abs(sx - 0.47) - width * 0.695),
        Math.max(0, Math.abs(sz - 0.3) - length * 0.433)
      )
      const footprint = 1 - smooth(Math.hypot(x - width + 0.16, z - axle) / 0.33)
      a[(j * 128 + i) * 4 + 3] = Math.min(
        244,
        157 * (1 - smooth(d / 0.71)) + 81 * (1 - smooth((sun - 0.17) / 0.22)) + 160 * footprint
      )
    }
  const t = new T.DataTexture(a, 128, 256)
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  const plane = new T.Mesh(
    new T.PlaneGeometry(w * 2, l * 2),
    new T.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  )
  plane.rotation.x = -PI / 2
  plane.position.y = 0.022
  return plane
}

function plate(body, label, center, width, height, text, ink, fill) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.round((512 * height) / width)
  const ctx = canvas.getContext('2d')
  const h = canvas.height
  if (fill) {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 512, h)
    ctx.strokeStyle = '#9298a5'
    ctx.lineWidth = 6
    ctx.strokeRect(9, 9, 494, h - 18)
    ctx.fillStyle = '#ff5b24'
    ctx.fillRect(174, h * 0.8, 164, 6)
    for (const x of [45, 467])
      for (const y of [28, h - 28]) {
        ctx.beginPath()
        ctx.arc(x, y, 5, 0, TAU)
        ctx.fillStyle = '#828895'
        ctx.fill()
      }
  }
  ctx.fillStyle = ink
  ctx.font = 'italic 900 ' + Math.round(h * (fill ? 0.6 : 0.9)) + 'px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (label === 'Model' && text === 'GT-R') {
    const chrome = ctx.createLinearGradient(0, 0, 0, h)
    chrome.addColorStop(0, '#ffffff')
    chrome.addColorStop(0.36, '#cad1d8')
    chrome.addColorStop(0.54, '#898f96')
    chrome.addColorStop(0.82, '#e8ecf1')
    chrome.addColorStop(1, '#9297a1')
    ctx.lineJoin = 'round'
    for (const [word, y, size] of [
      ['GT', 0.22, 0.51],
      ['R', 0.657, 0.8]
    ]) {
      ctx.font = 'italic 900 ' + Math.round(h * size) + 'px Arial, sans-serif'
      ctx.strokeStyle = '#111419'
      ctx.lineWidth = 42
      ctx.strokeText(word, 256, h * y, 424)
      ctx.strokeStyle = chrome
      ctx.lineWidth = 24
      ctx.strokeText(word, 256, h * y, 424)
      ctx.fillStyle = word === 'GT' ? chrome : '#dc0614'
      ctx.fillText(word, 256, h * y, 424)
    }
  } else ctx.fillText(text, 256, h * 0.525, fill ? 435 : 510)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const panel = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      map,
      transparent: !fill,
      depthWrite: !!fill,
      toneMapped: false
    })
  )
  panel.name = label
  panel.position.set(...center)
  body.add(panel)
  return panel
}

export function makeCar(spec, color = spec.color) {
  const { id, radius: r, wheelbase: wb } = spec
  const [L, width, roof, H, a, b, c, d] = shapes[id] || sedan
  const truck = spec.body === 'truck',
    suv = spec.body === 'suv',
    high = truck || suv
  const muscleCar = shapes[id] === muscle,
    dodge = muscleCar || shapes[id] === charger || suv
  const nissan = id === 'gtr' || id === 'skyline'
  const wide = ['hellcat', 'scat', 'chargerSrt'].includes(id)
  const vette = id === 'corvette',
    gtr = id === 'gtr'
  const W = width / 2 + (wide ? 0.048 : 0),
    back = L / 2
  const base = truck ? 0.31 : suv ? 0.225 : 0.132,
    nose = truck ? 1.26 : suv ? 1.09 : muscleCar ? 0.86 : 0.73
  const group = new T.Group(),
    body = new T.Group()
  group.name = spec.make + ' ' + spec.model
  const stock = cars.find(car => car.id === id)
  // Lower the sprung body only. The wheels remain on the track.
  const drop = spec.rideMM != null ? -spec.rideMM / 1000 : stock ? stock.heightCG - spec.heightCG : 0
  body.position.y = -drop
  group.add(body, shadow(W, L, wb / 2))
  const wheels = suspension(spec, group, W, wide || gtr || vette, truck, true)
  const R = r + (truck ? 0.081 : 0.046)
  if (spec.livery) color = '#ffffff'
  const bindLights = lineupDetails[id]
    ? fitLineup(body, spec, color, Batch, plate)
    : id === 'durango'
      ? fitDurango(body, spec, color, Batch, plate)
      : fitBody(body, spec, color)
  if (bindLights) {
    if (!lineupDetails[id]) fitTrim(body, spec, color, Batch, plate)
    if (gtr || muscleCar) {
      // Dark trim seen through the tinted side windows and windshield.
      // This insert lifts off with the body, independently of the rolling frame.
      const cabin = new Batch()
      const rise = muscleCar ? 0.049 : 0
      cabin.box(0x141519, [0, 0.625, 0.22], [1.465, 0.092, 2.42], 0.036)
      cabin.box(0x252631, [0, 0.846, -0.647], [1.382, 0.14, 0.49], 0.06)
      cabin.box(0x0c0c10, [0, 0.878, 1.157], [1.29, 0.132, 0.771], 0.048)
      cabin.box(0x22242c, [0, 1.19 + rise, -0.272], [0.217, 0.059, 0.044], 0.018)
      cabin.box(0x16171a, [0, 1.228 + rise, -0.263], [0.02, 0.083, 0.019], 0.007)
      for (const s of sides) {
        const x = s * 0.368
        cabin.box(0x191b1e, [x, 0.86, 0.21], [0.436, 0.491, 0.143], 0.071, [0.154, 0, 0])
        cabin.box(0x35383d, [x, 0.898, 0.159], [0.292, 0.32, 0.087], 0.037, [0.154, 0, 0])
        for (const q of sides) {
          cabin.box(0x252833, [x + q * 0.197, 0.89, 0.154], [0.092, 0.437, 0.189], 0.046, [
            0.19,
            -0.21 * q,
            0
          ])
          cabin.box(0x86888b, [x + q * 0.065, 1.121, 0.251], [0.011, 0.067, 0.009])
        }
        cabin.box(0x282931, [x, 1.168 + rise * 0.47, 0.245], [0.243, 0.164, 0.137], 0.056, [0.136, 0, 0])
        cabin.box(0x1a1b1e, [s * 0.69, 0.794, 0.092], [0.079, 0.307, 1.759], 0.034)
      }
      cabin.ring(0x17181a, [-0.366, 0.884, -0.32], 0.158, 0.016)
      cabin.box(0x22242a, [-0.366, 0.884, -0.336], [0.274, 0.063, 0.067], 0.018)
      body.add(cabin.mesh(new T.MeshStandardMaterial({ roughness: 0.63 })))
    }
    const codes = {
      sxt: [0.48, 2.525, 0.348],
      scat: [0.48, 2.525, 0.348],
      hellcat: [0.48, 2.525, 0.348],
      rt: [0.48, 2.525, 0.348],
      gtr: [0.572, 2.306, 0.343],
      m3: [0.76, 2.376, 0.335],
      m2: [0.787, 2.243, 0.335],
      m4: [0.769, 2.439, 0.335],
      m5: [0.746, 2.501, 0.336],
      amg: [0.496, 2.453, 0.332]
    }
    if (codes[id]) {
      const [height, z, radius] = codes[id]
      plate(body, 'Plate', [0, height + r - radius, z], 0.32, 0.151, 'REVLINE', '#f2f4f7', '#12161d')
    }
    if (gtr) {
      const face = plate(body, 'Model', [0.16, r + 0.269, -2.368], 0.098, 0.095, 'GT-R', '#f0f4ff')
      if (face) face.rotation.y = Math.PI
      plate(body, 'Model', [-0.308, r + 0.444, 2.279], 0.103, 0.095, 'GT-R', '#f0f4ff')
      plate(body, 'Emblem', [0, r + 0.488, 2.28], 0.12, 0.028, 'N I S S A N', '#cbd1de')
      const extra = new Batch(),
        metal = new Batch()
      // Splitters sit flush against the imported front undertray. Diffuser
      // vanes terminate in the rear valance, inside the quad exhausts.
      extra.box(0x17191e, [0, 0.199, 2.135], [0.964, 0.082, 0.339], 0.032)
      extra.box(0x202328, [0, 0.213, -2.247], [1.051, 0.045, 0.246], 0.021)
      extra.box(0x670a0a, [0, 0.263, 2.309], [0.151, 0.035, 0.012], 0.005)
      for (const s of sides) {
        for (const x of [0.61, 0.764]) {
          extra.disc(0x050507, [s * x, 0.315, x < 0.7 ? 2.274 : 2.232], 0.059, 0.056)
          metal.ring(0x9c9da2, [s * x, 0.315, x < 0.7 ? 2.302 : 2.26], 0.058, 0.007)
        }
        // Panel shutline follows the changing shoulder of the door.
        extra.tube(
          0x271e1d,
          [
            [0.808, 0.96, 0.645],
            [0.852, 0.906, 0.672],
            [0.88, 0.816, 0.648],
            [0.903, 0.702, 0.591],
            [0.903, 0.601, 0.541],
            [0.897, 0.51, 0.502],
            [0.893, 0.401, 0.457],
            [0.895, 0.336, 0.432],
            [0.896, 0.291, 0.418]
          ].map(([x, y, z]) => [s * x, y, z]),
          0.0037
        )
        extra.box(0x121315, [s * 0.863, 0.889, 0.48], [0.024, 0.037, 0.169], 0.011, [0.075, 0.034 * s, 0])
        metal.box(0xabadb0, [s * 0.876, 0.892, 0.475], [0.014, 0.024, 0.154], 0.007, [0.075, 0.034 * s, 0])
        for (const x of [0.115, 0.32, 0.457])
          extra.box(0x131619, [s * x, 0.189, 2.146], [0.014, 0.153, 0.325], 0.005)
        metal.tube(
          0x4d5764,
          [
            [s * 0.456, 0.132, 2.31],
            [s * 0.135, 0.127, 2.321],
            [0, 0.127, 2.321]
          ],
          0.009
        )
        extra.panel(0x171a1f, 23, 4, (u, v) => [
          s * (0.38 + 0.49 * u),
          0.207 + 0.025 * v,
          -2.358 + 0.168 * u * u + 0.127 * v
        ])
        metal.tube(
          0x51565b,
          [
            [0.383, 0.207, -2.358],
            [0.54, 0.207, -2.34],
            [0.69, 0.207, -2.291],
            [0.865, 0.207, -2.191]
          ].map(([x, y, z]) => [x * s, y, z]),
          0.006
        )
      }
      body.add(
        extra.mesh(new T.MeshStandardMaterial({ roughness: 0.55 })),
        metal.mesh(new T.MeshStandardMaterial({ metalness: 0.68, roughness: 0.25 }))
      )
    }
  }
  if (bindLights && spec.fitment) {
    const dims = { L, W, roof, wheels }
    if (spec.fitment.kit !== 'stock' || spec.fitment.wide !== 'stock')
      fitBodyKit(body, spec, color, Batch, dims)
    if (spec.fitment.hood !== 'stock' || spec.fitment.spoiler !== 'stock')
      fitAeroTrim(body, spec, color, Batch, dims)
  }
  if (bindLights && spec.livery) {
    const update = paintPanels(body, spec, L, roof)
    colorWheels(wheels, spec.livery)
    body.userData.updateFinish = look => {
      update(look)
      colorWheels(wheels, look)
    }
  }
  if (bindLights)
    return animateBody(group, body, wheels, bindLights, { spec, R, r, W, drop, truck, suv, muscleCar, wb })
  const paint = new Batch(),
    detail = new Batch(),
    glass = new Batch(),
    bulbs = new Batch(),
    led = new Batch(),
    bright = new Batch(),
    optics = new Batch()
  const z = t => (t - 0.5) * L
  const end = t => (t < 0.5 ? -1 : 1)
  const fender = t => Math.exp(-(((Math.abs(z(t)) - wb / 2) / 0.55) ** 2))
  const span = t =>
    W - 0.043 * (1 - fender(t)) - 0.058 * (1 - smooth(t / 0.084)) - 0.012 * (1 - smooth((1 - t) / 0.07))
  const edge = span(1),
    front = span(0)
  const recess = u => 0.15 * Math.pow(Math.abs(u), 10)
  const depth = (t, u) => z(t) - end(t) * recess(u) * (1 - smooth(Math.min(t, 1 - t) / 0.09))
  // Form the shoulder, bumper swage and recessed tailgate as part of the
  // exterior skin so reflections follow the changing panel curvature.
  const swage = (x, y) => {
    const w = Math.abs(x),
      dy = H - y
    const band = (level, spread) => Math.exp(-(((dy - level) / spread) ** 2))
    const side = smooth((w - 0.15) / 0.32)
    const shelf = 0.018 * band(0.316 + 0.034 * w, 0.026) * side
    const scallop = 0.029 * band(0.235, 0.128) * smooth((w - 0.17) / 0.24) * (1 - smooth((w - 0.79) / 0.12))
    const pocket = 0.031 * band(0.45, 0.143) * (1 - smooth((w - 0.186) / 0.112))
    return shelf - (nissan ? 1 : 0.41) * (pocket + scallop)
  }
  const contour = (t, u, y) => {
    const h = mix(nose, H, smooth((t - 0.12) / 0.7))
    const belt = smooth((y - h + 0.205) / 0.19)
    const sill = 1 - smooth((y - base) / 0.18)
    const tip = 1 - smooth(Math.min(t, 1 - t) / 0.09)
    const bumper = smooth((y - h + 0.542) / 0.18) * (1 - smooth((y - h + 0.35) / 0.079))
    const rel = Math.abs(u)
    const xx = u * (span(t) - 0.05 * belt - 0.031 * sill + 0.016 * bumper)
    const lip = (t > 0.5 ? 0.052 : 0.021) * bumper * smooth((rel - 0.23) / 0.28)
    const stamp = t > 0.5 ? swage(xx, y) : 0
    const roll = -0.117 * smooth((y - h + 0.09) / 0.094) - 0.059 * sill
    return [xx, y, depth(t, u) + end(t) * tip * (roll + lip + stamp)]
  }
  const deck = (t, u) => {
    const shoulder =
      mix(nose, H, smooth(t / 0.85)) + 0.085 * Math.min(smooth(t / 0.23), 1 - smooth((t - 0.32) / 0.41))
    return (
      shoulder -
      0.092 * u ** 10 +
      0.025 * u ** 4 +
      fender(t) * (0.026 + 0.033 * u * u) +
      (id === 'supra' ? 0.095 * smooth((t - 0.89) / 0.11) : 0)
    )
  }
  const bottom = t => {
    const dz = Math.abs(Math.abs(z(t)) - wb / 2)
    return dz <= R ? r + Math.sqrt(R * R - dz * dz) : mix(r, base, sat((dz - R) / 0.022))
  }
  const sidePt = (s, t, u) => {
    const h = mix(bottom(t), deck(t, 1), u)
    const p = contour(t, s, h)
    p[0] -= s * (0.038 * (1 - u) ** 4 + 0.008 * Math.sin(u * 2 * PI)) * smooth(Math.min(t, 1 - t) / 0.14)
    return p
  }
  detail.box(black, [0, (base + 0.72) / 2, 0], [W * 1.5, 0.72 - base, L - 0.4], 0.04)
  detail.box(carbon, [0, base - 0.01, 0], [W * 1.73, 0.048, L - 0.24], 0.019)
  // Sample densely at arch tangencies, sparsely on flat door skins. Use the
  // same edge vertices on adjacent lofts to avoid cracks at grazing angles.
  const sections = [0, 0.022, 0.046, 0.071, 0.929, 0.954, 0.978, 1]
  for (let i = 0; i <= 12; i++) sections.push(0.32 + (0.36 * i) / 12)
  for (const axle of sides) {
    const center = (axle * wb) / 2
    for (const s of sides) sections.push(0.5 + (center + s * (R + 0.022)) / L)
    for (let i = 0; i <= 19; i++) sections.push(0.5 + (center + R * Math.cos((i * PI) / 19)) / L)
  }
  sections.sort((a, b) => a - b)
  const station = fraction => sections[Math.round(fraction * (sections.length - 1))]
  paint.panel(color, sections.length - 1, 26, (f, v) => {
    const t = station(f),
      u = 2 * v - 1
    return contour(t, u, deck(t, u))
  })
  for (const s of sides) {
    paint.panel(color, sections.length - 1, 10, (f, u) => sidePt(s, station(f), u))
    detail.box(carbon, [s * (W - 0.077), base + 0.022, 0], [0.111, 0.103, wb - 2 * r - 0.018], 0.025)
    if (id === 'viper') {
      detail.disc(black, [s * (W - 0.019), base + 0.035, 0.557], 0.047, 0.03, true)
      detail.ring(chrome, [s * (W - 0.002), base + 0.035, 0.557], 0.047, 0.006, true)
    }
    for (const axle of sides) {
      const trim = wide || high ? 0.063 : 0.034
      const flare = (u, v) => {
        const theta = u * PI
        const dz = (R + trim * v) * Math.cos(theta)
        const t = ((axle * wb) / 2 + dz) / L + 0.5
        return [
          s * (span(t) + 0.016 + 0.014 * Math.sin(v * PI) - 0.044 * v * v),
          r + (R + trim * v) * Math.sin(theta),
          z(t)
        ]
      }
      const arch = truck ? detail : paint
      arch.panel(truck ? carbon : color, 19, 3, flare)
      detail.panel(black, 19, 1, (u, v) => {
        const p = flare(u, 0)
        p[0] -= s * v * 0.22
        return p
      })
    }
    const longDoor = spec.body !== 'sedan' && !high
    const splits = longDoor ? [a + 0.012, c + 0.004] : [a + 0.016, (b + c) / 2, c + 0.035]
    for (const [i, t] of splits.entries()) {
      const panelLine = Array.from({ length: 10 }, (_, j) => {
        const u = j / 9
        const p = sidePt(s, t - (i ? 0.022 : 0) * (1 - u) ** 3, u)
        p[0] += s * 0.002
        return p
      })
      detail.tube(seam, panelLine, 0.004)
      if (i)
        detail.box(
          gunmetal,
          [s * (span(t - 0.042) + 0.01), deck(t - 0.042, 1) - 0.074, z(t - 0.042)],
          [0.03, 0.032, 0.145],
          0.014
        )
    }
    const hoodEnd = vette ? a - 0.04 : a - 0.018
    detail.tube(
      seam,
      Array.from({ length: 12 }, (_, i) => {
        const t = 0.022 + (hoodEnd * i) / 11,
          u = s * (0.58 + (0.13 * i) / 11)
        return [span(t) * u, deck(t, u) + 0.002, depth(t, u)]
      }),
      0.004
    )
    if (gtr || muscleCar || truck) {
      const t = 0.165
      detail.box(carbon, [s * 0.324, deck(t, 0.35) + 0.009, z(t)], [0.112, 0.026, 0.229], 0.011, [
        -0.077,
        s * 0.1,
        0
      ])
    }
  }
  for (const t of [0, 1]) {
    paint.panel(color, t ? 76 : 32, t ? 42 : 16, (v, u) => {
      const w = 2 * v - 1
      return contour(t, w, mix(base, deck(t, w), u))
    })
  }

  // The roof tapers in plan as well as elevation. Fit all of the glass, seals
  // and pillars to the same surface to keep highlights continuous at the edges.
  const cap = t => {
    if (t < b) return 1 - (1 - sat((t - a) / (b - a))) ** 1.42
    if (t <= c) return 1
    return 1 - sat((t - c) / (d - c)) ** 1.36
  }
  const top = (t, u) => {
    const k = cap(t)
    const narrow = truck ? 0.064 : suv ? 0.09 : 0.145
    const x = (W - 0.098 - k * narrow) * u
    const edgeSlope = 0.046 * u * u + 0.043 * u ** 10
    const shape = mix(deck(t, 0) - 0.004, roof, k) - edgeSlope
    const roofDent = id === 'supra' || id === 'viper' ? 0.023 * Math.cos(2.6 * u) * k : 0
    return [x, shape - roofDent, z(t)]
  }
  const sideWindow = (t, u, s) => {
    const p = top(t, s)
    const baseX = (span(t) - 0.045) * 0.912
    return [mix(baseX, p[0] * s, u) * s, mix(deck(t, 0.912) - 0.022, p[1], u), p[2]]
  }
  const line = (start, stop, fn) => Array.from({ length: 16 }, (_, i) => fn(mix(start, stop, i / 15)))
  const paintRoof = spec.make === 'BMW' || vette ? 0x272a2e : color
  paint.panel(paintRoof, 12, 24, (u, v) => top(mix(b, c, u), 2 * v - 1))
  for (const [lo, hi, isRear] of [
    [a, b, false],
    [c, d, true]
  ]) {
    const bound = f => (isRear ? mix(0.91, high ? 0.91 : 0.78, f) : mix(0.93, 0.91, f))
    glass.panel(0x19293e, 12, 16, (u, v) => top(mix(lo, hi, u), (2 * v - 1) * bound(u)))
    for (const f of [0, 1])
      detail.tube(
        black,
        line(-bound(f), bound(f), u => top(mix(lo, hi, f), u)),
        0.012
      )
    for (const s of sides) {
      paint.panel(color, 12, 4, (u, v) => top(mix(lo, hi, u), s * mix(bound(u), 1, v)))
      detail.tube(
        carbon,
        line(0, 1, f => top(mix(lo, hi, f), s * bound(f))),
        0.009
      )
    }
  }
  // Rear window heat traces and a high-mounted stop lamp.
  if (vette) {
    // Engine cover and inset vents behind the C8 cabin.
    for (const s of sides) {
      detail.tube(
        carbon,
        line(c + 0.015, d - 0.018, t => top(t, 0.69 * s)),
        0.024
      )
      for (let i = 0; i < 8; i++) {
        const t = mix(c, d, 0.12 + i * 0.093)
        const [x, y, pz] = top(t, 0.746 * s)
        detail.box(carbon, [x, y + 0.018, pz], [0.171, 0.019, 0.044], 0.007, [0.239, -0.09 * s, 0])
      }
    }
  } else if (!truck) {
    for (let i = 1; i <= 8; i++) {
      const t = mix(c, d, i / 9)
      detail.tube(
        0x273344,
        line(-0.751, 0.751, u => {
          const p = top(t, u)
          p[1] += 0.0025
          return p
        }),
        0.0015
      )
    }
    if (!nissan && !suv) {
      const p = top(mix(c, d, 0.85), 0)
      detail.box(carbon, p, [0.338, 0.037, 0.074], 0.014)
      led.box(0xffffff, [0, p[1] + 0.007, p[2] + 0.037], [0.298, 0.017, 0.008])
    }
  }
  for (const s of sides) {
    const pillar = high ? d - 0.028 : mix(c, d, 0.54)
    const frontPost = a + 0.024
    glass.panel(0x111c2f, 24, 3, (u, v) => sideWindow(mix(frontPost, pillar, u), v, s))
    for (const [start, stop] of [
      [a, frontPost],
      [pillar, d]
    ]) {
      paint.panel(color, 15, 5, (u, v) => sideWindow(mix(start, stop, u), v, s))
    }
    for (const v of [0, 1])
      detail.tube(
        carbon,
        line(frontPost, pillar, t => sideWindow(t, v, s)),
        0.014
      )
    const mid = ['sedan', 'truck', 'suv'].includes(spec.body) ? mix(b, c, 0.5) : c - 0.014
    detail.panel(carbon, 4, 4, (u, v) => {
      const p = sideWindow(mid - 0.011 + 0.022 * u + 0.011 * (1 - v), v, s)
      p[0] += s * 0.006
      return p
    })
    const y = deck(a + 0.053, 0.85) + 0.105,
      x = s * (W + 0.052),
      posZ = z(a + 0.072)
    detail.tube(
      carbon,
      [
        [s * (W - 0.157), y - 0.089, posZ - 0.08],
        [s * (W - 0.026), y - 0.07, posZ],
        [x, y, posZ]
      ],
      0.026
    )
    if (truck) {
      detail.box(carbon, [x, y, posZ], [0.23, 0.166, 0.151], 0.044, [0, 0.21 * s, 0])
      bulbs.box(0xffac36, [x, y - 0.014, posZ - 0.074], [0.152, 0.009, 0.009], 0.003, [0, 0.21 * s, 0])
    } else paint.ball(color, [x, y, posZ], [0.128, 0.069, 0.082], [0, 0.19 * s, 0])
    detail.ball(black, [x, y - 0.019, posZ + 0.035], [0.127, 0.062, 0.053], [0, 0.19 * s, 0])
    glass.ball(0x5d7584, [x, y - 0.015, posZ + 0.066], [0.107, 0.044, 0.026], [0, 0.19 * s, 0])
    detail.tube(
      gunmetal,
      line(b, c, t => top(t, s * 0.94)),
      0.005
    )
  }
  if (truck) {
    detail.box(carbon, [0, H + 0.048, z(0.828)], [W * 1.59, 0.056, L * 0.3], 0.018)
    for (let i = 0; i < 12; i++)
      detail.box(gunmetal, [0, H + 0.076, z(0.694 + i * 0.024)], [1.68, 0.007, 0.013])
  }

  // Rear valance. Vary the bumper relief, lamp cluster, spoiler and exhaust
  // layout by chassis so two similarly sized coupes still read differently.
  const bulbY = H - (truck ? 0.249 : 0.179),
    plateY = H - (truck ? 0.708 : 0.45)
  const padZ = back + 0.02
  const faceZ = x => back - recess(x / edge)
  const lowerTop = plateY - 0.108
  const pale = 0xfff6ec,
    red = 0xffffff
  const glow = []
  function mark(x, y, w, h) {
    glow.push([x, y, w, h])
  }
  function trimLoop(x, y, w, h, curve = 0.034) {
    return [
      [x - w / 2 + curve, y - h / 2],
      [x + w / 2 - curve, y - h / 2],
      [x + w / 2, y - h / 2 + curve],
      [x + w / 2, y + h / 2 - curve],
      [x + w / 2 - curve, y + h / 2],
      [x - w / 2 + curve, y + h / 2],
      [x - w / 2, y + h / 2 - curve],
      [x - w / 2, y - h / 2 + curve]
    ]
  }
  function band(points, thick, closed = false, zOffset = 0.04) {
    const wire = points.map(([x, y]) => [x, y, Math.max(back - 0.006, faceZ(x)) + zOffset])
    detail.tube(lens, wire, thick * 1.8, closed)
    led.tube(
      red,
      wire.map(([x, y, z]) => [x, y, z + thick]),
      thick,
      closed
    )
  }
  // The plate pocket on the Nissan extends down to a full-width diffuser.
  function diffuser(u, v) {
    const x = (2 * u - 1) * edge * (0.984 - 0.053 * (1 - v) ** 3)
    const w = Math.abs(x)
    const step = (nissan ? 0.154 : 0.064) * (1 - smooth((w - 0.211) / 0.228))
    const flare = (nissan ? 0.046 : 0.016) * Math.exp(-(((w - 0.61) / 0.221) ** 4))
    const y = mix(base - 0.029, lowerTop + step + flare, v)
    const channel = smooth((w - 0.31) / 0.13) * (1 - smooth((w - 0.723) / 0.144))
    const rolled = 0.016 * smooth((v - 0.83) / 0.115)
    return [x, y, faceZ(x) + 0.018 + 0.043 * Math.sin(v * PI) + rolled - 0.028 * channel * Math.sin(v * PI)]
  }
  detail.panel(0x24272c, 68, 16, diffuser)
  detail.tube(
    0x42454a,
    line(0, 1, t => diffuser(t, 0.982)),
    0.004
  )
  const lowZ = back + 0.078
  // Rolled lip and tapered vertical strakes under the diffuser.
  const blade = (u, v) => {
    const f = 2 * u - 1
    return [
      f * edge * 0.951,
      base - 0.022 + 0.033 * v + 0.032 * Math.abs(f) ** 4,
      faceZ(f * edge * 0.951) + 0.075 - 0.14 * Math.abs(f) ** 5 - 0.016 * v
    ]
  }
  detail.panel(0x262b32, 46, 4, blade)
  detail.tube(
    0x555861,
    line(0, 1, t => blade(t, 0.86)),
    0.004
  )
  detail.box(black, [0, base, back - 0.046], [edge * 1.82, 0.038, 0.195], 0.014)
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.166
    const fin = (u, v) => [
      x * (1 + 0.16 * u),
      base - 0.04 + u * 0.031 + v * (0.071 + 0.034 * u),
      lowZ - 0.214 + 0.246 * u - 0.024 * v
    ]
    for (const s of sides)
      detail.panel(0x33353b, 5, 3, (u, v) => {
        const p = fin(u, v)
        p[0] += s * 0.006
        return p
      })
    detail.tube(
      gunmetal,
      line(0, 1, t => fin(1, t)),
      0.0065
    )
  }
  detail.box(black, [0, base + 0.164, lowZ - 0.014], [0.79, 0.131, 0.034], 0.018)
  for (let i = 0; i < 6; i++) {
    detail.box(0x3e4247, [0, base + 0.111 + i * 0.021, lowZ + 0.006], [0.743 - i * 0.011, 0.004, 0.012])
  }
  for (let i = -13; i <= 13; i++) {
    detail.box(0x282b30, [i * 0.026, base + 0.163, lowZ + 0.004], [0.003, 0.111, 0.009], 0, [0, 0, 0.24])
  }
  detail.box(black, [0, plateY, padZ + 0.012], [0.423, 0.208, 0.069], 0.029)
  detail.box(0x30353c, [0, plateY, padZ + 0.043], [0.373, 0.168, 0.026], 0.012)
  plate(body, 'Registration', [0, plateY, padZ + 0.059], 0.358, 0.156, 'REVLINE', '#fffdf6', '#161923')
  for (const s of sides) {
    bright.disc(chrome, [s * 0.149, plateY + 0.053, padZ + 0.061], 0.005, 0.004, false, 8)
    bright.disc(chrome, [s * 0.149, plateY - 0.053, padZ + 0.061], 0.005, 0.004, false, 8)
    detail.box(pale, [s * 0.088, plateY + 0.093, padZ + 0.042], [0.052, 0.008, 0.021])
    detail.box(0x42474c, [s * 0.088, plateY + 0.103, padZ + 0.045], [0.079, 0.012, 0.031], 0.005)
    const x = 0.665 * edge
    const ports =
      id === 'skyline'
        ? s < 0
          ? [x]
          : []
        : [
              'sxt',
              'rt',
              'scat',
              'hellcat',
              'charger',
              'chargerSrt',
              'supra',
              'durango',
              'trx',
              'raptor'
            ].includes(id)
          ? [x]
          : id === 'viper'
            ? []
            : [x - 0.086, x + 0.086]
    for (const rawX of ports) {
      const pos = s * rawX
      const py = base + (truck ? 0.066 : 0.152)
      const holeZ = faceZ(pos) + 0.068
      if (muscleCar || id === 'amg') {
        const w = muscleCar ? 0.225 : 0.125
        detail.box(chrome, [pos, py, holeZ], [w, 0.108, 0.08], 0.03)
        detail.box(black, [pos, py, holeZ + 0.024], [w - 0.021, 0.086, 0.047], 0.021)
      } else {
        const size = ports.length === 1 ? 0.079 : gtr ? 0.069 : 0.064
        const mouth = holeZ + 0.04 - (rawX > x ? 0.012 : 0)
        detail.disc(black, [pos, py, holeZ - 0.016], size + 0.026, 0.032)
        // A recessed bore, tapered steel sleeve and turned inner lip catch
        // different highlights, especially in the chase camera.
        const sleeve = (angle, r, z) => [pos + Math.cos(angle) * r, py + Math.sin(angle) * r, z]
        bright.panel(0x77716d, 32, 3, (u, v) =>
          sleeve(u * TAU, size + 0.004 * (1 - v), mouth - 0.065 * (1 - v))
        )
        bright.ring(0xd6d3c8, [pos, py, mouth], size, 0.0043)
        detail.panel(0x413e3d, 32, 3, (u, v) =>
          sleeve(u * TAU, size * (0.79 + 0.15 * v), mouth - 0.021 * (1 - v))
        )
        detail.disc(0x030407, [pos, py, mouth - 0.026], size * 0.82, 0.012)
        bright.ring(0x7a726c, [pos, py, mouth - 0.014], size * 0.84, 0.002)
      }
    }
    const reflectX = 0.845 * edge * s
    detail.box(
      0x211d21,
      [reflectX, lowerTop + 0.065, faceZ(reflectX) + 0.038],
      [0.139, 0.032, 0.027],
      0.011,
      [0, s * 0.26, s * 0.08]
    )
    optics.box(0xbe1724, [reflectX, lowerTop + 0.065, faceZ(reflectX) + 0.051], [0.12, 0.022, 0.031], 0.009, [
      0,
      s * 0.26,
      0
    ])
  }
  // Camera beneath the trunk release and rolled outer edge of the plate recess.
  detail.box(0x101519, [0, plateY + 0.102, padZ + 0.055], [0.04, 0.018, 0.028], 0.005)
  bright.ring(0x70757a, [0, plateY + 0.102, padZ + 0.07], 0.007, 0.0015)
  optics.disc(0x162232, [0, plateY + 0.102, padZ + 0.07], 0.005, 0.002)
  const trunkLine = [
    [-0.75, H - 0.014],
    [-0.68, bulbY + 0.117],
    [-0.36, bulbY + 0.09],
    [-0.33, bulbY - 0.052],
    [-0.255, bulbY - 0.113],
    [0.255, bulbY - 0.113],
    [0.33, bulbY - 0.052],
    [0.36, bulbY + 0.09],
    [0.68, bulbY + 0.117],
    [0.75, H - 0.014]
  ]
  if (nissan) {
    const seal = new T.CatmullRomCurve3(trunkLine.map(([x, y]) => new T.Vector3(x, y, 0)))
    detail.tube(
      0x2e2422,
      seal.getPoints(64).map(({ x, y }) => {
        const p = contour(1, x / edge, y)
        p[2] += 0.001
        return p
      }),
      0.0027
    )
    for (const side of sides) {
      const ledge = line(0.31, 0.962, u => {
        const p = contour(1, u * side, bulbY - 0.157 - 0.021 * u)
        p[2] += 0.002
        return p
      })
      detail.tube(0x362727, ledge, 0.0026)
      for (const offset of [0.318, 0.759]) {
        const point = contour(1, side * offset, plateY + 0.042)
        point[2] += 0.003
        detail.ring(0x463736, point, 0.012, 0.0019)
      }
    }
    for (const s of sides) {
      for (const outer of [false, true]) {
        const x = s * edge * (outer ? 0.763 : 0.469),
          y = bulbY + (outer ? 0.018 : 0)
        const lampR = outer ? 0.115 : 0.095,
          posZ = faceZ(x) + 0.009
        const center = dz => [x, y, posZ + dz]
        // Stacked bezels, smoked outer lenses and the recessed reverse lights.
        // Recess the back of each housing into the stamped quarter panel.
        paint.panel(color, 44, 5, (u, v) => {
          const angle = u * TAU
          const r = lampR + 0.012 + v * 0.024
          const px = x + Math.cos(angle) * r,
            py = y + Math.sin(angle) * r
          const p = contour(1, px / edge, py)
          const t = smooth(v)
          return [mix(px, p[0], t), py, mix(posZ + 0.004, p[2] - 0.001, t)]
        })
        detail.disc(0x21181a, center(-0.01), lampR + 0.014, 0.04, false, 48)
        bright.ring(0x55494a, center(0.008), lampR + 0.009, 0.004)
        optics.disc(0x650817, center(0.008), lampR + 0.003, 0.021, false, 48)
        optics.ring(0xa60d1c, center(0.017), lampR * 0.875, 0.014)
        const ring = (u, v) => {
          const r = lampR * (0.661 + 0.194 * v)
          return [
            x + Math.cos(u * TAU) * r,
            y + Math.sin(u * TAU) * r,
            posZ + 0.029 + 0.004 * Math.sin(v * PI)
          ]
        }
        led.panel(0xffb28a, 48, 3, ring)
        led.ring(0xfff1d3, center(0.032), lampR * 0.768, 0.004)
        optics.ring(0x4e0812, center(0.022), lampR * 0.597, 0.008)
        detail.disc(0x1e121a, center(0.019), lampR * 0.526, 0.009)
        for (let i = 0; i < 20; i++) {
          const theta = ((i + 0.5) * TAU) / 20
          const l = lampR * 0.475
          optics.box(
            outer ? 0x901021 : 0xbbabb0,
            [x + Math.cos(theta) * l, y + Math.sin(theta) * l, posZ + 0.026],
            [0.009, 0.004, 0.005],
            0,
            [0, 0, theta]
          )
        }
        optics.ball(outer ? 0x520817 : 0xaaa5a7, center(0.023), [lampR * 0.409, 0.409 * lampR, 0.013])
        optics.ring(outer ? 0x8f1529 : 0xe2dad6, center(0.029), lampR * 0.373, 0.003)
        mark(x, y, lampR * 3.18, lampR * 3.18)
      }
    }
    const badge = bulbY + 0.017
    detail.disc(0x18181c, [0, badge, padZ], 0.05, 0.007)
    bright.ring(0xc9cbd0, [0, badge, padZ + 0.006], 0.049, 0.006)
    bright.box(0xd0d0d0, [0, badge, padZ + 0.011], [0.123, 0.027, 0.011], 0.004)
    plate(body, 'Emblem', [0, badge, padZ + 0.017], 0.109, 0.024, 'N I S S A N', '#27282a')
    detail.box(0x140e10, [0, base + 0.213, lowZ + 0.004], [0.167, 0.068, 0.029], 0.011)
    optics.box(lens, [0, base + 0.213, lowZ + 0.02], [0.141, 0.049, 0.016], 0.008)
    for (let i = -3; i <= 3; i++)
      for (const y of [-1, 1]) {
        led.disc(0xffc5ad, [i * 0.018, base + 0.214 + y * 0.008, lowZ + 0.03], 0.0056, 0.003, false, 6)
      }
    if (gtr) {
      plate(body, 'Model', [0.385, plateY + 0.059, padZ + 0.061], 0.123, 0.104, 'GT-R', '#e9edf1')
    } else plate(body, 'Model', [0.375, plateY + 0.108, padZ + 0.038], 0.14, 0.066, 'V·SPEC', '#f8f9fa')
  } else if (truck) {
    detail.box(carbon, [0, bulbY, back + 0.028], [1.46, 0.37, 0.07], 0.034)
    plate(
      body,
      'Tailgate',
      [0, bulbY, back + 0.067],
      1.13,
      0.29,
      id === 'trx' ? 'R A M' : 'F O R D',
      '#a9b0b5'
    )
    detail.box(gunmetal, [0, H - 0.043, padZ], [0.29, 0.068, 0.055], 0.016)
    for (const s of sides) {
      const x = 0.836 * s
      detail.box(black, [x, bulbY, back + 0.018], [0.2, 0.43, 0.095], 0.032)
      band(trimLoop(x, bulbY, 0.15, 0.338), 0.021, true, 0.073)
      detail.box(0xb5b4b5, [x, bulbY, back + 0.078], [0.09, 0.051, 0.023])
      mark(x, bulbY, 0.38, 0.57)
    }
  } else if (dodge) {
    detail.box(black, [0, bulbY, back + 0.016], [edge * 1.89, 0.219, 0.06], 0.029)
    if (muscleCar) {
      for (const s of sides) {
        const x = s * edge * 0.564
        band(trimLoop(x, bulbY, edge * 0.68, 0.121), 0.014, true, 0.061)
        detail.box(0xbebfc0, [s * 0.55, bulbY, back + 0.052], [0.307, 0.029, 0.012], 0.005)
      }
    } else {
      const path = [
        [0, 0.049],
        [0.31, 0.045],
        [0.52, 0.072],
        [0.78, 0.072],
        [0.823, 0.038],
        [0.8, -0.045],
        [0.74, -0.065],
        [0.44, -0.054],
        [0.22, -0.041]
      ]
      const loop = [
        ...path,
        ...path
          .slice(1)
          .reverse()
          .map(([x, y]) => [-x, y])
      ]
      band(
        loop.map(([x, y]) => [x, bulbY + y]),
        0.014,
        true,
        0.062
      )
    }
    for (const s of sides) mark(s * 0.52, bulbY, 0.94, 0.28)
    plate(body, 'Badge', [0, bulbY, back + 0.078], 0.3, 0.042, 'D O D G E', '#d5dee4')
  } else if (id === 'mustang') {
    detail.box(carbon, [0, bulbY, padZ], [1.58, 0.235, 0.068], 0.024)
    for (const s of sides)
      for (let k = 0; k < 3; k++) {
        const x = s * (0.423 + 0.117 * k)
        band(
          [
            [x, bulbY + 0.08],
            [x + s * 0.04, bulbY],
            [x, bulbY - 0.08]
          ],
          0.024,
          false,
          0.077
        )
        mark(x, bulbY, 0.26, 0.33)
      }
    plate(body, 'Badge', [0, bulbY, back + 0.063], 0.18, 0.095, 'GT', '#e7e9eb')
  } else if (vette || id === 'camaro') {
    for (const s of sides)
      for (const outer of [false, true]) {
        const x = s * (outer ? 0.688 : 0.432),
          y = bulbY + (outer ? 0.015 : -0.018)
        const positions = trimLoop(x, y, 0.201, 0.082, 0.023).map(([u, v]) => [
          u,
          v + (u - x) * (vette ? 0.35 : 0.08) * s
        ])
        detail.box(carbon, [x, y, padZ], [0.268, 0.152, 0.048], 0.023, [0, 0, s * 0.205])
        band(positions, 0.013, true, 0.058)
        mark(x, y, 0.415, 0.195)
      }
    plate(
      body,
      'Badge',
      [0, bulbY, back + 0.032],
      0.42,
      0.049,
      vette ? 'C O R V E T T E' : 'C A M A R O',
      '#efebed'
    )
  } else {
    // L-shaped rear lamps on the M cars, tapering arcs on the other coupés.
    const bmw = spec.make === 'BMW'
    if (id === 'viper') detail.box(carbon, [0, bulbY, back + 0.008], [1.51, 0.178, 0.058], 0.027)
    for (const s of sides) {
      const y = bulbY
      const patterns = {
        m2: [
          [0.38, -0.018],
          [0.42, -0.038],
          [0.701, -0.038],
          [0.738, -0.02],
          [0.738, 0.045],
          [0.676, 0.051],
          [0.636, 0.029]
        ],
        m5: [
          [0.237, 0.019],
          [0.4, -0.036],
          [0.69, -0.023],
          [0.755, 0.051],
          [0.596, 0.034]
        ],
        viper: [
          [0.21, 0.018],
          [0.445, 0.04],
          [0.702, 0.06],
          [0.739, 0.014],
          [0.584, -0.037],
          [0.433, -0.044]
        ],
        supra: [
          [0.31, -0.017],
          [0.458, 0.025],
          [0.647, 0.058],
          [0.755, 0.014],
          [0.633, -0.028],
          [0.485, -0.015]
        ],
        amg: [
          [0.305, 0.013],
          [0.38, -0.033],
          [0.686, -0.043],
          [0.737, 0.039],
          [0.623, 0.051],
          [0.391, 0.034]
        ]
      }
      const points = patterns[id] || [
        [0.289, -0.014],
        [0.44, -0.035],
        [0.706, -0.027],
        [0.757, 0.048],
        [0.635, 0.05]
      ]
      detail.tube(
        black,
        points.map(([x, h]) => [s * x, y + h, back + 0.003]),
        0.058,
        !bmw
      )
      band(
        points.map(([x, h]) => [s * x, y + h]),
        0.017,
        !bmw,
        0.066
      )
      if (id === 'amg')
        band(
          [
            [s * 0.384, y],
            [s * 0.49, y - 0.006],
            [s * 0.706, y + 0.005]
          ],
          0.008,
          false,
          0.067
        )
      mark(0.55 * s, y, 0.782, 0.29)
    }
    detail.disc(carbon, [0, bulbY + 0.01, padZ], 0.049, 0.027)
    detail.ring(chrome, [0, bulbY + 0.01, padZ + 0.011], 0.043, 0.005)
    detail.disc(bmw ? 0x347fcd : chrome, [0, bulbY + 0.01, padZ + 0.018], 0.025, 0.006)
    plate(
      body,
      'Badge',
      [0.46, plateY + 0.127, padZ + 0.041],
      id === 'supra' ? 0.237 : 0.155,
      0.05,
      spec.model.toUpperCase(),
      '#edf1f3'
    )
  }
  // Rear wing with a swept, tapered aerofoil and legs rising from the trunk.
  if (nissan || id === 'camaro') {
    const sky = id === 'skyline'
    const wingH = H + (sky ? 0.241 : gtr ? 0.135 : 0.09)
    const wingZ = back - (gtr ? 0.071 : 0.129),
      wingW = W * (sky ? 0.9 : 0.865)
    function wing(x, u) {
      const width = 0.13 - 0.04 * Math.abs(x) ** 2
      return [
        x * wingW,
        wingH + x * x * 0.038 - 0.021 * Math.cos(u) - 0.019 * Math.sin(u),
        wingZ - 0.118 * x * x + width * Math.sin(u)
      ]
    }
    paint.panel(color, 32, 14, (u, v) => wing(u * 2 - 1, v * TAU))
    for (const s of sides) {
      const x = s * (sky ? 0.718 : 0.565)
      paint.box(
        color,
        [x, wingH - (wingH - H) * 0.55, wingZ - 0.12],
        [0.096, wingH - H + 0.074, 0.186],
        0.027,
        [0.33, 0, -s * 0.23]
      )
      paint.ball(color, wing(s, 0), [0.052, 0.038, 0.103], [0.19, s * 0.21, 0])
      if (sky)
        paint.box(
          color,
          [s * wingW, wingH + 0.041, wingZ - 0.109],
          [0.036, 0.139, 0.281],
          0.018,
          [0.087, 0, 0]
        )
    }
    detail.tube(
      carbon,
      line(-0.97, 0.97, u => wing(u, 1.57)),
      0.009
    )
    led.box(red, [0, wingH - 0.023, wingZ + 0.131], [0.33, 0.015, 0.013])
  } else if (suv) {
    paint.box(color, [0, roof - 0.022, z(c) + 0.125], [W * 1.655, 0.06, 0.265], 0.028)
    led.box(red, [0, roof - 0.045, z(c) + 0.257], [0.385, 0.032, 0.015])
  } else if (!truck && id !== 'sxt') {
    const lipY = deck(0.988, 0)
    const sport = dodge || id === 'mustang' || vette
    const spoiler = sport ? detail : paint
    spoiler.box(
      sport ? carbon : color,
      [0, lipY + 0.017, back - 0.056],
      [edge * 1.789, sport ? 0.072 : 0.043, 0.135],
      0.019,
      [-0.17, 0, 0]
    )
  }
  if (gtr) {
    // The front intake follows the vehicle’s curved face. A two-piece bezel,
    // horizontal cooler fins and diagonal mesh sit in front of the radiator.
    const chin = (u, y, raise = 0) => {
      const p = contour(0, u, y)
      p[2] -= 0.011 + raise
      return p
    }
    const grille = (u, v, r) =>
      chin((u * 2 - 1) * (0.508 + 0.069 * Math.abs(v - 0.46) * 2), 0.18 + v * 0.48, r)
    detail.panel(black, 36, 24, (u, v) => grille(u, v, 0))
    for (let i = 0; i <= 16; i++) {
      const y = 0.03 + i * 0.057
      detail.tube(
        0x32363e,
        [0, 0.25, 0.5, 0.75, 1].map(s => grille(s, y, 0.004)),
        0.0028
      )
    }
    for (const side of sides) {
      for (let n = 0; n < 30; n++) {
        const left = n / 30
        const right = Math.min(1, left + 0.095)
        for (let i = 0; i < 4; i++) {
          const low = i * 0.25
          const v = q => low + (side < 0 ? 1 - q : q) * 0.25
          detail.tube(
            0x22262b,
            [0, 0.5, 1].map(q => grille(mix(left, right, q), v(q), 0.009)),
            0.0021
          )
        }
      }
      bright.tube(
        0x9aa4ae,
        [
          [0.55, 0.65],
          [0.504, 0.51],
          [0.415, 0.418],
          [0.245, 0.407],
          [0, 0.408]
        ].map(([u, y]) => chin(u * side, y, 0.021)),
        0.012
      )
      detail.tube(
        carbon,
        [
          [0.57, 0.65],
          [0.54, 0.49],
          [0.515, 0.393],
          [0.535, 0.22],
          [0.64, 0.161]
        ].map(([u, y]) => chin(u * side, y, 0.02)),
        0.021
      )
      const face = (u, v, r) => {
        const f = 0.61 + 0.35 * u
        const low = 0.527 + 0.105 * u + 0.018 * u * u
        const high = 0.646 + 0.036 * u
        const p = chin(side * f, mix(low, high, v), r)
        p[2] += 0.014 * u * u
        return p
      }
      optics.panel(0x142339, 20, 7, (u, v) => face(u, v, 0.023))
      detail.tube(
        0x17171e,
        [0, 0.2, 0.45, 0.7, 1].map(q => face(q, 0, 0.021)),
        0.01
      )
      bulbs.tube(
        0xc8edff,
        [0, 0.19, 0.31, 0.51, 0.82, 0.96].map(q => face(q, 0.14, 0.034)),
        0.006
      )
      for (const q of [0.16, 0.37, 0.56]) {
        const p = face(q, 0.59, 0.031)
        bright.ball(0x667b91, p, [0.029, 0.029, 0.018])
        bulbs.ball(0xeffaff, [p[0], p[1], p[2] - 0.014], [0.019, 0.018, 0.012])
      }
      detail.panel(0x191d22, 12, 7, (u, v) =>
        chin(side * (0.658 + 0.276 * u - 0.036 * v), 0.184 + 0.038 * u + 0.181 * v, 0.009)
      )
      for (let i = 0; i < 3; i++)
        detail.tube(
          gunmetal,
          [0.664, 0.735, 0.81, 0.895].map(q => chin(side * q, 0.239 + i * 0.039, 0.015)),
          0.005
        )
      bulbs.tube(
        0xeaffff,
        [0.614, 0.7, 0.792, 0.889].map(q => chin(side * q, 0.376 + 0.032 * (q - 0.7), 0.016)),
        0.008
      )
      detail.tube(
        carbon,
        [0, 0.31, 0.55, 0.73, 0.94].map(q => chin(side * q, 0.156, 0.046)),
        0.023
      )
      // Continue the housing around the radius of the front fascia.
      optics.panel(0x29394d, 14, 7, (u, v) => {
        const f = side * mix(0.61 + 0.35 * u, 0.667 + 0.24 * u, v)
        const y = mix(0.646 + 0.036 * u, deck(0, f), v)
        const p = contour(0, f, y)
        p[2] -= mix(0.034 - 0.014 * u * u, 0.013, v)
        p[1] += 0.005 * v
        return p
      })
      // Headlamp extension wraps onto the rising hood.
      glass.panel(0x253346, 14, 8, (u, v) => {
        const t = 0.121 * u,
          f = side * (0.667 + 0.246 * u + (0.24 - 0.217 * u) * v)
        const p = contour(t, f, deck(t, f))
        p[1] += 0.006
        return p
      })
    }
    bright.box(chrome, [0, 0.523, -back - 0.038], [0.07, 0.044, 0.012], 0.004)
    optics.box(0xb71d1b, [0, 0.495, -back - 0.04], [0.06, 0.025, 0.014], 0.003)
  } else if (high) {
    // Lay the grille, bezels and DRLs onto the front skin, including its
    // curved corners. A stepped lower bumper sits ahead of the radiator.
    const ford = id === 'raptor'
    const face = (q, y, extra = 0) => {
      const point = contour(0, q, y)
      point[2] -= 0.019 + extra
      return point
    }
    const skin = (batch, c, a, b, y, h, depth = 0) =>
      batch.panel(c, 32, 10, (u, v) => face(mix(a, b, u), y + v * h, depth))
    const top = nose - 0.094,
      mid = top - (ford ? 0.227 : truck ? 0.208 : 0.102)
    const bottom = 2 * mid - top
    const edge = ford ? 0.59 : truck ? 0.64 : 0.55
    const grid = (u, v, z = 0) => face(u * (edge - 0.046 * (1 - v) ** 3), mix(bottom, top, v), z)
    detail.panel(black, 30, 12, (u, v) => grid(2 * u - 1, v))
    for (let i = 1; i < 15; i++)
      detail.tube(
        0x25282d,
        Array.from({ length: 9 }, (_, j) => grid(j / 4 - 1, i / 15, 0.004)),
        0.004
      )
    for (let i = -14; i <= 14; i++) {
      const path = Array.from({ length: 11 }, (_, j) => grid(i / 15 + ((j % 2) - 0.5) * 0.031, j / 10, 0.005))
      detail.tube(0x2c2f34, path, 0.003)
    }
    for (const v of [0, 1])
      detail.tube(
        carbon,
        Array.from({ length: 29 }, (_, j) => grid(j / 14 - 1, v, 0.015)),
        0.018
      )
    if (truck) {
      const emblem = plate(
        body,
        'Grille',
        [0, mid, -back - 0.063],
        0.91,
        0.195,
        ford ? 'F O R D' : 'R A M',
        ford ? '#727781' : '#c8cace'
      )
      if (emblem) emblem.rotation.y = PI
      for (const q of [-0.31, 0, 0.31])
        bulbs.box(0xff851d, grid(q, 0.925, 0.017), [0.041, 0.014, 0.01], 0.003)
      // Hood scoop with a rolled leading edge and a recessed black intake.
      const crown = (u, v) => {
        const t = 0.055 + 0.146 * v,
          f = (u * 2 - 1) * (0.448 - 0.086 * v)
        return [
          f * span(t),
          deck(t, f) + 0.002 + 0.065 * (1 - v) * Math.min(1, 7 * u, 7 * (1 - u)),
          depth(t, f)
        ]
      }
      paint.panel(color, 24, 16, crown)
      detail.panel(black, 24, 3, (u, v) => {
        const p = crown(u, 0)
        p[1] = mix(deck(0.055, (u * 2 - 1) * 0.448), p[1], v)
        return p
      })
      detail.tube(
        gunmetal,
        Array.from({ length: 25 }, (_, j) => crown(j / 24, 0)),
        0.005
      )
    }
    const lower = base + 0.056
    skin(detail, carbon, -0.972, 0.972, lower - 0.049, 0.158, 0.023)
    skin(detail, black, -0.55, 0.55, lower, 0.173, 0.038)
    for (const y of [0.03, 0.074, 0.118]) skin(detail, gunmetal, -0.532, 0.532, lower + y, 0.009, 0.044)
    if (suv) skin(detail, black, -0.57, 0.57, lower + 0.137, 0.186)
    for (const s of sides) {
      const line = (batch, c, pts, r) =>
        batch.tube(
          c,
          pts.map(([u, y]) => face(s * u, y, 0.04)),
          r
        )
      detail.tube(
        carbon,
        Array.from({ length: 8 }, (_, j) => grid(s, j / 7, 0.016)),
        0.025
      )
      const lo = ford ? bottom : top - 0.177
      skin(optics, 0x101621, s * edge, s * 0.974, lo, top - lo, 0.006)
      for (const y of ford ? [lo + 0.095, lo + 0.269] : [lo + 0.085]) {
        for (const f of [edge + 0.081, edge + 0.178]) {
          const p = face(s * f, y, 0.035)
          bright.ring(chrome, p, 0.041, 0.006)
          optics.disc(0x233447, p, 0.036, 0.017)
          bulbs.ball(0xd6eeff, [p[0], p[1], p[2] - 0.011], [0.023, 0.024, 0.008])
        }
      }
      line(
        bulbs,
        ford ? 0xff9825 : 0xebf6ff,
        [
          [edge + 0.018, top - 0.017],
          [0.787, top - 0.016],
          [0.895, top - 0.02],
          [0.94, top - 0.05],
          [0.942, lo + 0.035],
          [0.884, lo + 0.021],
          [edge + 0.01, lo + 0.017]
        ],
        0.011
      )
      if (ford)
        line(
          detail,
          carbon,
          [
            [edge, mid],
            [0.72, mid],
            [0.815, mid],
            [0.85, mid]
          ],
          0.036
        )
      skin(detail, black, s * 0.63, s * 0.905, lower - 0.013, 0.14, 0.04)
      line(
        bulbs,
        0xdfedff,
        [
          [0.68, lower + 0.055],
          [0.763, lower + 0.055],
          [0.856, lower + 0.053]
        ],
        0.013
      )
      if (truck) {
        detail.box(carbon, [s * (W - 0.044), base - 0.045, 0], [0.166, 0.06, wb - r * 2.4], 0.026)
      }
    }
  } else {
    // Front splitter, faceted ducts, lamps and grille for side/chase rotations.
    detail.box(carbon, [0, base, -back], [front * 1.852, 0.076, 0.092], 0.023)
    detail.box(
      black,
      [0, (nose + base) * 0.5 - 0.063, -back - 0.017],
      [front * 1.017, nose - base - 0.145, 0.061],
      0.029
    )
    for (let i = 0; i < 7; i++)
      detail.box(
        gunmetal,
        [0, base + 0.08 + (i * (nose - base - 0.212)) / 7, -back - 0.048],
        [front * 0.93, 0.009, 0.011]
      )
    for (const s of sides) {
      const x = s * front * 0.731
      detail.box(carbon, [x, nose - 0.136, -back], [0.385, 0.151, 0.101], 0.041, [0, -s * 0.18, s * 0.099])
      if (muscleCar || id === 'skyline') {
        for (const offset of sides)
          bulbs.ring(0xffffee, [x + offset * 0.081, nose - 0.136, -back - 0.065], 0.053, 0.01)
      } else {
        bulbs.box(0xfff8ec, [x, nose - 0.121, -back - 0.05], [0.317, 0.033, 0.015], 0.007, [
          0,
          -s * 0.18,
          s * 0.099
        ])
        bulbs.disc(0xeafcff, [x * 0.93, nose - 0.151, -back - 0.067], 0.037, 0.014)
      }
      detail.box(black, [x, base + 0.156, -back], [0.256, 0.166, 0.085], 0.039, [0, -s * 0.164, 0])
      for (let i = 0; i < 3; i++)
        detail.box(gunmetal, [x, base + 0.109 + i * 0.047, -back - 0.045], [0.222, 0.012, 0.028], 0, [
          0,
          -s * 0.164,
          0
        ])
    }
  }
  // Lens and satin-metal parts stay in their own batches to keep the lamp
  // coating reflective and the bumper plastic diffuse under the same sun.
  const finish = new T.MeshPhysicalMaterial({
    roughness: 0.15,
    metalness: 0.55,
    envMapIntensity: 0.85,
    clearcoat: 1,
    clearcoatRoughness: 0.051,
    ior: 1.52
  })
  finish.color.setScalar(0.92)
  const brake = new T.MeshBasicMaterial({ color: 0xff1a0e, toneMapped: false })
  const panels = paint.mesh(finish)
  const { position: pos, color: tint } = panels.geometry.attributes
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      x = pos.getX(i)
    const crease = Math.exp(-(((y - H + 0.125) / 0.092) ** 2))
    const ao = 0.47 + 0.61 * smooth((y - base) / (0.96 - base)) - 0.14 * crease - 0.1 * Math.abs(x / W) ** 5
    tint.setXYZ(i, tint.getX(i) * ao, tint.getY(i) * ao, tint.getZ(i) * ao)
  }
  body.add(
    panels,
    detail.mesh(new T.MeshStandardMaterial({ roughness: 0.46, metalness: 0.38 })),
    glass.mesh(
      new T.MeshPhysicalMaterial({
        roughness: 0.088,
        metalness: 0.5,
        clearcoat: 0.72,
        clearcoatRoughness: 0.048,
        envMapIntensity: 0.89
      })
    ),
    bright.mesh(new T.MeshStandardMaterial({ roughness: 0.235, metalness: 0.73, envMapIntensity: 1.16 })),
    optics.mesh(
      new T.MeshPhysicalMaterial({
        roughness: 0.185,
        metalness: 0.26,
        clearcoat: 1,
        clearcoatRoughness: 0.074,
        envMapIntensity: 0.78
      })
    ),
    bulbs.mesh(new T.MeshBasicMaterial()),
    led.mesh(brake)
  )

  // A soft additive glow replaces post-processing on lower-power GPUs.
  const halo = new Batch()
  for (const [x, y, w, h] of glow) {
    halo.panel(0xffffff, 12, 12, (u, v) => [x + w * (u - 0.5), y + h * (v - 0.5), back + 0.071])
  }
  const bloom = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
  const lights = halo.mesh(bloom),
    rgb = lights.geometry.attributes.color
  for (let i = 0; i < rgb.count; i++) {
    const f = Math.max(0, 1 - (((i % 13) - 6) ** 2 + ((Math.floor(i / 13) % 13) - 6) ** 2) / 36) ** 1.65
    rgb.setXYZ(i, f, 0.008 * f, 0.002 * f)
  }
  body.add(lights)
  return animateBody(
    group,
    body,
    wheels,
    braking => {
      brake.color.setHex(braking ? 0xff5941 : 0xe10802)
      bloom.opacity = braking ? 0.94 : 0.13
    },
    { spec, R, r, W, drop, truck, suv, muscleCar, wb }
  )
}
function animateBody(group, body, wheels, light, { spec, R, r, W, drop, truck, suv, muscleCar, wb }) {
  poseWheels(group, spec)
  const spring = ((spec.alignment?.front?.stiffness || 100) + (spec.alignment?.rear?.stiffness || 100)) / 200
  const frequency = TAU * (drop ? 2.24 : truck || suv ? 1.34 : muscleCar ? 1.59 : 1.85) * Math.sqrt(spring)
  const damping = 2 * frequency * (drop ? 0.73 : 0.58)
  const nominalTravel = Math.max(0.01, R - r - drop - 0.003)
  let pitchRate = 0,
    rollRate = 0,
    lastHit
  group.userData.update = (vehicle, braking, dt) => {
    // Ackermann geometry for the steering rack. The inside tire traces
    // a smaller radius. Project each hub's velocity onto its rolling axis.
    const { compression, bump, road } = vehicle
    const heights = road || bump
    poseWheels(group, spec, vehicle.steer, heights || compression)
    const rate = vehicle.yawRate || 0
    for (const { wheel, pivot } of wheels) {
      const x = pivot.position.x
      const turn = -pivot.rotation.y
      const forward = vehicle.speed - rate * x
      const lateral = (vehicle.lateral || 0) - pivot.position.z * rate
      const velocity = forward * Math.cos(turn) + lateral * Math.sin(turn)
      wheel.rotation.x = (wheel.rotation.x - (velocity * dt) / r) % TAU
    }
    // Damped pitch and roll of the sprung body. Limit wheel-arch travel
    // in metres and substep on slow displays. This is a visual response.
    let roll = (vehicle.ay || 0) * 0.003 * (truck || suv ? 1.38 : 1)
    let pitch = (vehicle.ax || 0) * 0.00155
    const travel = compression && heights ? (truck || suv ? 0.135 : 0.105) : nominalTravel
    body.position.y = -drop
    if (compression && heights) {
      // Ground the wheels on each road sample, then fit a plane through
      // the four spring mounts. This avoids counting compression twice.
      const fl = compression[0] - heights[0],
        fr = compression[1] - heights[1]
      const rl = compression[2] - heights[2],
        rr = compression[3] - heights[3]
      const front = wheels[1].pivot.position.x - wheels[0].pivot.position.x
      const rear = wheels[3].pivot.position.x - wheels[2].pivot.position.x
      body.position.y -= (fl + fr + rl + rr) * 0.00025
      roll = ((fl - fr) / front + (rl - rr) / rear) * 0.0005
      pitch = ((rl + rr - fl - fr) * 0.0005) / wb
    }
    const limit = Math.min(1, travel / Math.max(0.001, Math.abs(roll) * W + Math.abs(pitch) * wb * 0.5))
    const hit = vehicle.impact
    if (hit && lastHit !== hit.serial) {
      lastHit = hit.serial
      pitchRate -= hit.end * hit.severity * 0.58
      rollRate -= hit.side * hit.severity * 0.77
    }
    const n = Math.max(1, Math.ceil(dt * 120)),
      h = dt / n
    for (let k = 0; k < n; k++) {
      const rot = body.rotation
      rollRate += h * ((roll * limit - rot.z) * frequency ** 2 - damping * rollRate)
      pitchRate += h * ((pitch * limit - rot.x) * frequency ** 2 - damping * pitchRate)
      rot.z += rollRate * h
      rot.x += pitchRate * h
      const excursion = Math.abs(rot.z) * W + Math.abs(rot.x) * wb * 0.5
      if (excursion > travel) {
        rot.z *= travel / excursion
        rot.x *= travel / excursion
      }
    }
    light(braking)
    if (body.userData.rearGuide) body.userData.rearGuide.emissiveIntensity = braking ? 2.6 : 0.36
  }
  return group
}
