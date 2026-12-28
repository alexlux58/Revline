import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { benchmark, compare } from '../src/benchmark.js'
import { initial, standard, emptyShell, invoice } from '../src/economy.js'
import { clock } from '../src/ui.js'
test('timed preview covers every car and both measurement systems', () => {
  for (const car of cars)
    for (const metric of [false, true]) {
      const b = benchmark(specFor(car), metric)
      assert.ok(b.stop > 20 && b.stop < 60)
      assert.ok(b.grip >= 0 && b.grip <= b.launch)
      assert.ok(b.launch > 2 && b.launch < 9 && b.quarter < 19)
      assert.ok(b.terminal > 30 && b.shifts > 1)
    }
})
test('preview changes the ET and leaves wallet and installed build intact', () => {
  const state = initial(),
    before = structuredClone(state)
  const d = standard(cars[0])
  d.parts = ['cooling']
  d.tune = { mode: 'custom', power: 8, finalDrive: 0, bias: 0 }
  const html = compare(state, state.fleet[0], d)
  assert.match(html, /11.39 s/)
  assert.match(html, /11.19 s/)
  assert.deepEqual(state, before)
})
test('shell requirements cannot be bypassed with duplicate or missing components', () => {
  const c = cars[0],
    u = emptyShell(c)
  for (const base of [undefined, new Array(6).fill('stopping')])
    assert.ok(invoice(initial(), u, { ...standard(c), base }).issues.length > 0)
})
test('elapsed time carries rounded milliseconds into the next minute', () => {
  assert.equal(clock(59.99999), '1:00.000')
})
