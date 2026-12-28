import test from 'node:test'
import assert from 'node:assert/strict'
import { cities, cityPath, crossingHeight } from '../src/cities.js'
import { specFor } from '../src/catalog.js'
import { carById } from '../src/economy.js'
import { createHeat } from '../src/heat.js'
import { racePlan, setup } from '../src/events.js'

const stock = specFor(carById('gtr'))
const idle = { mode: 'auto' }
const gas = { mode: 'auto', throttle: 1 }
function start(spec = stock, id = 'la') {
  const plan = racePlan(setup({ id, mode: 'solo' }), spec)
  const heat = createHeat(spec, plan, false)
  for (let n = 0; n < 360; n++) heat.tick(idle)
  return { heat, track: plan.track }
}
function sample(run, d, offset = 0) {
  const { heat, track } = run
  Object.assign(heat.player, track.at(d, offset))
  heat.location = track.nearest(heat.player.x, heat.player.z)
  heat.progress = d
  heat.tick(idle)
  return heat.player.road.slice()
}

test('Each marked crossing is on a straight and advances from the front tires to the rear', () => {
  for (const city of cities) {
    const track = cityPath(city.id)
    assert(track.crossings.length > 0)
    for (const { d, road } of track.crossings) {
      assert(city.roads.includes(road))
      assert(track.pieces.some(p => !p.r && p.start < d - 1.5 && p.limit > d + 1.5))
    }
  }
  assert.equal(crossingHeight(0), 32)
  assert.equal(crossingHeight(-1.5), 0)
  assert.equal(crossingHeight(1.5), 0)
  const run = start()
  const d = run.track.crossings[0].d
  assert.equal(d, 96)
  assert.deepEqual(sample(run, d - stock.wheelbase / 2), [32, 32, 0, 0])
  assert.deepEqual(sample(run, d + stock.wheelbase / 2), [0, 0, 32, 32])
  assert.deepEqual(sample(run, d + 6), [0, 0, 0, 0])
  assert.deepEqual(sample(start(stock, 'drag'), d - stock.wheelbase / 2, -3), [0, 0, 0, 0])
})

test('Hitting the right kerb compresses only the right side, and recovery clears the bump', () => {
  for (const [id, height] of [
    ['la', 72],
    ['circuit', 38]
  ]) {
    const run = start(stock, id)
    const bump = sample(run, 35, run.track.width / 2 - 0.66)
    assert.deepEqual(bump, [0, height, 0, height])
    const { player } = run.heat
    assert(player.compression[1] > player.compression[0])
    run.heat.recover()
    assert.deepEqual(player.road, [0, 0, 0, 0])
    assert.deepEqual(player.compression, [0, 0, 0, 0])
  }
})

test('Lowered GT-R rubs at the first LA crossing. Firmer rear springs clear the same road', () => {
  for (const stiffness of [100, 200]) {
    const spec = specFor(carById('gtr'), {
      parts: ['suspension'],
      fitment: { ride: -35 },
      alignment: { rear: { offset: -35, stiffness } }
    })
    const { heat } = start(spec)
    const { player, tires } = heat
    for (let i = 0; i < 1700 && heat.progress < 90; i++) heat.tick(gas)
    assert(heat.progress >= 90)
    assert(tires.every(t => t.peak === 0))
    for (let i = 0; i < 240 && heat.progress < 110; i++) heat.tick(gas)
    assert(heat.progress >= 110)
    assert(player.clearance.every(t => t.gap > 0))
    assert(tires.slice(0, 2).every(t => t.peak === 0))
    for (const tire of tires.slice(2)) {
      if (stiffness === 100) {
        assert(tire.peak > 0)
        assert.equal(tire.zone, 'Fender lip')
        assert(heat.elapsed - tire.last < 1)
      } else assert.equal(tire.peak, 0)
    }
  }
})

test('Contact while parked costs no tread. Driving and recovering retain accumulated tire wear', () => {
  const spec = specFor(carById('gtr'), { alignment: { front: { offset: 35 } } })
  const startWear = [0.15, 0.13, 0.09, 0.08]
  const { heat } = start({ ...spec, wear: startWear })
  const { player, tires } = heat
  for (let i = 0; i < 120; i++) heat.tick(idle)
  assert(tires[0].peak > 0)
  assert.deepEqual(player.wear, startWear)
  for (let i = 0; i < 360; i++) heat.tick(gas)
  const used = player.wear.slice()
  assert(used[0] - startWear[0] > used[2] - startWear[2])
  assert.deepEqual(
    tires.map(t => t.start),
    startWear
  )
  heat.recover()
  assert.deepEqual(player.wear, used)
  assert(tires[0].peak > 0)
})
