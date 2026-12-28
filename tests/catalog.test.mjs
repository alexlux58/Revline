import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, parts, specFor } from '../src/catalog.js'
import { createVehicle, stepVehicle, torqueAt } from '../src/physics.js'

const car = id => cars.find(c => c.id === id)
const spec = (id, build) => specFor(car(id), build)
const uniqueIds = items => assert.equal(new Set(items.map(x => x.id)).size, items.length)

test('Catalog has distinct, priced products and positive, descending gear ratios', () => {
  uniqueIds(cars)
  uniqueIds(parts)
  assert.ok(cars.length >= 21)
  for (const c of cars) {
    uniqueIds(c.engines)
    uniqueIds(c.gearboxes)
    for (const x of [c, ...c.engines, ...c.gearboxes, ...parts]) {
      assert.ok(x.price > 0 && Number.isInteger(x.price), x.id)
    }
    for (const box of c.gearboxes) {
      assert.equal(typeof box.manual, 'boolean')
      if (box.manual) assert.ok(box.ratios.length <= 6, 'The H-pattern has six forward gates.')
      box.ratios.forEach((n, i) => assert.ok(n > 0 && (!i || box.ratios[i - 1] > n), box.id))
    }
  }
})

test('Every stock vehicle matches its rating peaks and drives through a quarter mile', () => {
  for (const c of cars) {
    const s = specFor(c)
    assert.deepEqual(s.issues, [], c.id)
    assert.equal(s.id, c.id)
    assert.ok(s.peakTorqueRpm < s.peakPowerRpm && s.peakPowerRpm <= s.redline, c.id)
    const atPeak = (torqueAt(s, s.peakPowerRpm) * s.peakPowerRpm * Math.PI) / (30 * 745.7)
    assert.ok(Math.abs(atPeak - s.hp) < 0.01, c.id)
    assert.equal(torqueAt(s, s.peakTorqueRpm), s.torque)
    const v = createVehicle(s)
    for (let i = 0; i < 20 * 120 && v.z < 402.336; i++) stepVehicle(v, { throttle: 1 }, 1 / 120)
    assert.ok(v.z >= 402.336 && Number.isFinite(v.rpm) && v.gear >= 3, c.id)
  }
})

test('Every offered engine and gearbox has a valid build, except explicit education-only entries', () => {
  for (const c of cars) {
    const usableBoxes = new Set()
    for (const engine of c.engines) {
      const working = c.gearboxes.filter(
        gearbox =>
          !specFor(c, {
            engine: engine.id,
            gearbox: gearbox.id,
            parts: engine.requires
          }).issues.length
      )
      assert.equal(working.length > 0, !engine.blocked, c.id + ' ' + engine.id)
      working.forEach(g => usableBoxes.add(g.id))
    }
    assert.equal(usableBoxes.size, c.gearboxes.length, c.id)
  }
})

test('HEMI blocks explain the SXT conversion gap, while R/T can use a supported 392 package', () => {
  for (const engine of ['hemi57', 'hellephant']) {
    const attempt = spec('sxt', { engine, parts: ['brakes', 'cooling', 'driveline'] })
    assert.match(attempt.issues.join(' '), /mounts|fabrication/)
  }
  const swap = { engine: 'hemi64', gearbox: '8hp70' }
  assert.equal(spec('rt', swap).issues.length, 2)
  const built = spec('rt', { ...swap, parts: ['cooling', 'brakes'] })
  assert.deepEqual(built.issues, [])
  assert.equal(built.hp, 485)
  assert.equal(built.finalDrive, 3.09)
  assert.equal(spec('rt', { gearbox: '8hp70' }).hp, 372)
  assert.equal(spec('rt').hp, 375)
})

test('BMW and Toyota powertrain pairings enforce transmission-specific requirements', () => {
  assert.match(spec('m3', { engine: 's58c' }).issues.join(' '), /Steptronic/)
  const m3 = spec('m3', { engine: 's58c', gearbox: 'm8hp' })
  assert.deepEqual(m3.issues, [])
  assert.equal(m3.hp, 503)
  assert.equal(m3.manual, false)
  assert.equal(m3.mass, 1765)
  assert.equal(spec('supra').finalDrive, 3.46)
  assert.match(spec('supra', { engine: 'b48' }).issues.join(' '), /8AT/)
  const supra = spec('supra', { engine: 'b48', gearbox: 'supra8' })
  assert.equal(supra.hp, 255)
  assert.equal(supra.finalDrive, 3.15)
  assert.equal(supra.mass, 1443)
  assert.deepEqual(supra.issues, [])
})

test('Power and handling upgrades affect independent parameters without mutating stock data', () => {
  const initial = spec('scat')
  const tune = { power: 10, finalDrive: -10, bias: 0.62 }
  const draft = { parts: ['intake', 'exhaust', 'cooling', 'track', 'suspension', 'brakes'], tune }
  assert.match(spec('scat', draft).issues.join(' '), /N·m/)
  const built = spec('scat', { ...draft, parts: [...draft.parts, 'driveline'] })
  assert.deepEqual(built.issues, [])
  assert.equal(built.hp, Math.round(initial.hp * 1.125))
  assert.ok(built.grip > initial.grip && built.heightCG < initial.heightCG && built.brake > 1)
  assert.ok(built.maxTorque >= built.torque)
  assert.equal(built.brakeBias, 0.62)
  assert.equal(built.finalDrive, initial.finalDrive * 0.9)
  assert.deepEqual(spec('scat'), initial)
})

test('Invalid upgrade combinations report actionable errors', () => {
  assert.match(spec('camaro', { parts: ['boost'] }).issues.join(' '), /turbo/)
  assert.equal(spec('gtr', { parts: ['boost'] }).issues.length, 2)
  assert.deepEqual(spec('gtr', { parts: ['boost', 'cooling', 'driveline'] }).issues, [])
  assert.match(spec('trx', { parts: ['track'] }).issues.join(' '), /load rating/)
  assert.match(spec('gtr', { parts: ['tires', 'track'] }).issues.join(' '), /one/)
  assert.match(
    spec('mustang', { engine: 'whipple', parts: ['driveline', 'cooling', 'brakes', 'boost'] }).issues.join(
      ' '
    ),
    /Whipple/
  )
  const broken = spec('sxt', {
    engine: 'vr38',
    gearbox: 'gr6',
    parts: ['bad'],
    tune: { finalDrive: Infinity }
  })
  assert.equal(broken.issues.length, 4)
  assert.ok(Number.isFinite(broken.finalDrive))
})
