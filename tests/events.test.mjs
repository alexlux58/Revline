import test from 'node:test'
import assert from 'node:assert/strict'
import { specFor } from '../src/catalog.js'
import { initial, carById, reward } from '../src/economy.js'
import { createHeat, STEP } from '../src/heat.js'
import { locations, setup, racePlan, mapProjection, position, progressDelta } from '../src/events.js'

const spec = specFor(carById('gtr'))
const plan = settings => racePlan(setup(settings), spec)

test('Race settings recover from an old save and keep mode, grid, and traffic separate', () => {
  assert.deepEqual(setup(null), setup())
  assert.deepEqual(setup({ id: 'unknown', level: 99, opponents: -2, trialTraffic: 'false' }), setup())
  assert.equal(locations.length, 15)
  const keys = new Set()
  for (const { id, state } of locations) {
    let lastTarget = Infinity,
      lastPrize = 0
    for (const level of [0, 1, 2, 3]) {
      const entries = state ? [0, 4, 10, 18][level] : 0
      const solo = plan({ id, level, mode: 'solo' })
      assert.equal(solo.traffic, 0)
      assert.equal(solo.rivals, 0)
      assert.ok(solo.target < lastTarget)
      assert.ok(solo.win > lastPrize && solo.win > solo.finish)
      lastTarget = solo.target
      lastPrize = solo.win
      const busy = plan({ id, level, mode: 'solo', trialTraffic: true })
      assert.equal(busy.traffic, entries)
      assert.equal(busy.rivals, 0)
      assert.equal(busy.key === solo.key, entries === 0)
      const races = [solo]
      if (entries) races.push(busy)
      for (const opponents of id === 'drag' ? [1] : [1, 2, 3]) {
        const race = plan({ id, level, opponents })
        assert.equal(race.traffic, entries)
        assert.equal(race.rivals, opponents)
        assert.equal(race.target, null)
        races.push(race)
      }
      for (const r of races) {
        assert.ok(!keys.has(r.key))
        keys.add(r.key)
      }
    }
    if (id === 'drag') continue
    const track = plan({ id }).track
    const map = mapProjection(track)
    for (let d = 0; d < track.length; d += 10)
      for (const coord of map.coords(track.at(d))) assert.ok(coord >= 14 && coord <= 166)
  }
  assert.equal(plan({ id: 'circuit', mode: 'solo' }).key, 'circuit')
  assert.equal(plan({ id: 'drag' }).key, 'drag')
})

test('Grid is stationary through the countdown, and only racers factor into placement', () => {
  const race = createHeat(spec, plan({ level: 3, opponents: 2 }), false)
  assert.equal(race.cars.length, 20)
  const grid = race.cars.map(c => c.progress)
  for (let i = 0; i < 360; i++) race.tick({ mode: 'auto', throttle: 1 })
  assert.equal(race.elapsed, 0)
  assert.equal(race.progress, 0)
  assert.deepEqual(
    race.cars.map(c => c.progress),
    grid
  )
  assert.equal(position(race.rivals, 0), 3)
  assert.equal(position(race.rivals, 5), 2)
  assert.equal(position(race.rivals, 11), 1)
  assert.equal(progressDelta(998, 2, 1000), -4)
  assert.equal(progressDelta(2, 998, 1000), 4)
  assert.equal(position([{ finished: 44 }, { finished: 46 }], 1000, 45), 2)
})

function drive(settings, slow = false) {
  const event = plan(settings),
    race = createHeat(spec, event, false)
  for (let i = 0; i < 200 / STEP && !race.result; i++) {
    if (event.drag) {
      race.tick({ mode: 'auto', throttle: 1 })
      continue
    }
    const p = race.player
    const ahead = event.track.at(race.progress + 9 + 0.45 * p.speed)
    const error = Math.sin(Math.atan2(ahead.x - p.x, ahead.z - p.z) - p.yaw)
    const target = slow ? 17 : 20
    race.tick({
      mode: 'auto',
      wheel: true,
      steer: error * (0.73 + 0.001 * p.speed ** 2),
      throttle: (target - p.speed) * 0.65,
      brake: (p.speed - target) * 0.7
    })
  }
  assert.ok(race.result)
  assert.ok(race.progress >= event.track.length)
  const time = race.elapsed
  race.tick({ mode: 'auto', throttle: 1 })
  race.recover()
  assert.equal(race.elapsed, time)
  assert.equal(race.penalty, 0)
  return { race, event }
}

test('Results and records separate clear laps, passive traffic, and AI wins and losses', () => {
  const state = initial(),
    unit = state.fleet[0]
  let expected = state.balance
  for (const [mode, level, trialTraffic, win] of [
    ['solo', 0, false, true],
    ['solo', 3, true, false],
    ['ai', 0, false, true],
    ['ai', 3, false, false]
  ]) {
    const { race, event } = drive({ id: 'la', level, mode, trialTraffic }, level === 3)
    const { seconds, won, rank } = race.result
    assert.equal(won, win)
    assert.equal(rank, mode === 'ai' && !win ? 4 : 1)
    const result = reward(state, unit, event.key, seconds, won, event)
    assert.equal(result.record, true)
    expected += won ? event.win : event.finish
    assert.equal(state.balance, expected)
    assert.equal(unit.best[event.key], seconds)
  }
  assert.equal(state.wins, 2)
  assert.equal(state.starts, 4)
})

test('Solo and AI quarter mile runs still finish, and the stock rival reacts faster on Expert', () => {
  const easy = drive({ id: 'drag', level: 0 }).race
  const expert = drive({ id: 'drag', level: 3 }).race
  const solo = drive({ id: 'drag', level: 3, mode: 'solo' }).race
  assert.ok(easy.dragCar.finished > expert.dragCar.finished)
  assert.equal(solo.cars.length, 0)
  assert.ok(solo.result.won && expert.result.won && easy.result.won)
  assert.equal(solo.result.seconds, expert.result.seconds)
})

test('Recovering near the start preserves signed progress and applies a time penalty', () => {
  const race = createHeat(spec, plan({ id: 'boston', level: 3 }), false)
  for (let i = 0; i < 365; i++) race.tick({ mode: 'auto', brake: 1 })
  race.recover()
  assert.equal(race.penalty, 2)
  assert.ok(race.progress < 0.001)
  assert.ok(!race.result)
  assert.ok(Math.abs(race.location.offset) <= 6.001)
  for (const car of race.cars)
    assert.ok(Math.abs(car.x - race.player.x) >= 2.8 || Math.abs(car.z - race.player.z) >= 6.8)
  race.cars.slice(0, 4).forEach((c, i) => Object.assign(c, { progress: race.progress, offset: 4 * i - 6 }))
  const start = race.progress
  race.recover()
  assert.ok(race.progress < start)
  assert.equal(race.penalty, 4)
})

test('Wet city pavement reduces corner and launch grip, extends targets and preserves dry records', () => {
  for (const { id, state } of locations) {
    const dry = plan({ id, mode: 'solo' }),
      wet = plan({ id, mode: 'solo', wet: true })
    assert.equal(wet.wet, !!state)
    if (state) {
      assert.ok(wet.target > dry.target)
      assert.notEqual(wet.key, dry.key)
    } else assert.equal(wet.key, dry.key)
  }
  const both = [false, true].map(wet => createHeat(spec, plan({ wet }), false))
  for (const race of both) for (let n = 0; n < 4.5 / STEP; n++) race.tick({ mode: 'auto', throttle: 1 })
  assert.ok(both[1].player.speed < both[0].player.speed)
  assert.ok(both[1].rivals[0].profile.corner < both[0].rivals[0].profile.corner)
  assert.ok(both[1].cars.at(-1).profile.brake < both[0].cars.at(-1).profile.brake)
})
