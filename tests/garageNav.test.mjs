import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { buildGarageWorld } from '../src/garageWorld.js'
import { gap, navigable, slide, walkPath } from '../src/garageNav.js'
import { initial, carById, gear } from '../src/economy.js'
import { specFor } from '../src/catalog.js'

// Skip drawing decals in Node. The real scene builder supplies every station
// and equipment footprint, including the purchased crane and jack stands.
function garage() {
  const previous = globalThis.document
  const context = new Proxy({}, { get: () => () => ({ addColorStop() {} }) })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    return buildGarageWorld(new Scene(), { tools: gear.map(tool => tool.id) })
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
}

const { blocks, stations } = garage()
const spawn = { id: 'spawn', x: 2.3, z: -4.2 }
const fleet = initial().fleet
// Same active, next and previous vehicle placements as the garage view.
for (const [x, unit] of [
  [0, fleet[0]],
  [-7, fleet[1]],
  [7, fleet.at(-1)]
]) {
  const spec = specFor(carById(unit.id), unit.build)
  blocks.push({ x, z: 0, w: x === 0 ? 2.36 : 2.78, d: spec.wheelbase + 2.21 })
  stations.push({ id: unit.id, x: x + (x > 0 ? -1 : 1) * 1.85, z: -1.9 })
}

test('Walk targets are clear of vehicles, equipment and walls', () => {
  assert.deepEqual(
    stations
      .slice(0, -3)
      .map(s => s.id)
      .sort(),
    ['academy', 'race', 'tools', 'tuning', 'workshop']
  )
  for (const p of [spawn, ...stations]) assert.ok(navigable(p, blocks), p.id)
  for (const b of blocks) assert.equal(navigable(b, blocks), false)
  for (const sign of [-1, 1]) {
    assert.equal(navigable({ x: sign * 12, z: 0 }, blocks), false)
    assert.equal(navigable({ x: 2, z: sign * 10 }, blocks), false)
  }
})

test('A long step slides along a parked car and cannot tunnel through a workbench', () => {
  const p = { x: -2, z: -1 }
  slide(p, 5, 2, blocks)
  assert.ok(p.x < -1.51 && p.x > -1.65 && Math.abs(p.z - 1) < 1e-6)
  const work = stations.find(s => s.id === 'workshop')
  const before = { ...work }
  slide(before, 0, 6, blocks)
  assert.ok(before.z > work.z && before.z < 8.53)
  assert.ok(navigable(before, blocks))
})

test('Every station and parked car can be reached on foot from spawn and every other destination', () => {
  for (const start of [spawn, ...stations])
    for (const goal of stations) {
      if (start === goal) continue
      const route = start.id + ' to ' + goal.id
      const path = walkPath(start, goal, blocks)
      const p = { ...start }
      // Match the 60 Hz walking controller and its waypoint arrival tolerance.
      for (let i = 0; i < 1200 && path.length; i++) {
        const target = path[0]
        const factor = Math.min(1, 3.65 / 60 / gap(p, target))
        slide(p, (target.x - p.x) * factor, (target.z - p.z) * factor, blocks)
        assert.ok(navigable(p, blocks), route + ' entered an obstacle')
        if (gap(p, target) < 0.075) path.shift()
      }
      assert.ok(gap(p, goal) < 0.075, route + ' stalled at ' + JSON.stringify(p))
    }
})
