import test from 'node:test'
import assert from 'node:assert/strict'
import { specFor, cars } from '../src/catalog.js'
import { carById } from '../src/economy.js'
import { createVehicle, stepVehicle } from '../src/physics.js'
import { compressionFor, handling, wearRate } from '../src/tireDynamics.js'
import { inspectClearance } from '../src/clearance.js'
import { predictions } from '../src/performance.js'

const dt = 1 / 120
const stock = specFor(carById('gtr'))
const setup = (front = {}, rear = {}, extra = {}) => ({ ...stock, alignment: { front, rear }, ...extra })
function run(v, n, controls, road = 0) {
  for (let i = 0; i < n; i++) stepVehicle(v, controls, dt, 1, 1, road)
  return v
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, String(a) + ' vs ' + b)

test('Studio compression agrees with the wheel travels and contacts sampled in the driving loop', () => {
  const spec = setup({ stiffness: 75, offset: -15 }, { stiffness: 150 }, { rideMM: -25 })
  const v = createVehicle(spec)
  const road = [55, 0, 20, 0]
  assert(v.clearance.every(c => c.gap > 0))
  run(v, 50, { steer: 1, wheel: true })
  assert(v.clearance.every(c => c.gap > 0))
  const steer = v.steer
  run(v, 1, { steer: 1, wheel: true }, road)
  assert(v.steer >= steer)
  assert.deepEqual(v.bump, compressionFor(spec, road))
  assert.deepEqual(v.compression, v.bump)
  assert.deepEqual(v.clearance, inspectClearance(spec, v.steer, v.compression))
  assert(v.clearance[0].gap < 0 && v.clearance[1].gap > 0)
  assert.deepEqual(v.wear, [0, 0, 0, 0])
  // The same one-wheel rub now costs tread when the tire is rolling.
  v.speed = 12
  v.gear = 2
  run(v, 1, { steer: 1, wheel: true }, road)
  assert(v.wear[0] > 5 * v.wear[1])
  const worn = v.wear.slice()
  run(v, 55, { throttle: 0.1, wheel: true, steer: 0 })
  assert(v.clearance.every(c => c.gap > 0))
  assert(v.wear.every((w, i) => w >= worn[i]))
})
test('A GT-R can clear the same seam at full lock by changing only front stiffness', () => {
  function check(stiffness) {
    const spec = setup({ offset: -15, stiffness }, {}, { rideMM: -25 })
    const v = run(createVehicle(spec), 50, { wheel: true, steer: 1 })
    assert(v.clearance.every(c => c.gap > 0))
    run(v, 1, { wheel: true, steer: 1 }, 32)
    return v.clearance.map(c => c.gap)
  }
  const soft = check(75),
    firm = check(175)
  assert(soft[0] < 0 && soft[1] < 0)
  assert(firm.every(g => g > 0))
  assert.deepEqual(soft.slice(2), firm.slice(2))
})
test('Axle spring rates change bump travel, load response and tire contact on rough pavement', () => {
  const soft = setup({ stiffness: 50 })
  const hard = setup({ stiffness: 200 })
  const a = compressionFor(soft, 60)
  const b = compressionFor(hard, 60)
  close(a[0], b[0] * 2)
  close(a[2], b[2])
  const corner = compressionFor(stock, 0, -5, 6)
  assert(corner[0] > corner[1] && corner[0] > corner[2] && corner[2] > corner[3])
  const drive = spec => {
    const v = createVehicle(spec)
    v.speed = 18
    v.gear = 3
    run(v, 1, { throttle: 0.1 }, [18, 18, 18, 18])
    return v
  }
  const s = drive(soft),
    h = drive(hard)
  assert(s.tireAxles[0].grip > h.tireAxles[0].grip)
  assert(h.wear[0] > s.wear[0])
  close(s.wear[3], h.wear[3])
  assert(handling(hard, 'front') < handling(stock, 'front'))
  assert(handling(hard, 'rear') > handling(stock, 'rear'))
})
test('The handling factor matches the axle force model at 0.8 g, and toe direction changes turn-in', () => {
  for (const front of [{}, { camber: -2 }, { toe: 0.5 }, { offset: 12 }, { stiffness: 165 }]) {
    const s = setup(front)
    const v = createVehicle(s)
    v.ay = 0.8 * 9.80665
    v.speed = 20
    v.gear = 3
    run(v, 1, { steer: 0.06, wheel: true })
    close(v.tireAxles[0].grip, handling(s, 'front'))
    close(v.tireAxles[1].grip, handling(s, 'rear'))
  }
  const yaw = toe => {
    const v = createVehicle(setup({ toe }))
    v.speed = 21
    v.gear = 3
    return run(v, 55, { steer: 0.08, wheel: true, throttle: 0.15 }).yaw
  }
  assert(yaw(-0.5) > yaw(0) && yaw(0) > yaw(0.5))
  assert(handling(setup({ offset: -18 }), 'front') > handling(setup({ offset: 18 }), 'front'))
  assert(handling(setup({ camber: -2 }), 'front') > 1)
  assert(handling(setup({ camber: 2 }), 'front') < 1)
  assert(predictions(setup({ camber: -2 })).braking > predictions(stock).braking)
})
test('Rubbing, scrub, slip and outside load consume tread. Wear stays local, saturates and reduces grip', () => {
  const drive = (front, steer = 0) => {
    const spec = setup(front, {}, { wear: [0, 0, 0, 0] })
    const v = createVehicle(spec)
    v.speed = 22
    v.gear = 3
    run(v, 120, { steer, wheel: true, throttle: 0.15 })
    assert.deepEqual(spec.wear, [0, 0, 0, 0])
    return v
  }
  const normal = drive({})
  const inward = drive({ offset: 35 })
  assert(inward.clearance[0].gap < 0)
  assert(inward.wear[0] > 8 * normal.wear[0])
  assert(inward.speed < normal.speed)
  for (const front of [{ camber: -2 }, { toe: -0.5 }, { offset: -20 }]) {
    assert(wearRate(setup(front), 'front') > 1)
    assert(drive(front).wear[0] > normal.wear[0])
  }
  const right = drive({}, 0.26)
  assert(right.wear[0] > right.wear[1] && right.wear[0] > normal.wear[0])
  const nearlyGone = setup({ offset: 35 }, {}, { wear: [0.9999, 0.9999, 0, 0] })
  const v = createVehicle(nearlyGone)
  v.speed = 15
  run(v, 60, { throttle: 0.8 })
  assert(v.wear[0] === 1 && v.wear[1] === 1 && v.wear[2] < 0.01)
  assert.deepEqual(nearlyGone.wear, [0.9999, 0.9999, 0, 0])
  assert(predictions(setup({}, {}, { wear: [1, 1, 1, 1] })).braking > predictions(stock).braking * 1.2)
})
test('Every car remains finite under full steering, asymmetric bumps and extreme alignment', () => {
  for (const car of cars) {
    const s = specFor(car)
    const v = createVehicle({
      ...s,
      alignment: {
        front: { camber: -6, toe: 1, offset: 35, stiffness: 50 },
        rear: { camber: 3, toe: -1, offset: -45, stiffness: 200 }
      },
      wear: [1, 0.3, 0.9, 0.1]
    })
    v.speed = 25
    v.gear = 3
    for (let n = 0; n < 240; n++) {
      stepVehicle(
        v,
        { steer: n < 120 ? 1 : -1, wheel: true, throttle: 0.33, brake: n > 190 ? 1 : 0 },
        dt,
        0.7,
        0.76,
        [0, 100, 35, 0]
      )
      assert([v.speed, v.ax, v.ay, v.yaw, ...v.compression].every(Number.isFinite), car.id)
      assert(
        v.clearance.every(c => Number.isFinite(c.gap)),
        car.id
      )
      assert(
        v.wear.every(w => w >= 0 && w <= 1),
        car.id
      )
    }
  }
})
