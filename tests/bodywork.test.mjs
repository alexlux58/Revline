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
