import test from 'node:test'
import assert from 'node:assert/strict'
import { createVehicle, stepVehicle, torqueAt } from '../src/physics.js'
import { cars, specFor } from '../src/catalog.js'
import { createHeat } from '../src/heat.js'
import { racePlan, setup } from '../src/events.js'

// Reference cases are intentionally independent of the playable catalog.
// Sources and assumptions for these three fixtures are in docs/physics.md.
const sxt = {
  hp: 305,
  torque: 363,
  peakTorqueRpm: 4800,
  peakPowerRpm: 6350,
  redline: 6600,
  induction: 'na',
  manual: false,
  ratios: [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67],
  finalDrive: 2.62,
  drive: 'RWD',
  mass: 1790,
  cdA: 0.78,
  grip: 1,
  bias: 0.54,
  radius: 0.356,
  brake: 1,
  body: 'muscle',
  wheelbase: 2.95,
  heightCG: 0.53
}
const gt = {
  hp: 486,
  torque: 567,
  peakTorqueRpm: 4900,
  peakPowerRpm: 7250,
  redline: 7500,
  induction: 'na',
  manual: true,
  ratios: [3.24, 2.1, 1.42, 1, 0.81, 0.62],
  finalDrive: 3.73,
  drive: 'RWD',
  mass: 1790,
  cdA: 0.77,
  grip: 1.12,
  bias: 0.54,
  radius: 0.35,
  brake: 1,
  body: 'coupe',
  wheelbase: 2.72,
  heightCG: 0.5
}
const gtr = {
  hp: 565,
  torque: 633,
  peakTorqueRpm: 3300,
  peakPowerRpm: 6800,
  redline: 7100,
  induction: 'turbo',
  manual: false,
  ratios: [4.06, 2.301, 1.595, 1.248, 1.001, 0.796],
  finalDrive: 3.7,
  drive: 'AWD',
  mass: 1780,
  cdA: 0.58,
  grip: 1.11,
  bias: 0.54,
  radius: 0.345,
  brake: 1,
  body: 'sport',
  wheelbase: 2.78,
  heightCG: 0.48
}
const dt = 1 / 120
function run(v, seconds, input, surface = 1) {
  for (let i = 0; i < Math.round(seconds / dt); i++) stepVehicle(v, input, dt, surface)
  return v
}
function launch(spec) {
  const v = createVehicle(spec)
  let t60, rollout
  for (let i = 1; i <= 20 / dt; i++) {
    stepVehicle(v, { throttle: 1 }, dt)
    if (!rollout && v.z >= 0.3048) rollout = i * dt
    if (!t60 && v.speed >= 60 * 0.44704) t60 = i * dt
    if (v.z >= 402.336) {
      assert.ok(v.gear >= 3)
      assert.equal(v.x, 0)
      return { t60, rollout, quarter: i * dt, mph: v.speed / 0.44704 }
    }
  }
  assert.fail('Did not reach the quarter-mile marker in 20 seconds')
}

test('Torque and horsepower curves respect both rated peaks', () => {
  for (const s of [sxt, gt, gtr]) {
    const power = rpm => (torqueAt(s, rpm) * rpm * Math.PI) / (30 * 745.7)
    assert.equal(torqueAt(s, s.peakTorqueRpm), s.torque)
    assert.ok(Math.abs(power(s.peakPowerRpm) - s.hp) < 0.001)
    for (let rpm = 800; rpm <= s.redline; rpm += 50) {
      assert.ok(torqueAt(s, rpm) <= s.torque)
      assert.ok(power(rpm) <= s.hp + 0.001)
    }
  }
})

test('Straight-line performance is in the neighborhood of three instrumented road tests', t => {
  for (const [s, sixty, quarter, mph] of [
    [sxt, 6.2, 14.7, 97],
    [gt, 4.2, 12.5, 114],
    [gtr, 2.9, 11.1, 126]
  ]) {
    const r = launch(s)
    t.diagnostic(
      `${s.hp} hp, from rest. 60 mph ${r.t60.toFixed(2)} s, ¼ mile ${r.quarter.toFixed(2)} s at ${r.mph.toFixed(1)} mph, 1 ft ${r.rollout.toFixed(2)} s`
    )
    assert.ok(Math.abs(r.t60 - sixty) < 0.85)
    assert.ok(Math.abs(r.quarter - quarter) < 0.9)
    assert.ok(Math.abs(r.mph - mph) < 8)
  }
})

test('More mass or drag slows the quarter mile, while gearing changes wheel force', () => {
  const stock = launch(sxt)
  assert.ok(launch({ ...sxt, mass: 2200 }).quarter > stock.quarter)
  assert.ok(launch({ ...sxt, cdA: 1.25 }).mph < stock.mph)
  const pull = finalDrive => {
    const v = createVehicle({ ...sxt, finalDrive })
    v.speed = 15
    v.gear = 3
    return run(v, 1, { throttle: 1, mode: 'sequential' }).speed
  }
  assert.ok(pull(3.5) > pull(2.6))
})

test('Braking transfers load forward, stops without drift and responds to bias and grip', () => {
  const stop = (s, surface = 1) => {
    const v = createVehicle(s)
    v.speed = 70 * 0.44704
    v.gear = 4
    const input = { brake: 1, mode: 'sequential' }
    run(v, 0.4, input, surface)
    assert.ok(v.frontLoad > s.bias)
    run(v, 9, input, surface)
    assert.equal(v.speed, 0)
    return v.z / 0.3048
  }
  const feet = stop(sxt)
  assert.ok(Math.abs(feet - 162) < 15)
  assert.ok(Math.abs(stop(gt) - 153) < 15)
  assert.ok(stop({ ...sxt, brakeBias: 0.5 }) > feet)
  assert.ok(stop(sxt, 0.46) > feet * 1.4)
})

test('Rear-drive launch unloads front tires, added grip helps and rough ground remains drivable', () => {
  const drive = (spec, surface) => run(createVehicle(spec), 1, { throttle: 1 }, surface)
  const dry = drive(gt, 1)
  assert.ok(dry.traction)
  assert.ok(dry.frontLoad < gt.bias)
  assert.ok(dry.speed < drive({ ...gt, grip: 1.2 }, 1).speed)
  assert.ok(dry.speed > drive(gt, 0.45).speed)
  assert.ok(drive(gt, 0.3).speed > 0)
})

test('Steering mirrors correctly and traction is shared between cornering and propulsion', () => {
  const turn = steer => {
    const v = createVehicle(sxt)
    v.gear = 3
    v.speed = 30
    return run(v, 1.5, { steer, throttle: 1 })
  }
  const right = turn(1),
    left = turn(-1)
  assert.ok(right.yaw > 0.2 && right.x > 4 && right.ay > 0)
  assert.equal(right.x, -left.x)
  assert.equal(right.z, left.z)
  assert.ok(right.speed < turn(0).speed)
  assert.ok(right.gripUsed <= 1.000001)
  const wheel = run(createVehicle(sxt), 1, { wheel: true, steer: 0.5 })
  assert.ok(Math.abs(wheel.steer - 0.2675) < 0.001)
  assert.equal(wheel.x, 0)
  assert.equal(wheel.yaw, 0)
})

test('Stability aid keeps brake-and-turn controlled, handbrake can break rear grip', () => {
  for (const s of [sxt, gt, gtr]) {
    const v = createVehicle(s)
    v.speed = 45
    v.gear = 4
    run(v, 1.5, { steer: 1, brake: 1 })
    assert.ok(v.speed > 20 && Math.abs(v.lateral) < 7 && v.yaw > 0 && v.yaw < 0.65)
    assert.ok(v.stability)
    run(v, 5, { mode: 'sequential', steer: 1, brake: 1 })
    assert.ok(Math.hypot(v.lateral, v.speed) < 0.001)
    v.speed = 15
    run(v, 0.7, { steer: 1, handbrake: 1 })
    assert.ok(!v.stability && Math.abs(v.slipRear) > 0.18)
  }
})

test('H pattern needs the manual clutch, free-revs in neutral and rejects invalid ratios', () => {
  const v = createVehicle(gt)
  const h = { mode: 'h', throttle: 1, gear: 0 }
  run(v, 1, h)
  assert.ok(v.rpm > 6000 && v.speed === 0)
  run(v, 0.2, { ...h, gear: 1 })
  assert.equal(v.gear, 0)
  assert.match(v.message, /clutch/)
  run(v, 1, { ...h, gear: 1, clutch: 1 })
  assert.equal(v.gear, 0, 'a late clutch press cannot engage a rejected gear')
  stepVehicle(v, h, dt)
  run(v, 0.2, { ...h, gear: 1, clutch: 1 })
  assert.equal(v.gear, 1)
  assert.equal(v.speed, 0)
  run(v, 1, { ...h, gear: 1 })
  assert.ok(v.speed > 3)
  run(v, 0.1, { ...h, gear: 7, clutch: 1 })
  assert.equal(v.gear, 1)
  assert.match(v.message, /unavailable/)
  run(v, 0.1, { ...h, gear: -1, clutch: 1 })
  assert.match(v.message, /direction/)
  run(v, 2, { mode: 'h', gear: -1, clutch: 1, brake: 1 })
  assert.equal(v.speed, 0)
  assert.equal(v.gear, 1, 'a rejected reverse request stays blocked even after stopping')

  const auto = run(createVehicle(sxt), 0.2, { mode: 'h', gear: 3 })
  assert.equal(auto.gear, 1)
  assert.match(auto.message, /clutch/)
  run(auto, 1, { mode: 'h', gear: 3, clutch: 1 })
  assert.equal(auto.gear, 1)
  stepVehicle(auto, { mode: 'h', gear: 0 }, dt)
  stepVehicle(auto, { mode: 'h', gear: 3, clutch: 1 }, dt)
  assert.equal(auto.gear, 3)
})

for (const id of ['corvette', 'm3']) {
  const spec = specFor(cars.find(car => car.id === id))
  test(`${id} H-pattern requires the clutch for first, reverse and a rolling shift`, () => {
    const v = createVehicle(spec)
    const hold = (gear, clutch = 0, throttle = 0) => run(v, 0.3, { mode: 'h', gear, clutch, throttle })
    for (const gear of [-1, 1]) {
      hold(0)
      hold(gear)
      assert.equal(v.gear, 0)
      assert.match(v.message, /clutch/i)
      hold(gear, 1)
      assert.equal(v.gear, 0)
      hold(0)
      hold(gear, 1, 1)
      assert.equal(v.gear, gear)
      assert.equal(v.speed, 0, 'a fully depressed clutch disconnects drive')
    }
    hold(1, 0, 1)
    assert.ok(v.speed > 0)
    hold(2, 0.64)
    assert.equal(v.gear, 1)
    assert.match(v.message, /clutch/i)
    hold(2, 1)
    assert.equal(v.gear, 1)
    hold(0)
    assert.equal(v.gear, 0)
    hold(2, 0.65)
    assert.equal(v.gear, 2)
    hold(3)
    assert.equal(v.gear, 2)
    hold(1, 1)
    assert.equal(v.gear, 1, 'selecting a different gear clears the rejection')
  })

  test(`${id} H-pattern starts and recovers in neutral even with first held`, () => {
    const plan = racePlan(setup({ id: 'drag', mode: 'solo' }), spec)
    const race = createHeat(spec, plan, false, true)
    const first = { mode: 'h', gear: 1, throttle: 1 }
    for (let i = 0; i < 4 / dt; i++) race.tick(first)
    assert.equal(race.player.gear, 0)
    assert.equal(race.player.speed, 0)
    race.tick({ mode: 'h', gear: 0 })
    race.tick({ ...first, clutch: 1 })
    assert.equal(race.player.gear, 1)
    race.recover()
    assert.equal(race.player.gear, 0)
    for (let i = 0; i < 0.5 / dt; i++) race.tick(first)
    assert.equal(race.player.gear, 0)
    assert.equal(race.player.speed, 0)
  })

  test(`${id} paddles and automatic still shift with an assisted clutch`, () => {
    const v = createVehicle(spec)
    stepVehicle(v, { mode: 'sequential', shift: 1 }, dt)
    assert.equal(v.gear, 2)
    const auto = run(createVehicle(spec), 5, { mode: 'auto', throttle: 1, clutch: 1 })
    assert.ok(auto.gear > 1 && auto.speed > 0)
  })
}

test('Paddles shift once per input, limit revs and protect against unsafe downshift', () => {
  const v = createVehicle(sxt)
  const input = { mode: 'sequential', throttle: 1 }
  run(v, 8, input)
  assert.equal(v.gear, 1)
  assert.ok(v.rpm <= sxt.redline && v.rpm > sxt.redline * 0.95)
  stepVehicle(v, { ...input, shift: 1 }, dt)
  run(v, 2, input)
  assert.equal(v.gear, 2)
  stepVehicle(v, { ...input, shift: -1 }, dt)
  assert.match(v.message, /over-rev/)
  assert.equal(v.gear, 2)
})

test('Automatic reverse requires a deliberate brake hold and throttle returns to drive', () => {
  const v = run(createVehicle(gt), 0.3, { brake: 1 })
  assert.equal(v.gear, 1)
  assert.equal(v.speed, 0)
  run(v, 0.8, { brake: 1 })
  assert.ok(v.speed < -1 && v.gear === -1)
  run(v, 1.5, { throttle: 1 })
  assert.ok(v.speed > 1 && v.gear === 1)
})
