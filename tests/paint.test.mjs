import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { initial, emptyShell, commit, factoryCar, carById } from '../src/economy.js'
import { finishes, paints, wraps, factoryFinish, fitFinish, paintQuote, readFinish } from '../src/livery.js'
import { makeCar } from '../src/car.js'

const car = carById('gtr')
const look = { ...factoryFinish(car), color: '#defeca', finish: 'pearl', accent: '#cf09cf', wrap: 3 }

test('Cosmetics are paid per installed car, including duplicate models and saved drafts', () => {
  const s = initial(),
    u = s.fleet[0],
    other = factoryCar(car)
  u.draft = structuredClone(u.build)
  s.fleet.push(other)
  const bill = paintQuote(car, u, look)
  assert.equal(bill.total, 4500 + 875)
  assert(fitFinish(s, car, u, look))
  assert.deepEqual(u.build.livery, look)
  assert.deepEqual(u.draft.livery, look)
  assert.equal(paintQuote(car, other, look).total, bill.total)
  assert(commit(s, u, u.draft))
  const spec = specFor(car, u.build)
  assert.deepEqual(spec.livery, look)
  delete spec.livery
  const stock = specFor(car, other.build)
  delete stock.livery
  assert.deepEqual(spec, stock)
  assert.equal(paintQuote(car, u, { ...look, accent: '#aa2345' }).total, 875)
  assert.equal(paintQuote(car, u, { ...look, finish: 'satin' }).total, 3400)
  assert(fitFinish(s, car, u, factoryFinish(car)))
  assert(!u.build.livery)
  assert(fitFinish(s, car, u, look))
  assert.equal(s.balance, initial().balance - bill.total)
})
test('Unowned, incomplete, duplicate and unaffordable changes cannot spend money', () => {
  const s = initial(),
    u = s.fleet[0],
    empty = emptyShell(car)
  s.fleet.push(empty)
  const copy = structuredClone(s)
  assert(!fitFinish(s, car, empty, look))
  assert(!fitFinish(s, car, factoryCar(car), look))
  assert(!fitFinish(s, car, u, factoryFinish(car)))
  assert(!fitFinish(s, car, s.fleet[1], look))
  assert.deepEqual(s, copy)
  s.balance = 1
  assert(!fitFinish(s, car, u, look))
  assert.equal(s.balance, 1)
  assert.deepEqual(s.fleet, copy.fleet)
  assert.deepEqual(readFinish(car, { color: 'bad', wrap: 77, finish: '__proto__' }), factoryFinish(car))
})
test('All vehicles have independent paint surfaces with rest positions for damage and custom colors', () => {
  assert.equal(new Set(paints.map(p => p[1])).size, 36)
  assert.equal(Object.keys(finishes).length, 5)
  assert.equal(wraps.length, 12)
  for (const c of cars) {
    const body = makeCar({ ...specFor(c), livery: look }).children[0]
    const m = body.children[0]
    assert.equal(m.material.color.getHexString(), 'defeca', c.id)
    assert.equal(typeof body.userData.updateFinish, 'function')
    const pos = m.geometry.attributes.position
    const rest = m.geometry.attributes.rlRest
    assert.notEqual(pos, rest)
    assert.equal(rest.count, pos.count)
    pos.setX(0, pos.getX(0) + 0.35)
    assert.notEqual(rest.getX(0), pos.getX(0))
    body.userData.updateFinish({ ...look, finish: 'matte', color: '#ff8001' })
    assert.equal(m.material.color.getHexString(), 'ff8001', c.id)
    assert.equal(m.material.roughness, finishes.matte[2], c.id)
  }
})
