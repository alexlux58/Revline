import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Local coordinates follow the source lamp housings, relative to axle height.
// Bake the transforms so glass, bezels and bulbs follow panel deformation.
export function lamps(body, name, spec, tail) {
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
