import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { createVehicle, stepVehicle } from '../src/physics.js'
import { createTrack } from '../src/track.js'

test('Quarter and half miles have two parallel lanes, with runoff beyond both timing lines', () => {
  for (const extended of [false, true]) {
    const t = createTrack('drag', extended)
    assert.equal(t.length, extended ? 804.672 : 402.336)
    assert.equal(t.pieces.length, 0)
    for (const d of [-12, 0, 100, t.length, t.length + 24]) {
      for (const x of [-3, 3]) {
        const p = t.at(d, x)
        assert.deepEqual(p, { x, z: d, yaw: 0 })
        assert.deepEqual(t.nearest(p.x, p.z), { distance: d, offset: x, yaw: 0 })
      }
    }
  }
})

test('Circuit projects both sides of every arc and joint back to distance and offset', () => {
  for (const extended of [false, true]) {
    const t = createTrack('circuit', extended)
    assert.ok(extended ? t.length > 2750 && t.length < 2850 : t.length > 1400 && t.length < 1450)
    assert.equal(t.pieces.filter(p => p.r).length, extended ? 7 : 5)
    const stations = [...t.pieces.map(p => p.start), -1, t.length - 0.001, t.length, t.length + 1]
    for (let d = 0; d < t.length; d += 0.75) stations.push(d)
    for (const distance of stations) {
      for (const offset of [-11, -7.5, -3, 0, 3, 7.5, 11]) {
        const p = t.at(distance, offset)
        const found = t.nearest(p.x, p.z)
        const error = (found.distance - distance) / t.length
        assert.ok(Math.abs(error - Math.round(error)) < 1e-8)
        assert.ok(Math.abs(found.offset - offset) < 1e-7)
        assert.ok(Math.cos(found.yaw - p.yaw) > 0.99999)
      }
    }
    const end = t.at(-0.001)
    assert.ok(Math.hypot(end.x, end.z + 0.001) < 1e-8)
  }
})

for (const wheel of [true, false]) {
  test(
    'A simulated ' + (wheel ? 'wheel' : 'digital steering') + ' driver laps every stock car within the lane',
    () => {
      for (const track of [createTrack('circuit'), createTrack('circuit', true)]) {
        for (const car of cars) {
          const vehicle = createVehicle(specFor(car))
          let previous = 0,
            total = 0,
            steer = 0,
            maxOffset = 0
          for (let i = 0; i < (20 + track.length / 22) * 120 && total < track.length; i++) {
            const { x, z, yaw, speed } = vehicle
            const { distance, offset } = track.nearest(x, z)
            total += distance - previous + (distance - previous < -track.length / 2 ? track.length : 0)
            previous = distance
            maxOffset = Math.max(maxOffset, Math.abs(offset))
            const ahead = track.at(distance + 10 + 0.52 * speed)
            const error = Math.sin(Math.atan2(ahead.x - x, ahead.z - z) - yaw)
            if (wheel) steer = error * (0.6 + 0.00095 * speed ** 2)
            else if (i % 24 === 0) steer = Math.abs(error) < 0.035 ? 0 : Math.sign(error)
            stepVehicle(
              vehicle,
              { wheel, steer, throttle: (22 - speed) * 0.65, brake: (speed - 22) * 0.7 },
              1 / 120
            )
          }
          assert.ok(total >= track.length, car.id + ' did not complete a lap')
          assert.ok(maxOffset < 3.5, car.id + ' strayed from the centerline')
        }
      }
    }
  )
}
