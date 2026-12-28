import { Box3 } from 'three'
import { fitments } from '../src/wheels.js'
import { modelInfo } from '../src/modelNotes.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { carById } from '../src/economy.js'
import { makeCar } from '../src/car.js'
import { specFor, cars } from '../src/catalog.js'
import { garageCar } from '../src/garageModel.js'
import { bodyNames } from '../src/bodywork.js'
import { bodies } from '../tools/body-recipes.mjs'
import metadata from '../tools/body-sources.json' with { type: 'json' }

test('Every imported shell has a recipe and attribution', () => {
  assert.deepEqual(new Set(Object.values(bodyNames)), new Set(Object.keys(bodies)))
  for (const { source } of Object.values(bodies)) {
    assert.match(metadata[source].license, /creativecommons.org\/licenses\/by\/4.0/)
    assert.ok(metadata[source].author)
  }
})

test('All stock bodies have grounded wheels, finite panels and independent pivot axes', () => {
  for (const car of cars) {
    const spec = specFor(car)
    const obj = makeCar(spec)
    const [body, , ...stations] = obj.children
    if (bodyNames[car.id]) assert.equal(body.children[0].name, bodyNames[car.id] + ' · p')
    for (const m of body.children) {
      const g = m.geometry
      g.computeBoundingSphere()
      assert.ok(Number.isFinite(g.boundingSphere.radius), car.id + ' ' + m.name)
      if (g.index) {
        const n = g.attributes.position.count
        assert.ok(g.index.array.every(i => i < n))
      }
    }
    assert.equal(stations.length, 4)
    const state = { steer: 0.38, speed: 8, lateral: 0, yawRate: 0.66 }
    obj.userData.update(state, false, 1 / 60)
    const front = stations.filter(p => p.position.z < 0).sort((a, b) => a.position.x - b.position.x)
    assert.equal(front.length, 2)
    assert.ok(front[1].rotation.y < front[0].rotation.y)
    assert.ok(front[0].children[0].rotation.x < front[1].children[0].rotation.x)
    for (const p of stations) {
      assert.equal(p.position.y, spec.radius)
      assert.equal(Math.abs(p.position.z), spec.wheelbase / 2)
      if (p.position.z > 0) assert.equal(p.rotation.y, 0)
      assert.equal(Math.abs(Math.sin(p.children[1].rotation.x)) < 1e-5, true)
    }
  }
})
test('Brake lamps react on the player instance only, and cutaway preserves them', () => {
  const spec = specFor(carById('gtr'))
  const a = garageCar(spec),
    b = garageCar(spec)
  const light = o => o.body.children.find(m => m.material.emissive?.r > 0.8).material
  const dim = light(a).emissiveIntensity
  a.car.userData.update({ speed: 0 }, true, 0.01)
  assert.ok(light(a).emissiveIntensity > dim)
  assert.equal(light(b).emissiveIntensity, dim)
  a.cutaway(true)
  assert.ok(!a.body.visible && a.interior.visible)
  a.cutaway(false)
  assert.ok(a.body.visible && !a.interior.visible)
  a.car.userData.update({ speed: 0 }, false, 0.01)
  assert.equal(light(a).emissiveIntensity, dim)
})

test('Each stock trim has a model guide, matching front and rear wheel sizes and a specific body', () => {
  assert.equal(bodyNames.m5, 'm5')
  assert.ok(bodies.m5.source !== bodies.m3.source)
  for (const c of cars) {
    const model = makeCar(specFor(c))
    const [f, r, fw, rw] = fitments[c.id]
    assert.match(modelInfo(c), new RegExp(f + '″ rim · ' + fw + ' mm tire'))
    assert.match(modelInfo(c), new RegExp(r + '″ rim · ' + rw + ' mm tire'))
    assert.match(modelInfo(c), new RegExp(String(c.year)))
    for (const pivot of model.children.slice(2)) {
      const front = pivot.position.z < 0
      assert.equal(pivot.userData.rimInches, front ? f : r)
      assert.equal(pivot.userData.widthMM, front ? fw : rw)
    }
  }
  assert.deepEqual(fitments.m3, [18, 19, 275, 285])
  assert.deepEqual(fitments.corvette, [19, 20, 245, 305])
  assert.deepEqual(fitments.trx, [18, 18, 325, 325])
  assert.deepEqual(fitments.raptor, [17, 17, 315, 315])
  assert.deepEqual(fitments.durango, [20, 20, 295, 295])
})
test('Truck and SUV bodies have separate tracks, full-size panels, cutaways and working brake lamps', () => {
  for (const [id, front, rear, length, width, height] of [
    ['durango', 1.637, 1.645, 5.104, 2.172, 1.831],
    ['trx', 1.8923, 1.88214, 5.945, 2.527, 2.055],
    ['raptor', 1.88, 1.869, 5.908, 2.439, 2.027]
  ]) {
    const s = specFor(carById(id))
    const { body, car, cutaway, interior } = garageCar(s)
    const b = new Box3().setFromObject(body, true)
    assert.ok(Math.abs(b.max.y - height) < 0.04, id)
    assert.ok(Math.abs(b.max.z - b.min.z - length) < 0.015, id)
    assert.ok(Math.abs(b.max.x - b.min.x - width) < 0.015, id)
    const pivots = car.children.filter(c => c.userData.rimInches)
    assert.equal(pivots.length, 4)
    for (const p of pivots) assert.equal(2 * Math.abs(p.position.x), p.position.z < 0 ? front : rear)
    const light = body.children.find(m => m.material.emissive?.r > 0.2).material
    const dim = light.emissiveIntensity
    car.userData.update({ speed: 0 }, true, 0.01)
    assert.ok(light.emissiveIntensity > dim)
    cutaway(true)
    assert.ok(!body.visible && interior.visible)
    cutaway(false)
    assert.ok(body.visible && !interior.visible)
    car.userData.update({ speed: 0 }, false, 0.01)
    assert.equal(light.emissiveIntensity, dim)
  }
})
