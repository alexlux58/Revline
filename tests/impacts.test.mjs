import test from 'node:test'
import assert from 'node:assert/strict'
import { specFor } from '../src/catalog.js'
import { carById } from '../src/economy.js'
import { createHeat, STEP } from '../src/heat.js'
import { setup, racePlan } from '../src/events.js'
import { createVehicle } from '../src/physics.js'
import { collide, strikeWall } from '../src/impacts.js'
import { createField } from '../src/traffic.js'

const spec = specFor(carById('gtr'))
const plan = racePlan(setup({ id: 'la', mode: 'solo' }), spec)
function setupHeat() {
  const race = createHeat(spec, plan, false)
  for (let i = 0; i < 360; i++) race.tick({ mode: 'auto' })
  return race
}
function strike(x, yaw, speed) {
  const race = setupHeat(),
    p = race.player
  Object.assign(p, { x, z: 5, yaw, speed })
  race.progress = 5
  race.location = plan.track.nearest(p.x, p.z)
  race.tick({ mode: 'auto' })
  return race
}

test('A square wall strike stops the car at the wall with a small rebound and no reset', () => {
  const race = strike(9.3, Math.PI / 2, 30),
    p = race.player
  assert.equal(race.contacts, 1)
  assert.equal(race.penalty, 0)
  assert.equal(p.impact.kind, 'barrier')
  assert.equal(p.impact.side, 0)
  assert.equal(p.impact.end, 1)
  assert.ok(p.speed < 0 && p.speed > -3)
  assert.ok(Math.abs(p.yawRate) < 1e-6)
  assert.ok(p.x > 9 && p.x + 2.355 < 11.71)
  assert.ok(p.damage > 0.95 && p.damage <= 1)
  assert.ok(Math.abs(race.progress - 5) < 0.01)
  for (let i = 0; i < 240; i++) race.tick({ mode: 'auto' })
  assert.equal(race.contacts, 1)
})

test('Damage grows with the strike, affects acceleration and lasts until the next heat', () => {
  const minor = strike(9.35, Math.PI / 2, 3),
    major = strike(9.3, Math.PI / 2, 30),
    fresh = setupHeat()
  assert.ok(minor.player.damage > 0 && minor.player.damage < 0.06)
  assert.ok(minor.player.impact.severity < major.player.impact.severity)
  const severity = major.player.damage
  for (const race of [minor, major, fresh]) {
    race.recover()
    for (let i = 0; i < 300; i++) race.tick({ mode: 'auto', throttle: 1 })
  }
  assert.equal(major.player.damage, severity)
  assert.equal(major.player.impact.serial, 1)
  assert.equal(fresh.player.damage, 0)
  assert.ok(major.player.speed < minor.player.speed * 0.85)
  assert.ok(fresh.player.speed > minor.player.speed)
})

test('Mirrored glancing impacts turn opposite ways and leave room for the corners', () => {
  for (const s of [-1, 1]) {
    const race = strike(10.2 * s, 0.34 * s, 35),
      p = race.player
    assert.equal(p.impact.side, s)
    assert.equal(p.impact.end, 1)
    assert.ok(s * p.yawRate < -0.5 && p.speed > 25)
    for (let i = 0; i < 240; i++) {
      race.tick({ mode: 'auto' })
      const edge = Math.abs(p.x) + Math.abs(Math.cos(p.yaw)) * 0.95 + Math.abs(Math.sin(p.yaw)) * 2.355
      assert.ok(edge <= 11.711)
      assert.ok(Number.isFinite(p.speed) && Math.abs(p.yawRate) < 6)
    }
    assert.equal(race.penalty, 0)
  }
})

test('Centre and offset collisions transfer momentum, dissipate energy and separate both bodies', () => {
  for (const x of [0, 0.91]) {
    const a = createVehicle(spec),
      b = createVehicle(spec)
    Object.assign(a, { speed: 31, x })
    Object.assign(b, { speed: 7, z: 4.63, kind: 'rival' })
    assert.equal(collide(a, b, 1), true)
    assert.equal(a.impact.kind, 'rival')
    assert.equal(b.impact.kind, 'player')
    assert.equal(a.impact.end, 1)
    assert.equal(b.impact.end, -1)
    assert.ok(a.speed < 31 && b.speed > 7)
    assert.ok(Math.abs(a.speed + b.speed - 38) < 1e-6)
    assert.ok(Math.abs(a.lateral + b.lateral) < 1e-6)
    assert.ok(a.damage > 0 && b.damage > 0)
    const energy = v => v.speed ** 2 + v.lateral ** 2 + ((4.71 ** 2 + 1.9 ** 2) / 12) * v.yawRate ** 2
    assert.ok(energy(a) + energy(b) < 31 ** 2 + 7 ** 2)
    assert.equal(collide(a, b, 1 + STEP), false)
    if (x) assert.ok(Math.abs(a.yawRate) > 0.1 && Math.abs(b.yawRate) > 0.1)
    else assert.ok(Math.abs(a.yawRate) < 1e-6)
  }
})

test('A rear impact drives a civilian forward, then the driver brakes and resumes normal driving', () => {
  const field = createField(plan.track, spec, { traffic: 1 })
  const car = field.cars[0],
    p = createVehicle(spec),
    before = car.speed
  Object.assign(p, plan.track.at(car.progress - 4.35, car.offset), { speed: 36 })
  const hit = field.step(p, car.progress - 4.35, 1, STEP)
  assert.equal(hit.kind, 'civilian')
  assert.ok(car.forward > before + 10)
  assert.ok(car.damage > 0 && car.skid > 0 && car.braking)
  assert.ok(car.z - p.z >= 4.69)
  assert.equal(car.impact.end, -1)
  const struck = car.speed
  for (let i = 1; i < 3 / STEP; i++) field.step(p, p.z, 1 + i * STEP, STEP)
  assert.ok(car.speed < struck && car.speed > 0)
  assert.equal(car.skid, 0)
  assert.equal(car.impact.serial, 1)
})

test('A sideways truck cannot pass through the wall on a tight bend', () => {
  const track = plan.track
  const d = track.pieces.find(p => p.r).start + 25
  const p = createVehicle(specFor(carById('trx')))
  Object.assign(p, track.at(d, -9.4), { speed: 55 })
  p.yaw -= Math.PI / 2
  assert.equal(strikeWall(p, track, track.nearest(p.x, p.z), 0.2), true)
  for (const x of [-1.1, 1.1])
    for (const z of [-2.95, 2.95]) {
      const corner = track.nearest(
        p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw),
        p.z - x * Math.sin(p.yaw) + z * Math.cos(p.yaw)
      )
      assert.ok(Math.abs(corner.offset) < 11.711)
    }
  assert.ok(p.impact.impact > 50)
})

test('A four-car pileup transfers a shove through the queue and separates every bumper', () => {
  const field = createField(plan.track, spec, { traffic: 3 })
  const p = createVehicle(spec)
  for (const [i, car] of field.cars.entries()) {
    Object.assign(car, { offset: 1, goal: 1, progress: 10 + i * 4.691, speed: 0, forward: 0 })
  }
  Object.assign(p, { speed: 44, z: 5.57, x: 1 })
  field.step(p, p.z, 10, STEP)
  for (const [i, car] of field.cars.entries()) {
    const previous = i ? field.cars[i - 1] : p
    assert.ok(car.z - previous.z >= (i ? 4.68 : 4.695))
    assert.ok(car.forward > 0 && car.forward < 44)
    assert.ok(car.damage > 0 && car.damage <= 1)
    assert.equal(car.impact.kind, i ? 'civilian' : 'player')
  }
})

test('A civilian squeezed against a barrier leaves room for both vehicles', () => {
  const field = createField(plan.track, spec, { traffic: 1 })
  const p = createVehicle(spec),
    c = field.cars[0]
  Object.assign(c, { offset: 10.78, goal: 10.78, progress: 10, speed: 0, forward: 0 })
  Object.assign(p, { lateral: 7, x: 9.2, z: 10 })
  field.step(p, p.z, 10, STEP)
  assert.ok(c.x + 0.92 <= 11.71)
  assert.ok(c.x - p.x >= 1.87)
  assert.ok(p.lateral < 1)
})
