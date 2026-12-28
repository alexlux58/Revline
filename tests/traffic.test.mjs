import test from 'node:test'
import assert from 'node:assert/strict'
import { createVehicle, stepVehicle } from '../src/physics.js'
import { cars, specFor } from '../src/catalog.js'
import { cities, cityPath } from '../src/cities.js'
import { createField, parTime } from '../src/traffic.js'

const dt = 1 / 120
const spec = specFor(cars.find(c => c.id === 'gtr'))
const track = cityPath('la')
const counts = [0, 4, 10, 18]

test('Solo mode can be completely empty or have passive traffic only', () => {
  const player = createVehicle(spec)
  const before = structuredClone(player)
  const solo = createField(track, spec, { rivals: 0, traffic: 0, level: 3 })
  assert.equal(solo.step(player, 0, dt, dt), null)
  assert.deepEqual(solo.cars, [])
  assert.deepEqual(player, before)
  const active = createField(track, spec, { rivals: 0, traffic: 4, level: 1 })
  assert.deepEqual(active.racers, [])
  const first = active.cars[0]
  const { progress, speed, offset } = first
  let braking = false
  for (let i = 1; i <= 80 / dt; i++) {
    active.step(player, 0, i * dt, dt)
    if (first.braking && first.speed < speed) braking = true
    assert.equal(first.offset, offset)
  }
  assert.ok(first.progress > progress + 250)
  assert.ok(braking, 'The lead commuter should slow down in the bend')
  assert.ok(active.cars.every(c => c.kind === 'civilian' && c.finished === null && !c.hidden))
})

test('One, two and three opponent grids leave the player launch corridor clear', () => {
  for (const rivals of [1, 2, 3]) {
    const group = createField(track, spec, { rivals, traffic: 4, level: 1 })
    assert.equal(group.racers.length, rivals)
    assert.equal(group.cars.length, 4 + rivals)
    assert.ok(group.racers.every(r => r.kind === 'rival' && r.speed === 0 && Math.abs(r.offset) > 3))
    assert.ok(group.cars.filter(a => a.kind === 'civilian').every(a => a.progress > 50 && a.speed > 0))
    const p = createVehicle(spec)
    for (let n = 1; n < 4 / dt; n++) {
      stepVehicle(p, { throttle: 1, mode: 'auto' }, dt)
      assert.equal(group.step(p, p.z, n * dt, dt), null)
    }
  }
})

test('All city fields finish, avoid overlap and race faster at higher levels', () => {
  for (const { id } of cities) {
    const route = cityPath(id)
    let previous = Infinity,
      prevPar = Infinity
    for (let level = 0; level < counts.length; level++) {
      const traffic = counts[level],
        par = parTime(route, spec, level, traffic)
      const group = createField(route, spec, { rivals: 3, traffic, level })
      const parked = createVehicle(spec)
      assert.equal(group.cars.length, 3 + traffic)
      assert.ok(par < prevPar, id + ' par level ' + level)
      prevPar = par
      let laneChanges = false
      for (let i = 1; i <= Math.ceil((par + 35) / dt) && group.racers.some(r => r.finished === null); i++) {
        group.step(parked, 0, i * dt, dt)
        if (i % 20 !== 0) continue
        for (let a = 0; a < group.cars.length; a++) {
          const car = group.cars[a]
          if (car.hidden) continue
          assert.ok(Math.abs(car.offset) < route.width / 2 - 1)
          if (car.kind === 'rival' && car.progress > 125 && Math.abs(car.side) > 1) laneChanges = true
          for (let b = 0; b < a; b++) {
            const other = group.cars[b]
            if (other.hidden || Math.abs(other.offset - car.offset) > 2) continue
            const delta = other.progress - car.progress
            const gap = Math.abs(delta - route.length * Math.round(delta / route.length))
            assert.ok(gap >= 4.8, id + ' overlap: ' + other.id + ' and ' + car.id)
          }
        }
      }
      assert.ok(
        group.racers.every(c => c.finished !== null && c.progress >= route.length),
        id + ' missing finish at level ' + level
      )
      const fastest = Math.min(...group.racers.map(c => c.finished))
      assert.ok(fastest < previous, id + ' field level ' + level)
      previous = fastest
      assert.ok(group.cars.filter(c => c.kind === 'civilian').every(c => c.finished === null))
      if (level === 3) assert.ok(laneChanges, id + ' should have overtaking attempts')
    }
  }
})

test('A rear contact across the lap seam slows the player once and a clear lane remains open', () => {
  const p = createVehicle(spec)
  const group = createField(track, spec, { traffic: 1 })
  const other = group.cars[0]
  other.progress = track.length + 1
  Object.assign(p, track.at(-3.5, other.offset), { speed: 28 })
  const before = { x: p.x, z: p.z }
  const event = group.step(p, -3.5, 1, dt)
  assert.equal(event.kind, 'civilian')
  assert.ok(event.impact > 10)
  assert.ok(p.speed >= 0 && p.speed < other.speed)
  assert.equal(p.x, before.x)
  assert.equal(p.z, before.z)
  assert.equal(group.step(p, -3.5, 1 + dt, dt), null)
  Object.assign(p, track.at(-3.5, -5), { speed: 28 })
  assert.equal(group.step(p, -3.5, 2, dt), null)
  assert.equal(p.speed, 28)
})

test('A side swipe deflects the approaching player away from the other lane', () => {
  const p = createVehicle(spec)
  const group = createField(track, spec, { rivals: 1 })
  const r = group.racers[0]
  Object.assign(p, track.at(r.progress, r.offset + 1.85), { lateral: -3, speed: 10 })
  const e = group.step(p, r.progress, dt, dt)
  assert.equal(e.kind, 'rival')
  assert.ok(p.lateral > 0)
  assert.ok(p.speed < 10)
  assert.ok(Number.isFinite(p.yawRate))
})

test('A simulated wheel driver can complete a full city lap in heavy traffic', () => {
  const p = createVehicle(spec)
  const field = createField(track, spec, { rivals: 3, traffic: 18, level: 3 })
  let progress = 0,
    previous = 0
  for (let i = 1; i < 160 / dt && progress < track.length; i++) {
    const ahead = track.at(progress + 9 + 0.45 * p.speed)
    const error = Math.sin(Math.atan2(ahead.x - p.x, ahead.z - p.z) - p.yaw)
    stepVehicle(
      p,
      {
        mode: 'auto',
        wheel: true,
        steer: error * (0.73 + 0.001 * p.speed ** 2),
        throttle: (17 - p.speed) * 0.65,
        brake: (p.speed - 17) * 0.7
      },
      dt
    )
    const { distance, offset } = track.nearest(p.x, p.z)
    const delta = distance - previous
    progress += delta - Math.round(delta / track.length) * track.length
    previous = distance
    field.step(p, progress, i * dt, dt)
    assert.ok(Math.abs(offset) < track.width / 2)
  }
  assert.ok(progress >= track.length)
  assert.ok(field.racers.every(r => r.finished !== null && r.hidden))
})
