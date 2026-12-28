import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint, randomSequence } from './surfaces.js'

const V = (...xyz) => new T.Vector3(...xyz)
const tau = 2 * Math.PI
const around = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r)

// A frond is a curved, folded strip. Draw its individual leaflets at full
// resolution, including gaps in the silhouette and one continuous midrib.
function frondMap(rand) {
  return paint(256, 512, ctx => {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 51; i++) {
        const f = i / 51,
          y = 467 - 413 * f
        const spread = (0.7 + 0.29 * rand()) * 118 * (1 - f ** 2.9) * Math.min(1, 0.36 + f * 5)
        const tip = y - 24 - 33 * rand()
        const x = 128 + s * spread
        ctx.fillStyle = ['#c2ce81', '#9eb671', '#d1d99b', '#b3bc83', '#798a51'][i % 5]
        ctx.beginPath()
        ctx.moveTo(128, y + 3)
        ctx.quadraticCurveTo(x, y - 10, x, tip)
        ctx.quadraticCurveTo(x - s * 3, y - 17, 128, y - 4)
        ctx.fill()
      }
    }
    ctx.fillStyle = '#b7ad6b'
    ctx.beginPath()
    ctx.moveTo(123, 512)
    ctx.lineTo(133, 512)
    ctx.lineTo(128, 9)
    ctx.fill()
  })
}

// Overlapping sprays of irregular leaves. A neutral value map lets one atlas
// take green, gold and rust tints, while leaving holes for transmitted light.
function leafMap(rand) {
  return paint(512, 512, ctx => {
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = (0.5 + rand() * 0.5) * Math.sqrt(i / 46) * 176
      const cx = 256 + Math.cos(a) * r,
        cy = 245 + Math.sin(a) * r
      ctx.strokeStyle = '#746445'
      ctx.lineWidth = 1 + rand() * 3
      ctx.beginPath()
      ctx.moveTo(255, 328)
      ctx.quadraticCurveTo(255 + (cx - 255) * 0.8, 330, cx, cy)
      ctx.stroke()
      for (let j = 0; j < 104; j++) {
        const u = rand() * tau,
          d = Math.sqrt(rand()) * (45 + rand() * 40)
        const x = cx + d * Math.cos(u),
          y = cy + d * Math.sin(u)
        const shade = Math.floor(92 + rand() * 88 + 58 * (1 - y / 512))
        ctx.fillStyle = 'rgb(' + shade + ',' + (shade + 8) + ',' + (shade - 15) + ')'
        ctx.beginPath()
        ctx.ellipse(x, y, 3 + rand() * 4, 6 + rand() * 6, u + rand(), 0, tau)
        ctx.fill()
      }
    }
  })
}

function barkMap(rand, palm) {
  return paint(128, 512, ctx => {
    ctx.fillStyle = palm ? '#a28d77' : '#665545'
    ctx.fillRect(0, 0, 128, 512)
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#d7cbbc32' : '#372a263c'
      ctx.fillRect(rand() * 128, rand() * 512, rand() * 4, rand() * (palm ? 9 : 63))
    }
    if (palm)
      for (let y = 0; y < 511; y += 11 + rand() * 6) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        for (let x = 1; x <= 128; x += 4) ctx.lineTo(x, y + 3 * Math.sin(x / 16) + rand() * 2)
        ctx.lineWidth = 3.5
        ctx.strokeStyle = '#47352bb0'
        ctx.stroke()
      }
  })
}

function tint(g, color) {
  const c = new T.Color(color),
    rgb = []
  for (let i = 0; i < g.attributes.position.count; i++) rgb.push(c.r, c.g, c.b)
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  return g
}
function branch(list, a, b, start, end, segments = 5) {
  const g = new T.CylinderGeometry(end, start, a.distanceTo(b), segments, 1, true)
  const center = a.clone().lerp(b, 0.5)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()))
  list.push(g.translate(center.x, center.y, center.z))
}

function palm(wood, leaves, rand) {
  let base = V(0, -0.026, 0)
  const widths = [0.032, 0.018, 0.014, 0.013, 0.028, 0.018]
  const heights = [0.04, 0.39, 0.75, 0.81, 0.844]
  for (let i = 0; i < heights.length; i++) {
    const t = heights[i],
      p = V(0.045 * Math.sin(t * 2), t, 0.014 * t)
    branch(wood, base, p, widths[i], widths[i + 1], 8)
    base = p
  }
  for (let i = 0; i < 24; i++) {
    const a = 2.4 * i,
      f = i / 24
    const reach = (0.094 + 0.172 * Math.sin(f * 3.15)) * (0.8 + rand() * 0.31)
    const rise = 0.274 - f * 0.285
    const sag = 0.096 + 0.142 * Math.sqrt(f)
    const g = new T.PlaneGeometry(1, 1, 2, 4),
      pos = g.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const t = pos.getY(j) + 0.5,
        k = pos.getX(j) * 2
      const span = k * 0.055 * Math.min(1, t * 5 + 0.15)
      const sweep = reach * t
      const y = rise * t - sag * t * t - Math.abs(span) * 0.47
      const p = base
        .clone()
        .add(around(a, sweep, y))
        .add(around(a + Math.PI / 2, span, 0))
      pos.setXYZ(j, p.x, p.y, p.z)
    }
    g.computeVertexNormals()
    const c = i < 4 ? 0xb7d36b : i < 12 ? 0x86ad52 : i < 22 ? 0x72a44d : 0xaa9059
    leaves.push(tint(g, c))
  }
}

function deciduous(wood, leaves, rand, oak) {
  const fork = V(0.018, oak ? 0.24 : 0.35, 0)
  branch(wood, V(0, -0.036, 0), V(0.003, 0.07, 0), 0.047, 0.029, 8)
  branch(wood, V(0.003, 0.07, 0), fork, 0.029, 0.021, 8)
  const size = oak ? 1.1 : 0.89
  function spray(center, width, height) {
    // Four crossing, gently bowed leaf clusters per limb. Spherical vertex
    // normals soften the seams between cards under direct sunlight.
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + rand() * 0.6
      const g = new T.PlaneGeometry(width, height, 2, 2)
      const pos = g.attributes.position,
        n = g.attributes.normal
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j),
          y = pos.getY(j)
        const z = 0.09 - 1.67 * x * x - 1.38 * y * y + y * (rand() - 0.63)
        const p = V(x, y, z).applyAxisAngle(V(0, 1, 0), a),
          normal = p.clone().normalize()
        p.add(center)
        pos.setXYZ(j, p.x, p.y, p.z)
        n.setXYZ(j, normal.x, normal.y, normal.z)
      }
      const light = 0.55 + 0.5 * center.y + 0.11 * rand()
      leaves.push(tint(g, new T.Color().setScalar(light)))
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      r = size * (0.13 + rand() * 0.14)
    const elbow = fork.clone().add(around(a + 0.33 * Math.sin(i * 2), r * 0.55, 0.07 + rand() * 0.11))
    const tip = around(a, r, 0.54 + 0.18 * rand())
    branch(wood, fork, elbow, 0.014, 0.01)
    branch(wood, elbow, tip, 0.01, 0.004)
    branch(wood, elbow, tip.clone().add(around(a + 1.4, 0.12, 0.06)), 0.007, 0.002, 4)
    spray(tip, 0.42 * size, 0.39)
  }
  const high = V(-0.02, 0.78, 0.03)
  branch(wood, fork, high, 0.018, 0.006)
  spray(high, 0.49 * size, 0.48)
}

// Each spatial group reuses a single geometry for each of wood and foliage.
// Limiting groups to city blocks lets frustum culling skip whole neighbourhoods.
export function plantTrees(scene) {
  const rand = randomSequence(92741)
  const species = new Map()
  for (const tree of scene.userData.plants || []) {
    const key = tree.type
    if (!species.has(key)) species.set(key, new Map())
    const cells = species.get(key)
    const cell = Math.floor(tree.x / 260) + ',' + Math.floor(tree.z / 260)
    if (!cells.has(cell)) cells.set(cell, [])
    cells.get(cell).push(tree)
  }
  for (const [type, cells] of species) {
    const isPalm = type === 'palm',
      wood = [],
      leaves = []
    if (isPalm) palm(wood, leaves, rand)
    else deciduous(wood, leaves, rand, type === 'oak')
    const bark = new T.MeshLambertMaterial({ map: barkMap(rand, isPalm) })
    const crown = new T.MeshLambertMaterial({
      map: isPalm ? frondMap(rand) : leafMap(rand),
      side: T.DoubleSide,
      vertexColors: true,
      alphaTest: isPalm ? 0.32 : 0.4,
      alphaToCoverage: true
    })
    const trunks = mergeGeometries(wood),
      canopy = mergeGeometries(leaves)
    const colors =
      type === 'autumn'
        ? [0xf8ba46, 0xbf451f, 0xd87528, 0xe4a32c, 0x9e522c]
        : isPalm
          ? [0xffffff, 0xeaf7cb, 0xe4f8f3]
          : [0x71a44a, 0x8eac50, 0x6e9443, 0x729854, 0x678b38]
    for (const trees of cells.values()) {
      const stems = new T.InstancedMesh(trunks, bark, trees.length)
      const crowns = new T.InstancedMesh(canopy, crown, trees.length)
      const obj = new T.Object3D()
      trees.forEach(({ x, z, h }, i) => {
        obj.position.set(x, 0, -z)
        obj.rotation.y = tau * rand()
        const breadth = h * (0.85 + 0.31 * rand())
        obj.scale.set(breadth, h, breadth)
        obj.updateMatrix()
        stems.setMatrixAt(i, obj.matrix)
        crowns.setMatrixAt(i, obj.matrix)
        stems.setColorAt(i, new T.Color().setScalar(0.63 + rand() * 0.49))
        crowns.setColorAt(i, new T.Color(colors[Math.floor(rand() * colors.length)]))
      })
      for (const mesh of [stems, crowns]) {
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
      }
    }
  }
}
