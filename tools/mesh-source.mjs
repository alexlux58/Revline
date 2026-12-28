// Local, offline preparation. Read geometry only. Original materials are mapped
// to Revline finishes after coordinate normalization, wheel and ground removal.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync } from 'node:fs'
export async function source(path, angle = 0) {
  const b = readFileSync(path)
  const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  const info = json.materials
  json.materials = info.map((m, i) => ({ name: 'part' + i, extras: { index: i } }))
  delete json.extensionsRequired
  delete json.extensionsUsed
  delete json.images
  delete json.textures
  for (const n of json.nodes) {
    delete n.camera
    delete n.extensions
  }
  delete json.animations
  const content = Buffer.from(JSON.stringify(json))
  const len = Math.ceil(content.length / 4) * 4
  const glb = Buffer.concat([
    b.subarray(0, 20),
    content,
    Buffer.alloc(len - content.length, 32),
    b.subarray(20 + b.readUInt32LE(12))
  ])
  glb.writeUInt32LE(glb.length, 8)
  glb.writeUInt32LE(len, 12)
  const { scene } = await new GLTFLoader().parseAsync(
    glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length),
    ''
  )
  scene.rotateY((angle * Math.PI) / 180)
  scene.updateMatrixWorld(true)
  const parts = []
  scene.traverse(o => {
    if (!o.isMesh) return
    const n = o.material.userData.index
    let g = o.geometry.clone()
    for (const key of Object.keys(g.attributes))
      if (key !== 'position' && key !== 'normal') g.deleteAttribute(key)
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    if (!g.attributes.normal) g.computeVertexNormals()
    g.applyMatrix4(o.matrixWorld)
    if (o.matrixWorld.determinant() < 0) {
      const a = g.index.array
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i]
        a[i] = a[i + 2]
        a[i + 2] = x
      }
    }
    g.computeBoundingBox()
    parts.push({ n, g, name: o.name, mat: info[n], bbox: g.boundingBox })
  })
  return { parts, info, metadata: json.asset }
}
const f = x => x.toFixed(Math.abs(x) > 50 ? 1 : 3) * 1
const vec = b => b.toArray().map(f).join(',')
if (import.meta.url.endsWith(process.argv[1])) {
  for (const target of process.argv.slice(2)) {
    const [id, angle] = target.split(':')
    const { parts, info } = await source(
      (process.env.MODEL_DIR || './model-sources') + '/' + id + '.glb',
      Number(angle) || 0
    )
    console.log(id)
    for (const [i, m] of info.entries()) {
      const meshes = parts.filter(p => p.n === i)
      if (!meshes.length) continue
      const b = new T.Box3()
      for (const p of meshes) b.union(p.bbox)
      const color = m.pbrMetallicRoughness?.baseColorFactor ||
        m.extensions?.KHR_materials_pbrSpecularGlossiness?.diffuseFactor || [1, 1, 1]
      console.log(
        i,
        m.name?.slice(0, 17),
        new T.Color().fromArray(color).getHexString(),
        meshes.reduce((a, c) => a + c.g.index.count / 3, 0),
        vec(b.min),
        vec(b.max)
      )
    }
  }
}
