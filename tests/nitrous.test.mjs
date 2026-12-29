import { test } from 'node:test'
import assert from 'node:assert/strict'
import { carById, initial, commit, invoice, factoryCar } from '../src/economy.js'
import { bottle, deliver, refill } from '../src/nitrous.js'
import { specFor } from '../src/catalog.js'
import { benchmark } from '../src/benchmark.js'
import { createHeat, STEP } from '../src/heat.js'
import { setup, racePlan } from '../src/events.js'
import { validateSave } from '../src/saveFormat.js'
import { resolve } from '../src/requirements.js'
const setupKit = (id = 'nos100') => {
  const state = initial(),
    u = state.fleet[0]
  const d = { ...u.build, parts: [id] }
  assert.equal(commit(state, u, d), false)
  assert.equal(resolve(state, u, d, 'all'), 2)
  assert.equal(invoice(state, u, d).issues.length, 0)
  assert.ok(commit(state, u, d))
  const spec = specFor(carById(u.id), u.build, u)
  return { state, u, spec }
}
const held = { nitrous: 1, throttle: 1 }
test('Wet kits add crank torque through the gearbox and do not touch a real bottle on the bench', () => {
  for (const kit of ['nos50', 'nos100']) {
    const { spec } = setupKit(kit)
    const dry = benchmark({ ...spec, nitrous: null }),
      wet = benchmark(spec)
    assert.ok(wet.terminal > dry.terminal && wet.quarter < dry.quarter)
    assert.equal(spec.nitrous.lb, 10)
    assert.deepEqual(benchmark({ ...spec, nitrous: { ...spec.nitrous, lb: 0 } }), dry)
  }
})
test('Supply is progressive and cuts under braking, clutch, a shift, damage, rpm limits or partial throttle', () => {
  const { spec } = setupKit()
  const b = bottle(spec),
    v = { spec, bottle: b, gear: 3, rpm: 5000 }
  assert.ok(deliver(v, held, STEP, 1, 0) > 0 && b.power < 2)
  for (let i = 0; i < 70; i++) deliver(v, held, STEP, 1, 0)
  assert.ok(b.power > 98 && b.power < 100 && b.pressure < 1)
  const lb = b.lb
  for (const [delta, input, gas, clutch] of [
    [{ gear: 1 }],
    [{ driveCut: 1 }],
    [{ gear: -1 }],
    [{ rpm: 2000 }],
    [{ rpm: spec.redline - 100 }],
    [{ damage: 0.3 }],
    [{}, { brake: 0.4 }],
    [{}, { handbrake: 1 }],
    [{}, { nitrous: 0 }],
    [{}, {}, 0.87],
    [{}, {}, 1, 0.2]
  ]) {
    assert.equal(deliver({ ...v, ...delta }, { ...held, ...input }, STEP, gas ?? 1, clutch ?? 0), 0)
    assert.equal(b.lb, lb)
  }
  for (let i = 0; i < 1500; i++) deliver(v, held, STEP, 1, 0)
  assert.equal(b.status, 'Release X')
  deliver(v, {}, STEP, 1, 0)
  assert.equal(b.burst, 0)
  b.lb = 0.000001
  assert.ok(deliver(v, held, STEP, 1, 0) > 0)
  assert.equal(b.lb, 0)
  assert.equal(deliver(v, held, STEP, 1, 0), 0)
  assert.equal(b.status, 'Empty')
})
test('Recover carries charge over and heat ticks consume only the simulated bottle', () => {
  const { spec } = setupKit()
  const heat = createHeat(spec, racePlan(setup({ id: 'drag', mode: 'solo' }), spec), false)
  for (let i = 0; i < 9 / STEP; i++) heat.tick({ ...held, mode: 'auto' })
  const lb = heat.player.bottle.lb
  assert.ok(lb < 9.95 && lb > 9)
  heat.recover()
  assert.equal(heat.player.bottle.lb, lb)
  assert.equal(spec.nitrous.lb, 10)
})
test('Paid refills persist per car across re-equips. Old saves remain valid and malformed charge is rejected', () => {
  assert.ok(validateSave(initial()))
  const { u, state } = setupKit()
  u.nitrousLb = 1
  assert.ok(validateSave(state))
  const installed = u.build
  assert.ok(commit(state, u, { ...installed, parts: [] }))
  assert.equal(refill(state, u), false)
  assert.ok(commit(state, u, installed))
  assert.equal(invoice(state, u, u.build).spec.nitrous.lb, 1)
  const before = state.balance
  assert.ok(refill(state, u))
  assert.equal(state.balance, before - 81)
  assert.equal(refill(state, u), false)
  assert.equal(u.nitrousLb, 10)
  assert.ok(validateSave(state))
  for (const x of [-1, 10.1, Infinity, '3']) {
    u.nitrousLb = x
    assert.equal(validateSave(state), false)
  }
})
test('Four-cylinder GTI and CR-V hybrid have different calibration restrictions', () => {
  for (const id of ['gti', 'crv']) {
    const state = initial(),
      u = factoryCar(carById(id)),
      d = { ...u.build, parts: ['nos100', 'driveline', 'cooling'] }
    assert.ok(invoice(state, u, d).issues.length)
    assert.equal(resolve(state, u, d, 'fit-nos50'), id === 'crv' ? 0 : 1)
    assert.equal(commit(state, u, d), id === 'gti')
  }
})
