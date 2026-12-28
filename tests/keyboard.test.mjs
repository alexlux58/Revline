import test from 'node:test'
import assert from 'node:assert/strict'
import { createControls } from '../src/controls.js'
import { createVehicle, stepVehicle } from '../src/physics.js'
import { cars, specFor } from '../src/catalog.js'

const dt = 1 / 120
const keys = { mode: 'auto', digitalSteer: true }
const braking = { ...keys, brake: 1, digitalBrake: true }
function rolling(id, mph) {
  const v = createVehicle(specFor(cars.find(c => c.id === id)))
  v.speed = mph * 0.44704
  const rpm = ((v.speed / v.spec.radius) * v.spec.finalDrive * 30) / Math.PI
  while (v.gear < v.spec.ratios.length && rpm * v.spec.ratios[v.gear - 1] > 0.83 * v.spec.redline) v.gear++
  return v
}

function keyboard(t) {
  const target = new EventTarget()
  const restore = []
  for (const [name, value] of Object.entries({
    window: target,
    navigator: {},
    localStorage: { getItem: () => null }
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    restore.push(() =>
      original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]
    )
  }
  const controls = createControls()
  controls.setDriving(true)
  t.after(() => {
    controls.setDriving(false)
    for (const reset of restore) reset()
  })
  function event(code, at, type = 'keydown') {
    const e = Object.assign(new Event(type), { code })
    Object.defineProperty(e, 'timeStamp', { value: at })
    target.dispatchEvent(e)
  }
  return { controls, event }
}
function advance(v, input, ticks) {
  for (let i = 0; i < ticks; i++) stepVehicle(v, input, dt)
}

test('W+S and Up+Down cut power, stop, hold and require a new press for reverse', t => {
  const { controls, event } = keyboard(t)
  for (const [gas, brake] of [
    ['KeyW', 'KeyS'],
    ['ArrowUp', 'ArrowDown']
  ]) {
    controls.setDriving(true)
    const v = rolling('gtr', 25)
    event(gas, 0)
    event(brake, 10)
    advance(v, controls.read(20), 120)
    assert.equal(v.throttle, 0)
    assert.equal(v.brake, 1)
    assert(v.speed < 1)
    event(gas, 1010, 'keyup')
    advance(v, controls.read(1020), 120)
    assert.equal(v.speed, 0)
    assert.equal(v.gear, 1)
    event(brake, 2020, 'keyup')
    advance(v, controls.read(2040), 4)
    event(brake, 2100)
    advance(v, controls.read(2120), 100)
    assert(v.gear === -1 && v.speed < 0)
    assert.equal(v.throttle, 1)
    assert.equal(v.brake, 0)
    event(gas, 3000)
    advance(v, controls.read(3010), 100)
    assert.equal(v.speed, 0)
    assert.equal(v.brake, 1)
    event(brake, 4000, 'keyup')
    advance(v, controls.read(4010), 120)
    assert(v.gear === 1 && v.speed > 0)
  }
})

test('all vehicles stop identically with S alone and S while accelerating', () => {
  for (const { id } of cars) {
    const a = rolling(id, 65),
      b = rolling(id, 65)
    for (let tick = 0; tick < 720; tick++) {
      stepVehicle(a, braking, dt)
      stepVehicle(b, { ...braking, throttle: 1 }, dt)
      assert.equal(a.speed, b.speed, id)
      assert(a.speed >= 0, id)
    }
    assert.equal(a.speed, 0, id)
    assert.equal(a.z, b.z, id)
    assert(a.z > 27 && a.z < 75, id)
  }
})

test('steering catches a short tap, reverses promptly and straightens on release', () => {
  for (const id of ['gtr', 'sxt', 'trx']) {
    const v = rolling(id, 45)
    const right = { ...keys, steer: 1, throttle: 1 }
    advance(v, right, 30)
    const baseline = rolling(id, 45)
    advance(baseline, { ...right, digitalSteer: false }, 30)
    assert(v.yaw > baseline.yaw * 1.4, id)
    assert(v.yaw < 0.08, id)
    advance(v, right, 18)
    assert(v.yawRate > 0)
    advance(v, { ...right, steer: -1 }, 20)
    assert(v.yawRate < 0, id)
    advance(v, keys, 30)
    assert(Math.abs(v.steer) < 0.001, id)
  }
})

test('dry and wet rapid direction changes stay within tire limits under power and braking', () => {
  for (const { id } of cars)
    for (const grip of [1, 0.76])
      for (const pedals of [{ ...keys, throttle: 1 }, braking]) {
        const v = rolling(id, 85)
        for (let i = 0; i < 360; i++) {
          stepVehicle(v, { ...pedals, steer: i % 180 < 90 ? 1 : -1 }, dt, 1, grip)
          assert(v.gripUsed <= 1.000001 && Math.abs(v.slipRear) < 0.17, id)
        }
      }
})

test('60 ms taps survive long render frames and follow the same 120 Hz trajectory', t => {
  const { controls, event } = keyboard(t)
  function replay(ticksPerFrame) {
    controls.setDriving(true)
    const events = [
      ['KeyW', 0],
      ['KeyA', 18],
      ['KeyA', 78, 'keyup'],
      ['KeyS', 111],
      ['KeyS', 171, 'keyup'],
      ['KeyD', 211],
      ['KeyW', 250, 'keyup'],
      ['KeyD', 271, 'keyup']
    ]
    const v = rolling('gtr', 45)
    let brakeTicks = 0,
      leftTicks = 0,
      rightTicks = 0
    for (let tick = 1; tick <= 120; tick++) {
      if ((tick - 1) % ticksPerFrame === 0) {
        const frameEnd = ((tick - 1 + ticksPerFrame) * 1000) / 120
        while (events.length && events[0][1] <= frameEnd) event(...events.shift())
      }
      const input = controls.read((tick * 1000) / 120)
      if (input.steer < 0) leftTicks++
      if (input.steer > 0) rightTicks++
      stepVehicle(v, input, dt)
      if (v.brake > 0) brakeTicks++
    }
    assert.deepEqual([leftTicks, brakeTicks, rightTicks], [7, 7, 7])
    return [v.speed, v.x, v.z, v.yaw]
  }
  const reference = replay(1)
  for (const ticks of [2, 4, 6, 12, 24]) assert.deepEqual(replay(ticks), reference)
})

test('a compressed tap is still felt after a stall and blur clears the queue', t => {
  const { controls, event } = keyboard(t)
  event('KeyD', 5)
  event('KeyD', 60, 'keyup')
  assert.equal(controls.read(500).steer, 1)
  assert.equal(controls.read(500 + dt * 1000).steer, 1)
  assert.equal(controls.read(500 + 2 * dt * 1000).steer, 0)
  event('KeyS', 600)
  window.dispatchEvent(new Event('blur'))
  assert.equal(controls.read(610).brake, 0)
})
