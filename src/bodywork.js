import { lineupDetails } from './lineupDetails.js'
import { additions } from './additions.js'
import * as T from 'three'
import { fitTRX } from './trx.js'
import { fitRaptor } from './raptor.js'
import { closedHood, recessVents } from './hood.js'
import { lamps } from './lights.js'
import { inflateSync } from 'three/addons/libs/fflate.module.js'
import data from './bodyLibrary.js'

// Source meshes have been adapted into local metre coordinates. Every
// instance needs its own position and colour buffers for collision damage.
export const bodyNames = {
  ...Object.fromEntries(
    Object.keys(additions)
      .filter(id => !lineupDetails[id] || lineupDetails[id].donor)
      .map(id => [id, lineupDetails[id]?.donor || id])
  ),
  sxt: 'challenger',
  rt: 'challenger',
  scat: 'challenger',
  hellcat: 'challenger',
  charger: 'charger',
  chargerSrt: 'charger',
  gtr: 'gtr',
  supra: 'supra',
  m3: 'm3',
  skyline: 'skyline',
  m2: 'm2',
  m4: 'm4',
  m5: 'm5',
  mustang: 'mustang',
  viper: 'viper',
  corvette: 'corvette',
  amg: 'amg',
  camaro: 'camaro'
}
const cache = new Map()
function decode(id) {
  if (cache.has(id)) return cache.get(id)
  const record = data[id]
  const bytes = inflateSync(
    Uint8Array.fromBase64
      ? Uint8Array.fromBase64(record.stream)
      : Uint8Array.from(atob(record.stream), c => c.charCodeAt(0))
  )
  let cursor = 0
  function take(ArrayType, count, stride) {
    const end = cursor + ArrayType.BYTES_PER_ELEMENT * count
    const values = new ArrayType(bytes.buffer.slice(bytes.byteOffset + cursor, bytes.byteOffset + end))
    for (let i = stride; i < count; i++) values[i] += values[i - stride]
    cursor = end
    return values
  }
  const groups = record.sections
    .map(([kind, n, count]) => ({
      kind,
      xyz: take(Int16Array, n * 3, 3),
      normal: take(Int8Array, n * 3, 3),
      index: take(n > 65535 ? Uint32Array : Uint16Array, count, 1)
    }))
    .sort((a, b) => Number(b.kind === 'p') - Number(a.kind === 'p'))
  if (cursor !== bytes.length) throw Error('Incomplete body ' + id)
  cache.set(id, groups)
  return groups
}
export function carPaint(color) {
  return new T.MeshPhysicalMaterial({
    color,
    metalness: 0.69,
    roughness: 0.182,
    clearcoat: 1,
    clearcoatRoughness: 0.048,
    ior: 1.5,
    envMapIntensity: 1.21
  })
}
function finish(kind, color) {
  const matte = (color, metalness = 0.16, roughness = 0.5) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const polished = (color, metalness = 0.64, roughness = 0.14) =>
    new T.MeshPhysicalMaterial({
      color,
      metalness,
      roughness,
      clearcoat: 1,
      clearcoatRoughness: 0.054,
      envMapIntensity: 1.1
    })
  switch (kind) {
    case 'o':
      return new T.MeshBasicMaterial({ color: 0xff9026 })
    case 'p':
      return carPaint(color)
    case 'm':
      return matte(0xc1c7d0, 0.92, 0.17)
    case 'a':
      return matte(0x737985, 0.78, 0.28)
    case 'c':
      return polished(0x181a1e, 0.35, 0.22)
    case 'b':
      return matte(0x090a0b, 0.06, 0.59)
    case 'i':
      return matte(0x661d17, 0.03, 0.5)
    case 'r':
      return matte(0x242629)
    case 'g':
      return polished(0x101824, 0.63, 0.085)
    case 'w':
    case 'l': {
      const lens = polished(kind === 'w' ? 0x121b25 : 0x506274, 0.15, 0.08)
      lens.transparent = true
      lens.opacity = kind === 'w' ? 0.49 : 0.19
      lens.depthWrite = false
      return lens
    }
    case 'd':
    case 't': {
      const lens = polished(0x860207, 0.37, 0.2)
      if (kind === 't') {
        lens.emissive.setHex(0xf50b03)
        lens.emissiveIntensity = 0.22
      }
      return lens
    }
    case 'h':
      return new T.MeshBasicMaterial({ color: 0xfff6e7, toneMapped: false })
  }
  throw Error('Unknown finish ' + kind)
}
export function fitBody(body, spec, color) {
  if (spec.id === 'trx') return fitTRX(body, spec, color)
  if (spec.id === 'raptor') return fitRaptor(body, spec, color)
  const name = bodyNames[spec.id]
  if (!name || !data[name]) return null
  const tail = []
  const wide = ['hellcat', 'scat', 'chargerSrt'].includes(spec.id)
  for (const { kind, xyz, normal, index } of decode(name)) {
    const positions = new Float32Array(xyz.length),
      colors = new Float32Array(xyz.length)
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i] / 9000,
        y = xyz[i + 1] / 9000 + spec.radius,
        z = xyz[i + 2] / 9000
      const arch = Math.abs(Math.abs(z) - spec.wheelbase / 2)
      const shoulder = wide
        ? 0.072 *
          T.MathUtils.smoothstep(Math.abs(x), 0.64, 0.88) *
          (1 - T.MathUtils.smoothstep(arch, 0.34, 0.79)) *
          (1 - T.MathUtils.smoothstep(y, 0.68, 1.05))
        : 0
      positions[i] = x + Math.sign(x) * shoulder
      positions[i + 1] = spec.id === 'sxt' || spec.id === 'hellcat' ? recessVents(x, y, z, spec.radius) : y
      positions[i + 2] = z
      const ao = kind === 'p' ? 0.48 + 0.54 * T.MathUtils.smoothstep(y, 0.14, 0.87) : 1
      colors[i] = colors[i + 1] = colors[i + 2] = ao
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(positions, 3))
    g.setAttribute(
      'normal',
      new T.BufferAttribute(
        Float32Array.from(normal, n => n / 127),
        3
      )
    )
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.setIndex(new T.BufferAttribute(index, 1))
    const m = finish(kind, color)
    m.side = T.DoubleSide
    if (kind === 'g' && (name === 'challenger' || name === 'gtr')) {
      m.transparent = true
      m.opacity = 0.69
      m.depthWrite = false
      m.forceSinglePass = true
    }
    m.vertexColors = true
    if (kind === 't') tail.push(m)
    const panel = new T.Mesh(g, m)
    panel.name = name + ' · ' + kind
    body.add(panel)
  }
  if (spec.id === 'sxt' || spec.id === 'hellcat') {
    const hood = new T.Mesh(closedHood(spec.radius), carPaint(color))
    hood.name = spec.id === 'sxt' ? 'SXT · closed hood' : 'Hellcat · intake deck'
    body.add(hood)
  }
  lamps(body, name, spec, tail)
  return braking => {
    for (const mat of tail) mat.emissiveIntensity = braking ? 2.3 : 0.23
  }
}
