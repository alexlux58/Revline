import test from 'node:test'
import assert from 'node:assert/strict'
import { cars } from '../src/catalog.js'
import { initial, carById, factoryCar, emptyShell, foundation, gear, reward, commit } from '../src/economy.js'
import { setFit } from '../src/fitment.js'
import { recordWear, setAxle } from '../src/alignment.js'
import { factoryFinish, fitFinish } from '../src/livery.js'
import { begin, byId, restoreAcademy, choices, stepCase } from '../src/lessons.js'
import { setup } from '../src/events.js'
import { validateSave } from '../src/saveFormat.js'

function roundTrip(state) {
  const saved = JSON.parse(JSON.stringify(state))
  assert.equal(validateSave(saved), true)
  assert.deepEqual(saved, state)
}

test('existing guest saves, all catalog cars, duplicate vehicles and unfinished shells survive intact', () => {
  const state = initial()
  roundTrip(state)
  for (const car of cars) {
    const unit = factoryCar(car)
    const shell = emptyShell(car)
    shell.draft = { ...shell.build, engine: car.engines[0].id, base: [foundation[0].id] }
    state.fleet.push(unit, shell)
  }
  state.selected = state.fleet.length - 1
  const sxt = state.fleet.find(u => u.id === 'sxt')
  sxt.draft = { ...sxt.build, engine: 'hellephant' }
  assert.equal(commit(state, sxt, sxt.draft), false)
  roundTrip(state)
})

test('paid equipment, installed parts, custom tune, wheel wear and design history round-trip', () => {
  const s = initial(),
    u = s.fleet[0],
    c = carById(u.id)
  s.balance = 100000
  const b = structuredClone(u.build)
  for (const [slot, style] of Object.entries({
    rim: 'split',
    inch: 1,
    kit: 'race',
    wide: 'rivet',
    hood: 'carbon',
    spoiler: 'gt',
    ride: -25
  }))
    setFit(b, slot, style)
  setAxle(b, 'front', { toe: 0.05, camber: -1.2, stiffness: 105, offset: 3 })
  b.tune = { power: 2, finalDrive: -5, bias: 0.59, mode: 'custom' }
  assert(commit(s, u, b))
  recordWear(u, [0, 0.102, 1, 0.35])
  u.draft = { ...b, newTires: true, fitment: { ...b.fitment, ride: -35 } }
  const look = {
    ...factoryFinish(c),
    color: '#DEFeca',
    finish: 'pearl',
    wrap: 11,
    rim: '#aabbcc',
    caliper: '#c0ffee'
  }
  assert(fitFinish(s, c, u, look))
  u.looks = [look, { color: '#121212', finish: 'gloss', accent: '#f0f0f0', wrap: 0 }]
  u.preview = 'data:image/webp;base64,UklGRg=='
  u.draftPreview = 'data:image/png;base64,iVBORw0KGgo='
  s.tools = gear.map(item => item.id)
  roundTrip(s)
})

test('garage, race settings, records and academy progress are preserved at each stage', () => {
  const s = initial()
  Object.assign(s, {
    name: "André's Shop & Co.",
    light: 'gold',
    fast: true,
    cockpit: false,
    metric: true,
    raceSettings: setup({ id: 'sf', mode: 'solo', level: 3, wet: true, trialTraffic: true })
  })
  for (const key of ['drag', 'circuit', 'la/1/3/4', 'sf/3/0/18/wet']) reward(s, s.fleet[0], key, 28.54, true)
  const a = (s.academy = restoreAcademy())
  roundTrip(s)
  begin(a)
  for (let i = 0; i < 5; i++) {
    stepCase(a, 'check', 0)
    stepCase(a, 'check', 1, byId.get(a.run.ids[a.run.index]).trace?.target)
    if (!i) {
      stepCase(
        a,
        'answer',
        choices(a.run).findIndex(c => c.index > 0)
      )
      roundTrip(s)
      stepCase(a, 'retry')
    }
    for (let step = 0; step < 2; step++) {
      stepCase(
        a,
        'answer',
        choices(a.run).findIndex(c => c.index === 0)
      )
      roundTrip(s)
      stepCase(a, 'next')
    }
  }
  assert.equal(a.best, 4)
  roundTrip(s)
})

test('reject corrupted and unsafe saves without falling back to defaults', () => {
  for (const invalid of [null, false, 4, 'text', [], {}, { ...initial(), fleet: [] }])
    assert.equal(validateSave(invalid), false)
  const s = initial()
  const u = s.fleet[0]
  const look = factoryFinish(carById(u.id))
  const academy = restoreAcademy()
  begin(academy)
  const poison = JSON.parse('{"__proto__":{"polluted":true}}')
  const badState = patch => assert.equal(validateSave({ ...s, ...patch }), false, JSON.stringify(patch))
  const badUnit = patch => badState({ fleet: [{ ...u, ...patch }] })
  const badBuild = patch => badUnit({ draft: { ...u.build, ...patch } })
  for (const bad of [
    poison,
    { selected: -1 },
    { selected: 4 },
    { balance: -1 },
    { earned: Infinity },
    { starts: NaN },
    { wins: '12' },
    { light: 'constructor' },
    { name: '<script>' },
    { tools: ['fake'] },
    { fast: 'true' },
    { raceSettings: { id: 'https://example.org' } },
    { raceSettings: { level: 4 } },
    { academy: { ...academy, scores: { 'A1-1': 101 } } },
    { academy: { ...academy, run: { ...academy.run, ids: ['<img>'] } } }
  ])
    badState(bad)
  for (const bad of [
    { id: 'constructor' },
    { paid: ['<tag>'] },
    { best: poison },
    { best: { drag: Infinity } },
    { looks: [{ ...look, accent: 'url(https://example.org)' }] },
    { tireWear: { stock: [0, 0, 1, 2] } },
    { preview: 'https://example.org/image.webp' },
    { preview: 'data:image/svg+xml;base64,PHN2Zy8+' },
    { draftPreview: 'data:image/webp;base64,AA==" onerror="alert(1)' }
  ])
    badUnit(bad)
  for (const bad of [
    { engine: '<svg>' },
    { gearbox: null },
    { base: ['unknown'] },
    { parts: ['bogus'] },
    { tune: { ...u.build.tune, bias: 0.91 } },
    { fitment: { rim: 'constructor' } },
    { fitment: poison },
    { alignment: { front: { toe: 0.021 } } },
    { alignment: { rear: { offset: Infinity } } },
    { livery: { ...look, wrap: -1 } },
    { livery: { ...look, finish: '__proto__' } },
    { livery: { ...look, rim: '" onload="' } }
  ])
    badBuild(bad)
  assert.equal({}.polluted, undefined)
})

test('Earlier saves load unchanged alongside extended-route settings and records', () => {
  const s = initial()
  s.raceSettings = { id: 'la', mode: 'solo', level: 1 }
  roundTrip(s)
  assert.equal(setup(s.raceSettings).extended, false)
  s.raceSettings = setup({ id: 'sf', extended: true, wet: true })
  for (const key of ['drag', 'drag/1/1/0/long', 'sf/1/3/4/wet', 'sf/1/3/4/long/wet', 'circuit/1/0/0/long'])
    reward(s, s.fleet[0], key, 38.02, true)
  roundTrip(s)
  s.raceSettings.extended = 'true'
  assert.equal(validateSave(s), false)
  s.raceSettings.extended = true
  s.fleet[0].best['la/1/0/0/long/long'] = 40.5
  assert.equal(validateSave(s), false)
})
