import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Local coordinates follow the source lamp housings, relative to axle height.
// Bake the transforms so glass, bezels and bulbs follow panel deformation.
export function lamps(body, name, spec, tail) {
  if (name === 'amg') return rearCluster(body, spec, tail)
  if (!['challenger', 'gtr'].includes(name)) return
  const sets = new Map()
  const trim = new T.MeshStandardMaterial({ color: 0xa5b0b8, roughness: 0.18, metalness: 0.86 })
  const black = new T.MeshPhysicalMaterial({ color: 0x070911, metalness: 0.4, roughness: 0.21, clearcoat: 1 })
  const white = new T.MeshBasicMaterial({ color: 0xf0faff, toneMapped: false })
  const blue = new T.MeshBasicMaterial({ color: 0x93b5d1, toneMapped: false })
  const haze = new T.MeshBasicMaterial({
    color: 0x8fc6ff,
    transparent: true,
    depthWrite: false,
    opacity: 0.2,
    blending: T.AdditiveBlending
  })
  const brake = new T.MeshStandardMaterial({ color: 0x730907, emissive: 0xff1406, emissiveIntensity: 0.23 })
  const dot = new T.MeshBasicMaterial({ color: 0xff421c })
  const insert = (mat, g) => {
    if (!sets.has(mat)) sets.set(mat, [])
    sets.get(mat).push(g)
  }
  for (const sign of [-1, 1]) {
    function lens(x, y, z, nx = 0, ny = 0, nz = -1) {
      const dir = new T.Vector3(sign * nx, ny, nz).normalize()
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
      return (mat, r, tube, depth = 0) => {
        const g =
          tube > 0 ? new T.TorusGeometry(r, tube, 8, 48) : new T.SphereGeometry(r, 24, 14).scale(1, 1, -tube)
        g.applyQuaternion(q)
        g.translate(sign * x + dir.x * depth, spec.radius + y + dir.y * depth, z + dir.z * depth)
        insert(mat, g)
      }
    }
    if (name === 'challenger') {
      for (const outer of [true, false]) {
        const part = outer ? lens(0.752, 0.361, -2.25) : lens(0.581, 0.368, -2.253)
        const rim = outer ? 0.072 : 0.067
        part(black, rim, -0.11, -0.012)
        part(trim, rim + 0.006, 0.004)
        part(white, rim, 0.006, 0.002)
        part(haze, rim, 0.014, 0.004)
        part(trim, 0.042, 0.003, -0.003)
        part(black, 0.04, -0.33, -0.008)
        if (outer) {
          part(blue, 0.03, -0.18, 0.004)
          part(white, 0.022, -0.22, 0.006)
          part(haze, 0.034, -0.43, 0.009)
        }
      }
    } else {
      // Front projector barrels and light pipes follow the swept-back lens.
      for (const [x, y, z] of [
        [0.65, 0.353, -1.922],
        [0.696, 0.406, -1.794]
      ]) {
        const part = lens(x, y, z, 0.48, 0.75, -0.37)
        part(black, 0.05, -0.48)
        part(trim, 0.038, 0.004, 0.019)
        part(blue, 0.031, -0.29, 0.023)
        part(white, 0.019, -0.45, 0.026)
      }
      const strip = new T.CatmullRomCurve3(
        [
          [0.744, 0.51, -1.552],
          [0.67, 0.461, -1.67],
          [0.593, 0.38, -1.907],
          [0.552, 0.32, -2.06],
          [0.536, 0.273, -2.16],
          [0.603, 0.236, -2.158]
        ].map(([x, y, z]) => new T.Vector3(x * sign, y + spec.radius, z))
      )
      insert(white, new T.TubeGeometry(strip, 38, 0.006, 6))
      insert(haze, new T.TubeGeometry(strip, 38, 0.013, 6))
      for (const outside of [true, false]) {
        const part = outside
          ? lens(0.66, 0.511, 2.166, 0.35, 0.305, 1)
          : lens(0.463, 0.502, 2.216, 0.245, 0.32, 1)
        const rim = outside ? 0.091 : 0.067
        part(black, rim + 0.008, -0.125, -0.002)
        part(brake, rim, 0.013, 0.009)
        part(dot, rim, 0.0035, 0.022)
        part(trim, rim - 0.018, 0.002, 0.009)
        part(black, rim * 0.47, -0.26, 0.003)
        part(brake, rim * 0.31, 0.005, 0.016)
      }
    }
  }
  for (const [material, items] of sets) {
    const geometry = mergeGeometries(items)
    items.forEach(g => g.dispose())
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name + ' · optics'
    body.add(mesh)
    if (material === brake) tail.push(material)
  }
}

// Finish the open rear lamp recesses on the C 63. Interpolate the surveyed
// body cutouts and wrap both light guides around the quarter panels.
function rearCluster(body, spec, tail) {
  const red = new T.MeshPhysicalMaterial({
    color: 0x76000a,
    roughness: 0.19,
    metalness: 0.14,
    clearcoat: 1,
    side: T.DoubleSide
  })
  const led = new T.MeshStandardMaterial({ color: 0x900507, emissive: 0xff1003, emissiveIntensity: 0.23 })
  const grille = new T.MeshStandardMaterial({ color: 0x070809, roughness: 0.67 })
  tail.push(led)
  function add(g, m) {
    const item = new T.Mesh(g, m)
    item.name = 'amg · cluster'
    body.add(item)
  }
  const edge = new T.MeshStandardMaterial({ color: 0x42444a, metalness: 0.78, roughness: 0.28 })
  const housings = [],
    ribs = []
  const block = (w, h, d, r, x, y, z) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z)
  housings.push(
    block(1.58, 0.312, 0.18, 0.076, 0, 0.302, -1.9),
    block(0.952, 0.204, 0.18, 0.04, 0, 0.311, -2.08),
    block(1.45, 0.215, 0.226, 0.05, 0, 0.315, 2.244),
    block(1.068, 0.16, 0.21, 0.042, 0, 0.302, 2.31),
    block(0.972, 0.34, 0.09, 0.018, 0, 0.593, -1.995)
  )
  for (let i = 0; i < 5; i++) ribs.push(block(0.906, 0.008, 0.011, 0.002, 0, 0.244 + i * 0.031, -2.175))
  for (const side of [-1, 1]) {
    for (const y of [0.262, 0.322]) ribs.push(block(0.249, 0.012, 0.016, 0.004, 0.654 * side, y, -2.007))
    for (const z of [0.477, 0.63]) {
      ribs.push(block(0.143, 0.09, 0.127, 0.03, side * z, 0.292, 2.315))
      housings.push(block(0.124, 0.069, 0.021, 0.02, side * z, 0.292, 2.377))
    }
    for (const x of [0.118, 0.312]) ribs.push(block(0.01, 0.115, 0.203, 0.004, x * side, 0.246, 2.34))
  }
  add(mergeGeometries(housings), grille)
  add(mergeGeometries(ribs), edge)
  for (const side of [-1, 1]) {
    const points = table =>
      new T.CatmullRomCurve3(
        table.map(
          ([x, y, z]) => new T.Vector3(side * x * 0.0103, (y - 33) * 0.0101 + spec.radius, (z + 9.26) * 0.01)
        )
      )
    const top = points([
      [46, 80, 216],
      [55, 85, 222],
      [65, 88, 218],
      [73, 89, 209],
      [80, 90, 190],
      [84, 87, 168]
    ])
    const low = points([
      [46, 65, 221],
      [55, 65, 228],
      [66, 66, 225],
      [75, 67, 221],
      [82, 72, 207],
      [85, 79, 177]
    ])
    const position = (u, v, d = 0) => {
      const p = low.getPoint(u).lerp(top.getPoint(u), v)
      p.z += d + 0.023 * Math.sin(Math.PI * v)
      p.x += side * u * u * (d + 0.018 * Math.sin(Math.PI * v))
      return p
    }
    const g = new T.PlaneGeometry(1, 1, 36, 9)
    for (let i = 0; i < g.attributes.uv.count; i++) {
      const p = position(g.attributes.uv.getX(i), g.attributes.uv.getY(i))
      g.attributes.position.setXYZ(i, p.x, p.y, p.z)
    }
    g.computeVertexNormals()
    add(g, red)
    for (const v of [0.38, 0.67]) {
      const path = new T.CatmullRomCurve3(
        Array.from({ length: 21 }, (_, i) => position(0.145 + (0.708 * i) / 20, v, 0.007))
      )
      add(new T.TubeGeometry(path, 36, 0.009, 7), led)
    }
  }
}
