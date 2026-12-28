import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { personModels } from './media.js'
import { randomSequence } from './surfaces.js'

// Bake the supplied characters' poses once. Cluster nearby vertices within
// each material, keeping finer detail around the face and separate clothing
// for individual colours. No per-spectator skeletons run during the race.
function spectator(model, index, distant) {
  const root = clone(model.scene)
  const idle = model.animations.find(c => c.name === 'Idle')
  if (idle) {
    const mixer = new T.AnimationMixer(root)
    mixer.clipAction(idle).play()
    mixer.update(0.43 * index + 0.06)
  }
  if (index === 1) {
    const arm = root.getObjectByName('UpperArm_L')
    const forearm = root.getObjectByName('LowerArm_L')
    if (arm && forearm) {
      arm.quaternion.setFromUnitVectors(
        forearm.position.clone().normalize(),
        new T.Vector3(0.21, 0.88, 0.42).normalize()
      )
      forearm.rotation.set(0, 0, 0.24)
    }
  }
  root.updateMatrixWorld(true)
  const skin = new T.Color(0xb57556)
  root.traverse(m => {
    if (m.isSkinnedMesh && /^Skin/.test(m.material.name)) skin.copy(m.material.color)
  })
  const layers = [0, 1].map(() => ({ points: [], colors: [], indices: [] }))
  const v = new T.Vector3()
  root.traverse(m => {
    if (!m.isSkinnedMesh) return
    const name = m.material.name
    const shirt = /Tee|Knit|Suit|Shirt/.test(name)
    const { points, colors, indices } = layers[shirt ? 1 : 0]
    const tint = shirt
      ? new T.Color(0xffffff)
      : /Face/.test(name)
        ? skin
        : /Denim/.test(name)
          ? new T.Color(0x344862)
          : m.material.color
    const g = m.geometry
    const bins = new Map(),
      remap = []
    const face = /^Face/.test(name)
    const cell = distant ? (face ? 0.067 : 0.104) : face ? 0.028 : /Hair/.test(name) ? 0.04 : 0.067
    // Bake the facial features into vertex colours. Spectators share the
    // same lighting material without binding a texture for every person.
    let pixels
    if (!distant && face && m.material.map && g.attributes.uv) {
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const ctx = c.getContext('2d')
      ctx.drawImage(m.material.map.image, 0, 0, 128, 128)
      pixels = ctx.getImageData(0, 0, 128, 128).data
    }
    for (let i = 0; i < g.attributes.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
      const key = Math.round(v.x / cell) + 128 * Math.round(v.y / cell) + 16384 * Math.round(v.z / cell)
      let bin = bins.get(key)
      if (!bin) {
        bin = { slot: points.length / 3, num: 0, total: new T.Vector3() }
        bins.set(key, bin)
        points.push(0, 0, 0)
        if (pixels) {
          const uv = g.attributes.uv
          const u = Math.min(127, Math.max(0, Math.floor(128 * uv.getX(i))))
          const w = Math.min(127, Math.max(0, Math.floor(128 * uv.getY(i))))
          const k = 4 * (u + w * 128)
          const sample = new T.Color(
            pixels[k] / 255,
            pixels[k + 1] / 255,
            pixels[k + 2] / 255
          ).convertSRGBToLinear()
          colors.push(sample.r, sample.g, sample.b)
        } else colors.push(tint.r, tint.g, tint.b)
      }
      bin.num++
      bin.total.add(v)
      remap.push(bin.slot)
    }
    for (const { slot, num, total } of bins.values()) total.divideScalar(num).toArray(points, slot * 3)
    const order = g.index?.array,
      emitted = new Set()
    for (let i = 0; i < (order?.length ?? remap.length); i += 3) {
      const a = remap[order ? order[i] : i],
        b = remap[order ? order[i + 1] : i + 1],
        c = remap[order ? order[i + 2] : i + 2]
      if (a === b || a === c || b === c) continue
      const first = Math.min(a, b, c),
        last = Math.max(a, b, c)
      const key = first + 4096 * (a + b + c - first - last + 4096 * last)
      if (emitted.has(key)) continue
      emitted.add(key)
      indices.push(a, b, c)
    }
  })
  const geometries = layers.map(({ points, colors, indices }) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })
  const bounds = new T.Box3()
  for (const g of geometries) {
    g.computeBoundingBox()
    bounds.union(g.boundingBox)
  }
  for (const g of geometries) g.translate(0, -bounds.min.y, 0)
  return geometries
}

export function fillGrandstands(scene, spots) {
  const models = personModels().filter(Boolean)
  if (!models.length) return
  const rand = randomSequence(97117)
  const palette = [0xd95730, 0x17437e, 0x354655, 0xe0ded6, 0x738daa, 0x284033, 0x232633, 0xaa3237, 0xe7ac37]
  const groups = models.map(() => [])
  for (const spot of spots) {
    const { p, side } = spot
    groups[Math.floor(rand() * models.length)].push({
      ...spot,
      phase: rand() * 6.28,
      height: 0.9 + rand() * 0.14,
      heading: -p.yaw - (side * Math.PI) / 2 + (rand() - 0.5) * 0.55,
      color: new T.Color(palette[Math.floor(rand() * palette.length)]),
      skin: new T.Color().setScalar(0.67 + rand() * 0.46)
    })
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const batches = groups.flatMap((rows, i) =>
    [false, true].map(distant => {
      const meshes = spectator(models[i], i, distant).map(g => {
        const mesh = new T.InstancedMesh(g, material, rows.length)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.frustumCulled = false
        mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
        return mesh
      })
      return { rows, meshes, distant }
    })
  )
  const temp = new T.Object3D(),
    point = new T.Vector3()
  const volume = new T.Frustum(),
    matrix = new T.Matrix4(),
    region = new T.Sphere(point, 2.3)
  let time = 0
  function animate(cam, dt) {
    time += dt
    if (cam) {
      cam.updateMatrixWorld()
      volume.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    }
    for (const { rows, meshes, distant } of batches) {
      let count = 0
      for (const s of rows) {
        point.set(s.p.x, s.y + 1, -s.p.z)
        const distance = cam ? point.distanceToSquared(cam.position) : Infinity
        if (distant !== distance > 31 ** 2) continue
        if (cam && (distance > 190 ** 2 || !volume.intersectsSphere(region))) continue
        const lean = 0.022 * Math.sin(s.phase + time * 1.4)
        const yaw = s.heading + 0.14 * Math.sin(s.phase * 3 + time * 0.71)
        temp.position.set(s.p.x, s.y, -s.p.z)
        temp.rotation.set(lean, yaw, lean * 0.6, 'YXZ')
        temp.scale.setScalar(s.height)
        temp.updateMatrix()
        for (const mesh of meshes) mesh.setMatrixAt(count, temp.matrix)
        meshes[0].setColorAt(count, s.skin)
        meshes[1].setColorAt(count, s.color)
        count++
      }
      for (const mesh of meshes) {
        mesh.count = count
        mesh.visible = count > 0
        if (count) {
          mesh.instanceMatrix.needsUpdate = true
          mesh.instanceColor.needsUpdate = true
        }
      }
    }
  }
  scene.userData.animateCrowd = animate
  animate(null, 0)
}
