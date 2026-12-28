import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, parts, specFor } from '../src/catalog.js'
import {
  initial,
  standard,
  factoryCar,
  carById,
  gear,
  foundation,
  purchase,
  chassisPrice,
  invoice,
  commit,
  reward
} from '../src/economy.js'
import { changeDraft, metrics, review, workshop } from '../src/workshop.js'

const ids = items => items.map(item => item.id).sort()
const sum = items => items.reduce((total, item) => total + item.price, 0)
const installed = (state, id) => state.fleet.find(u => u.id === id)
const edit = (u, draft, cmd, id, tab) => changeDraft(carById(u.id), draft, cmd, id, tab)
const funded = () => ({ ...initial(), balance: 1_000_000 })

test('Complete purchases require funds, select the new car and keep duplicate builds separate', () => {
  const state = initial(),
    untouched = initial()
  const c = carById('skyline')
  assert.equal(purchase(state, c, false), false)
  assert.equal(purchase(state, c, true), false)
  assert.deepEqual(state, untouched)
  const sxt = carById('sxt')
  state.balance = sxt.price
  assert.equal(purchase(state, sxt, false), true)
  assert.equal(state.balance, 0)
  assert.equal(state.selected, state.fleet.length - 1)
  const unit = state.fleet[state.selected]
  assert.deepEqual(unit, factoryCar(sxt))
  assert.notEqual(unit.build.parts, installed(state, 'sxt').build.parts)
  assert.deepEqual(initial(), untouched)
})

test('Every shell accepts a complete stock build and bills its chassis, powertrain and tools once', () => {
  for (const c of cars) {
    const s = funded()
    assert.equal(purchase(s, c, true), true)
    const u = s.fleet[s.selected],
      draft = structuredClone(u.build)
    assert.deepEqual(draft.base, [])
    assert.match(workshop(s, u, draft, 'Chassis'), /0 of 6 systems fitted/)
    assert.equal(s.balance, 1_000_000 - chassisPrice(c))
    assert.equal(commit(s, u, draft), false)
    edit(u, draft, 'pick', c.engines[0].id, 'Engine')
    edit(u, draft, 'pick', c.gearboxes[0].id, 'Transmission')
    edit(u, draft, 'allbase')
    edit(u, draft, 'base', 'stopping')
    const before = structuredClone(s)
    assert.equal(commit(s, u, draft), false)
    assert.deepEqual(s, before)
    edit(u, draft, 'base', 'stopping')
    const bill = invoice(s, u, draft)
    assert.deepEqual(bill.issues, [], c.id)
    assert.deepEqual(ids(bill.tools), ['crane', 'jack'])
    assert.equal(bill.total, sum([...foundation, c.engines[0], c.gearboxes[0], ...bill.tools]))
    assert.equal(commit(s, u, draft), true)
    assert.equal(s.balance, before.balance - bill.total)
    assert.ok(!('base' in u.build))
    assert.deepEqual(u.build, standard(c))
    assert.equal(invoice(s, u, u.build).total, 0)
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s)
  }
})

test('A beginner can afford a manual Supra project, then upgrade it with race money', () => {
  const s = initial(),
    c = carById('supra')
  assert.ok(purchase(s, c, true))
  const u = s.fleet[s.selected]
  assert.ok(commit(s, u, { ...standard(c), base: ids(foundation) }))
  assert.ok(specFor(c, u.build).manual)
  const d = structuredClone(u.build)
  edit(u, d, 'part', 'tires')
  const before = structuredClone(s)
  assert.equal(commit(s, u, d), false)
  assert.deepEqual(s, before)
  reward(s, u, 'drag', 13.27, false)
  assert.ok(commit(s, u, d))
  assert.deepEqual(u.build.parts, ['tires'])
  assert.ok(s.balance >= 0)
})

test('Blocked swaps and insufficient funds leave ownership and balance unchanged', () => {
  const s = funded(),
    u = installed(s, 'sxt')
  const draft = { ...u.build, engine: 'hellephant' }
  const original = structuredClone(s)
  assert.match(metrics(s, u, draft), /fabrication/)
  assert.equal(commit(s, u, draft), false)
  assert.deepEqual(s, original)
  const m3 = installed(s, 'm3'),
    d = { ...m3.build, engine: 's58c' }
  assert.equal(commit(s, m3, d), false)
  d.gearbox = 'm8hp'
  const bill = invoice(s, m3, d)
  assert.deepEqual(ids(bill.tools), ['crane'])
  assert.deepEqual(ids(bill.items), ['m8hp', 's58c'])
  s.balance = bill.total - 1
  assert.match(review(s, m3, d), /Shortfall/)
  assert.equal(commit(s, m3, d), false)
  assert.equal(s.balance, bill.total - 1)
  s.balance++
  assert.ok(commit(s, m3, d))
  assert.equal(s.balance, 0)
  assert.deepEqual(s.tools, ['crane'])
})

test('Tire choices replace each other, purchased parts stay with a car and tools are shared', () => {
  const s = initial(),
    u = installed(s, 'gtr'),
    d = structuredClone(u.build)
  edit(u, d, 'part', 'tires')
  assert.equal(
    invoice(s, u, d).total,
    sum([parts.find(p => p.id === 'tires'), gear.find(g => g.id === 'jack')])
  )
  assert.ok(commit(s, u, d))
  edit(u, d, 'part', 'track')
  assert.deepEqual(d.parts, ['track'])
  assert.deepEqual(u.build.parts, ['tires'])
  assert.ok(commit(s, u, d))
  edit(u, d, 'part', 'track')
  assert.deepEqual(d.parts, [])
  assert.ok(commit(s, u, d))
  const after = s.balance
  edit(u, d, 'part', 'tires')
  assert.ok(commit(s, u, d))
  assert.equal(s.balance, after)
  const other = installed(s, 'supra')
  const bill = invoice(s, other, { ...other.build, parts: ['tires'] })
  assert.deepEqual(ids(bill.items), ['tires'])
  assert.deepEqual(bill.tools, [])
})

test('A supercharged Mustang shell includes the original Coyote, unlike a factory GT retrofit', () => {
  const s = funded(),
    c = carById('mustang')
  assert.ok(purchase(s, c, true))
  const shell = s.fleet[s.selected],
    complete = factoryCar(c)
  const build = { ...standard(c), engine: 'whipple', parts: ['brakes', 'cooling', 'driveline'] }
  const fromScratch = invoice(s, shell, { ...build, base: ids(foundation) })
  assert.deepEqual(fromScratch.issues, [])
  assert.ok(ids(fromScratch.items).includes('coyote'))
  assert.ok(ids(fromScratch.items).includes('whipple'))
  const retrofit = invoice(s, complete, build)
  assert.ok(!ids(retrofit.items).includes('coyote'))
  assert.ok(ids(retrofit.items).includes('whipple'))
  assert.equal(retrofit.spec.hp, 800)
})

test('Shop tunes require no laptop, track needs cooling and returning to an owned tune is free', () => {
  const s = initial(),
    u = installed(s, 'gtr'),
    d = structuredClone(u.build)
  edit(u, d, 'tune', 'pro')
  assert.equal(invoice(s, u, d).total, 850)
  assert.ok(commit(s, u, d))
  assert.deepEqual(s.tools, [])
  edit(u, d, 'tune', 'track')
  assert.equal(commit(s, u, d), false)
  edit(u, d, 'part', 'cooling')
  assert.equal(invoice(s, u, d).total, 1350 + parts.find(p => p.id === 'cooling').price)
  assert.ok(commit(s, u, d))
  assert.equal(u.build.tune.power, 7)
  edit(u, d, 'tune', 'stock')
  assert.equal(d.tune.power, 0)
  edit(u, d, 'tune', 'pro')
  assert.equal(invoice(s, u, d).total, 0)
})

test('Custom tuning charges for shared tools and per-car hardware on first use only', () => {
  const s = initial(),
    u = installed(s, 'gtr'),
    d = structuredClone(u.build)
  edit(u, d, 'tune', 'custom')
  Object.assign(d.tune, { bias: 0.62, finalDrive: 10, power: 4 })
  const first = invoice(s, u, d)
  assert.deepEqual(ids(first.tools), ['laptop', 'suite'])
  assert.deepEqual(ids(first.items), ['balance', 'diff'])
  assert.equal(first.total, 749 + 500 + 360 + 1290)
  assert.ok(commit(s, u, d))
  d.tune.bias = 0.65
  assert.equal(u.build.tune.bias, 0.62)
  assert.equal(invoice(s, u, d).total, 0)
  const other = installed(s, 'm3')
  const second = invoice(s, other, { ...other.build, tune: d.tune })
  assert.deepEqual(second.tools, [])
  assert.equal(second.total, 360 + 1290)
})

test('Workshop tabs render both unit systems with finite previews for every chassis', () => {
  const s = initial()
  for (const c of cars) {
    const u = factoryCar(c)
    for (const metric of [false, true]) {
      s.metric = metric
      for (const tab of ['Engine', 'Transmission', 'Parts', 'Tuning']) {
        const html = workshop(s, u, u.build, tab)
        assert.doesNotMatch(html, /NaN|undefined|Infinity/)
        assert.match(html, metric ? /N·m/ : /lb-ft/)
      }
    }
  }
})

test('Wins and finishes pay once per result and personal bests are per event and car', () => {
  const s = initial(),
    start = s.balance,
    [a, b] = s.fleet
  assert.deepEqual(reward(s, a, 'drag', 12, false), { record: true, value: 1450 })
  assert.deepEqual(reward(s, a, 'drag', 12, true), { record: false, value: 3300 })
  assert.deepEqual(reward(s, a, 'drag', 11.5, true), { record: true, value: 3300 })
  assert.deepEqual(reward(s, a, 'circuit', 73, true), { record: true, value: 12000 })
  assert.deepEqual(reward(s, b, 'circuit', 82, false), { record: true, value: 7500 })
  assert.deepEqual(a.best, { drag: 11.5, circuit: 73 })
  assert.deepEqual(b.best, { circuit: 82 })
  assert.equal(s.earned, 1450 + 3300 + 3300 + 12000 + 7500)
  assert.equal(s.balance, start + s.earned)
  assert.equal(s.starts, 5)
  assert.equal(s.wins, 3)
})
