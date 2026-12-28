import * as T from 'three'

// Four draws per car. Bake the shell, trim, glass and headlights together.
// The brake lamps, all four wheel instances and a contact shadow move separately.
function batch() {
  const xyz = [],
    colors = [],
    indices = []
  function add(c, points) {
    const tint = new T.Color(c)
    const first = xyz.length / 3
    for (let i = 0; i < points.length / 3; i++) indices.push(first + i)
    xyz.push(...points)
    for (let i = 0; i < points.length; i += 3) colors.push(tint.r, tint.g, tint.b)
  }
  function box(c, x, y, z, w, h, d, angle = 0) {
    const g = new T.BoxGeometry(w, h, d).rotateX(angle).translate(x, y, z)
    add(c, g.toNonIndexed().attributes.position.array)
  }
  function panel(c, n, m, point) {
    const tint = new T.Color(c),
      first = xyz.length / 3
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        xyz.push(...point(i / n, j / m))
        colors.push(tint.r, tint.g, tint.b)
        if (i < n && j < m) {
          const a = first + i * (m + 1) + j,
            b = a + m + 1
          indices.push(a, b, a + 1, b, b + 1, a + 1)
        }
      }
  }
  function lens(c, x, y, z, w, h, d) {
    panel(c, 12, 6, (u, v) => {
      const a = u * Math.PI * 2,
        b = (v - 0.5) * Math.PI
      return [x + w * Math.cos(a) * Math.cos(b), y + h * Math.sin(b), z + d * Math.sin(a) * Math.cos(b)]
    })
  }
  function geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  return { box, add, geometry, panel, lens }
}

function shadow() {
  const geo = new T.PlaneGeometry(3.5, 6, 16, 24).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position,
    rgba = []
  for (let i = 0; i < pos.count; i++) {
    const x = Math.max(0, Math.abs(pos.getX(i)) - 0.77)
    const z = Math.max(0, Math.abs(pos.getZ(i)) - 1.95)
    rgba.push(0, 0, 0, 0.76 * Math.exp(-5.5 * (x * x + z * z)))
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  const plane = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  )
  plane.position.y = 0.023
  return plane
}

const trim = 0x19202a,
  silver = 0xa6b3bd,
  glass = 0x243848
const paints = [0xb3bdc8, 0x515d66, 0xc6bba7, 0x344c62, 0xe3e4e1, 0x703232, 0x36393e, 0x62776c, 0x9d9d9b]

export function makeCommuter(index, cityId) {
  const taxi = cityId === 'nyc' && index % 4 === 0
  const suv = index % 3 === 1
  const paint = taxi ? 0xffb50c : paints[index % paints.length]
  const group = new T.Group(),
    shell = new T.Group()
  const body = batch(),
    brake = batch()
  const belt = suv ? 1.14 : 1.01,
    roof = suv ? 1.72 : 1.44
  const rear = suv ? 2.22 : 1.74,
    end = suv ? 1.94 : 1.09
  const half = suv ? 0.96 : 0.92,
    axle = 1.39,
    radius = suv ? 0.36 : 0.327
  const sides = [-1, 1]
  // Continuous lofts share their rim vertices at the door, deck and wheel
  // openings. Denser sampling at the arches avoids pinching on the fenders.
  const mix = (a, b, t) => a + (b - a) * t
  const sat = t => Math.max(0, Math.min(1, t))
  const smooth = t => sat(t) ** 2 * (3 - 2 * sat(t))
  const width = z => half - 0.017 * Math.cos(z * 2) - 0.081 * smooth((Math.abs(z) - 1.9) / 0.41)
  const topY = (z, x) =>
    belt -
    0.163 * smooth((-z - 1.18) / 1.25) -
    0.05 * smooth((z - 1.89) / 0.42) -
    0.038 * x ** 4 +
    0.016 * Math.exp(-(((Math.abs(z) - axle) / 0.31) ** 2))
  const outline = (z, x, h) => {
    const c = smooth((h - belt + 0.184) / 0.155),
      base = smooth((0.36 - h) / 0.152)
    const roll = 0.097 * x ** 8 + 0.052 * smooth((h - topY(z, x) + 0.075) / 0.075) + 0.024 * base
    const taper = smooth((Math.abs(z) - 1.95) / 0.36)
    return [
      x * (width(z) - 0.074 * c - 0.043 * base + 0.021 * Math.exp(-(((h - belt + 0.31) / 0.09) ** 2))),
      h,
      z - Math.sign(z) * roll * taper
    ]
  }
  const deck = (z, x) => outline(z, x, topY(z, x))
  const stations = [
    -2.31, -2.27, -2.16, -2.03, -1.91, -0.75, -0.38, 0.03, 0.39, 0.78, 1.92, 2.06, 2.19, 2.28, 2.31
  ]
  const well = radius + 0.046
  for (const s of sides) {
    for (let i = 0; i <= 12; i++) stations.push(s * axle + well * Math.cos((i * Math.PI) / 12))
    for (const q of sides) stations.push(s * axle + q * (well + 0.044))
  }
  stations.sort((a, b) => a - b)
  const station = t => stations[Math.round(t * (stations.length - 1))]
  body.panel(paint, stations.length - 1, 10, (u, v) => deck(station(u), v * 2 - 1))
  for (const s of sides) {
    body.panel(paint, stations.length - 1, 8, (u, v) => {
      const z = station(u),
        d = Math.abs(Math.abs(z) - axle)
      const low = d <= well + 0.001 ? radius + Math.sqrt(Math.max(0, well * well - d * d)) : 0.209
      return outline(z, s, mix(low, topY(z, 1), v))
    })
    body.panel(paint, 20, 10, (u, v) => {
      const x = u * 2 - 1,
        z = s * 2.31
      return outline(z, x, mix(0.209, topY(z, x), v))
    })
    for (const q of sides) {
      body.panel(suv ? trim : paint, 14, 2, (u, v) => {
        const a = u * Math.PI,
          r = well + 0.038 * v
        const z = q * axle + r * Math.cos(a),
          h = radius + r * Math.sin(a)
        return [s * (width(z) + 0.022 - 0.016 * v), h, z]
      })
      body.panel(trim, 14, 1, (u, v) => [
        s * (half + 0.035 - 0.24 * v),
        radius + well * Math.sin(u * Math.PI),
        q * axle + well * Math.cos(u * Math.PI)
      ])
    }
  }
  body.box(trim, 0, 0.39, 0, 1.56, 0.39, 4.02)
  const front = -1.196,
    top = suv ? -0.485 : -0.391
  const height = z =>
    z < top
      ? 1 - (1 - sat((z - front) / (top - front))) ** 1.42
      : z > end
        ? 1 - sat((z - end) / (rear - end)) ** 1.41
        : 1
  const cap = (z, u) => {
    const k = height(z)
    const y =
      mix(topY(z, 0.87 * u) - 0.016, roof, k) -
      k * (0.042 * u ** 2 + 0.026 * u ** 6) +
      0.018 * Math.sin((Math.PI * (z - front)) / (rear - front))
    return [u * (half - 0.107 - 0.128 * k), y, z]
  }
  const pane = (z, v, s) => {
    const [x, y] = cap(z, s)
    return [
      s * mix(half - 0.096, Math.abs(x), v) + s * 0.018 * Math.sin(Math.PI * v),
      mix(topY(z, 0.91) - 0.024, y, v),
      z
    ]
  }
  for (const [a, b, c] of [
    [front, top, 0x233548],
    [top, end, paint],
    [end, rear, 0x1a2c3a]
  ]) {
    body.panel(c, 8, 10, (u, v) => cap(mix(a, b, u), 2 * v - 1))
    for (const s of sides) {
      body.panel(paint, 8, 1, (u, v) =>
        cap(mix(a, b, u), s * (1 - 0.083 * v)).map((k, i) => (i === 1 ? k + 0.006 : k))
      )
      body.panel(paint, 8, 1, (u, v) => pane(mix(a, b, u), 1 - 0.071 * v, s))
      body.panel(glass, 8, 4, (u, v) => pane(mix(a, b, u), v * 0.929, s))
    }
  }
  for (const s of sides) {
    for (const [a, b, c] of [
      [front, front + 0.112, paint],
      [0.21, 0.31, trim],
      [end + 0.15 * (rear - end), rear, paint]
    ]) {
      body.panel(c, 5, 4, (u, v) => {
        const p = pane(mix(a, b, u), v, s)
        p[0] += s * 0.007
        return p
      })
    }
    if (suv) {
      body.box(trim, s * 0.535, roof + 0.026, 0.715, 0.043, 0.044, 2.39)
      for (const z of [-0.4, 1.83]) body.box(trim, s * 0.535, roof - 0.001, z, 0.052, 0.084, 0.129)
    }
    body.box(trim, s * (half - 0.009), 0.243, 0, 0.061, 0.088, 2.04)
    body.panel(silver, 12, 1, (u, v) => [
      s * (half - 0.082),
      topY(mix(front, rear, u), 0.91) + v * 0.012,
      mix(front, rear, u)
    ])
    body.lens(paint, s * (half + 0.045), belt + 0.073, -0.83, 0.115, 0.056, 0.104)
    body.lens(trim, s * (half + 0.045), belt + 0.073, -0.759, 0.092, 0.043, 0.051)
    for (const z of [0.06, 1.11]) body.lens(silver, s * width(z), belt - 0.152, z, 0.023, 0.017, 0.083)
    for (const z of [-0.923, 0.268, 1.162])
      body.panel(0x302c2b, 1, 8, (u, v) => {
        const p = outline(z + 0.007 * u, s, mix(z > 1 ? 0.69 : 0.29, belt - 0.067, v))
        p[0] += s * 0.004
        return p
      })
    // Swept corner lights follow the rolled-back outer ends of both bumpers.
    function light(x, v, back, dz) {
      const h = belt - (back ? 0.18 : 0.312) + 0.048 * x + 0.028 * x ** 2
      return [s * (0.33 + 0.461 * x), h + v, (back ? 1 : -1) * (2.315 - 0.102 * x ** 5 + dz)]
    }
    body.panel(0x331420, 10, 2, (u, v) => light(u, (v - 0.52) * (0.094 + 0.093 * u), true, 0.008))
    body.panel(0x9d0917, 10, 2, (u, v) => light(u, (v - 0.55) * (0.072 + 0.083 * u), true, 0.015))
    brake.panel(0xffffff, 12, 1, (u, v) => light(u, 0.003 + 0.033 * v + 0.024 * u, true, 0.026))
    brake.panel(0xffffff, 12, 1, (u, v) => light(u, -0.044 + 0.025 * v, true, 0.024))
    brake.panel(0xffffff, 2, 2, (u, v) => light(0.851 + 0.077 * u, -0.061 + 0.112 * v, true, 0.027))
    body.panel(silver, 6, 1, (u, v) => light(0.12 + 0.55 * u, -0.011 + 0.017 * v, true, 0.022))
    body.panel(trim, 10, 2, (u, v) => light(u, (v - 0.51) * (0.137 - 0.039 * u), false, 0.008))
    body.panel(0xc4cdd4, 10, 2, (u, v) => light(u, (v - 0.53) * (0.101 - 0.039 * u), false, 0.016))
    body.panel(0xfff8e4, 10, 1, (u, v) => light(u, 0.016 + 0.021 * v, false, 0.023))
    body.lens(0x9f1821, s * 0.658, 0.427, 2.303, 0.094, 0.016, 0.019)
  }
  if (taxi) {
    body.box(trim, 0, roof + 0.07, 0.32, 0.51, 0.1, 0.23)
    body.box(0xffedaf, 0, roof + 0.157, 0.32, 0.46, 0.12, 0.213)
    for (const s of sides)
      for (let i = 0; i < 7; i++)
        body.box(trim, s * half, 0.68 + (i % 2) * 0.096, -0.7 + i * 0.096, 0.019, 0.096, 0.096)
  }
  body.box(trim, 0, 0.5, -2.32, 0.75, 0.28, 0.04)
  body.box(silver, 0, 0.57, -2.35, 0.73, 0.018, 0.012)
  body.panel(trim, 18, 4, (u, v) => {
    const x = u * 2 - 1
    return [
      x * 0.814,
      0.197 + 0.156 * v + 0.037 * x ** 4,
      2.311 - 0.109 * x ** 6 + 0.023 * Math.sin(v * Math.PI)
    ]
  })
  body.lens(0x0d0d11, 0.577, 0.31, 2.338, 0.094, 0.047, 0.024)
  for (let i = 0; i < 4; i++) body.box(0x555a61, 0, 0.407 + 0.042 * i, -2.344, 0.714, 0.009, 0.022)
  body.box(trim, 0, 0.64, 2.327, 0.42, 0.208, 0.035)
  body.box(taxi ? 0xffbb38 : 0xecedea, 0, 0.64, 2.35, 0.356, 0.154, 0.022)
  body.lens(silver, 0, belt - 0.139, 2.323, 0.053, 0.023, 0.017)
  body.box(silver, 0, 0.767, 2.32, 0.58, 0.014, 0.027)
  for (let i = -3; i <= 3; i++) body.box(trim, i * 0.036, 0.64, 2.365, 0.014 + (i % 3) * 0.003, 0.064, 0.006)
  if (suv) body.box(paint, 0, roof - 0.037, end + 0.039, 1.29, 0.039, 0.176)
  brake.box(0xffffff, 0, belt + 0.032, rear, 0.285, 0.031, 0.021)
  const finish = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.35,
    roughness: 0.255,
    side: T.DoubleSide
  })
  const lamp = new T.MeshBasicMaterial({ color: 0xee1914, toneMapped: false, side: T.DoubleSide })
  shell.add(new T.Mesh(body.geometry(), finish), new T.Mesh(brake.geometry(), lamp))

  const wheel = batch()
  for (const [size, depth, color] of [
    [radius, 0.195, 0x14171b],
    [radius * 0.68, 0.201, silver],
    [radius * 0.52, 0.209, trim],
    [radius * 0.2, 0.22, silver]
  ]) {
    const disc = new T.CylinderGeometry(size, size, depth, 16).rotateZ(Math.PI / 2)
    wheel.add(color, disc.toNonIndexed().attributes.position.array)
  }
  for (let i = 0; i < 3; i++) wheel.box(silver, 0, 0, 0, 0.218, radius * 1.16, 0.045, (i * Math.PI) / 3)
  const wheels = new T.InstancedMesh(wheel.geometry(), finish, 4)
  const pivot = new T.Object3D()
  let angle = 0
  group.add(shell, wheels, shadow())
  group.userData.update = (v, braking, dt) => {
    angle = (angle - (v.speed * dt) / radius) % (2 * Math.PI)
    for (let i = 0; i < 4; i++) {
      pivot.position.set(sides[i % 2] * (half - 0.096), radius, i < 2 ? -axle : axle)
      pivot.rotation.set(angle, i < 2 ? -(v.steer || 0) : 0, 0, 'YXZ')
      pivot.updateMatrix()
      wheels.setMatrixAt(i, pivot.matrix)
    }
    wheels.instanceMatrix.needsUpdate = true
    lamp.color.setHex(braking ? 0xff8970 : 0xec1714)
    const ease = 1 - Math.exp(-dt * 7)
    shell.rotation.z += ((v.ay || 0) * 0.003 - shell.rotation.z) * ease
    shell.rotation.x += (T.MathUtils.clamp((v.ax || 0) * 0.002, -0.02, 0.02) - shell.rotation.x) * ease
  }
  group.userData.update({ speed: 0 }, false, 0)
  return group
}
