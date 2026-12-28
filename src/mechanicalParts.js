import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const pi = Math.PI,
  tau = 2 * pi
export const steel = 0x91a5b8,
  alloy = 0xd5e2e7,
  iron = 0x384858,
  black = 0x111923,
  brass = 0xe9a04c,
  orange = 0xff5d19,
  cyan = 0x27cff2,
  red = 0xec3226,
  green = 0x46e79c
export const vec = (x, y, z) => new T.Vector3(x, y, z)
export const sat = t => Math.max(0, Math.min(1, t))
export const wave = u => 0.5 - 0.5 * Math.cos(tau * u)
export const point = (i, n, r, z = 0) => [r * Math.cos((i * tau) / n), r * Math.sin((i * tau) / n), z]
export function kit() {
  const group = new T.Group(),
    materials = new Map(),
    frames = [],
    motions = new Set()
  const mat = (c, alpha = 1, glow = 0) => {
    if (c.isMaterial) return c
    const key = [c.isColor ? c.getHex() : c, alpha, glow].join('/')
    if (!materials.has(key)) {
      const metal = [steel, alloy, iron, brass].includes(c)
      const m = new T.MeshStandardMaterial({
        color: c,
        metalness: metal ? 0.53 : 0.11,
        roughness: metal ? 0.26 : 0.48,
        emissive: c,
        emissiveIntensity: glow || 0.055,
        transparent: alpha < 1,
        opacity: alpha,
        depthWrite: alpha === 1,
        side: alpha < 1 ? T.DoubleSide : T.FrontSide
      })
      materials.set(key, m)
    }
    return materials.get(key)
  }
  function put(parent, obj, x = 0, y = 0, z = 0) {
    parent.add(obj)
    obj.position.set(x, y, z)
    return obj
  }
  const part = (p, ...a) => put(p, new T.Group(), ...a)
  const mesh = (p, g, c, ...a) => put(p, new T.Mesh(g, mat(c)), ...a)
  const box = (p, c, x, y, z, w, h, d, r = 0.025) =>
    mesh(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z)
  function cyl(p, c, x, y, z, r, length, axis = 'z', n = 32, top = r) {
    const g = new T.CylinderGeometry(top, r, length, n)
    if (axis === 'x') g.rotateZ(-pi / 2)
    if (axis === 'z') g.rotateX(pi / 2)
    return mesh(p, g, c, x, y, z)
  }
  function ring(p, c, x, y, z, r, d, axis = 'z') {
    const g = new T.TorusGeometry(r, d, 8, 36)
    if (axis === 'x') g.rotateY(pi / 2)
    if (axis === 'y') g.rotateX(pi / 2)
    return mesh(p, g, c, x, y, z)
  }
  const ball = (p, c, x, y, z, r) => mesh(p, new T.SphereGeometry(r, 12, 8), c, x, y, z)
  function tube(p, c, r, pts, n = 28) {
    const path = new T.CatmullRomCurve3(pts.map(v => vec(...v)))
    mesh(p, new T.TubeGeometry(path, n, r, 8), c)
    return path
  }
  function flow(p, c, path, count = 8, turns = 3, r = 0.044) {
    for (let i = 0; i < count; i++) {
      const gradient = Array.isArray(c)
      const tint = gradient ? mat(c[0], 1, 0.7).clone() : mat(c, 1, 1.3)
      const bead = ball(p, tint, 0, 0, 0, r)
      const end = gradient ? new T.Color(c[1]) : null
      move(bead, u => {
        const f = (i / count + u * turns + Math.abs(turns)) % 1
        bead.position.copy(path.getPointAt(f))
        if (gradient) {
          tint.color.setHex(c[0]).lerp(end, f)
          tint.emissive.copy(tint.color)
        }
      })
    }
  }
  function bolts(p, r, z, count = 6, size = 0.06) {
    for (let i = 0; i < count; i++) cyl(p, alloy, ...point(i, count, r, z), size, 0.076, 'z', 6)
  }
  function dynamic(obj) {
    motions.add(obj)
    return obj
  }
  function move(obj, fn) {
    motions.add(obj)
    frames.push(fn)
    return obj
  }
  function spin(obj, turns = 1, axis = 'z') {
    return move(obj, u => (obj.rotation[axis] = tau * u * turns))
  }
  // Merge the fixed fittings inside each articulated subassembly.
  function bake(p) {
    const bins = new Map()
    for (const node of [...p.children]) {
      if (!node.isGroup) continue
      bake(node)
      if (
        !node.userData.fixed ||
        motions.has(node) ||
        !node.children.every(obj => obj.isMesh && !motions.has(obj))
      )
        continue
      node.updateMatrix()
      for (const obj of [...node.children]) {
        obj.applyMatrix4(node.matrix)
        p.add(obj)
      }
      p.remove(node)
    }
    for (const child of [...p.children]) {
      if (!child.isMesh || motions.has(child) || child.material.transparent) continue
      if (!bins.has(child.material)) bins.set(child.material, [])
      bins.get(child.material).push(child)
    }
    for (const [m, list] of bins) {
      if (list.length < 2) continue
      const geometries = list.map(o => {
        o.updateMatrix()
        p.remove(o)
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
        return g.applyMatrix4(o.matrix)
      })
      p.add(new T.Mesh(mergeGeometries(geometries), m))
    }
  }
  function finish(extra = {}) {
    bake(group)
    let offset = 0,
      clock = 0
    function update(t) {
      clock = t
      const u = (((t % 8) + 8) % 8) / 8
      for (const frame of frames) frame(u, offset)
    }
    function explode(amount) {
      offset = sat(amount)
      update(clock)
    }
    update(0)
    return { group, update, ...extra, ...(extra.explode ? { explode } : {}) }
  }
  return { group, dynamic, part, mat, mesh, box, cyl, ring, ball, tube, flow, bolts, spin, move, finish }
}
