import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  begin,
  byId,
  choices,
  progress,
  restoreAcademy,
  stepCase,
  subjects,
  tickets
} from '../src/lessons.js'
const answer = (data, index) =>
  stepCase(
    data,
    'answer',
    choices(data.run).findIndex(choice => choice.index === index)
  )
const restore = data => restoreAcademy(JSON.parse(JSON.stringify(data)))
function solve(data, miss = false) {
  stepCase(data, 'check', 1)
  stepCase(data, 'check', 0)
  if (miss) {
    answer(data, 2)
    stepCase(data, 'retry')
  }
  answer(data, 0)
  stepCase(data, 'next')
  answer(data, 0)
  return stepCase(data, 'next')
}

test('Each A-series subject has three distinct cases with feedback and supported 3D views', () => {
  const keys = new Set([
    'engine',
    'gearbox',
    'brakes',
    'cooling',
    'suspension',
    'tires',
    'driveline',
    'intake',
    'wiring',
    'exhaust',
    'boost',
    'laptop'
  ])
  assert.deepEqual(
    subjects.map(s => s.id),
    Array.from({ length: 9 }, (_, i) => 'A' + (i + 1))
  )
  assert.equal(byId.size, 27)
  assert.equal(new Set(tickets.map(t => t.title)).size, 27)
  for (const subject of subjects) {
    assert.equal(subject.cases.length, 3)
    for (const item of subject.cases) {
      assert.equal(item.subject, subject.id)
      assert.ok(keys.has(item.mechanism))
      assert.ok(item.verifyNote?.length > 40)
      assert.equal(item.checks.length, 2)
      assert.equal(item.diagnoses.length, 3)
      assert.equal(new Set(item.verification).size, 2)
      for (const [name, text] of [...item.checks, ...item.diagnoses]) {
        assert.ok(name && text.length > 20)
      }
    }
  }
})
test('The report gate, every answer permutation, and both retry paths survive saves', () => {
  for (let seed = 0; seed < 6; seed++) {
    let data = restoreAcademy()
    begin(data, 'A1-1')
    data.run.seed = seed
    stepCase(data, 'check', 0)
    stepCase(data, 'check', 0)
    answer(data, 0)
    stepCase(data, 'next')
    assert.equal(data.run.pick, null)
    assert.equal(data.run.phase, 0)
    stepCase(data, 'check', 1)
    for (let phase = 0; phase <= 1; phase++) {
      assert.equal(data.run.phase, phase)
      assert.equal(choices(data.run).length, 3 - phase)
      answer(data, 1)
      answer(data, 0)
      stepCase(data, 'next')
      data = restore(data)
      assert.equal(data.run.pick, 1)
      assert.ok(data.run.miss)
      assert.equal(progress(data).xp, 0)
      stepCase(data, 'retry')
      answer(data, 0)
      data = restore(data)
      assert.equal(data.run.pick, 0)
      stepCase(data, 'next')
    }
    assert.equal(progress(data).xp, 80)
    assert.equal(data.run, null)
  }
})
test('Clean replays improve case scores once and award one badge per completed subject', () => {
  const data = restoreAcademy()
  for (const item of tickets) {
    begin(data, item.id)
    assert.equal(solve(data, true), 'done')
  }
  assert.deepEqual(progress(data), { count: 27, xp: 2160, clean: 0, badges: 9 })
  for (const misses of [false, false, true]) {
    for (const item of tickets) {
      begin(data, item.id)
      solve(data, misses)
    }
    assert.deepEqual(progress(restore(data)), { count: 27, xp: 2700, clean: 27, badges: 9 })
  }
})
test('Challenge selects five different subjects and prioritizes unresolved cases', () => {
  let data = restoreAcademy()
  for (const subject of subjects) {
    data.scores[subject.cases[0].id] = 100
    data.scores[subject.cases[1].id] = 80
  }
  begin(data)
  assert.equal(new Set(data.run.ids.map(id => byId.get(id).subject)).size, 5)
  assert.ok(data.run.ids.every(id => id.endsWith('-3')))
  for (let i = 0; i < 5; i++) {
    assert.equal(data.run.index, i)
    assert.equal(data.run.seen, 0)
    assert.equal(data.run.pick, null)
    assert.equal(solve(data, i === 1), i === 4 ? 'done' : undefined)
    data = restore(data)
  }
  assert.equal(data.run, null)
  assert.equal(data.best, 4)
  begin(data)
  for (let i = 0; i < 5; i++) solve(data, true)
  assert.equal(data.best, 4)
})
test('Old saves and invalid records cannot invent scores or inject case content', () => {
  const clean = restoreAcademy()
  assert.deepEqual(
    restoreAcademy({ best: 27, scores: { 'A1-1': 99999, bogus: 100 }, run: { ids: ['<bad>'] } }),
    clean
  )
  assert.deepEqual(restoreAcademy(null), clean)
  assert.deepEqual(restoreAcademy({ run: { ids: Array(5).fill('A1-1') } }), clean)
  const restored = restoreAcademy({ run: { ids: ['A1-1'], seed: 99, pick: 'bad', phase: 1, seen: -2 } })
  assert.equal(restored.run.pick, null)
  assert.equal(restored.run.phase, 0)
  assert.deepEqual(
    choices(restored.run).map(c => c.index),
    [0, 1, 2]
  )
})
