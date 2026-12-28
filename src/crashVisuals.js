import * as T from 'three'

const clamp = x => Math.max(0, Math.min(1, x))
const V = (x, y, z) => new T.Vector3(x, y, z)

// Paint chips follow the actual triangles of the damaged panel. Intersect each
// panel with shallow, slightly slanted cuts to avoid floating decals.
function scratches(body, geo, hit, center) {
  const pos = geo.attributes.position,
    idx = geo.index
  const lines = [],
    tints = []
  const a = V(),
    b = V(),
    c = V(),
    point = V()
  const color = new T.Color()
  const count = idx?.count ?? pos.count
  const read = (p, i) => p.fromBufferAttribute(pos, idx ? idx.getX(i) : i)
  for (let i = 0; i < count; i += 3) {
    read(a, i)
    read(b, i + 1)
    read(c, i + 2)
    if (Math.abs(a.x - center.x) > 1.3 || Math.abs(a.z - center.z) > 1.37) continue
    for (let row = 0; row < 6; row++) {
      const height = center.y - 0.13 + row * 0.042 + 0.015 * Math.cos(row * 4)
      const h = p => p.y - height + 0.032 * (hit.end ? p.x : p.z)
      const ha = h(a),
        hb = h(b),
        hc = h(c)
      if (ha < 0 === hb < 0 && ha < 0 === hc < 0) continue
      const start = lines.length
      color.setHex(row % 2 ? 0x959590 : 0x2b2928)
      const cross = (p, q, hp, hq) => {
        if (hp < 0 === hq < 0) return
        point.lerpVectors(p, q, hp / (hp - hq))
        const span = hit.end ? point.x - center.x : point.z - center.z
        const radius = (0.24 + 0.42 * hit.severity) * (0.8 + 0.18 * Math.sin(row * 4))
        if (
          Math.abs(span) > radius ||
          Math.abs(point.x - center.x) > 1.08 ||
          Math.abs(point.z - center.z) > 1.16
        )
          return
        lines.push(point.x + hit.side * 0.006, point.y, point.z - hit.end * 0.006)
      }
      cross(a, b, ha, hb)
      cross(b, c, hb, hc)
      cross(c, a, hc, ha)
      if (lines.length - start !== 6) lines.length = start
      else tints.push(color.r, color.g, color.b, color.r, color.g, color.b)
    }
  }
  if (!lines.length) return
  const marks = new T.BufferGeometry()
  marks.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
  marks.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  body.add(new T.LineSegments(marks, new T.LineBasicMaterial({ vertexColors: true })))
}

function crush(body, hit, state) {
  const panels = body.children.filter(m => m.isMesh)
  const skin = panels.find(m => m.material.isMeshStandardMaterial)
  if (!skin) return
  if (!state.size) {
    skin.geometry.computeBoundingBox()
    state.size = skin.geometry.boundingBox.getSize(V())
  }
  const { side, end, severity } = hit
  // The actual model faces -Z and the simulation faces +Z.
  const half = state.size.z / 2
  const center = V(side * state.size.x * (end ? 0.32 : 0.431), 0.45 + state.size.y * 0.15, -end * half)
  const zone = side + 3 * end
  const previous = state.zones.get(zone) || 0
  const force = Math.min(1 - previous, severity ** 1.25)
  state.zones.set(zone, previous + force)
  if (force <= 0) return center
  for (const mesh of panels) {
    const geo = mesh.geometry
    const { position: p, color: rgb } = geo.attributes
    const lamp = mesh.material.isMeshBasicMaterial && !mesh.material.map
    if (lamp && !mesh.material.vertexColors) {
      mesh.material.vertexColors = true
      mesh.material.needsUpdate = true
    }
    const { x: tx, y: ty, z: tz } = mesh.position
    let changed = false
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + tx,
        y = p.getY(i) + ty,
        z = p.getZ(i) + tz
      const edge = end ? half + z * end : state.size.x * 0.431 - x * side
      const along = end ? x - center.x : z
      if (edge > 1.16 || Math.abs(along) > 1.65) continue
      const band = clamp(1 - ((y - center.y) / 0.89) ** 2)
      const spread = end ? (side ? 0.98 : 1.57) : 1.62
      const mask = band * clamp(1 - (along / spread) ** 2) * clamp(1 - edge / (end ? 1.16 : 0.65))
      if (mask <= 0) continue
      changed = true
      const fold = Math.sin(17 * edge + along * 4 + y * 3) + 0.36 * Math.cos(31 * y + 3 * along)
      const load = force * mask
      const buckle = (end ? 0.36 : 0.133) * (0.94 + 0.13 * fold)
      const dx = -side * load * (end ? 0.089 : buckle)
      const dz = end * load * buckle
      const dy = load * (0.067 * fold + 0.13 * clamp(y - center.y + 0.12))
      p.setXYZ(i, x + dx - tx, y + dy - ty, z + dz - tz)
      if (!rgb) continue
      const chip = lamp
        ? severity * mask > 0.16
        : mesh === skin && load > 0.06 && Math.sin(72 * y + 2 * z + 3 * x) > 0.78
      const shade = lamp ? 0.012 : chip ? 0.22 : 1 - 0.48 * load
      if (chip) rgb.setXYZ(i, shade, shade, shade)
      else if (mesh === skin) rgb.setXYZ(i, rgb.getX(i) * shade, rgb.getY(i) * shade, rgb.getZ(i) * shade)
    }
    if (changed) {
      p.needsUpdate = true
      if (rgb) rgb.needsUpdate = true
      if (!lamp) geo.computeVertexNormals()
      geo.computeBoundingSphere()
    }
  }
  if (severity > 0.14 && previous < 0.25) scratches(body, skin.geometry, hit, center)
  return center
}

function haze() {
  const map = new Uint8Array(64 * 64 * 4)
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const x = (i - 31.5) / 32,
        y = (j - 31.5) / 32
      const cloud = clamp(1 - x * x - y * y + 0.13 * Math.sin(x * 12 + y * 5) * Math.sin(y * 10 - 3 * x))
      map.set([255, 255, 255, Math.round(255 * cloud * cloud)], 4 * (i + j * 64))
    }
  const tex = new T.DataTexture(map, 64, 64)
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

// A bounded pool in world space. Cars can drive away from their own debris.
function particles(scene) {
  const parts = [],
    clouds = []
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    96
  )
  const metal = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.55 }),
    56
  )
  for (const mesh of [sparks, metal]) {
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
  }
  const map = haze()
  for (let i = 0; i < 15; i++) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map, transparent: true, depthWrite: false, color: 0xc1bbb1 })
    )
    sprite.visible = false
    scene.add(sprite)
    clouds.push({ sprite, age: 2, life: 1 })
  }
  const pivot = new T.Object3D(),
    color = new T.Color(),
    axis = V(0, 0, 1),
    direction = V()
  let next = 0
  function burst(obj, car, local) {
    const hit = car.impact,
      f = hit.severity
    const origin = obj.localToWorld(local.clone())
    const forward = V(0, 0, -1).applyQuaternion(obj.quaternion)
    const carry = forward.multiplyScalar(Math.min(24, Math.max(-8, car.speed)) * 0.45)
    const rand = Math.random
    for (let i = 0; i < 4 + 32 * f; i++) {
      const hot = i % 3 !== 0
      const v = V(rand() - 0.5, rand() * 0.59, rand() - 0.5)
        .multiplyScalar((hot ? 22 : 12) * (0.44 + f))
        .add(carry)
      parts.push({
        hot,
        v,
        pos: origin.clone(),
        age: 0,
        life: hot ? 0.15 + 0.33 * rand() : 0.79 + rand() * 1.32,
        size: 0.026 + rand() * 0.069,
        phase: rand() * 6
      })
    }
    if (parts.length > 124) parts.splice(0, parts.length - 124)
    if (f > 0.21)
      for (let i = 0; i < 1 + 5 * f; i++) {
        const c = clouds[next++ % clouds.length]
        c.age = 0
        c.life = 0.51 + rand() * 0.87
        c.sprite.position.copy(origin)
        c.v = V(rand() - 0.5, 0.58 + rand(), rand() - 0.5).addScaledVector(carry, 0.16)
        c.sprite.material.rotation = rand() * 6
        c.opacity = 0.09 + 0.18 * f
      }
  }
  function step(dt) {
    sparks.count = metal.count = 0
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i],
        { v, pos, hot } = p
      p.age += dt
      if (p.age >= p.life) {
        parts.splice(i, 1)
        continue
      }
      v.y -= 9.81 * dt
      pos.addScaledVector(v, dt)
      if (pos.y < 0.023) {
        pos.y = 0.023
        v.y = Math.abs(v.y) * 0.33
        v.x *= 0.69
        v.z *= 0.69
      }
      const mesh = hot ? sparks : metal
      if (mesh.count >= mesh.instanceMatrix.count) continue
      const fade = 1 - p.age / p.life
      pivot.position.copy(pos)
      if (hot) {
        pivot.quaternion.setFromUnitVectors(axis, direction.copy(v).normalize())
        pivot.scale.set(0.015 * fade, 0.015 * fade, 0.024 + v.length() * 0.014 * fade)
        color.setRGB(1, 0.17 + 0.68 * fade, 0.18 * fade)
      } else {
        const size = p.size * clamp(fade * 4)
        pivot.scale.set(size, size * 0.23, size * 0.65)
        const spin = p.phase + p.age * (pos.y > 0.03 ? 16 : 0)
        pivot.rotation.set(spin, spin * 0.8, spin * 0.45)
        color.setHex(p.phase > 3 ? 0x91999c : 0x2b2c2d)
      }
      pivot.updateMatrix()
      mesh.setMatrixAt(mesh.count, pivot.matrix)
      mesh.setColorAt(mesh.count++, color)
    }
    for (const mesh of [sparks, metal]) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
    for (const c of clouds) {
      c.age += dt
      c.sprite.visible = c.age < c.life
      if (!c.sprite.visible) continue
      c.sprite.position.addScaledVector(c.v, dt)
      c.sprite.scale.setScalar(0.54 + 1.86 * c.age)
      c.sprite.material.opacity = c.opacity * (1 - c.age / c.life) ** 1.28
    }
  }
  return { burst, step }
}

export function createCrashVisuals(scene) {
  const states = new WeakMap()
  let fx
  function apply(obj, car) {
    const hit = car.impact
    if (!hit || !car.damage || hit.severity <= 0 || hit.deltaV <= 1.4) return
    const state = states.get(obj) || { zones: new Map(), serial: 0 }
    if (state.serial === hit.serial) return
    state.serial = hit.serial
    states.set(obj, state)
    const center = crush(obj.children[0], hit, state)
    if (!center) return
    fx ??= particles(scene)
    fx.burst(obj, car, center)
  }
  return {
    apply,
    step(dt) {
      fx?.step(dt)
    }
  }
}
