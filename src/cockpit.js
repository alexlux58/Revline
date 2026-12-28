import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI,
  V = (x, y, z) => new T.Vector3(x, y, z)
function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const unlit = (color, map = null) => new T.MeshBasicMaterial({ color, map, toneMapped: false })
const finish = (color, metalness = 0, roughness = 0.55) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.52 })

// All of the static fittings with a common finish share one draw.
function assembly(group) {
  const batches = new Map()
  function add(m, g, x = 0, y = 0, z = 0, angle = 0) {
    if (!batches.has(m)) batches.set(m, [])
    g.rotateZ(angle).translate(x, y, z)
    batches.get(m).push(g.index ? g.toNonIndexed() : g)
  }
  const box = (m, x, y, z, w, h, d, r = 0, a = 0) =>
    add(m, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), x, y, z, a)
  const disc = (m, x, y, z, r, d = 0.004, n = 36) =>
    add(m, new T.CylinderGeometry(r, r, d, n).rotateX(pi / 2), x, y, z)
  const tube = (m, pts, r, closed = false, n = 40) =>
    add(m, new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), n, r, r > 0.01 ? 12 : 6, closed))
  const oval = (m, x, y, z, w, h, d, a = 0) =>
    add(m, new T.SphereGeometry(1, 20, 12).scale(w, h, d), x, y, z, a)
  function bake() {
    for (const [m, list] of batches) group.add(new T.Mesh(mergeGeometries(list), m))
    batches.clear()
  }
  return { add, box, disc, tube, oval, bake }
}
const sweep = f => (-1.24 + 1.48 * f) * pi

function dial(max, step, unit, redline) {
  return texture(512, 512, ctx => {
    ctx.translate(256, 256)
    const g = ctx.createRadialGradient(0, -220, 4, 0, -50, 350)
    g.addColorStop(0, '#31404b')
    g.addColorStop(0.5, '#141a21')
    g.addColorStop(1, '#06090e')
    ctx.fillStyle = g
    ctx.fillRect(-256, -256, 512, 512)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = 0; i <= (max / step) * 5; i++) {
      const f = (i * step) / (max * 5),
        a = sweep(f)
      const major = i % 5 === 0,
        red = redline && f * max >= redline
      const color = red ? '#ff4b22' : major ? '#ffffff' : '#9ab2c7'
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineWidth = major ? 6 : 3
      ctx.beginPath()
      for (const r of [major ? 192 : 211, 231]) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      ctx.stroke()
      if (major) {
        ctx.font = 'bold ' + (redline ? 46 : 37) + 'px Arial'
        ctx.fillText(String((i / 5) * step), Math.cos(a) * 153, Math.sin(a) * 153)
      }
    }
    ctx.font = 'bold 26px Arial'
    ctx.fillStyle = '#b4d3e5'
    ctx.fillText(unit, 0, 90)
    ctx.font = 'italic 900 28px Arial'
    ctx.fillStyle = '#ff6828'
    ctx.fillText('REVLINE', 0, 170)
  })
}

function rim(wheel, mat) {
  const b = assembly(wheel)
  const { rubber, metal, carbon, black, chrome, orange, stitch } = mat
  const arc = (r, z, a) => V(r * Math.sin(a), Math.max(-0.158, r * Math.cos(a)), z)
  const curve = (r, z, start, end, n) =>
    Array.from({ length: n + 1 }, (_, i) => arc(r, z, start + ((end - start) * i) / n))
  b.tube(rubber, curve(0.18, 0, 0, (pi * 2 * 79) / 80, 79), 0.019, true, 112)
  b.tube(orange, curve(0.18, 0, -0.057, 0.057, 8), 0.0195, false, 8)
  for (const s of [-1, 1]) {
    b.tube(black, curve(0.18, 0, s * 0.86, s * 2.18, 26), 0.021, false, 38)
    b.oval(rubber, s * 0.151, 0.039, 0.003, 0.022, 0.045, 0.018, -s * 0.47)
    b.oval(black, s * 0.149, 0.041, 0.015, 0.016, 0.03, 0.009, -s * 0.47)
    b.box(carbon, s * 0.119, 0.016, -0.049, 0.035, 0.093, 0.009, 0.004, -s * 0.22)
    b.box(chrome, s * 0.112, 0.049, -0.043, 0.012, 0.002, 0.002)
    if (s > 0) b.box(chrome, s * 0.112, 0.049, -0.043, 0.002, 0.012, 0.002)
    b.box(metal, s * 0.105, -0.001, -0.003, 0.12, 0.039, 0.019, 0.007, s * 0.05)
    b.box(black, s * 0.115, 0.001, 0.007, 0.082, 0.019, 0.005, 0.002, s * 0.05)
    b.box(metal, s * 0.035, -0.095, -0.004, 0.028, 0.139, 0.017, 0.006, s * 0.1)
    b.box(carbon, s * 0.035, -0.095, 0.006, 0.013, 0.125, 0.004, 0.002, s * 0.1)
    b.box(carbon, s * 0.095, 0.012, 0.011, 0.056, 0.069, 0.019, 0.009, -s * 0.18)
    for (const j of [-1, 0, 1]) {
      const x = s * (0.094 + j * 0.006),
        y = 0.013 + j * 0.019
      b.disc(black, x, y, 0.022, 0.009)
      b.disc(j === 1 ? (s === 1 ? orange : mat.red) : metal, x, y, 0.025, 0.0064)
    }
    for (let i = 0; i < 76; i++) {
      const a = (i + 0.5) * 0.036 * s
      const p = arc(0.169, 0.0165, a)
      b.box(stitch, p.x, p.y, p.z, 0.0034, 0.001, 0.0008, 0, -a)
    }
  }
  b.disc(black, 0, 0, 0.008, 0.075, 0.046)
  b.disc(metal, 0, 0, 0.032, 0.067, 0.008)
  b.disc(carbon, 0, 0, 0.037, 0.06, 0.009)
  b.disc(black, 0, 0, 0.045, 0.042, 0.01)
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3,
      x = 0.052 * Math.sin(a),
      y = 0.052 * Math.cos(a)
    b.disc(chrome, x, y, 0.043, 0.0048, 0.003, 6)
    b.disc(black, x, y, 0.045, 0.0026, 0.003, 6)
  }
  const badge = texture(512, 128, c => {
    c.fillStyle = '#101319'
    c.fillRect(0, 0, 512, 128)
    c.font = 'italic 900 94px Arial'
    c.fillStyle = '#e9edf0'
    c.textAlign = 'center'
    c.fillText('REVLINE', 253, 99)
    c.fillStyle = '#ff5b25'
    c.fillRect(61, 111, 393, 6)
  })
  b.add(unlit(0xffffff, badge), new T.PlaneGeometry(0.077, 0.019), 0, 0, 0.0505)
  b.bake()
}

// Build a right glove around a 42 mm rim, then mirror the grip for the left.
// Local +Z points toward the driver's elbow. Sections run across the back
// of the hand from the first knuckle to the tapered wrist.
function gloves(group, wheel, grain) {
  const suede = finish(0x151a24, 0, 0.86)
  const leather = finish(0x303948, 0.04, 0.53)
  const ink = finish(0x050910, 0, 0.7)
  const silver = finish(0xb2b9bd, 0, 0.61)
  const red = finish(0xf24d19, 0.05, 0.59)
  for (const m of [suede, leather]) {
    m.bumpMap = grain
    m.bumpScale = 0.00033
  }
  const frame = new T.Group()
  frame.name = 'Gloves'
  frame.position.copy(wheel.position)
  frame.rotation.x = wheel.rotation.x
  group.add(frame)
  function sleeve(batch, mat, sections) {
    const n = 20,
      geo = new T.PlaneGeometry(1, 1, n, sections.length - 1)
    const pos = geo.attributes.position
    for (let i = 0; i < sections.length; i++) {
      const [x, y, z, w, h] = sections[i]
      for (let j = 0; j <= n; j++) {
        const a = (j * 2 * pi) / n
        pos.setXYZ(i * (n + 1) + j, x + w * Math.cos(a), y + h * Math.sin(a), z)
      }
    }
    geo.computeVertexNormals()
    mat.side = T.DoubleSide
    batch.add(mat, geo)
  }
  const right = new T.Group(),
    a = assembly(right)
  sleeve(a, suede, [
    [0.032, 0.007, -0.009, 0.009, 0.034],
    [0.032, 0.007, 0.003, 0.017, 0.043],
    [0.024, 0.006, 0.019, 0.025, 0.045],
    [0.014, 0.005, 0.036, 0.034, 0.044],
    [0.012, -0.004, 0.055, 0.035, 0.041],
    [0.017, -0.013, 0.07, 0.033, 0.037],
    [0.022, -0.019, 0.086, 0.029, 0.034]
  ])
  // Four separate curled fingers. The last two taper towards the lower spoke.
  for (let i = 0; i < 4; i++) {
    const y = 0.039 - i * 0.0215,
      r = 0.0117 - i * 0.00055
    const x = 0.032 - Math.abs(i - 1.35) * 0.002
    a.tube(
      suede,
      [
        V(0.025, y, 0.025),
        V(x, y, 0.006),
        V(0.029, y, -0.018),
        V(0.009, y, -0.03),
        V(-0.011, y, -0.029),
        V(-0.022, y, -0.017)
      ],
      r,
      false,
      16
    )
    a.oval(suede, -0.022, y, -0.017, r, r, r)
    a.oval(leather, x + 0.005, y, 0.006, 0.012, 0.0108, 0.019)
    const side = 0.046 - 0.005 * (i - 1.5) ** 2
    a.tube(ink, [V(side, y, 0.013), V(side, y, 0.022), V(side - 0.003, y - 0.002, 0.038)], 0.0017, false, 6)
    a.tube(
      i === 0 ? red : leather,
      [V(0.042, y, -0.005), V(0.043, y, -0.011), V(0.04, y, -0.017)],
      0.002,
      false,
      6
    )
  }
  // Thumb hooks over the inside of the rim. A suede facing separates the
  // thumb web from the padded metacarpals and upper seam.
  a.tube(
    suede,
    [
      V(0.015, 0.002, 0.053),
      V(-0.009, 0.014, 0.042),
      V(-0.023, 0.032, 0.036),
      V(-0.033, 0.049, 0.025),
      V(-0.036, 0.058, 0.011)
    ],
    0.0155,
    false,
    20
  )
  a.oval(suede, -0.036, 0.058, 0.011, 0.0156, 0.016, 0.015)
  a.tube(
    leather,
    [V(-0.02, 0.014, 0.048), V(-0.034, 0.031, 0.042), V(-0.043, 0.048, 0.025), V(-0.045, 0.059, 0.012)],
    0.005,
    false,
    16
  )
  a.tube(red, [V(-0.018, 0.012, 0.048), V(-0.027, 0.031, 0.047), V(-0.039, 0.047, 0.031)], 0.0011, false, 12)
  a.tube(ink, [V(-0.045, 0.031, 0.032), V(-0.034, 0.039, 0.044), V(-0.022, 0.045, 0.038)], 0.0013, false, 8)
  a.oval(leather, 0.011, 0.035, 0.044, 0.026, 0.012, 0.022, -0.13)
  a.tube(
    leather,
    [V(-0.012, 0.025, 0.054), V(-0.021, 0.042, 0.048), V(-0.031, 0.057, 0.034), V(-0.034, 0.067, 0.019)],
    0.006,
    false,
    12
  )
  a.tube(
    silver,
    [V(-0.019, 0.038, 0.053), V(-0.025, 0.051, 0.044), V(-0.031, 0.059, 0.035)],
    0.0012,
    false,
    10
  )
  a.tube(ink, [V(0.027, 0.039, 0.051), V(0.014, 0.044, 0.057), V(0, 0.041, 0.059)], 0.0015, false, 8)
  a.tube(
    red,
    [V(0.045, 0.028, 0.016), V(0.031, 0.045, 0.024), V(0.012, 0.049, 0.041), V(-0.008, 0.034, 0.058)],
    0.0021,
    false,
    14
  )
  a.tube(
    ink,
    [V(0.044, 0.025, 0.013), V(0.031, 0.042, 0.02), V(0.012, 0.046, 0.037), V(-0.008, 0.031, 0.054)],
    0.0012,
    false,
    14
  )
  for (let i = 0; i < 9; i++) {
    const t = i / 10
    a.tube(
      silver,
      [
        V(0.033 - 0.036 * t, 0.047 - 0.008 * t, 0.025 + 0.024 * t),
        V(0.031 - 0.036 * t, 0.047 - 0.008 * t, 0.026 + 0.024 * t)
      ],
      0.00055,
      false,
      2
    )
  }
  a.oval(suede, 0.017, -0.015, 0.073, 0.033, 0.038, 0.032)
  a.bake()
  const arm = new T.Group(),
    b = assembly(arm)
  sleeve(b, suede, [
    [0, 0, -0.019, 0.03, 0.033],
    [0, 0, 0, 0.036, 0.039],
    [0, 0, 0.043, 0.044, 0.047],
    [0, 0, 0.096, 0.05, 0.051],
    [0, 0, 0.21, 0.061, 0.062],
    [0, 0, 0.33, 0.058, 0.059]
  ])
  sleeve(b, leather, [
    [0, 0, -0.006, 0.036, 0.04],
    [0, 0, 0.003, 0.04, 0.043],
    [0, 0, 0.041, 0.045, 0.048],
    [0, 0, 0.046, 0.044, 0.047]
  ])
  sleeve(b, red, [
    [0, 0, 0.032, 0.045, 0.048],
    [0, 0, 0.039, 0.046, 0.049]
  ])
  sleeve(b, silver, [
    [0, 0, 0.026, 0.044, 0.047],
    [0, 0, 0.028, 0.0445, 0.0475]
  ])
  b.tube(leather, [V(0, 0.047, 0.047), V(0, 0.052, 0.105), V(0, 0.062, 0.21), V(0, 0.059, 0.31)], 0.002)
  // Reinforced wrist closure and short reflective piping on the sleeve.
  for (const sign of [-1, 1]) {
    b.tube(
      ink,
      [V(sign * 0.022, 0.035, 0.004), V(sign * 0.023, 0.039, 0.024), V(sign * 0.025, 0.04, 0.043)],
      0.0016,
      false,
      8
    )
    b.tube(
      leather,
      [V(sign * 0.022, 0.043, 0.055), V(sign * 0.025, 0.045, 0.101), V(sign * 0.028, 0.054, 0.203)],
      0.0028,
      false,
      12
    )
    b.tube(
      red,
      [V(sign * 0.022, 0.043, 0.062), V(sign * 0.025, 0.046, 0.101), V(sign * 0.027, 0.051, 0.164)],
      0.00125,
      false,
      10
    )
  }
  for (let i = 0; i < 3; i++) {
    const z = 0.006 + i * 0.0055
    b.tube(
      i === 2 ? red : silver,
      [V(-0.013, 0.041 + z * 0.14, z), V(0, 0.043 + z * 0.14, z + 0.003), V(0.013, 0.041 + z * 0.14, z)],
      0.00165,
      false,
      9
    )
  }
  b.bake()
  const arms = [-1, 1].map(side => {
    const grip = new T.Group(),
      hand = side > 0 ? right : right.clone(),
      sleeve = side > 0 ? arm : arm.clone()
    hand.scale.x = side
    grip.add(hand)
    frame.add(grip, sleeve)
    return { side, grip, hand, sleeve }
  })
  const axis = V(0, 0, 1),
    dir = V()
  return angle => {
    // For large turns, alternate release and re-grip on the same side.
    // The hand slides along the rim while the elbow remains on its own side.
    for (const { side, grip, hand, sleeve } of arms) {
      const travel = Math.abs(angle),
        turn = Math.sign(angle)
      const pitch = 1.38,
        start = side * turn > 0 ? 1.2 : 0.53
      const cycles = Math.max(0, Math.floor((travel - start) / pitch))
      const t = T.MathUtils.clamp((travel - start - cycles * pitch) / 0.59, 0, 1)
      const lifted = Math.sin(t * pi) ** 2
      const theta = turn * (travel - pitch * (cycles + t * t * (3 - 2 * t)))
      grip.rotation.z = theta
      const relative = theta - angle
      const flat = Math.min(1, 0.158 / Math.max(0.01, -side * 0.18 * Math.sin(relative)))
      const radius = 0.18 * flat + 0.012 * lifted
      hand.position.set(side * radius, 0, 0.026 * lifted)
      sleeve.position
        .set(side * (radius + 0.019), -0.015, 0.073 + hand.position.z)
        .applyQuaternion(grip.quaternion)
      dir.set(side * 0.263, -0.218, 0.335).sub(sleeve.position)
      sleeve.quaternion.setFromUnitVectors(axis, dir.normalize())
    }
  }
}

export function createCockpit(spec, metric = false, showHands = true) {
  const group = new T.Group()
  group.name = 'Driver cockpit'
  const rubber = finish(0x1a1d21, 0.05, 0.71),
    black = finish(0x0a0d11, 0.05, 0.5)
  const metal = finish(0x555c65, 0.69, 0.26),
    chrome = finish(0xa6afbf, 0.76, 0.2)
  const orange = finish(0xff6719, 0.18, 0.42),
    red = finish(0xc71709, 0.21, 0.36)
  const stitch = finish(0xbc5d37, 0.14, 0.55),
    carbon = finish(0xababab, 0.34, 0.31)
  const weave = texture(128, 128, c => {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const dark = (i + j) % 4 < 2
        for (let d = 0; d < 8; d++) {
          const k = (dark ? 33 : 53) + Math.sin(d * 0.4) * 18 - (d % 2) * 7
          c.fillStyle = 'rgb(' + k + ',' + (k + 4) + ',' + (k + 9) + ')'
          c.fillRect(i * 8 + (dark ? d : 0), j * 8 + (dark ? 0 : d), dark ? 1 : 8, dark ? 8 : 1)
        }
      }
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(3, 3)
  carbon.map = weave
  const grain = texture(128, 128, c => {
    for (let i = 0; i < 16384; i++) {
      const v = 40 + Math.random() * 155
      c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
      c.fillRect(i % 128, i >> 7, 1, 1)
    }
  })
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(5, 3)
  rubber.bumpMap = grain
  rubber.bumpScale = 0.00024
  const b = assembly(group)
  const wheel = new T.Group()
  wheel.position.set(0, -0.304, -0.555)
  wheel.rotation.order = 'XYZ'
  wheel.rotation.x = -0.25
  rim(wheel, { rubber, metal, carbon, black, chrome, orange, red, stitch })
  group.add(wheel)
  const shiftGrip = showHands ? gloves(group, wheel, grain) : null
  // Curved dash pad, instrument binnacle and recessed ventilation outlets.
  b.box(black, 0, -0.63, -0.905, 3.22, 0.74, 0.445, 0.11)
  b.oval(rubber, 0.06, -0.394, -1.03, 1.52, 0.157, 0.24)
  b.box(carbon, 0, -0.41, -0.719, 2.85, 0.265, 0.113, 0.04)
  b.box(metal, 0, -0.32, -0.657, 2.52, 0.009, 0.007, 0.002)
  b.box(rubber, 0, -0.311, -0.82, 0.484, 0.277, 0.199, 0.076)
  b.box(black, 0, -0.305, -0.718, 0.426, 0.226, 0.025, 0.012)
  b.disc(black, 0, -0.359, -0.639, 0.046, 0.14)
  for (const s of [-1, 1]) {
    const edge = [
      V(0.213 * s, -0.293, -0.662),
      V(0.43 * s, -0.293, -0.662),
      V(0.72 * s, -0.293, -0.662),
      V(1.25 * s, -0.293, -0.662)
    ]
    b.tube(stitch, edge, 0.0016)
    for (let j = 0; j < (s > 0 ? 2 : 1); j++) {
      const x = s * (s > 0 ? 0.37 + j * 0.218 : 0.54)
      b.box(metal, x, -0.368, -0.653, 0.198, 0.081, 0.02, 0.012)
      b.box(black, x, -0.368, -0.643, 0.187, 0.073, 0.015, 0.006)
      for (let i = -2; i <= 2; i++) b.box(rubber, x, -0.368 + i * 0.012, -0.633, 0.18, 0.004, 0.024)
      b.box(chrome, x, -0.367, -0.619, 0.032, 0.005, 0.008, 0.002)
    }
    const post = [
      V(1.01 * s, -0.34, -0.758),
      V(0.803 * s, -0.06, -0.76),
      V(0.621 * s, 0.29, -0.723),
      V(0.45 * s, 0.559, -0.648)
    ]
    b.tube(rubber, post, 0.037)
    b.tube(
      black,
      post.map(p => p.clone().add(V(-0.024 * s, 0, -0.021))),
      0.02
    )
    b.tube(
      metal,
      post.map(p => p.clone().add(V(0.012 * s, 0, 0.035))),
      0.0025
    )
    b.box(black, s * 0.985, -0.41, -0.45, 0.22, 0.449, 1.23, 0.048)
  }
  // The left vent sits outboard of a recessed lighting switch and two
  // backlit pushbuttons. These fittings are fixed to the dash, not the rim.
  b.box(rubber, -0.338, -0.38, -0.654, 0.161, 0.101, 0.031, 0.012)
  b.disc(black, -0.368, -0.369, -0.632, 0.034, 0.012)
  b.disc(metal, -0.368, -0.369, -0.626, 0.027, 0.014)
  b.disc(rubber, -0.368, -0.369, -0.619, 0.023, 0.008)
  b.box(chrome, -0.378, -0.358, -0.614, 0.002, 0.011, 0.001, 0, 0.82)
  for (const s of [-1, 1]) {
    b.disc(black, -0.29, -0.369 + s * 0.019, -0.636, 0.017, 0.014)
    b.disc(metal, -0.29, -0.369 + s * 0.019, -0.63, 0.014, 0.01)
    b.disc(black, -0.29, -0.369 + s * 0.019, -0.624, 0.011, 0.005)
    b.box(unlit(s < 0 ? 0x65b8ca : 0xff7848), -0.29, -0.369 + s * 0.019, -0.62, 0.008, 0.002, 0.001)
  }
  const needles = []
  const rpmMax = Math.ceil(spec.redline / 1000) + 1
  const maxSpeed = metric ? 360 : 220
  for (const s of [-1, 1]) {
    const x = s * 0.099,
      y = -0.26,
      z = -0.695
    b.disc(metal, x, y, z, 0.069, 0.02, 64)
    b.disc(black, x, y, z + 0.011, 0.066, 0.011, 64)
    b.add(chrome, new T.TorusGeometry(0.064, 0.0014, 6, 64), x, y, z + 0.017)
    const map =
      s < 0
        ? dial(rpmMax, 1, 'RPM × 1000', spec.redline / 1000)
        : dial(maxSpeed, metric ? 40 : 20, metric ? 'km/h' : 'MPH')
    b.add(unlit(0xffffff, map), new T.CircleGeometry(0.063, 64), x, y, z + 0.017)
    const needle = new T.Group()
    needle.position.set(x, y, z + 0.019)
    const arm = assembly(needle)
    arm.box(unlit(0xff4710), 0.022, 0, 0, 0.066, 0.003, 0.002)
    arm.disc(metal, 0, 0, 0.004, 0.009)
    arm.disc(black, 0, 0, 0.007, 0.007)
    arm.bake()
    group.add(needle)
    needles.push(needle)
  }
  const screen = texture(256, 288, () => {})
  b.add(unlit(0xffffff, screen), new T.PlaneGeometry(0.062, 0.083), 0, -0.241, -0.697)
  b.bake()
  let displayed = ''
  function update(car) {
    wheel.rotation.z = (-(car.steer || 0) * pi * 2.5) / 0.535
    shiftGrip?.(wheel.rotation.z)
    const speed = Math.abs(car.speed) * (metric ? 3.6 : 2.236936)
    needles[0].rotation.z = -sweep(Math.min(1, car.rpm / (1000 * rpmMax)))
    needles[1].rotation.z = -sweep(Math.min(1, speed / maxSpeed))
    const gear = car.gear < 0 ? 'R' : car.gear || 'N',
      rpm = Math.floor((12 * car.rpm) / spec.redline)
    const mph = Math.round(speed)
    const next = [gear, mph, rpm].join('/')
    if (next === displayed) return
    displayed = next
    const c = screen.image.getContext('2d')
    c.fillStyle = '#080d12'
    c.fillRect(0, 0, 256, 288)
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i >= rpm ? '#24303a' : i < 7 ? '#31edab' : i < 10 ? '#ffb11c' : '#ff3e28'
      c.fillRect(10 + 20 * i, 7, 15, 18)
    }
    c.textAlign = 'center'
    c.font = 'italic 900 105px Arial'
    c.fillStyle = '#f2f9ff'
    c.fillText(String(mph), 125, 123)
    c.font = 'bold 30px Arial'
    c.fillStyle = '#9db0ba'
    c.fillText(metric ? 'km/h' : 'MPH', 128, 161)
    c.font = 'bold 92px Arial'
    c.fillStyle = rpm > 10 ? '#ff4120' : '#ffbd50'
    c.fillText(gear, 128, 259)
    screen.needsUpdate = true
  }
  update({ speed: 0, rpm: 800, gear: 1 })
  return { group, update }
}
