// Original teaching models in local units. The LCD textures, pointers and
// moving components use the same slider sample as the numerical guide.
import * as T from 'three'
import {
  kit,
  black,
  steel,
  alloy,
  iron,
  brass,
  orange,
  cyan,
  red,
  green,
  point,
  tau,
  pi
} from './mechanicalParts.js'
import { instrumentsById } from './instruments.js'
const navy = 0x183353,
  rubber = 0x1e2631,
  ivory = 0xf8fafb,
  yellow = 0xfdb423
function screen(k, p, x, y, z, w, h, label) {
  k.box(p, black, x, y, z, w + 0.062, h + 0.063, 0.055, 0.026)
  if (typeof document === 'undefined') return () => {}
  const c = document.createElement('canvas')
  c.width = 640
  c.height = Math.round((640 * h) / w)
  const ctx = c.getContext('2d')
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const m = new T.MeshBasicMaterial({ map, toneMapped: false })
  k.mesh(p, new T.PlaneGeometry(w, h), m, x, y, z + 0.03)
  let before
  return (value, v, caption = label) => {
    const key = value + caption
    if (before === key) return
    before = key
    const H = c.height
    ctx.fillStyle = '#07121e'
    ctx.fillRect(0, 0, 640, H)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#a1c2d0'
    ctx.font = 'bold ' + Math.floor(H * 0.147) + 'px Arial'
    ctx.fillText(caption, 36, H * 0.196, 578)
    ctx.fillStyle = '#f7fcff'
    ctx.font = 'bold ' + Math.floor(H * 0.436) + 'px Arial'
    ctx.fillText(value, 30, H * 0.545, 580)
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle =
        i < Math.round(T.MathUtils.clamp(v, 0, 1) * 32) ? (i > 26 ? '#ff7840' : '#51d8dd') : '#233345'
      ctx.fillRect(32 + 18 * i, H * 0.845, 14, H * 0.079)
    }
    map.needsUpdate = true
  }
}
function gauge(k) {
  const { group: p, cyl, ring, part, box, tube } = k
  cyl(p, black, 0, 0.31, 0, 0.955, 0.43, 'z', 72)
  cyl(p, iron, 0, 0.31, -0.222, 0.754, 0.064, 'z', 54)
  for (let i = 0; i < 32; i++)
    box(
      p,
      rubber,
      ...point(i, 32, 0.96).map((n, j) => (j === 1 ? n + 0.31 : n)),
      0.113,
      0.107,
      0.355,
      0.035
    ).rotation.z = (i * tau) / 32
  ring(p, steel, 0, 0.31, 0.234, 0.829, 0.045)
  cyl(p, navy, 0, 0.31, 0.214, 0.79, 0.055, 'z', 80)
  for (let i = 0; i <= 60; i++) {
    const a = ((225 - i * 4.5) * pi) / 180
    const major = i % 5 === 0
    box(
      p,
      i > 50 ? orange : ivory,
      0.7 * Math.cos(a),
      0.31 + 0.7 * Math.sin(a),
      0.25,
      major ? 0.13 : 0.056,
      major ? 0.024 : 0.011,
      0.019,
      0
    ).rotation.z = a
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const ctx = c.getContext('2d')
    ctx.font = 'bold 30px Arial'
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let n = 0; n <= 60; n += 10) {
      const a = ((225 - n * 4.5) * pi) / 180
      ctx.fillText(n, 256 + 179 * Math.cos(a), 256 - 179 * Math.sin(a))
    }
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    k.mesh(
      p,
      new T.PlaneGeometry(1.6, 1.6),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      0,
      0.31,
      0.253
    )
  }
  const d = screen(k, p, 0, 0.026, 0.26, 0.59, 0.272, 'PRESSURE')
  const needle = part(p, 0, 0.31, 0.28)
  box(needle, orange, 0.251, 0, 0, 0.776, 0.036, 0.028)
  cyl(p, steel, 0, 0.31, 0.305, 0.091, 0.101)
  cyl(p, black, 0, 0.31, 0.367, 0.062, 0.025)
  cyl(p, brass, 0, -0.804, 0, 0.118, 0.32, 'y', 6)
  cyl(p, brass, 0.169, -0.778, 0, 0.075, 0.16, 'x')
  cyl(p, alloy, 0.279, -0.778, 0, 0.123, 0.11, 'x')
  tube(p, rubber, 0.076, [
    [0, -0.916, 0],
    [0, -1.27, 0],
    [0.46, -1.54, 0],
    [1.31, -1.16, 0],
    [1.515, -0.48, 0],
    [1.49, 0.13, 0]
  ])
  cyl(p, brass, 1.49, 0.153, 0, 0.113, 0.245, 'y', 6)
  cyl(p, steel, 1.49, 0.39, 0, 0.081, 0.226, 'y')
  cyl(p, brass, 1.49, 0.547, 0, 0.153, 0.145, 'y', 8)
  cyl(p, rubber, 1.49, 0.621, 0, 0.085, 0.024, 'y')
  return (x, g, value, v) => {
    needle.rotation.z = ((225 - 270 * v) * pi) / 180
    d(x + ' psi', v)
  }
}
function torqueKey(k) {
  const { group: p, box, cyl, part, ring, mat } = k
  const shaft = part(p, -1.55, 0, 0)
  cyl(p, black, -1.55, 0, -0.192, 0.421, 0.17, 'z', 6)
  cyl(p, steel, -1.55, 0, 0, 0.338, 0.334)
  ring(p, iron, -1.55, 0, 0.177, 0.26, 0.023)
  cyl(p, iron, -1.55, 0, 0.186, 0.209, 0.034)
  cyl(p, alloy, -1.55, 0, 0.212, 0.083, 0.041)
  box(p, alloy, -1.44, 0.118, 0.196, 0.187, 0.075, 0.066).rotation.z = 0.53
  cyl(shaft, steel, 1.488, 0, 0, 0.136, 2.62, 'x')
  cyl(shaft, iron, 1.82, 0, 0, 0.137, 0.811, 'x')
  for (let i = 0; i < 27; i++)
    box(shaft, ivory, 1.45 + 0.028 * i, 0.015, 0.14, 0.009, i % 5 ? 0.062 : 0.123, 0.01, 0)
  cyl(shaft, red, 2.231, 0, 0, 0.191, 0.21, 'x')
  cyl(shaft, rubber, 2.786, 0, 0, 0.194, 1.008, 'x')
  for (let i = 0; i < 20; i++) cyl(shaft, iron, 2.346 + 0.05 * i, 0, 0, 0.199, 0.012, 'x')
  for (const x of [2.309, 3.341]) cyl(shaft, steel, x, 0, 0, 0.206, 0.073, 'x')
  cyl(shaft, black, 3.462, 0, 0, 0.164, 0.188, 'x', 10)
  const flag = box(shaft, mat(orange, 1, 0.8), 2.17, 0, 0.185, 0.059, 0.119, 0.024)
  const arrow = part(shaft, 2.879, 0.247, 0)
  cyl(arrow, cyan, 0, 0.131, 0, 0.142, 0.216, 'y', 16, 0).rotation.x = pi
  cyl(arrow, cyan, 0, 0.486, 0, 0.046, 0.609, 'y')
  k.dynamic(flag)
  return (x, g, value, v) => {
    arrow.scale.y = 0.23 + 0.98 * v
    arrow.visible = x > 0
    shaft.rotation.z = x >= 250 ? -0.071 : -v * 0.02
    flag.material = mat(x >= 250 ? green : orange, 1, 0.8)
  }
}
function thermometer(k) {
  const { group: p, box, cyl, part, ring, mat, tube } = k
  const disc = part(p, -0.74, 0.245, -0.485)
  const discMat = mat(steel).clone()
  cyl(disc, discMat, 0, 0, 0, 1.09, 0.118, 'z', 80)
  ring(disc, iron, 0, 0, 0, 1.08, 0.024)
  for (const r of [0.736, 0.764, 0.821, 0.96, 1.022]) ring(disc, iron, 0, 0, 0.063, r, 0.0038)
  cyl(disc, iron, 0, 0, 0.082, 0.539, 0.235)
  cyl(disc, rubber, 0, 0, 0.208, 0.26, 0.071)
  k.bolts(disc, 0.387, 0.204, 5)
  for (let i = 0; i < 36; i++) cyl(disc, black, ...point(i, 36, 0.744 + (i % 3) * 0.112, 0.062), 0.022, 0.011)
  const tool = part(p, 1, 0.025, 0.337)
  tool.rotation.y = 0.573
  box(tool, black, 0, -0.477, 0, 0.52, 1.35, 0.562, 0.127).rotation.x = -0.169
  box(tool, yellow, 0, -0.455, 0.014, 0.555, 1.036, 0.492, 0.12).rotation.x = -0.169
  for (let i = 0; i < 5; i++) box(tool, iron, 0, -0.568 - 0.078 * i, 0.304 + i * 0.014, 0.347, 0.032, 0.032)
  box(tool, red, 0, -0.194, -0.32, 0.363, 0.376, 0.169, 0.072)
  box(tool, yellow, 0, 0.36, 0, 0.819, 0.86, 1.113, 0.157)
  cyl(tool, black, 0, 0.373, -0.617, 0.353, 0.31)
  ring(tool, iron, 0, 0.373, -0.77, 0.265, 0.049)
  box(tool, black, 0, 0.369, 0.481, 0.778, 0.849, 0.172, 0.076)
  const d = screen(k, tool, 0, 0.473, 0.57, 0.607, 0.332, 'FRONT ROTOR')
  for (let i = -1; i <= 1; i++) cyl(tool, i === 0 ? red : steel, i * 0.174, 0.134, 0.574, 0.06, 0.085)
  const dot = mat(red, 1, 1.4)
  cyl(disc, dot, 0.8, -0.106, 0.068, 0.052, 0.018)
  tube(p, mat(red, 0.42, 0.94), 0.008, [
    [0.061, 0.139, -0.408],
    [0.574, 0.301, -0.267]
  ])
  return (x, g, value, v) => {
    d(value, v)
    discMat.emissive.setHex(0xfb4816)
    discMat.emissiveIntensity = 0.037 + v * 0.38
  }
}
function scanner(k) {
  const { group: p, box, cyl, tube } = k
  box(p, red, 0, 0.198, 0, 2.871, 1.979, 0.397, 0.194)
  box(p, rubber, 0, 0.198, 0.108, 2.75, 1.882, 0.271, 0.107)
  for (const i of [-1, 1]) {
    box(p, black, i * 1.334, 0.198, 0, 0.31, 2.087, 0.472, 0.117)
    for (let j = 0; j < 11; j++) box(p, iron, i * 1.435, -0.39 + j * 0.117, 0.012, 0.126, 0.057, 0.455)
    for (const z of [-0.243, 0.243])
      for (const y of [-0.684, 1.08]) cyl(p, steel, i * 1.319, y, z, 0.047, 0.027, 'z', 6)
  }
  const d = screen(k, p, 0, 0.257, 0.241, 2.198, 1.358, 'SCAN')
  for (let i = 0; i < 4; i++) cyl(p, i === 0 ? green : steel, -0.28 + 0.19 * i, -0.594, 0.247, 0.052, 0.043)
  tube(p, black, 0.05, [
    [0, -0.812, 0],
    [0.022, -1.188, 0],
    [0.443, -1.398, 0],
    [1.224, -1.304, 0.176],
    [1.384, -1.047, 0.637]
  ])
  box(p, black, 1.381, -0.928, 0.663, 0.568, 0.389, 0.276, 0.059)
  box(p, iron, 1.381, -0.908, 0.844, 0.511, 0.219, 0.169)
  for (let i = 0; i < 8; i++)
    for (const y of [-0.861, -0.953]) cyl(p, brass, 1.174 + 0.059 * i, y, 0.938, 0.013, 0.045)
  return (x, g, value, v) => d(value, v, 'GEAR ' + g + '     /     ' + x + ' RPM')
}
function scales(k) {
  const { group: p, box, part, cyl, tube, ring } = k
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * 1.453,
        z = t * 0.843
      box(p, black, x, -0.284, z, 1.082, 0.144, 1.064, 0.06)
      box(p, steel, x, -0.171, z, 1.084, 0.102, 1.065, 0.036)
      for (let i = -3; i < 4; i++) box(p, iron, x + i * 0.13, -0.104, z, 0.028, 0.027, 0.846, 0.005)
      cyl(p, black, x, 0.29, z, 0.39, 0.371)
      cyl(p, iron, x, 0.29, z, 0.294, 0.39)
      for (const j of [-1, 1]) ring(p, steel, x, 0.29, z + j * 0.2, 0.225, 0.033)
      tube(p, black, 0.021, [
        [x, -0.21, z],
        [x * 0.845, -0.32, z + 0.548],
        [0.352, -0.33, 0.35],
        [0.233, -0.205, 1.371]
      ])
    }
  box(p, iron, 0, 0.285, 0, 3.66, 0.192, 1.413)
  for (const z of [-0.475, 0.475]) box(p, alloy, 0, 0.435, z, 3.376, 0.112, 0.144)
  const weight = part(p, 0, 0.676, 0)
  box(weight, orange, 0, 0, 0, 0.617, 0.38, 1.186, 0.06)
  for (const x of [-0.18, 0.18]) box(weight, black, x, 0.189, 0, 0.043, 0.003, 1.071)
  box(p, navy, 0, 0, 1.42, 1.45, 0.826, 0.178, 0.08)
  const d = screen(k, p, 0, 0, 1.518, 1.283, 0.607, 'FRONT LOAD')
  return (x, g, value, v) => {
    weight.position.x = (x / 50 - 1) * 1.453
    d(value, v, 'FRONT LOAD     /     LEFT END')
  }
}
function dyno(k) {
  const { group: p, part, box, cyl, ring, tube, mat } = k
  const mounts = []
  for (const i of [-1, 1]) {
    const a = part(p, 1.33 * i, 0, -0.15)
    a.rotation.y = -i * 0.407
    box(a, iron, 0, -0.817, 0, 1.684, 0.23, 1.58)
    for (const x of [-0.642, 0.642])
      for (const z of [-0.51, 0.51]) {
        cyl(a, black, x, -1.059, z, 0.149, 0.153)
        cyl(a, alloy, x, -1.059, z, 0.064, 0.179)
      }
    box(a, navy, 0, 0.05, -0.326, 1.51, 1.51, 0.98, 0.114)
    for (let j = 0; j < 7; j++) box(a, black, 0, 0.648 - 0.151 * j, -0.827, 0.946, 0.078, 0.056)
    for (const h of [-0.444, 0.593]) box(a, cyan, 0, h, 0.182, 1.48, 0.058, 0.033)
    cyl(a, rubber, 0, 0.065, 0.268, 0.655, 0.323)
    cyl(a, steel, 0, 0.065, 0.413, 0.586, 0.144)
    for (let j = 0; j < 22; j++)
      box(
        a,
        iron,
        ...point(j, 22, 0.512, 0.497).map((m, k) => (k === 1 ? m + 0.065 : m)),
        0.114,
        0.047,
        0.05
      ).rotation.z = (j * tau) / 22
    const spin = part(a, 0, 0.065, 0.569)
    cyl(spin, black, 0, 0, 0, 0.399, 0.179)
    cyl(spin, alloy, 0, 0, 0.202, 0.305, 0.257)
    k.bolts(spin, 0.216, 0.344, 5, 0.037)
    box(spin, orange, 0, 0.246, 0.337, 0.05, 0.105, 0.02)
    mounts.push(spin)
    tube(p, black, 0.034, [
      [1.39 * i, 0.07, -0.673],
      [1.04 * i, -0.941, -1.134],
      [0.487 * i, -1.126, 0.338],
      [0, -0.907, 1.033]
    ])
  }
  box(p, black, 0, -0.385, 1.224, 1.62, 0.975, 0.147, 0.063)
  const d = screen(k, p, 0, -0.374, 1.304, 1.422, 0.719, 'DYNO')
  return (x, g, value, v) => {
    mounts.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * v * tau * 3))
    d(value, v, 'HUB POWER     /     ' + x + ' RPM')
  }
}
const tools = { manometer: gauge, torqueKey, pyrometer: thermometer, scanner, scales, hubDyno: dyno }
export function instrumentModel(key, s) {
  const k = kit(),
    display = tools[key](k)
  const t = instrumentsById[key]
  function setReading(x, g = 1) {
    const reading = t.read(s, x, g)
    display(x, g, reading[1], reading[3])
    return reading
  }
  setReading(t.range(s)[4])
  return k.finish({ setReading })
}
