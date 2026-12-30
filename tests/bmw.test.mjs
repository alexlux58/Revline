import test from 'node:test'
import assert from 'node:assert/strict'
import { specFor } from '../src/catalog.js'
import { torqueAt } from '../src/physics.js'
import { carById, initial, purchase, standard, foundation, invoice, commit } from '../src/economy.js'
import { validateSave } from '../src/saveFormat.js'
import { fitments } from '../src/wheels.js'
import { modelInfo } from '../src/modelNotes.js'
import { metrics } from '../src/workshop.js'
import { straightRun } from '../src/benchmark.js'

const stock = id => specFor(carById(id))
const horsepower = (s, rpm) => (torqueAt(s, rpm) * rpm * Math.PI) / (30 * 745.7)

test('The four BMW builds have distinct factory drivetrains and prices', () => {
  for (const [id, year, name, drive, engine, price, hp, nm] of [
    ['m4', 2021, 'M4', 'RWD', 's58c', 74700, 503, 650],
    ['m5', 2021, 'M5', 'AWD', 's63', 111100, 617, 750],
    ['b7', 2020, 'ALPINA B7', 'AWD', 'n63b7', 141700, 600, 800],
    ['x6m', 2024, 'X6 M', 'AWD', 's68', 127200, 617, 750]
  ]) {
    const s = stock(id)
    assert.deepEqual(
      [s.make, s.year, s.model, s.drive, s.engine.id, s.price, s.hp, s.torque],
      ['BMW', year, name, drive, engine, price, hp, nm]
    )
    assert.equal(s.manual, false)
    assert.equal(s.ratios.length, 8)
  }
  const sedan = stock('b7'),
    suv = stock('x6m')
  assert.equal(sedan.finalDrive, 2.81)
  assert.equal(suv.finalDrive, 3.15)
  assert.deepEqual(sedan.ratios, [5, 3.2, 2.14, 1.72, 1.31, 1, 0.82, 0.64])
  assert.deepEqual(suv.ratios, [5.5, 3.52, 2.2, 1.72, 1.3, 1, 0.83, 0.64])
  assert.deepEqual(fitments.b7, [20, 20, 255, 295])
  assert.deepEqual(fitments.x6m, [21, 22, 295, 315])
  assert.match(modelInfo(sedan), /ALPINA B7/)
  assert.match(modelInfo(suv), /X6 M/)
  assert.ok(suv.mass > sedan.mass && sedan.mass > stock('m5').mass)
})

test('BMW V8s hold the rated torque bands and the B7 maintains 600 hp as torque falls', () => {
  const b7 = stock('b7'),
    x6 = stock('x6m')
  for (const [s, first, last] of [
    [b7, 2000, 5000],
    [x6, 1800, 5500]
  ]) {
    assert.ok(torqueAt(s, first - 200) < s.torque)
    for (let rpm = first; rpm <= last; rpm += 100) assert.equal(torqueAt(s, rpm), s.torque)
    assert.ok(torqueAt(s, last + 200) < s.torque)
  }
  for (const rpm of [5500, 6000, 6500]) assert.ok(Math.abs(horsepower(b7, rpm) - 600) < 0.001)
  assert.ok(torqueAt(b7, 6500) < torqueAt(b7, 5500))
  assert.ok(horsepower(b7, 6750) < 600)
  assert.ok(horsepower(x6, 6500) < 617)
  const state = initial()
  state.balance = 300000
  for (const [id, band] of [
    ['b7', '5500–6500'],
    ['x6m', '6000']
  ]) {
    assert.ok(purchase(state, carById(id), false))
    const unit = state.fleet[state.selected]
    assert.ok(metrics(state, unit, unit.build).includes('Power peaks at ' + band + ' rpm.'))
  }
})

test('The stock M4 catches the X6 M between the two drag finish lines in the BMW lesson', () => {
  const m4 = stock('m4'),
    x6 = stock('x6m')
  const coupe = straightRun(m4, 402.336),
    suv = straightRun(x6, 402.336)
  assert.ok(suv.elapsed < coupe.elapsed)
  assert.ok(suv.terminal < coupe.terminal)
  assert.ok(straightRun(m4, 804.672).elapsed < straightRun(x6, 804.672).elapsed)
})

test('Both new BMWs can be assembled, upgraded, saved and restored with chassis-specific parts', () => {
  for (const id of ['b7', 'x6m']) {
    const c = carById(id),
      state = initial()
    state.balance = 200000
    assert.ok(purchase(state, c, true))
    const u = state.fleet[state.selected]
    const build = { ...standard(c), base: foundation.map(p => p.id), parts: ['boost'] }
    assert.ok(!commit(state, u, build))
    assert.match(invoice(state, u, build).issues.join(' '), /Required upgrade/)
    build.parts.push('driveline', 'cooling')
    assert.ok(commit(state, u, build))
    assert.ok(specFor(c, u.build).hp > stock(id).hp)
    const saved = JSON.parse(JSON.stringify(state))
    assert.ok(validateSave(saved))
    saved.fleet[state.selected].build.gearbox = stock(id === 'b7' ? 'x6m' : 'b7').gearbox.id
    assert.ok(!validateSave(saved))
  }
  assert.match(specFor(carById('x6m'), { parts: ['track'] }).issues.join(' '), /load rating/)
})
