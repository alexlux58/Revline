import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cars } from '../src/catalog.js'
import { carById, commit, emptyShell, factoryCar, foundation, initial, invoice } from '../src/economy.js'
import { resolve, suggestions } from '../src/requirements.js'
import { changeDraft, metrics } from '../src/workshop.js'

function project(id, shell = false) {
  const unit = (shell ? emptyShell : factoryCar)(carById(id))
  const state = { ...initial(), fleet: [unit] }
  const draft = structuredClone(unit.build)
  const bill = () => invoice(state, unit, draft)
  const view = () => metrics(state, unit, draft)
  const click = key => resolve(state, unit, draft, key)
  return { state, unit, draft, bill, view, click }
}

test('Shell shortcuts select the intended powertrain and complete the chassis without buying anything', () => {
  const { state, unit, draft, bill, view, click } = project('m3', true)
  const before = structuredClone(state)
  assert.match(view(), /data-do="resolve:engine-s58c"/)
  assert.equal(click('engine-s58c'), 1)
  assert.match(view(), /data-do="resolve:gearbox-m8hp"/)
  assert.doesNotMatch(view(), /data-do="resolve:gearbox-ls58"/)
  assert.equal(click('gearbox-m8hp'), 1)
  assert.equal(commit(state, unit, draft), false)
  assert.equal(click('base-'), 1)
  assert.deepEqual(
    draft.base,
    foundation.map(p => p.id)
  )
  assert.equal(draft.engine, 's58c')
  assert.equal(draft.gearbox, 'm8hp')
  assert.deepEqual(bill().issues, [])
  assert.equal(bill().total, 31970)
  assert.deepEqual(state, before)
  assert.ok(commit(state, unit, draft))
  assert.equal(state.balance, before.balance - 31970)
  assert.equal(unit.build.base, undefined)
  assert.deepEqual(state.tools.sort(), ['crane', 'jack'])
  assert.equal(invoice(state, unit, unit.build).total, 0)
})

test('The M3 Competition gearbox shortcut quotes only the unpaid delta and never bypasses checkout', () => {
  const { state, unit, draft, bill, view, click } = project('m3')
  changeDraft(carById(unit.id), draft, 'pick', 's58c', 'Engine')
  assert.equal(bill().total, 15500 + 380)
  assert.match(view(), /data-do="resolve:gearbox-m8hp">.*M Steptronic.*\+\$5,800 /)
  assert.equal(commit(state, unit, draft), false)
  assert.equal(click('gearbox-m8hp'), 1)
  assert.equal(bill().total, 15500 + 380 + 5800)
  assert.doesNotMatch(view(), /data-do="resolve:/)
  const resolved = structuredClone(draft)
  for (const key of ['gearbox-m8hp', 'gearbox-ls58', 'engine-s58', 'fit-nos100', 'all', 'base-']) {
    assert.equal(click(key), 0, key)
  }
  assert.deepEqual(draft, resolved)
  state.balance = bill().total - 1
  const before = structuredClone(state)
  assert.equal(commit(state, unit, draft), false)
  assert.deepEqual(state, before)
  state.balance++
  assert.ok(commit(state, unit, draft))
  assert.equal(state.balance, 0)
  assert.deepEqual(state.tools, ['crane'])
})

test('Blocked SXT packages can revert to the owned V6, including a full credit for the unneeded hoist', () => {
  for (const [engine, delta] of [
    ['hemi57', '−$6,930'],
    ['hellephant', '−$30,375']
  ]) {
    const { state, unit, draft, bill, view, click } = project('sxt')
    draft.engine = engine
    const before = structuredClone(state)
    const html = view()
    assert.match(html, /data-do="resolve:engine-pentastar"/)
    assert.ok(html.includes(delta), engine)
    assert.equal(commit(state, unit, draft), false)
    assert.equal(click('fit-driveline'), 0)
    assert.equal(click('engine-pentastar'), 1)
    assert.deepEqual(bill().issues, [])
    assert.equal(bill().total, 0)
    assert.deepEqual(draft, unit.build)
    assert.deepEqual(state, before)
  }
})

test('An R/T 392 bundle includes the jack once and expires as soon as only one requirement remains', () => {
  const { state, unit, draft, bill, view, click } = project('rt')
  draft.engine = 'hemi64'
  const html = view()
  assert.match(html, /data-do="resolve:all">.*\+\$3,024 /)
  const oneByOne = structuredClone(draft)
  assert.equal(resolve(state, unit, oneByOne, 'fit-brakes'), 1)
  assert.equal(resolve(state, unit, oneByOne, 'all'), 0)
  assert.deepEqual(oneByOne.parts, ['brakes'])
  assert.equal(resolve(state, unit, oneByOne, 'fit-cooling'), 1)
  assert.equal(click('all'), 2)
  assert.deepEqual(bill().issues, [])
  assert.equal(bill().total, 10060 + 380 + 729 + 2020 + 275)
  assert.equal(bill().total, invoice(state, unit, oneByOne).total)
  assert.equal(click('all'), 0)
  state.tools.push('jack')
  assert.equal(bill().total, 10060 + 380 + 729 + 2020)
})

test('A smaller kit replaces the high-flow kit in the same slot and surfaces its own requirements', () => {
  const { state, unit, draft, bill, view, click } = project('gti')
  const before = structuredClone(state)
  draft.parts = ['nos100']
  assert.match(view(), /data-do="resolve:fit-nos50">.*−\$400 /)
  assert.equal(click('fit-nos50'), 1)
  assert.deepEqual(draft.parts, ['nos50'])
  assert.equal(click('remove-nos100'), 0)
  assert.equal(click('all'), 2)
  assert.deepEqual(bill().issues, [])
  assert.equal(bill().spec.nitrous.shot, 50)
  assert.ok(bill().spec.peakLoad <= bill().spec.maxTorque)
  assert.deepEqual(state, before)
})

test('Correcting the tire load rating preserves unrelated choices and clears the previous tire service', () => {
  for (const action of ['fit-tires', 'remove-track']) {
    const { unit, draft, bill, click } = project('crv')
    unit.tireWear = { stock: [0.2, 0.3, 0.2, 0.3], track: [0.1, 0.1, 0.1, 0.1] }
    draft.newTires = true
    draft.parts = ['track', 'nos50', 'brakes']
    assert.equal(click(action), 1)
    assert.equal(draft.newTires, undefined)
    assert.equal(click('remove-nos50'), 1)
    assert.deepEqual(draft.parts, action === 'fit-tires' ? ['brakes', 'tires'] : ['brakes'])
    assert.deepEqual(bill().issues, [])
    assert.ok(bill().items.every(item => !item.service))
    assert.deepEqual(unit.tireWear.stock, [0.2, 0.3, 0.2, 0.3])
  }
})

test('Every catalog engine and gearbox pairing offers a working action for each compatibility warning', () => {
  const state = initial()
  for (const c of cars)
    for (const e of c.engines)
      for (const g of c.gearboxes) {
        const unit = factoryCar(c)
        for (const parts of [[], ['boost'], ['nos50'], ['nos100', 'track']]) {
          const draft = { ...structuredClone(unit.build), engine: e.id, gearbox: g.id, parts }
          const label = [c.id, e.id, g.id, ...parts].join(' / ')
          const original = structuredClone(draft)
          const quote = invoice(state, unit, draft)
          const html = suggestions(state, unit, draft, quote)
          assert.deepEqual(draft, original, label)
          if (!quote.issues.length) {
            assert.equal(html, '', label)
            continue
          }
          const rows = html.match(/<div class="need">.*?<\/div>/g) || []
          assert.equal(rows.length, quote.issues.length, label)
          for (const row of rows) {
            const commands = [...row.matchAll(/data-do="resolve:([^"]+)"/g)]
            assert.ok(commands.length, label + ' ' + row)
            for (const [, key] of commands) {
              const next = structuredClone(draft)
              assert.ok(resolve(state, unit, next, key) > 0, label + ' ' + key)
              assert.notDeepEqual(next, draft, label + ' ' + key)
            }
          }
        }
      }
})

test('Restoring the Whipple calibration removes custom software costs without silently discarding hardware', () => {
  const { state, draft, bill, view, click } = project('mustang')
  const before = structuredClone(state)
  draft.engine = 'whipple'
  draft.tune = { ...draft.tune, power: 10, mode: 'custom' }
  draft.parts = ['boost', 'intake']
  assert.match(view(), /data-do="resolve:stock-">.*−\$1,249 /)
  assert.equal(click('stock-'), 1)
  assert.deepEqual(draft.parts, ['boost', 'intake'])
  assert.equal(draft.tune.mode, 'stock')
  assert.equal(draft.tune.power, 0)
  assert.equal(click('remove-boost'), 1)
  assert.equal(click('remove-intake'), 1)
  assert.equal(click('all'), 3)
  assert.deepEqual(bill().issues, [])
  assert.deepEqual(
    bill().tools.map(tool => tool.id),
    ['crane', 'jack']
  )
  assert.deepEqual(state, before)
})
