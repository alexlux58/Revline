// A single metre-scale room. Station coordinates are relative to a wall with
// +Z pointing into the room, so props, walk targets and collision stay aligned.
import * as T from 'three'
import { surface } from './surfaces.js'
import {
  enamel,
  spill,
  keyboard,
  brand,
  display,
  garageFloor,
  label,
  softShade,
  wallFinish
} from './garageGraphics.js'

const black = 0x12151b,
  graphite = 0x262b33,
  steel = 0x58616c,
  silver = 0xb5c0ca,
  red = 0xd63016,
  orange = 0xff4d1c,
  milk = 0xe4e7ee,
  rubber = 0x18191c,
  white = 0xfffaf0
const sides = [-1, 1],
  half = Math.PI / 2,
  tau = 2 * Math.PI
const vector = ([x, y, z]) => new T.Vector3(x, y, z)
const axis = new T.Vector3(0, 1, 0)
const colors = { studio: '#e9f4ff', gold: '#ffb863', blue: '#4794ff', violet: '#a878ff' }

export function buildGarageWorld(scene, { name = 'My garage', light = 'studio', tools = [] } = {}) {
  const tint = colors[light] || colors.studio
  const blocks = [],
    stations = [],
    batches = new Map()
  const metal = new T.MeshStandardMaterial({ map: enamel(), roughness: 0.33, metalness: 0.49 })
  const wash = new T.MeshBasicMaterial({
    map: spill(),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
  const matte = new T.MeshStandardMaterial({ roughness: 0.76, metalness: 0.045 })
  const glow = new T.MeshBasicMaterial({ toneMapped: false })
  const boxShape = new T.BoxGeometry()
  const tubeShape = new T.CylinderGeometry(1, 1, 1, 14)
  const ringShape = new T.TorusGeometry(1, 0.065, 5, 22)
  const planeShape = new T.PlaneGeometry()
  const shade = new T.MeshBasicMaterial({
    map: softShade(),
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    toneMapped: false
  })
  const floor = new T.MeshStandardMaterial({
    map: garageFloor(tint),
    color: 0x666873,
    roughness: 0.55,
    metalness: 0.036,
    bumpMap: surface('concrete', 6, 5, true),
    bumpScale: 0.003
  })
  const wall = new T.MeshStandardMaterial({ map: wallFinish(tint), roughness: 0.83 })
  const displayInk = new T.MeshBasicMaterial({ map: display(false), toneMapped: false })
  const group = new T.Group()
  group.name = 'Revline workshop'
  scene.add(group)
  const origin = new T.Matrix4()
  const q = new T.Quaternion()
  const pose = new T.Matrix4()
  const local = (x = 0, z = 0, yaw = 0) => origin.makeRotationY(yaw).setPosition(x, 0, z)
  const point = (x, z) => new T.Vector3(x, 0, z).applyMatrix4(origin)
  function obstacle(x, z, w, d) {
    const p = point(x, z)
    if (Math.abs(origin.elements[0]) < 0.5) [w, d] = [d, w]
    blocks.push({ x: p.x, z: p.z, w, d })
  }
  function part(shape, mat, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    // Only floor-level props cast shadows. The enclosed ceiling would
    // otherwise block the whole directional light.
    const cast = y < 3.92 && (mat === metal || mat === matte)
    const key = shape.id + '/' + mat.id + '/' + cast
    if (!batches.has(key)) batches.set(key, { shape, mat, cast, pieces: [] })
    const rotation = rx.isQuaternion ? rx : q.setFromEuler(new T.Euler(rx, ry, rz))
    pose.compose(new T.Vector3(x, y, z), rotation, new T.Vector3(w, h, d)).premultiply(origin)
    batches.get(key).pieces.push({ pose: pose.clone(), color })
  }
  const box = (c, x, y, z, w, h, d, m = metal, rx = 0, ry = 0, rz = 0) =>
    part(boxShape, m, c, x, y, z, w, h, d, rx, ry, rz)
  function rod(c, a, b, r, m = metal) {
    const v = vector(a),
      d = vector(b).sub(v),
      len = d.length()
    v.addScaledVector(d, 0.5)
    part(tubeShape, m, c, v.x, v.y, v.z, r, len, r, q.setFromUnitVectors(axis, d.normalize()))
  }
  const hoop = (c, x, y, z, r, m = metal, rx = 0, ry = 0) => part(ringShape, m, c, x, y, z, r, r, r, rx, ry)
  const face = (m, x, y, z, w, h, rx = 0) => part(planeShape, m, 0xffffff, x, y, z, w, h, 1, rx)
  const shine = (c, x, y, z, w, h, rx = 0) => part(planeShape, wash, c, x, y, z, w, h, 1, rx)
  const shadow = (x, z, w, d, y = 0.007) => face(shade, x, y, z, w, d, -half)
  function panel(map, x, y, z, w, h, frame = black) {
    box(frame, x, y, z - 0.055, w + 0.09, h + 0.09, 0.1)
    const m = map.isMaterial ? map : new T.MeshBasicMaterial({ map, toneMapped: false })
    face(m, x, y, z, w, h)
  }
  function strip(x, y, z, w, d, c = white) {
    box(graphite, x, y + 0.046, z, w + 0.08, 0.1, d + 0.08)
    box(c, x, y - 0.021, z, w, 0.038, d, glow)
  }
  function station(id, title, num, x, depth = 2.35, y = 3.18, width = 4.05) {
    const p = point(x, depth)
    stations.push({ id, label: title, x: p.x, z: p.z })
    panel(label(title, num), x, y, 0.24, width, (width * 172) / 1024)
    for (const s of sides) box(steel, x + s * width * 0.44, y, 0.088, 0.11, 0.28, 0.14)
  }
  face(floor, 0, 0, 0, 24, 20, -half)
  box(0x292e34, 0, 6.38, 0, 24, 0.16, 20, matte)
  // Deep rolled steel frames, trapezoidal roof sheeting, cable conduit,
  // clamped HVAC trunk and acoustic strip fixtures suspended on fine rods.
  for (let i = -39; i < 40; i++) box(graphite, i * 0.3, 6.26, 0, 0.059, 0.088, 20)
  for (const z of [-9.7, -5, 0, 5, 9.7]) {
    box(graphite, 0, 5.94, z, 24, 0.68, 0.108)
    for (const y of [5.61, 6.23]) box(steel, 0, y, z, 24, 0.045, 0.29)
    for (const s of sides) {
      box(steel, 10.85 * s, 5.05, z, 2.39, 0.175, 0.172, metal, 0, 0, -s * 0.43)
      box(graphite, 11.76 * s, 2.82, z, 0.28, 5.64, 0.32)
      box(steel, 11.6 * s, 2.82, z, 0.05, 5.64, 0.4)
      box(black, 11.73 * s, 0.35, z, 0.48, 0.7, 0.52)
      for (const y of [0.42, 0.53]) box(orange, 11.48 * s, y, z, 0.012, 0.056, 0.51, matte)
    }
  }
  for (const s of sides) {
    const x = s * 10.49
    rod(0x868f9b, [x, 5.1, -9.98], [x, 5.1, 9.98], 0.36)
    for (let z = -9; z <= 9; z += 1.5) {
      rod(steel, [x, 5.1, z - 0.024], [x, 5.1, z + 0.024], 0.376)
      rod(black, [x, 5.41, z], [x, 6.28, z], 0.03)
    }
    for (const a of [3.52, 3.69, 8.15])
      rod(a === 3.52 ? red : steel, [s * a, 5.44, -10], [s * a, 5.44, 10], 0.046)
    for (const a of [2.2, 4.8, 9.2])
      for (const z of [-7.25, -2.4, 2.4, 7.25]) {
        strip(s * a, 4.95, z, 0.17, 4.48)
        strip(s * a + s * 0.17, 4.95, z, 0.045, 4.48, tint)
        for (const b of sides) rod(black, [s * a, 5, z + b * 1.95], [s * a, 6.28, z + b * 1.95], 0.012)
      }
  }
  for (const x of [-7, 0, 7]) for (const z of [-4.62, 4.62]) strip(x, 4.95, z, 4.17, 0.15, tint)
  function shell(width, side = false) {
    face(wall, 0, 3.15, 0, width, 6.3)
    box(graphite, 0, 0.13, 0.049, width, 0.26, 0.094)
    box(steel, 0, 0.27, 0.066, width, 0.036, 0.1)
    for (const y of [4.47, 4.55]) rod(steel, [-width / 2, y, 0.09], [width / 2, y, 0.09], 0.025)
    for (let x = (-width * 3) / 8; x < width / 2; x += width / 4) {
      strip(x, 4.35, 0.34, width / 4 - 1.06, 0.14)
      for (const s of sides) box(steel, x + s * (width / 8 - 0.7), 4.4, 0.2, 0.042, 0.06, 0.4)
      if (side) {
        box(black, x, 5.01, 0.04, 4.26, 0.86, 0.08)
        box(0xb8c6d5, x, 5.02, 0.088, 4.08, 0.695, 0.024, glow)
        box(graphite, x, 5.04, 0.116, 4.11, 0.042, 0.046)
        for (let j = -2; j <= 2; j++) box(graphite, x + j * 0.68, 5.04, 0.118, 0.048, 0.73, 0.035)
      } else {
        for (const s of sides) box(graphite, x + s * (width / 8 - 0.04), 3.15, 0.063, 0.14, 6.3, 0.12)
      }
    }
  }
  function drawers(x, w, y = 0, c = red, z = 0.59) {
    box(black, x, y + 0.454, z, w, 0.89, 0.72)
    for (const s of sides) {
      box(c, x + s * (w / 2 - 0.025), y + 0.478, z, 0.05, 0.838, 0.784)
      box(black, x + s * w * 0.34, y + 0.053, z + 0.25, 0.15, 0.105, 0.09)
    }
    for (let j = 0; j < 5; j++) {
      const yy = y + 0.193 + j * 0.151
      box(c, x, yy, z + 0.371, w - 0.119, 0.137, 0.038)
      box(steel, x, yy + 0.049, z + 0.397, w - 0.14, 0.035, 0.03)
      box(silver, x, yy + 0.053, z + 0.416, w - 0.14, 0.008, 0.016)
      box(0xe3d7ca, x - w * 0.31, yy - 0.011, z + 0.392, 0.112, 0.026, 0.012, matte)
    }
    box(steel, x, y + 0.918, z, w + 0.02, 0.055, 0.81)
    box(rubber, x, y + 0.951, z, w, 0.011, 0.8, matte)
  }
  function bench(x, n) {
    const w = n * 1.12
    obstacle(x, 0.58, w, 1.14)
    shadow(x, 0.72, w * 1.65, 2.45)
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * 1.12
      drawers(u, 1.114, 0, i % 2 === 0 ? red : graphite)
      box(graphite, u, 2.325, 0.346, 1.11, 0.622, 0.537)
      for (const sign of sides) {
        const v = u + sign * 0.272
        box(steel, v, 2.333, 0.621, 0.533, 0.592, 0.04)
        box(black, v - sign * 0.194, 2.224, 0.659, 0.033, 0.143, 0.036)
      }
      strip(u, 1.988, 0.416, 1.04, 0.108)
      shine(white, u, 1.968, 0.187, 1.97, 1.27)
      shine(white, u, 1.01, 0.582, 1.83, 0.93, -half)
      face(shade, u, 1.992, 0.008, 2.45, 2.66)
    }
    box(0x9c7854, x, 0.979, 0.6, w + 0.04, 0.057, 0.862, matte)
    box(0x303941, x, 1.5, 0.099, w, 0.987, 0.133, matte)
    for (let i = 0; i < 3; i++) box(0x788592, x, 1.26 + i * 0.253, 0.173, w, 0.022, 0.025)
    box(0x111317, x, 0.06, 0.815, w, 0.104, 0.26, matte)
  }
  function cans(x, y, z, n) {
    const shades = [red, milk, 0x215391, orange, steel, graphite]
    shadow(x + n * 0.056, z, n * 0.207, 0.337, y - 0.002)
    for (let i = 0; i < n; i++) {
      const xx = x + 0.125 * i,
        h = 0.18 + 0.037 * (i % 3)
      rod(shades[i % 6], [xx, y, z], [xx, y + h, z], 0.049, matte)
      rod(ivoryMetal, [xx, y + h * 0.26, z], [xx, y + h * 0.49, z], 0.0498)
      rod(black, [xx, y + h, z], [xx, y + h + 0.034, z], 0.035)
    }
  }
  const ivoryMetal = 0xd6d1bd
  // Shadow boards use physical spanners and drivers, readable up close.
  function handTools(x, n) {
    for (let j = 0; j < n; j++) {
      const u = x + 0.115 * j,
        len = 0.205 + 0.019 * (j % 8)
      if (j % 12 < 8) {
        rod(silver, [u, 1.812, 0.241], [u, 1.812 - len, 0.241], 0.015)
        hoop(silver, u, 1.84, 0.241, 0.032)
        for (const s of sides) rod(silver, [u, 1.812 - len, 0.241], [u + s * 0.03, 1.766 - len, 0.241], 0.012)
      } else {
        rod(silver, [u, 1.775, 0.242], [u, 1.438, 0.242], 0.009)
        rod(j % 2 ? red : orange, [u, 1.82, 0.242], [u, 1.682, 0.242], 0.028, matte)
      }
    }
  }
  function motor(x, z) {
    shadow(x, z, 1.62, 1.14, 1.01)
    box(steel, x, 1.286, z, 0.936, 0.432, 0.486)
    box(black, x, 1.073, z, 0.96, 0.082, 0.575)
    for (const s of sides) {
      box(steel, x, 1.501, z + s * 0.196, 0.93, 0.274, 0.22, metal, s * 0.56)
      box(red, x, 1.624, z + s * 0.269, 0.987, 0.096, 0.241, metal, s * 0.56)
      for (const t of [0.26, 0.293, 0.326])
        box(silver, x, 1.69 - (t - 0.26) * 0.6, z + s * t, 0.918, 0.012, 0.014, metal, s * 0.56)
      box(black, x, 1.54, z + s * 0.372, 0.965, 0.033, 0.025)
      rod(0x968379, [x - 0.54, 1.181, z + s * 0.395], [x + 0.083, 1.181, z + s * 0.395], 0.059)
      rod(graphite, [x - 0.541, 1.181, z + s * 0.395], [x - 0.573, 1.181, z + s * 0.395], 0.066)
      for (let k = -5; k < 6; k++) {
        rod(silver, [x + k * 0.089, 1.521, z + s * 0.38], [x + k * 0.089, 1.521, z + s * 0.399], 0.013)
        box(steel, x + k * 0.089, 1.248, z + s * 0.248, 0.028, 0.26, 0.063)
      }
      for (let j = 0; j < 4; j++) {
        const u = x - 0.355 + j * 0.237
        rod(silver, [u, 1.46, z + s * 0.213], [u, 1.411, z + s * 0.361], 0.046)
        rod(silver, [u, 1.42, z + s * 0.34], [u, 1.348, z + s * 0.416], 0.046)
        rod(steel, [u, 1.502, z + s * 0.338], [u, 1.518, z + s * 0.359], 0.021)
        rod(0x8a8075, [u, 1.368, z + s * 0.405], [x - 0.335 + j * 0.119, 1.19, z + s * 0.394], 0.044)
        rod(black, [u, 1.655, z + s * 0.189], [u, 1.632, z + s * 0.336], 0.024)
        for (let i = 0; i < 2; i++)
          rod(silver, [u + i * 0.07, 1.54, z], [u + i * 0.07, 1.726, z + s * 0.119], 0.044)
      }
      for (const y of [1.28, 1.521]) {
        rod(black, [x + s * 0.46, y, z], [x + s * 0.536, y, z], 0.112)
        rod(silver, [x + s * 0.536, y, z], [x + s * 0.55, y, z], 0.067)
      }
    }
    rod(steel, [x - 0.48, 1.722, z], [x + 0.48, 1.722, z], 0.111)
  }
  function rim(x, y, z, r = 0.34) {
    rod(rubber, [x, y, z - r * 0.68], [x, y, z], r, matte)
    for (const t of [0.06, 0.18, 0.34, 0.53])
      rod(0x242429, [x, y, z - r * t], [x, y, z - r * t - 0.036], r * 1.013, matte)
    rod(black, [x, y, z], [x, y, z + 0.01], r * 0.72)
    hoop(silver, x, y, z + 0.028, r * 0.697)
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10
      rod(
        j % 2 ? steel : silver,
        [x, y, z + 0.027],
        [x + Math.sin(a) * r * 0.68, y + Math.cos(a) * r * 0.68, z + 0.028],
        r * 0.046
      )
    }
    rod(silver, [x, y, z + 0.042], [x, y, z + 0.077], r * 0.147)
  }
  function rack(x) {
    obstacle(x, 0.51, 2.64, 1)
    shadow(x, 0.56, 4.75, 1.65)
    face(shade, x, 1.38, 0.01, 5, 4.2)
    for (const s of sides) for (const z of [0.19, 0.94]) box(steel, x + s * 1.29, 1.36, z, 0.072, 2.72, 0.068)
    for (let i = 0; i < 3; i++) {
      const y = 0.17 + i * 0.852
      box(graphite, x, y, 0.566, 2.59, 0.063, 0.843)
      box(red, x, y, 0.991, 2.6, 0.079, 0.038)
      if (i === 2) {
        for (let j = 0; j < 4; j++) {
          const a = x - 0.9375 + j * 0.625
          if ((j + Math.round(Math.abs(x * 10))) % 3 === 0) {
            cans(a - 0.23, y + 0.037, 0.505, 5)
            continue
          }
          box(j === 1 ? 0x99774d : 0xb99368, a, y + 0.283, 0.555, 0.578, 0.51, 0.704, matte)
          box(0x84684c, a, y + 0.284, 0.561, 0.087, 0.515, 0.708, matte)
          box(milk, a - 0.126, y + 0.302, 0.917, 0.132, 0.089, 0.006, matte)
        }
      } else for (let j = 0; j < 3; j++) rim(x + (j - 1) * 0.82, y + 0.401, 0.843, 0.369)
    }
  }
  local(0, 10, Math.PI)
  shell(24)
  // Feature wall. Powder-coated fins break the light behind a suspended sign.
  box(black, 0, 2.22, 0.185, 5.83, 4.44, 0.236, matte)
  for (let i = -31; i <= 31; i++) box(graphite, i * 0.09, 2.2, 0.339, 0.045, 4.4, 0.09)
  panel(brand(name), 0, 2.993, 0.54, 5.21, 1.628)
  for (const s of sides) {
    box(orange, s * 2.82, 2.23, 0.416, 0.038, 4.32, 0.025, glow)
    shine(orange, s * 2.82, 2.23, 0.438, 0.65, 6.2)
    shine(orange, s * 2.82, 0.01, 0.89, 1.42, 3, -half)
    box(steel, s * 2.16, 2.81, 0.389, 0.094, 1.88, 0.11)
    box(red, 0, 2.99 + s * 0.858, 0.51, 5.24, 0.035, 0.058)
  }
  box(graphite, 0, 0.515, 0.695, 5.34, 0.99, 0.617)
  box(steel, 0, 1.022, 0.717, 5.445, 0.055, 0.65)
  for (let i = -3; i <= 3; i++) {
    box(0x373f47, i * 0.75, 0.539, 1.027, 0.734, 0.87, 0.03)
    box(black, i * 0.75, 0.858, 1.049, 0.36, 0.03, 0.028)
    if (i % 2 === 0) {
      rim(i * 0.612, 1.531, 0.672, 0.396)
      box(steel, i * 0.612, 1.175, 0.529, 0.303, 0.242, 0.083)
      shadow(i * 0.612, 0.677, 0.859, 0.579, 1.054)
    }
  }
  obstacle(0, 0.62, 5.444, 1.17)
  shadow(0, 0.823, 8, 2.32)
  station('workshop', 'Workshop', '01', 6.6)
  bench(6.6, 5)
  handTools(3.97, 14)
  handTools(7.55, 15)
  cans(4, 1.012, 0.362, 7)
  cans(8.43, 1.012, 0.535, 5)
  motor(6.6, 0.572)
  station('tuning', 'Tuning', '02', -6.6)
  bench(-6.6, 5)
  handTools(-8.99, 10)
  cans(-4.92, 1.012, 0.475, 7)
  for (const u of [-7.21, -5.99]) panel(displayInk, u, 1.51, 0.33, 1.073, 0.56)
  const laptop = tools.includes('laptop') ? silver : graphite
  box(laptop, -6.6, 1.031, 0.778, 0.452, 0.033, 0.309)
  box(laptop, -6.6, 1.175, 0.61, 0.454, 0.289, 0.024)
  if (tools.includes('laptop')) face(displayInk, -6.6, 1.176, 0.626, 0.423, 0.246)
  else box(black, -6.6, 1.176, 0.626, 0.423, 0.246, 0.005)
  face(new T.MeshBasicMaterial({ map: keyboard() }), -6.6, 1.05, 0.787, 0.42, 0.265, -half)
  if (tools.includes('suite')) {
    box(orange, -6.16, 1.05, 0.721, 0.158, 0.08, 0.194)
    rod(black, [-6.4, 1.05, 0.691], [-6.179, 1.052, 0.69], 0.011)
  }
  for (const u of [-8, -5.18]) {
    box(black, u, 1.194, 0.59, 0.24, 0.369, 0.222, matte)
    for (const y of [1.114, 1.275]) hoop(silver, u, y, 0.706, 0.061)
  }
  for (const s of sides) {
    const x = 10.69 * s
    obstacle(x, 0.52, 1.56, 0.95)
    for (const k of sides) {
      const a = x + k * 0.387
      box(black, a, 1.268, 0.52, 0.765, 2.526, 0.766)
      box(graphite, a, 1.327, 0.92, 0.709, 2.285, 0.055)
      box(silver, a + 0.227, 1.285, 0.97, 0.037, 0.254, 0.067)
      for (let j = 0; j < 5; j++) box(black, a, 2.056 + j * 0.049, 0.953, 0.49, 0.019, 0.023)
    }
    shadow(x, 0.805, 2.84, 1.436)
  }
  local(-12, 0, half)
  shell(20, true)
  station('academy', 'Technician academy', '03', 6.93, 2.33, 3.348, 3.4)
  panel(display(true), 6.93, 1.887, 0.294, 3.32, 1.687)
  box(graphite, 6.93, 0.607, 0.484, 3.66, 0.094, 0.53)
  for (const u of [5.47, 8.39]) box(steel, u, 0.325, 0.438, 0.06, 0.59, 0.4)
  for (let j = 0; j < 4; j++)
    box(j % 2 ? red : milk, 8.069 + j * 0.017, 0.681 + j * 0.054, 0.48, 0.315, 0.049, 0.374, matte)
  obstacle(6.93, 0.465, 3.71, 0.693)
  shadow(6.93, 0.385, 5.3, 1.56)
  rack(-6.86)
  local(12, 0, -half)
  shell(20, true)
  station('tools', 'Tools', '04', -6.93, 2.35, 3.18, 3.4)
  bench(-6.93, 3)
  handTools(-8.4, 26)
  cans(-8.28, 1.012, 0.462, 6)
  // Small tools and the controller of each large rig live above the existing
  // worktop. Reuse its instanced materials and keep the walk route clear.
  if (tools.includes('torqueKey')) {
    const z = 0.897
    rod(silver, [-8.211, 1.037, z], [-7.557, 1.037, z], 0.017)
    rod(black, [-7.782, 1.037, z], [-7.563, 1.037, z], 0.028, matte)
    rod(red, [-7.819, 1.037, z], [-7.769, 1.037, z], 0.031)
    rod(steel, [-8.219, 1.008, z], [-8.219, 1.069, z], 0.047)
    rod(black, [-8.219, 1.07, z], [-8.219, 1.078, z], 0.022)
  }
  if (tools.includes('manometer')) {
    const x = -7.37
    box(rubber, x, 1.027, 0.57, 0.244, 0.041, 0.259, matte)
    rod(0xdd9e45, [x, 1.041, 0.578], [x, 1.152, 0.578], 0.024)
    rod(rubber, [x, 1.207, 0.536], [x, 1.207, 0.622], 0.115, matte)
    rod(steel, [x, 1.207, 0.622], [x, 1.207, 0.631], 0.097)
    rod(black, [x, 1.207, 0.631], [x, 1.207, 0.644], 0.085, matte)
    rod(orange, [x, 1.207, 0.647], [x + 0.027, 1.27, 0.647], 0.006)
    rod(white, [x, 1.207, 0.645], [x, 1.207, 0.654], 0.01)
  }
  if (tools.includes('pyrometer')) {
    const x = -7.107
    box(black, x, 1.023, 0.713, 0.169, 0.032, 0.121)
    box(0xffba0c, x, 1.133, 0.713, 0.071, 0.196, 0.084, matte, -0.113)
    box(0xffba0c, x, 1.276, 0.713, 0.108, 0.118, 0.171, matte)
    box(black, x, 1.276, 0.807, 0.104, 0.112, 0.025, matte)
    box(0x79c9ff, x, 1.29, 0.821, 0.073, 0.042, 0.007, glow)
    for (const j of [-1, 0, 1]) box(j ? steel : red, x + j * 0.02, 1.249, 0.821, 0.011, 0.011, 0.007)
  }
  if (tools.includes('scanner')) {
    const x = -6.77
    box(rubber, x, 1.023, 0.663, 0.274, 0.031, 0.147, matte)
    box(red, x, 1.146, 0.642, 0.39, 0.253, 0.067, matte, -0.19)
    box(black, x, 1.151, 0.68, 0.357, 0.218, 0.023, matte, -0.19)
    box(0x183354, x, 1.149, 0.695, 0.312, 0.189, 0.008, matte, -0.19)
    for (let j = 0; j < 12; j++)
      box(
        j < 9 ? 0x58ccff : orange,
        x - 0.132 + j * 0.024,
        1.116 + j * 0.004,
        0.712 - j * 0.0007,
        0.016,
        0.021 + j * 0.008,
        0.006,
        glow,
        -0.19
      )
  }
  if (tools.includes('scales')) {
    const x = -6.208
    for (let j = 0; j < 4; j++) {
      const y = 1.014 + j * 0.043
      box(rubber, x, y, 0.55, 0.409, 0.011, 0.399, matte)
      box(silver, x, y + 0.02, 0.55, 0.412, 0.031, 0.402)
      for (const s of sides) box(black, x + 0.164 * s, y + 0.02, 0.755, 0.065, 0.014, 0.021)
    }
    box(graphite, x, 1.242, 0.559, 0.322, 0.122, 0.18)
    box(0x58ccff, x, 1.242, 0.658, 0.255, 0.061, 0.013, glow)
  }
  if (tools.includes('hubDyno')) {
    const x = -5.679
    box(black, x, 1.034, 0.578, 0.381, 0.051, 0.255, matte)
    box(steel, x, 1.169, 0.495, 0.061, 0.298, 0.041)
    box(graphite, x, 1.318, 0.528, 0.489, 0.306, 0.049)
    box(black, x, 1.318, 0.557, 0.45, 0.26, 0.014, matte)
    for (let i = 0; i < 21; i++)
      box(
        i < 17 ? 0x6dc9ec : orange,
        x - 0.196 + i * 0.0195,
        1.231 + 0.153 * Math.sin(i * 0.108),
        0.571,
        0.015,
        0.015,
        0.011,
        glow
      )
    box(steel, x, 1.067, 0.727, 0.423, 0.031, 0.136)
    for (const i of [-1, 0, 1]) box(black, x, 1.084, 0.728 + i * 0.036, 0.389, 0.012, 0.027)
  }
  rack(6.88)
  // Each side wall carries a hose reel, extinguisher, service duct
  // and two extractors. Fans spin together in a single instance batch.
  const rotors = []
  for (const s of sides) {
    local(s * 12, 0, -s * half)
    for (const x of [-5, 0, 5]) obstacle(x, 0.201, 0.54, 0.402)
    const x = 2.46 * s
    box(graphite, x, 2.57, 0.174, 2.12, 1.186, 0.298)
    for (const u of [x - 0.516, x + 0.516]) {
      rod(black, [u, 2.57, 0.321], [u, 2.57, 0.342], 0.47, matte)
      rotors.push(point(u, 0.366))
      rod(silver, [u, 2.57, 0.335], [u, 2.57, 0.428], 0.107)
      for (let j = 1; j <= 5; j++) hoop(0x737c86, u, 2.57, 0.418, j * 0.092)
      for (let j = 0; j < 4; j++) {
        const a = j * half
        rod(black, [u, 2.57, 0.432], [u + 0.47 * Math.sin(a), 2.57 + 0.47 * Math.cos(a), 0.432], 0.01)
      }
    }
    for (const y of [1.24, 1.32, 1.4]) rod(steel, [0.37 * s, y, 0.094], [4.74 * s, y, 0.094], 0.018)
    box(graphite, x - 0.86, 1.37, 0.157, 0.428, 0.672, 0.18)
    box(milk, x - 0.86, 1.438, 0.251, 0.21, 0.128, 0.022)
    box(orange, x - 0.86, 1.473, 0.273, 0.193, 0.023, 0.024)
    for (const u of [-2.7, 2.9]) {
      const a = s * u
      if (u < 0) {
        obstacle(a, 0.34, 0.83, 0.65)
        box(steel, a, 1.584, 0.189, 0.219, 0.225, 0.244)
        rod(red, [a, 1.583, 0.261], [a, 1.583, 0.327], 0.367)
        rod(black, [a, 1.583, 0.327], [a, 1.583, 0.523], 0.307)
        rod(red, [a, 1.583, 0.523], [a, 1.583, 0.571], 0.365)
        rod(steel, [a, 1.583, 0.571], [a, 1.583, 0.622], 0.096)
        rod(rubber, [a + 0.279, 1.579, 0.422], [a + 0.369, 0.864, 0.424], 0.031)
        for (let j = 0; j < 6; j++) hoop(j % 2 ? steel : rubber, a + 0.639, 0.828, 0.424, 0.295 - j * 0.015)
      } else {
        obstacle(a, 0.233, 0.43, 0.466)
        box(black, a, 0.712, 0.172, 0.27, 0.295, 0.188)
        rod(red, [a, 0.243, 0.279], [a, 0.892, 0.279], 0.134)
        rod(milk, [a, 0.422, 0.279], [a, 0.694, 0.279], 0.137)
        rod(red, [a, 0.89, 0.279], [a, 0.987, 0.279], 0.084)
        box(black, a + 0.048, 1.023, 0.279, 0.23, 0.054, 0.091)
        rod(black, [a - 0.069, 0.969, 0.279], [a - 0.189, 0.532, 0.279], 0.029)
      }
    }
  }
  local(0, -10, 0)
  shell(24)
  station('race', 'Race', '05', 0, 2.01, 4.83, 3.477)
  // Segmented shutter with narrow insulated viewports and reflective guards.
  obstacle(0, 0.292, 7.72, 0.584)
  box(black, 0, 2.114, 0.24, 7.59, 4.228, 0.311)
  for (let j = 0; j < 23; j++) {
    const y = 0.151 + j * 0.174
    box(0x515a64, 0, y, 0.417, 7.14, 0.167, 0.077)
    box(steel, 0, y + 0.052, 0.458, 7.09, 0.021, 0.025)
    box(0x363e47, 0, y - 0.061, 0.458, 7.09, 0.014, 0.024)
  }
  box(black, 0, 0.068, 0.46, 7.19, 0.129, 0.157)
  for (let i = -2; i <= 2; i++) {
    box(graphite, i * 1.34, 1.895, 0.498, 1.223, 0.457, 0.091)
    box(0x99a6b8, i * 1.34, 1.895, 0.546, 1.097, 0.36, 0.022, glow)
    box(0xc1c9d7, i * 1.34, 1.981, 0.563, 1.097, 0.168, 0.009, glow)
  }
  for (const s of sides) {
    const x = 3.727 * s
    box(steel, x, 2.001, 0.44, 0.291, 4.002, 0.258)
    box(red, x, 2.043, 0.568, 0.204, 3.946, 0.042)
    box(orange, x, 2.045, 0.596, 0.038, 3.83, 0.024, glow)
    rod(0xe59d22, [s * 4.33, 0.02, 0.832], [s * 4.33, 1.169, 0.832], 0.108)
    for (const y of [0.76, 0.946]) rod(black, [s * 4.33, y, 0.832], [s * 4.33, y + 0.092, 0.832], 0.11)
    box(steel, s * 4.33, 0.059, 0.832, 0.36, 0.1, 0.36)
    obstacle(s * 4.33, 0.832, 0.32, 0.32)
    shadow(s * 4.33, 0.832, 0.9, 0.9)
    for (const xx of [3.246, 3.323]) box(orange, s * xx, 0.004, 2.15, 0.033, 0.007, 3.77, matte)
    for (let j = 0; j < 7; j++)
      box(0xe9e5d9, s * 3.064, 0.003, 0.68 + j * 0.488, 0.407, 0.005, 0.12, matte, 0, s * 0.59)
  }
  box(graphite, 0, 4.191, 0.459, 7.977, 0.44, 0.588)
  strip(0, 4.056, 0.74, 6.836, 0.1)
  rack(-9.79)
  // Compressor and the shop air manifold.
  obstacle(9.81, 0.7, 2.65, 1.35)
  shadow(9.81, 0.72, 4.58, 2.52)
  for (const u of [9.028, 9.486]) {
    box(black, u, 0.074, 0.678, 0.4, 0.148, 0.4)
    rod(steel, [u, 0.09, 0.678], [u, 1.54, 0.678], 0.159)
    rod(red, [u, 1.44, 0.678], [u, 1.58, 0.678], 0.166)
    rod(silver, [u, 1.58, 0.678], [u, 1.707, 0.678], 0.084)
    rod(steel, [u, 1.71, 0.674], [u, 1.71, 0.808], 0.078)
    rod(milk, [u, 1.71, 0.808], [u, 1.71, 0.824], 0.067)
    box(black, u, 1.72, 0.828, 0.009, 0.091, 0.01, metal, 0, 0, -0.4)
    rod(red, [u, 1.712, 0.672], [u, 1.712, 0.288], 0.029)
  }
  rod(steel, [8.921, 1.711, 0.285], [11.142, 1.711, 0.285], 0.044)
  rod(red, [10.41, 0.18, 0.688], [10.41, 1.456, 0.688], 0.426)
  for (const y of [0.199, 1.434]) rod(black, [10.41, y, 0.688], [10.41, y + 0.043, 0.688], 0.442)
  for (const x of [10.11, 10.71]) box(graphite, x, 0.124, 0.688, 0.154, 0.24, 0.72)
  box(graphite, 10.41, 1.556, 0.688, 0.81, 0.178, 0.613)
  rod(steel, [10.104, 1.817, 0.688], [10.684, 1.817, 0.688], 0.185)
  for (let i = 0; i < 9; i++)
    rod(black, [10.151 + i * 0.06, 1.817, 0.688], [10.178 + i * 0.06, 1.817, 0.688], 0.202)
  rod(steel, [10.686, 1.817, 0.688], [10.946, 1.817, 0.688], 0.064)
  rod(steel, [10.946, 1.82, 0.686], [10.946, 1.711, 0.285], 0.045)
  for (const s of sides) {
    const x = 6.79 * s
    box(black, x, 1.289, 0.168, 1.434, 2.578, 0.16)
    box(steel, x, 1.228, 0.264, 1.271, 2.441, 0.07)
    box(graphite, x, 1.76, 0.31, 0.68, 0.834, 0.046)
    box(0x9bb6c6, x, 1.76, 0.337, 0.61, 0.768, 0.033, glow)
    box(silver, x, 0.968, 0.359, 1.22, 0.063, 0.092)
    box(graphite, x, 0.233, 0.312, 1.18, 0.32, 0.062)
    box(0x28d597, x, 2.812, 0.181, 0.42, 0.13, 0.143, glow)
    box(black, x, 2.812, 0.09, 0.46, 0.17, 0.097)
    shadow(x, 0.155, 1.94, 0.788)
    obstacle(x, 0.188, 1.391, 0.376)
  }
  if (tools.includes('crane')) {
    const x = -5.302
    obstacle(x, 1.193, 1.147, 1.785)
    shadow(x, 1.25, 2.142, 2.84)
    for (const s of sides) {
      box(red, x + 0.424 * s, 0.161, 1.183, 0.109, 0.127, 1.805)
      for (const z of [0.412, 1.895])
        rod(black, [x + 0.424 * s - 0.063, 0.072, z], [x + 0.424 * s + 0.063, 0.072, z], 0.072)
      rod(steel, [x + 0.424 * s, 0.174, 0.912], [x, 1.089, 0.42], 0.046)
    }
    box(red, x, 0.231, 0.446, 0.944, 0.153, 0.163)
    box(red, x, 1.219, 0.444, 0.179, 2.016, 0.141)
    rod(red, [x, 2.215, 0.433], [x, 2.447, 1.528], 0.09)
    rod(silver, [x, 2.408, 1.397], [x, 2.528, 1.912], 0.064)
    rod(steel, [x, 0.891, 0.453], [x, 2.322, 1.319], 0.055)
    rod(black, [x, 2.491, 1.893], [x, 2.082, 1.893], 0.019)
    hoop(silver, x, 2.052, 1.893, 0.068)
  }
  if (tools.includes('jack')) {
    local(12, 0, -half)
    for (const x of [-4.469, -4.09]) {
      const z = 0.69
      obstacle(x, z, 0.325, 0.325)
      shadow(x, z, 0.79, 0.72)
      box(red, x, 0.037, z, 0.303, 0.06, 0.299)
      for (const s of sides)
        for (const t of sides)
          rod(red, [x + s * 0.125, 0.055, z + t * 0.125], [x + s * 0.032, 0.287, z + t * 0.032], 0.023)
      box(red, x, 0.272, z, 0.117, 0.105, 0.117)
      box(steel, x, 0.359, z, 0.07, 0.138, 0.07)
      box(black, x, 0.423, z, 0.165, 0.035, 0.083)
    }
    obstacle(-3.643, 0.797, 0.904, 1.524)
    shadow(-3.643, 0.853, 1.64, 1.977)
    for (const s of sides) {
      box(red, -3.643 + s * 0.204, 0.121, 0.906, 0.079, 0.131, 1.06)
      for (const z of [0.449, 1.305])
        rod(black, [-3.643 + s * 0.219, 0.068, z], [-3.643 + s * 0.288, 0.068, z], 0.066)
    }
    rod(steel, [-3.643, 0.108, 0.652], [-3.643, 0.277, 1.281], 0.078)
    rod(black, [-3.643, 0.277, 1.281], [-3.643, 0.313, 1.281], 0.127)
    rod(graphite, [-3.643, 0.159, 0.473], [-3.643, 1.326, 0.198], 0.035)
  }
  for (const { shape, mat, cast, pieces } of batches.values()) {
    const batch = new T.InstancedMesh(shape, mat, pieces.length)
    pieces.forEach(({ pose, color }, i) => {
      batch.setMatrixAt(i, pose)
      batch.setColorAt(i, new T.Color(color))
    })
    batch.castShadow = cast
    batch.receiveShadow = mat.isMeshStandardMaterial === true
    group.add(batch)
  }
  const fan = new T.InstancedMesh(boxShape, metal, rotors.length * 5)
  group.add(fan)
  const fanSpin = new T.Matrix4(),
    fanSize = new T.Vector3(0.355, 0.122, 0.043)
  for (let i = 0; i < fan.count; i++) fan.setColorAt(i, new T.Color(steel))
  let angle = 0
  function update(dt) {
    angle = (angle + dt * 2.48) % tau
    rotors.forEach((p, i) => {
      for (let j = 0; j < 5; j++) {
        const a = angle + (j * tau) / 5
        pose
          .makeRotationY(half)
          .multiply(fanSpin.makeRotationZ(a))
          .scale(fanSize)
          .setPosition(p.x, 2.57 + 0.245 * Math.sin(a), p.z - 0.245 * Math.cos(a))
        fan.setMatrixAt(i * 5 + j, pose)
      }
    })
    fan.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { stations, blocks, update }
}
