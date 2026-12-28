import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { standard, invoice, commit, initial, carById } from '../src/economy.js'
import { factoryFit, readFit, limits, setFit, hardware, equipment } from '../src/fitment.js'
import { predictions, meterRows } from '../src/performance.js'
import { fittedSizes } from '../src/wheels.js'
import { changeDraft } from '../src/workshop.js'

function build(id, options) {
  const c = carById(id)
  const b = standard(c)
  for (const [slot, key] of Object.entries(options)) setFit(b, slot, key)
  return specFor(c, b)
}
test('Legacy saves retain factory dimensions and the original 25 mm suspension drop', () => {
  for (const c of cars) {
    const original = standard(c)
    const before = structuredClone(original),
      s = specFor(c, original)
    assert.deepEqual(before, original)
    assert.deepEqual(s.fitment, factoryFit)
    for (const key of ['mass', 'cdA', 'bias', 'heightCG', 'grip', 'radius'])
      assert.equal(s[key], c[key], c.id + ' ' + key)
    assert.deepEqual(hardware(s.fitment), [])
    const lowered = specFor(c, { ...original, parts: ['suspension'] })
    assert.equal(lowered.heightCG, c.heightCG - 0.025)
    assert.equal(lowered.rideMM, -25)
    assert.deepEqual(lowered.issues, [])
  }
})
test('All single options and permitted height, tire and diameter extremes work on every chassis', () => {
  for (const car of cars) {
    const stock = specFor(car)
    const [front, rear, w1, w2] = fittedSizes(stock)
    for (const [slot, options] of Object.entries(equipment)) {
      for (const key of Object.keys(options)) {
        const s = build(car.id, { [slot]: key })
        if (key === 'scoop' && car.mount !== 'front') {
          assert.match(s.issues.join(), /front-mounted/)
          continue
        }
        assert.deepEqual(s.issues, [], car.id + ' ' + slot + ' ' + key)
        if (key !== 'stock') {
          assert.notEqual(s.mass, stock.mass)
          assert.equal(hardware(s.fitment).length, 1)
        }
      }
    }
    for (const wide of ['smooth', 'rivet']) {
      const { min, max, maxPlus } = limits(car, { wide })
      for (const ride of [min, max]) {
        const s = build(car.id, {
          rim: 'mesh',
          inch: maxPlus,
          wide,
          ride,
          hood: 'carbon',
          spoiler: 'gt',
          kit: 'race'
        })
        assert.deepEqual(s.issues, [], car.id)
        const extra = wide === 'smooth' ? 20 : 30
        assert.deepEqual(fittedSizes(s), [front + maxPlus, rear + maxPlus, w1 + extra, w2 + extra])
        assert.equal(s.radius, stock.radius)
        assert(s.grip > stock.grip)
        assert(s.aeroFront > 0 && s.aeroRear > 0)
        assert(s.bias < stock.bias)
        assert.equal(s.heightCG, stock.heightCG + ride / 1000)
      }
    }
  }
})
test('Bad combos fail safely and Workshop suspension changes reset only height', () => {
  assert.match(build('turboS', { rim: 'five', inch: 1 }).issues.join(), /sidewall/)
  assert.match(build('gtr', { inch: 1 }).issues.join(), /aftermarket/)
  assert.match(build('gtr', { ride: -35, wide: 'rivet' }).issues.join(), /clearance/)
  assert.match(build('gtr', { ride: -23 }).issues.join(), /5 mm/)
  const c = carById('gtr'),
    d = standard(c)
  assert.match(specFor(c, { ...d, fitment: { hood: 'unknown' } }).issues.join(), /Unknown/)
  assert.match(specFor(c, { ...d, fitment: { ride: -20 } }).issues.join(), /suspension/)
  setFit(d, 'hood', 'carbon')
  setFit(d, 'ride', -30)
  changeDraft(c, d, 'part', 'suspension')
  assert.equal(readFit(d).ride, 0)
  assert.equal(readFit(d).hood, 'carbon')
  changeDraft(c, d, 'part', 'suspension')
  assert.equal(readFit(d).ride, -25)
  assert.deepEqual(specFor(c, d).issues, [])
})
test('Draft and failed checkout preserve the wallet, parts, and other cars. Paid parts can be refitted', () => {
  const state = initial(),
    unit = state.fleet[0],
    other = state.fleet[1]
  const b = structuredClone(unit.build)
  for (const [slot, key] of Object.entries({
    rim: 'split',
    inch: 1,
    kit: 'race',
    wide: 'rivet',
    hood: 'carbon',
    spoiler: 'gt',
    ride: -35
  }))
    setFit(b, slot, key)
  const original = structuredClone(state)
  assert(!commit(state, unit, b))
  assert.deepEqual(state, original)
  setFit(b, 'ride', -25)
  const bill = invoice(state, unit, b)
  assert.deepEqual(bill.issues, [])
  assert.deepEqual(
    bill.tools.map(t => t.id),
    ['jack']
  )
  assert.equal(bill.items.length, 7)
  assert.equal(bill.total, 19091)
  assert.deepEqual(state, original)
  state.balance = bill.total - 1
  const before = structuredClone(state)
  assert(!commit(state, unit, b))
  assert.deepEqual(state, before)
  state.balance = bill.total
  assert(commit(state, unit, b))
  assert.equal(state.balance, 0)
  assert.deepEqual(other, original.fleet[1])
  assert(commit(state, unit, original.fleet[0].build))
  assert(commit(state, unit, b))
  assert.equal(state.balance, 0)
  const second = structuredClone(other.build)
  setFit(second, 'rim', 'split')
  const invoice2 = invoice(state, other, second)
  assert.deepEqual(invoice2.tools, [])
  assert.equal(invoice2.total, equipment.rim.split.price)
})
test('Race projections show slower and faster outcomes and invert color for lower-is-better measures', () => {
  const base = build('gtr', {}),
    spec = build('gtr', {
      rim: 'split',
      inch: 1,
      kit: 'race',
      wide: 'rivet',
      hood: 'carbon',
      spoiler: 'gt',
      ride: -25
    })
  assert.equal(spec.hp, base.hp)
  assert(build('gtr', { rim: 'split' }).rotating < 0)
  assert(build('gtr', { rim: 'rally' }).roughLoss < 0)
  assert(build('gtr', { ride: -40 }).roughLoss > 0)
  for (const metric of [false, true]) {
    const a = predictions(base, metric),
      b = predictions(spec, metric)
    assert(Object.values(b).every(Number.isFinite))
    assert(b.launch < a.launch && b.braking < a.braking && b.quarter > a.quarter)
    const html = meterRows(a, b, metric)
    for (const key of ['launch', 'braking', 'grip', 'downforce', 'center'])
      assert(html.includes('gain" data-stat="' + key + '"'), key)
    for (const key of ['quarter', 'mass', 'drag']) assert(html.includes('loss" data-stat="' + key + '"'), key)
    assert.equal(meterRows(a, a, metric).match(/stat-meter same/g).length, 8)
    assert(html.includes(metric ? '100 km/h' : '60 mph'))
  }
})
