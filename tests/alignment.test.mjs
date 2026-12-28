import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, invoice, commit, carById, standard } from '../src/economy.js'
import { readAlignment, neutral, setAxle, wearFor, recordWear } from '../src/alignment.js'
import { poseAt, worstPose, fitWarning, responseStats } from '../src/alignmentChecks.js'
import { specFor, cars } from '../src/catalog.js'
import { setFit, readFit } from '../src/fitment.js'
import { changeDraft, metrics, review } from '../src/workshop.js'
import { meterRows, predictions } from '../src/performance.js'

const fresh = () => {
  const state = initial(),
    u = state.fleet[0],
    b = structuredClone(u.build)
  const c = carById(u.id)
  return { state, u, b, c, checkout: () => commit(state, u, b), cost: () => invoice(state, u, b) }
}
test('Old cars start neutral with four new tires. Reject unsupported values without mutating a save.', () => {
  for (const c of cars) {
    const b = standard(c),
      s = specFor(c, b)
    assert.deepEqual(s.alignment, { front: neutral(), rear: neutral() })
    assert.deepEqual(s.wear, [0, 0, 0, 0])
    assert(worstPose(s).gap > 0, c.id)
  }
  for (const alignment of [
    { front: { toe: 2 } },
    { rear: { camber: NaN } },
    { rear: { stiffness: 0 } },
    { front: { offset: 36 } },
    { left: {} },
    [],
    { rear: { toe: 0.02 } }
  ]) {
    const { state, b, cost, checkout } = fresh(),
      before = structuredClone(state)
    b.alignment = alignment
    assert.match(cost().issues.join(), /alignment/)
    assert.equal(checkout(), false)
    assert.deepEqual(state, before)
  }
})
test('Changing rate preserves ride height. Shared spring kit is billed once and toggles cleanly.', () => {
  const { b, c, cost, u, state, checkout } = fresh()
  setAxle(b, 'rear', { stiffness: 130 })
  assert.equal(readFit(b).ride, 0)
  assert.equal(cost().total, 2055 + 275)
  setFit(b, 'ride', -20)
  setAxle(b, 'front', { stiffness: 110, camber: -1.5 })
  setAxle(b, 'rear', { stiffness: 100 })
  setFit(b, 'ride', 0)
  assert.deepEqual(b.parts, ['suspension'])
  assert.deepEqual(cost().issues, [])
  assert.equal(cost().total, 2055 + 640 + 275)
  assert(checkout())
  const balance = state.balance
  changeDraft(c, b, 'part', 'suspension')
  assert.equal(readAlignment(b).front.stiffness, 100)
  assert.equal(readAlignment(b).front.camber, -1.5)
  assert.equal(readFit(b).ride, 0)
  changeDraft(c, b, 'part', 'suspension')
  assert.equal(readFit(b).ride, -25)
  setAxle(b, 'rear', { stiffness: 150 })
  assert(checkout())
  assert.equal(state.balance, balance)
  assert.equal(u.build.fitment.ride, -25)
})
test('Axle changes use installed baseline, wear and grip signs, and actionable spring-seat and lip warnings', () => {
  const { state, u, b, c, cost } = fresh()
  const stock = specFor(c)
  setAxle(b, 'front', { camber: -2 })
  const html = meterRows(responseStats(stock), responseStats(cost().spec), false, 'alignment')
  assert.match(html, /gain" data-stat="frontGrip/)
  assert.match(html, /loss" data-stat="frontWear/)
  assert.match(html, /same" data-stat="rearWear/)
  setAxle(b, 'front', { offset: 35 })
  assert.match(fitWarning(cost().spec), /Spring seat/)
  assert.match(metrics(state, u, b), /Spring seat/)
  assert.match(review(state, u, b), /Spring seat/)
  assert.doesNotMatch(metrics(state, u, b), /Compatible setup/)
  setFit(b, 'ride', -25)
  setAxle(b, 'front', { camber: 0, offset: -15, stiffness: 75 })
  assert(poseAt(cost().spec, -100, 0).gap > 0)
  const p = worstPose(cost().spec)
  assert.equal(p.bump, 32)
  assert(p.gap < 0)
  assert.equal(p.contacts[p.closest].zone, 'Fender lip')
  setAxle(b, 'front', { stiffness: 200 })
  assert(worstPose(cost().spec).gap > 0)
  assert.equal(fitWarning(cost().spec), '')
})
test('A stale setup draft cannot erase racing wear. Each compound keeps its own history.', () => {
  const { state, u, b, cost, checkout } = fresh()
  const other = structuredClone(state.fleet[1])
  const saved = [0.48, 0.58, 0.32, 0.28]
  recordWear(u, saved)
  assert.deepEqual(cost().spec.wear, saved)
  const worn = predictions(cost().spec)
  setAxle(b, 'rear', { toe: 0.1 })
  assert(checkout())
  assert.deepEqual(wearFor(u, b), saved)
  b.parts.push('tires')
  assert.deepEqual(cost().spec.wear, [0, 0, 0, 0])
  assert(checkout())
  recordWear(u, [0.1, 0.1, 0.12, 0.12])
  b.parts = []
  assert.equal(cost().total, 0)
  assert(checkout())
  assert.deepEqual(wearFor(u, b), saved)
  b.newTires = true
  assert.equal(cost().total, 1080)
  const possible = predictions(cost().spec)
  assert(possible.braking < worn.braking && possible.grip > worn.grip)
  state.balance = 1079
  const original = structuredClone(state)
  assert(!checkout())
  assert.deepEqual(state, original)
  state.balance = 1080
  assert(checkout())
  assert.equal(state.balance, 0)
  assert(!u.build.newTires)
  assert(!u.paid.includes('replacement'))
  assert.deepEqual(u.tireWear.stock, [0, 0, 0, 0])
  assert.deepEqual(u.tireWear.tires, [0.1, 0.1, 0.12, 0.12])
  assert.deepEqual(state.fleet[1], other)
  recordWear(u, [0.2, 0.2, 0.4, 0.4])
  assert.equal(cost().total, 1080)
})
test('Reapplying purchased setup hardware is free and does not transfer to other cars', () => {
  const { state, b, cost, checkout } = fresh()
  setAxle(b, 'rear', { offset: -8, toe: 0.05 })
  setAxle(b, 'front', { offset: -5, camber: -2 })
  assert.equal(cost().total, 640 + 1280 + 275)
  assert(checkout())
  const balance = state.balance
  setAxle(b, 'front', { offset: 5, toe: -0.1 })
  assert(checkout())
  assert.equal(state.balance, balance)
  const next = state.fleet[1],
    d = structuredClone(next.build)
  d.alignment = readAlignment(b)
  assert.equal(invoice(state, next, d).total, 1920)
})
