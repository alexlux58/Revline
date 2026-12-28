// Convert only local GLBs into quantized, independently decodable car bodies.
// No web requests. See docs/bodywork.md for individual attributions and file names.
import { source } from './mesh-source.mjs'
import { bodies } from './body-recipes.mjs'
import * as T from 'three'
import { MeshoptSimplifier as opt } from 'three/addons/libs/meshopt_simplifier.module.js'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const dest = fileURLToPath(new URL('../src/bodyData.json', import.meta.url))
const data = process.argv.length > 2 && existsSync(dest) ? JSON.parse(readFileSync(dest)) : {}
const dir = process.env.MODEL_DIR || './model-sources'
await opt.ready
for (const [name, def] of Object.entries(bodies)) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
  const { parts } = await source(join(dir, def.source + '.glb'), def.angle)
  const matrix = new T.Matrix4()
    .makeScale(...def.scale)
    .multiply(new T.Matrix4().makeTranslation(...def.center.map(k => -k)))
  const sets = {}
  let count = 0
  for (const item of parts) {
    const { n, g } = item
    const target = def.slots.split(' ')[n]
    const finish = def.map ? def.map(item, target) : target
    if (!finish || finish === '-') continue
    g.applyMatrix4(matrix)
    const pos = g.attributes.position,
      normal = g.attributes.normal
    let idx = g.index.array
    if (def.trimWheels) {
      const filtered = []
      for (let j = 0; j < idx.length; j += 3) {
        const k = idx[j],
          x = Math.abs(pos.getX(k)),
          r = Math.hypot(pos.getY(k), Math.abs(pos.getZ(k)) - (def.span || 1.429))
        if (x > 0.59 && r < 0.345 && finish !== 'p') continue
        filtered.push(idx[j], idx[j + 1], idx[j + 2])
      }
      idx = Uint32Array.from(filtered)
    }
    if (idx.length === 0) continue
    count += idx.length / 3
    ;(sets[finish] ??= []).push({ idx, pos, normal })
  }
  const buffers = [],
    sections = []
  for (const [finish, items] of Object.entries(sets)) {
    const xyz = [],
      norm = [],
      indices = []
    const ratio = Math.min(
      1,
      ((finish === 'p' ? 1.45 : finish === 'g' || finish === 'h' || finish === 't' ? 1 : 0.74) * def.limit) /
        count
    )
    for (const { idx, pos, normal } of items) {
      const target = Math.max(180, Math.floor((idx.length / 3) * ratio)) * 3
      const kept =
        target >= idx.length
          ? idx
          : opt.simplifyWithAttributes(
              idx,
              pos.array,
              3,
              normal.array,
              3,
              [0.012, 0.012, 0.012],
              null,
              target,
              0.009,
              ['Permissive']
            )[0]
      const lookup = new Int32Array(pos.count).fill(-1)
      // The AMG source has complete parts on the left side only.
      // Mirror each wholly left-hand triangle and keep cross-centre faces once.
      const mirrored = new Map()
      const chosen = []
      if (def.symmetry)
        for (let k = 0; k < kept.length; k += 3) {
          const tri = kept.slice(k, k + 3)
          const x = Array.from(tri, i => pos.getX(i))
          if (Math.min(...x) >= -0.0001 && Math.max(...x) > 0.0001) continue
          chosen.push(...tri)
          if (Math.max(...x) > 0.0001 || Math.min(...x) >= -0.0001) continue
          for (const i of tri.reverse()) {
            if (!mirrored.has(i)) {
              mirrored.set(i, xyz.length / 3)
              for (let j = 0; j < 3; j++) {
                const sign = j === 0 ? -1 : 1
                xyz.push(Math.round(sign * pos.array[i * 3 + j] * 9000))
                norm.push(Math.round(sign * normal.array[i * 3 + j] * 127))
              }
            }
            indices.push(mirrored.get(i))
          }
        }
      for (const i of def.symmetry ? chosen : kept) {
        if (lookup[i] < 0) {
          lookup[i] = xyz.length / 3
          for (let j = 0; j < 3; j++) {
            xyz.push(Math.round(pos.array[i * 3 + j] * 9000))
            norm.push(Math.round(normal.array[i * 3 + j] * 127))
          }
        }
        indices.push(lookup[i])
      }
    }
    if (!indices.length) continue
    if (xyz.some(v => !Number.isFinite(v) || Math.abs(v) > 32767))
      throw Error('Bad vertex in ' + name + ' ' + finish)
    const n = xyz.length / 3
    sections.push([finish, n, indices.length])
    const streams = [
      Int16Array.from(xyz),
      Int8Array.from(norm),
      n > 65535 ? Uint32Array.from(indices) : Uint16Array.from(indices)
    ]
    for (const [s, a] of streams.entries()) {
      const stride = s === 2 ? 1 : 3
      for (let k = a.length - 1; k >= stride; k--) a[k] -= a[k - stride]
      buffers.push(Buffer.from(a.buffer))
    }
  }
  const packed = deflateRawSync(Buffer.concat(buffers), { level: 9 })
  data[name] = { sections, stream: packed.toString('base64') }
  console.log(
    name,
    Math.floor(count),
    '→',
    Math.floor(sections.reduce((s, [, n, i]) => s + i / 3, 0)),
    Math.round(packed.length / 1024),
    'KiB'
  )
}
// Keep unrelated shells from other concurrent single-model imports.
if (process.argv.length > 2 && existsSync(dest)) {
  const current = JSON.parse(readFileSync(dest))
  for (const [id, entry] of Object.entries(current)) if (!process.argv.slice(2).includes(id)) data[id] = entry
}
writeFileSync(dest, JSON.stringify(data) + '\n')
