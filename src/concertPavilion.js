import * as T from 'three'
import { paint, randomSequence } from './surfaces.js'
import { move } from './cityArt.js'

// Grand Avenue study. Form each folded wall between two curved profiles in
// metres. In this local frame the street is on the right, the plaza in front.
export function concertPavilion(scene, p, add) {
  const root = new T.Group()
  root.position.set(p.x, 0, -p.z)
  scene.add(root)
  const rand = randomSequence(629)
  const seams = paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a9abad'
    ctx.fillRect(0, 0, w, h)
    for (let row = 0; row < 8; row++)
      for (let col = -1; col < 4; col++) {
        const x = col * 128 + (row % 2) * 64,
          y = row * 64
        const g = ctx.createLinearGradient(x, y, x + 5, y + 64)
        const tone = 230 + Math.floor(rand() * 8)
        const rgb = t => 'rgb(' + t + ',' + (t + 1) + ',' + (t + 3) + ')'
        g.addColorStop(0, rgb(tone))
        g.addColorStop(1, rgb(tone - 4))
        ctx.fillStyle = g
        ctx.fillRect(x + 0.75, y + 0.65, 127.3, 63.22)
      }
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff12' : '#63656c11'
      ctx.fillRect(rand() * w, rand() * h, rand() * 83, 0.55)
    }
  })
  seams.wrapS = seams.wrapT = T.RepeatWrapping
  const positions = [],
    uv = [],
    indices = [],
    colors = []
  const pearl = '#fcfbfa',
    dove = '#e3e7ef',
    blue = '#a5b4cc',
    pewter = '#c9d0dd',
    charcoal = '#7e8896'
  function curve(a, b, c) {
    return new T.QuadraticBezierCurve3(new T.Vector3(...a), new T.Vector3(...b), new T.Vector3(...c))
  }
  function straight(a, b) {
    return new T.LineCurve3(new T.Vector3(...a), new T.Vector3(...b))
  }
  function panel(low, high, tint, bow = [0, 0, 0]) {
    const steps = 18,
      rows = 8
    const c = new T.Color(tint)
    const width = (low.getLength() + high.getLength()) / 2
    const height = low.getPoint(0.5).distanceTo(high.getPoint(0.5))
    const shift = new T.Vector3(...bow)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        a = low.getPoint(u),
        b = high.getPoint(u)
      for (let j = 0; j <= rows; j++) {
        const t = j / rows
        const pos = a
          .clone()
          .lerp(b, t)
          .addScaledVector(shift, 4 * t * (1 - t))
        const n = positions.length / 3
        positions.push(...pos.toArray())
        uv.push((u * width) / 11, (t * height) / 6.8)
        const light = 0.69 + t * 0.31
        colors.push(c.r * light, c.g * light, c.b * light)
        if (i && j) indices.push(n - rows - 2, n - 1, n, n, n - rows - 1, n - rows - 2)
      }
    }
  }
  // Two asymmetric upper volumes with a recessed skylight between them.
  function crown(a, b, c, d, e, f, depth, bow) {
    const low = curve(a, b, c),
      high = curve(d, e, f)
    const k = [a[0] + 2, a[1], a[2] - depth],
      l = [c[0] - 1, c[1], c[2] - depth]
    const m = [d[0] - 1, d[1] - 4, d[2] - depth],
      n = [f[0] - 2, f[1] - 4, f[2] - depth]
    panel(low, high, pearl, bow)
    panel(straight(c, l), straight(f, n), blue, bow)
    panel(straight(k, a), straight(m, d), dove, bow)
    panel(high, straight(m, n), pewter)
    panel(straight(l, k), straight(n, m), pewter)
  }
  crown(
    [-16, 10, 12],
    [-10, 9, 10],
    [-1, 10, 10],
    [-18, 35, 11],
    [-10, 32, 15],
    [0.5, 30, 16],
    21,
    [0, 0, -2]
  )
  crown([1, 10, 9], [9, 12, 10], [16, 10, 8], [3.6, 31, 14], [10, 28.5, 14], [16, 28, 9], 24, [0, 0, -1.3])
  const wide = curve([-30, 4, 13], [-22, 6, 26], [-7, 12, 25])
  const fold = curve([-31, 21, 10], [-24, 15, 23], [-10, 24, 27])
  panel(wide, fold, pewter, [-0.7, 0, -1.3])
  panel(straight([-35, 0, -7], [-30, 4, 13]), straight([-33, 17, -8], [-31, 21, 10]), dove)
  // Concave middle canopy with contrasting returns into the glazed foyer.
  panel(
    straight([-7, 12, 25], [10, 8, 23]),
    curve([-10, 24, 27], [-1, 16, 26], [11, 22, 22]),
    blue,
    [0, 0, -2.2]
  )
  panel(
    curve([10, 8, 23], [14, 4, 21], [20, 4, 17]),
    curve([11, 22, 22], [17, 15, 21], [21, 18, 14]),
    dove,
    [-1, 0, -1.1]
  )
  panel(
    curve([-29, 0.3, 23], [-19, 4, 31], [1, 6.1, 29]),
    curve([-29, 10, 24], [-17, 13, 33], [2, 16, 29]),
    pearl,
    [0.41, 0, 0.93]
  )
  panel(straight([1, 6.1, 29], [10, 8, 23]), straight([2, 16, 29], [11, 22, 22]), charcoal)
  // Stair parapets, low projecting sails and the long flank along the sidewalk.
  panel(curve([8, 1, 28], [16, 0, 29], [23, 0, 24]), curve([7, 5.8, 28], [16, 5.2, 29], [23, 11, 25]), dove)
  panel(
    curve([20, 3, 22], [26, 6, 10], [22, 3, -4]),
    curve([21, 18, 20], [29, 27, 12], [22, 20, -5]),
    pewter,
    [1, 0, 0]
  )
  panel(
    curve([20, 1, -4], [26, 1, -13], [19, 1, -26]),
    curve([22, 20, -5], [29, 25, -12], [19, 18, -27]),
    dove
  )
  panel(straight([19, 0.4, -26], [-30, 0.4, -26]), curve([19, 18, -27], [-11, 24, -26], [-33, 14, -22]), blue)
  panel(straight([-30, 0.4, -26], [-35, 0, -7]), straight([-33, 14, -22], [-33, 17, -8]), pewter)
  panel(curve([23, 0, 24], [22, 0, 15], [24, 0.2, 2]), curve([23, 11, 25], [22, 9, 11], [24, 6.4, 2]), pearl)
  const shell = new T.BufferGeometry()
  shell.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  shell.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  shell.setIndex(indices)
  shell.computeVertexNormals()
  const metal = new T.MeshStandardMaterial({
    map: seams,
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.78,
    roughness: 0.32,
    envMapIntensity: 2.55
  })
  root.add(new T.Mesh(shell, metal))

  const glass = new T.MeshStandardMaterial({
    color: '#36535c',
    roughness: 0.17,
    metalness: 0.64,
    envMapIntensity: 1.35
  })
  const frame = '#939fa1'
  function foyer(x, y, z, w, h, d) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), glass)
    mesh.position.set(x, y, z)
    root.add(mesh)
    for (let i = 0; i <= Math.round(w / 1.72); i++) {
      const xx = x - w / 2 + (i / Math.round(w / 1.72)) * w
      add('metal', move(p, xx, -z - d / 2), y, 0.101, h, 0.15, frame)
    }
    for (let j = 0; j < Math.ceil(h / 1.48); j++)
      add('metal', move(p, x, -z - d / 2), y - h / 2 + j * 1.48, w, 0.071, 0.16, frame)
  }
  foyer(-1, 4.72, 1.5, 41, 9.6, 52)
  foyer(-1, 16.5, 3, 19, 22.7, 14)
  // Handrails run down the full staircase and into a short landing.
  for (const x of [-15, -7, 0, 7, 15]) {
    for (const i of [0, 3, 7]) {
      add('pipe', move(p, x, -33.6 + 0.8 * i), 0.55 + 0.17 * i, 0.042, 1.14, 0.042, frame)
    }
    add('metal', move(p, x, -30.8), 1.72, 0.09, 0.084, 6, frame, 0, 0, 0.209)
  }
  for (const x of [-13, -9, -5, -1, 3, 7]) {
    add('metal', move(p, x, -27.7), 3.18, 3.8, 3.8, 0.19, '#3a4d52')
    for (const dx of [-1.6, 0, 1.6]) add('metal', move(p, x + dx, -27.85), 3.23, 0.093, 3.89, 0.12, '#b8c2c6')
    for (const dx of [-0.22, 0.22]) add('metal', move(p, x + dx, -27.95), 2.72, 0.049, 0.81, 0.075, '#dedacf')
  }
  for (let i = 0; i < 32; i++) add('metal', move(p, 19.51, -27.35 + i * 1.67), 4.63, 0.18, 9.28, 0.092, frame)
  for (let i = 0; i < 6; i++) add('metal', move(p, 19.51, -1.5), 1.51 * i + 0.55, 0.16, 0.078, 52, frame)
}
