import test from 'node:test'
import assert from 'node:assert/strict'
import { cities, cityPath } from '../src/cities.js'
import { cars, specFor } from '../src/catalog.js'
import { createVehicle, stepVehicle } from '../src/physics.js'

// Full fleet on the originals, one reference car on each new detour.
const reference = cars.find(car => car.id === 'gtr')
const routes = cities.flatMap(({ id }) => [
  { path: cityPath(id), fleet: cars },
  { path: cityPath(id, true), fleet: [reference] }
])

test('The 13 city courses have distinct plans and road labels', () => {
  const ids = [
    'la',
    'santamonica',
    'santabarbara',
    'sf',
    'sandiego',
    'calabasas',
    'malibu',
    'orlando',
    'miami',
    'houston',
    'austin',
    'nyc',
    'boston'
  ]
  assert.deepEqual(cities.map(c => c.id).sort(), ids.sort())
  const layouts = new Set()
  for (const city of cities) {
    const path = cityPath(city.id)
    const turns = path.pieces.filter(p => p.r)
    layouts.add(turns.map(p => Math.round(((p.limit - p.start) * 100) / p.r)).join())
    assert.ok(path.length > 1300 && path.length < 3000)
    assert.ok(city.roads.length >= 4)
    assert.ok(path.pieces.every(p => city.roads.includes(p.road)))
    assert.ok(path.pieces[0].limit >= 100)
    assert.ok(path.pieces.at(-1).limit - path.pieces.at(-1).start > 70)
    assert.ok(turns.every(p => Math.abs(p.r) > 40))
    assert.ok(Math.abs(turns.reduce((angle, p) => angle + (p.limit - p.start) / p.r, 0) - 2 * Math.PI) < 1e-7)
  }
  assert.equal(layouts.size, cities.length)
  assert.throws(() => cityPath('invalid'), RangeError)
})

test('Long routes retain the original grid and add unique streets and turns to a single lap', () => {
  const layouts = new Set()
  for (const city of cities) {
    const short = cityPath(city.id)
    const long = cityPath(city.id, true)
    assert.equal(short.city, city)
    assert.equal(long.city.id, city.id)
    assert.deepEqual(long.at(100), short.at(100))
    assert.ok(long.length >= short.length * 1.5 && long.length <= short.length * 2, city.name)
    assert.ok(long.pieces.every(p => long.city.roads.includes(p.road)))
    assert.ok(long.city.roads.some(road => !city.roads.includes(road)))
    assert.ok(long.pieces.at(-1).limit - long.pieces.at(-1).start > 70)
    const turns = long.pieces.filter(p => p.r)
    assert.ok(turns.length > city.corners.length, city.name)
    assert.ok(turns.every(p => Math.abs(p.r) > 40))
    assert.ok(Math.abs(turns.reduce((angle, p) => angle + (p.limit - p.start) / p.r, 0) - 2 * Math.PI) < 1e-7)
    layouts.add(turns.map(p => p.r).join())
    for (const crossing of long.crossings) {
      const street = long.pieces.find(p => p.limit > crossing.d)
      assert.equal(street.r, 0)
      assert.ok(long.city.roads.includes(crossing.road))
    }
    assert.equal(cityPath(city.id).length, short.length)
  }
  assert.equal(layouts.size, cities.length)
  assert.throws(() => cityPath('invalid', true), RangeError)
})

test('Every road is tangent at the joints and all lanes map back to the same lap station', () => {
  for (const { path: t } of routes) {
    const c = t.city
    for (const piece of t.pieces) {
      const incoming = piece.sample(piece.limit - piece.start)
      const outgoing = t.at(piece.limit)
      assert.ok(Math.hypot(incoming.x - outgoing.x, incoming.z - outgoing.z) < 1e-7, c.name)
      assert.ok(Math.cos(incoming.yaw - outgoing.yaw) > 1 - 1e-7, c.name)
    }
    const stations = t.pieces.map(p => p.start).concat([-1, t.length - 0.01, t.length, t.length + 1])
    for (let d = 0; d < t.length; d += 1.5) stations.push(d)
    for (const d of stations)
      for (const offset of [-11, -8, -4, 0, 4, 8, 11]) {
        const p = t.at(d, offset)
        const near = t.nearest(p.x, p.z)
        const diff = (near.distance - d) / t.length
        assert.ok(Math.abs(diff - Math.round(diff)) < 1e-7, c.name + ' ambiguous lane at ' + d)
        assert.ok(Math.abs(near.offset - offset) < 1e-7, c.name)
        assert.ok(Math.cos(near.yaw - p.yaw) > 1 - 1e-7, c.name)
        if (c.water) assert.ok(p.x > c.waterline, c.name)
      }
  }
})

// Independent test drivers, without racers or traffic. One supplies analog wheel
// signals each tick. The other updates digital key states five times per second.
for (const wheel of [true, false])
  test(
    'Stock cars lap every clear city layout using simulated ' + (wheel ? 'wheel' : 'keyboard') + ' input',
    () => {
      const target = 17.5
      for (const { path, fleet } of routes) {
        const city = path.city
        for (const car of fleet) {
          const v = createVehicle(specFor(car))
          let progress = 0,
            previous = 0,
            steer = 0,
            throttle = 1,
            brake = 0,
            peak = 0
          for (let tick = 0; tick < 120 * (30 + path.length / target) && progress < path.length; tick++) {
            const { distance, offset } = path.nearest(v.x, v.z)
            progress += distance - previous + (distance - previous < -path.length / 2 ? path.length : 0)
            previous = distance
            peak = Math.max(peak, Math.abs(offset))
            if (wheel || tick % 24 === 0) {
              const aim = path.at(distance + 9 + 0.46 * v.speed)
              const error = Math.sin(Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw)
              steer = wheel
                ? error * (0.66 + 0.0011 * v.speed ** 2)
                : Math.abs(error) < 0.035
                  ? 0
                  : Math.sign(error)
              throttle = wheel ? (target - v.speed) * 0.6 : Number(v.speed < target)
              brake = wheel ? (v.speed - target) * 0.5 : 0
            }
            stepVehicle(
              v,
              {
                mode: 'auto',
                wheel,
                digitalSteer: !wheel,
                digitalBrake: !wheel && !!brake,
                steer,
                throttle,
                brake
              },
              1 / 120
            )
          }
          assert.ok(progress >= path.length, car.id + ' failed to complete ' + city.name)
          assert.ok(peak < 4, car.id + ' missed the line in ' + city.name)
        }
      }
    }
  )
