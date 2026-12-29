import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { animateCrew, gaitSample } from '../src/crew.js'

test('a planted boot cancels travel, then swings clear and returns to heel strike', () => {
  for (const run of [0, 0.35, 1]) {
    const start = gaitSample(0, run)
    const support = gaitSample(0.2, run)
    assert.ok(Math.abs(start.forward - support.forward - start.stride * 0.2) < 1e-8)
    assert.ok(gaitSample(0.73, run).elevation > 0.06)
    assert.deepEqual(gaitSample(1, run), start)
  }
})

for (const i of [1, 2])
  test('garage crew ' + i + ' has a self-contained rig with a walk, run, blink and idle pose', () => {
    const glb = readFileSync(new URL('../public/art/crew-' + i + '.glb', import.meta.url))
    const model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
    assert.match(model.asset.copyright, /CC0/)
    assert.ok(model.images.every(im => im.bufferView !== undefined))
    assert.equal(model.skins[0].joints.length, 55)
    const meshes = model.meshes.map(m => m.name)
    for (const m of ['Skin', 'Uniform', 'Boots', 'Eyes', 'Hair', 'Brows', 'Lashes'])
      assert.ok(meshes.includes(m))
    // Reconstruct the bind hierarchy directly. Image decoding is browser-only.
    const objects = model.nodes.map(n => {
      const o = n.mesh === undefined ? new T.Bone() : new T.Group()
      o.name = n.name
      if (n.translation) o.position.fromArray(n.translation)
      if (model.meshes[n.mesh]?.extras?.targetNames.includes('blink')) {
        o.morphTargetDictionary = { blink: 0 }
        o.morphTargetInfluences = [0]
      }
      return o
    })
    model.nodes.forEach((n, k) => n.children?.forEach(ix => objects[k].add(objects[ix])))
    const root = new T.Group()
    model.scenes[0].nodes.forEach(ix => root.add(objects[ix]))
    const pose = animateCrew(root)
    const foot = root.getObjectByName('foot_l')
    const point = new T.Vector3()
    const height = speed => {
      const heights = []
      for (let f = 0; f < 120; f++) {
        pose(1 / 60, speed / 60, 0.4)
        heights.push(foot.getWorldPosition(point).y)
        if (!speed && f === 35) assert.ok(root.getObjectByName('Skin').morphTargetInfluences[0] > 0.95)
      }
      assert.ok(Math.min(...heights) > 0.04)
      return Math.max(...heights) - Math.min(...heights)
    }
    assert.ok(height(0) < 0.01)
    assert.ok(height(1.8) > 0.06)
    assert.ok(height(3.6) > 0.17)
    for (let f = 0; f < 90; f++) pose(1 / 60, 0, 0)
    assert.ok(Math.abs(foot.getWorldPosition(point).z) < 0.1)
    root.updateMatrixWorld()
    assert.ok(objects.every(o => o.matrixWorld.elements.every(Number.isFinite)))
  })
