import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { makeCar } from '../src/car.js'
import { makeCommuter } from '../src/commuter.js'
import { createCrashVisuals } from '../src/crashVisuals.js'
import { specFor } from '../src/catalog.js'
import { carById } from '../src/economy.js'

test('A damaged panel is changed once, leaving the opposite end and the wheels alone', () => {
  const obj = makeCar(specFor(carById('gtr')))
  const scene = new T.Scene()
  scene.add(obj)
  const fx = createCrashVisuals(scene)
  const body = obj.children[0],
    paint = body.children[0].geometry.attributes.position
  const initial = paint.array.slice()
  const wheels = []
  obj.children.slice(1).forEach(n =>
    n.traverse(m => {
      if (m.geometry) wheels.push([m.geometry, m.geometry.attributes.position.array.slice()])
    })
  )
  const car = { speed: 18, damage: 0, impact: null }
  fx.apply(obj, car, 1 / 60)
  fx.step(1 / 60)
  assert.equal(scene.children.length, 1)
  assert.deepEqual(paint.array, initial)
  Object.assign(car, { damage: 0.7, impact: { serial: 1, end: -1, side: 1, severity: 0.86, deltaV: 14 } })
  const sim = structuredClone(car)
  fx.apply(obj, car, 1 / 60)
  fx.step(1 / 60)
  assert.deepEqual(car, sim)
  assert.notDeepEqual(paint.array, initial)
  for (let i = 0; i < paint.count; i++) {
    if (initial[i * 3 + 2] < 0) assert.equal(paint.getZ(i), initial[i * 3 + 2])
  }
  const post = paint.array.slice()
  for (let i = 0; i < 190; i++) {
    fx.apply(obj, car, 1 / 60)
    fx.step(1 / 60)
  }
  assert.deepEqual(paint.array, post)
  for (const [g, before] of wheels) assert.deepEqual(g.attributes.position.array, before)
  assert.equal(scene.children.filter(n => n.visible).length, 1)
})

test('The civilian lamp dims locally and airborne metal stays above the road surface', () => {
  const obj = makeCommuter(1, 'nyc'),
    scene = new T.Scene(),
    fx = createCrashVisuals(scene)
  const bulbs = obj.children[0].children[1]
  fx.apply(
    obj,
    { damage: 1, speed: 12, impact: { serial: 1, end: -1, side: 1, severity: 1, deltaV: 21 } },
    1 / 60
  )
  const { position, color } = bulbs.geometry.attributes
  assert.ok(bulbs.material.vertexColors)
  assert.ok(color.array.some(v => v < 0.1))
  for (let i = 0; i < position.count; i++) if (position.getX(i) < -0.3) assert.equal(color.getX(i), 1)
  for (let tick = 0; tick < 160; tick++) {
    fx.step(1 / 60)
    for (const mesh of scene.children.filter(n => n.isInstancedMesh)) {
      if (tick === 0) assert.ok(mesh.count > 0)
      for (let i = 0; i < mesh.count; i++) assert.ok(mesh.instanceMatrix.array[i * 16 + 13] >= 0)
    }
  }
  assert.ok(scene.children.every(n => !n.visible))
})

test('Impacts deform the new hoods and grilles without changing another instance', () => {
  for (const id of ['durango', 'trx', 'raptor', 'm3', 'gtr', 'camaro', 'hellcat', 'viper']) {
    const scene = new T.Scene()
    const spec = specFor(carById(id))
    const car = makeCar(spec),
      copy = makeCar(spec)
    scene.add(car, copy)
    const fx = createCrashVisuals(scene)
    const panels = car.children[0].children.filter(m => m.isMesh)
    const original = panels.map(m => m.geometry.attributes.position.array.slice())
    fx.apply(
      car,
      { speed: 18, damage: 0.7, impact: { serial: 1, end: 1, side: 1, severity: 0.86, deltaV: 14 } },
      1 / 60
    )
    const modified = panels.filter((m, i) =>
      m.geometry.attributes.position.array.some((v, j) => v !== original[i][j])
    )
    assert.ok(modified.length >= 2, id)
    assert.ok(modified.includes(panels[0]), id)
    for (const [i, m] of panels.entries()) {
      assert.deepEqual(copy.children[0].children[i].geometry.attributes.position.array, original[i])
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
    }
  }
})
