// Regenerate the lab's embedded readings without bundling Three.js or a live save.
import { setAxle } from '../../src/alignment.js'
import { setFit } from '../../src/fitment.js'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { specFor } from '../../src/catalog.js'
import { initial, invoice, carById } from '../../src/economy.js'
import { createVehicle, stepVehicle } from '../../src/physics.js'
import { STEP } from '../../src/heat.js'
import { drivingGuide } from '../../src/drivingGuide.js'
import { course } from '../../src/events.js'
import { poseAt } from '../../src/alignmentChecks.js'
import { deliver } from '../../src/nitrous.js'

const car = carById('gtr')
const stock = specFor(car)
const track = course('la')
const mph = 0.44704
const tenth = x => Math.round(x * 10) / 10

function braking(adhesion, digitalBrake) {
  const v = createVehicle(stock)
  const keys = { mode: 'auto', throttle: 1, digitalSteer: true, steer: 0 }
  for (let i = 0; i < 2400 && v.speed < 90 * mph; i++) stepVehicle(v, keys, STEP, 1, adhesion)
  assert.ok(v.speed >= 90 * mph && v.speed < 91 * mph)
  const start = v.z
  const samples = []
  for (let tick = 0; tick <= 600; tick++) {
    if (tick) stepVehicle(v, { ...keys, digitalBrake, brake: 1 }, STEP, 1, adhesion)
    if (tick % 12 === 0)
      samples.push([tenth(v.speed / mph), tenth(v.z - start), Math.round(v.rpm), v.gear, v.throttle, v.brake])
  }
  return samples
}

function corner(adhesion, wear) {
  // Sample the first right from the same point, 100 metres before turn-in.
  // Reset the guide to avoid carrying its brake-hold latch between trials.
  const rows = []
  for (let speed = 40; speed <= 110; speed += 2) {
    const g = drivingGuide(track, stock, adhesion)
    const bend = g.turns[0]
    assert.equal(bend.r, 72)
    const a = g.read({ speed: speed * mph, damage: 0, wear: [wear, wear, wear, wear] }, bend.start - 100)
    rows.push([tenth(a.target / mph), tenth(a.brakingDistance), a.phase])
  }
  return rows
}

function suspension(stiffness) {
  const garage = initial()
  const unit = garage.fleet[0]
  assert.equal(unit.id, car.id)
  const draft = structuredClone(unit.build)
  setFit(draft, 'ride', -25)
  setAxle(draft, 'front', { offset: -15, stiffness })
  const { spec } = invoice(garage, unit, draft)
  return Array.from({ length: 26 }, (_, i) => {
    const p = poseAt(spec, -100, 2 * i)
    return [tenth(p.travel[0]), tenth(p.contacts[0].gap), p.contacts[0].zone]
  })
}

// Clamp RPM and gear on a virtual bench to isolate the controller. One trial
// holds X throughout. In the other, let go for two seconds at the same load.
function nitrous(kit, pause) {
  const garage = initial()
  const unit = garage.fleet[0]
  const draft = { ...unit.build, parts: [kit, 'cooling', 'driveline'] }
  const { issues, spec } = invoice(garage, unit, draft)
  assert.deepEqual(issues, [])
  const v = createVehicle(spec)
  v.rpm = 5000
  v.gear = 3
  const rows = []
  for (let tick = 0; tick <= 13 * 120; tick++) {
    const release = pause && tick > 4 * 120 && tick <= 6 * 120
    const input = { nitrous: release ? 0 : 1, brake: 0, handbrake: 0 }
    const torque = tick ? deliver(v, input, STEP, 1, 0) : 0
    if (tick % 12 === 0) {
      const { power, lb, pressure, status } = v.bottle
      rows.push([tenth(power), Number(lb.toFixed(3)), tenth(pressure * 100), tenth(torque), status])
    }
  }
  return rows
}

const data = {
  runs: [1, 0.76].map(surface => [braking(surface, true), braking(surface, false)]),
  bends: [1, 0.76].map(surface => [corner(surface, 0), corner(surface, 0.7)]),
  springs: [75, 100, 175].map(suspension),
  shots: ['nos50', 'nos100'].map(kit => [nitrous(kit, false), nitrous(kit, true)])
}
for (const [held, split] of data.shots) {
  assert.ok(held[1][0] > 0 && held[1][0] < held[6][0])
  assert.equal(split[40][1], split[60][1])
  assert.ok(split[40][2] < split[60][2])
  assert.equal(held.at(-1)[0], 0)
  assert.ok(split.at(-1)[0] > 0)
}
assert.ok(data.runs[0][0][10][0] < data.runs[0][1][10][0])
assert.ok(data.runs[0][0][50][1] < data.runs[1][0][50][1])
assert.ok(data.springs[0][16][1] < 0 && data.springs[2][16][1] > 0)
const path = new URL('lab.html', import.meta.url)
const original = readFileSync(path, 'utf8')
const tag = '<script id="readings" type="application/json">'
const start = original.indexOf(tag) + tag.length
const end = original.indexOf('</script>', start)
assert.ok(start >= tag.length && end > start)
const output =
  original.slice(0, start) + JSON.stringify(data).replaceAll('<', '\\u003c') + original.slice(end)
if (process.argv.includes('--write')) writeFileSync(path, output)
else assert.ok(output === original, 'Readings differ. Review the model and regenerate with --write.')
console.log('Brake, corner, suspension and nitrous samples verified.')
for (const [surface, [good, fault]] of data.runs.entries()) {
  console.log(
    surface ? 'Wet' : 'Dry',
    'mph at 1 s',
    good[10][0],
    'fault',
    fault[10][0],
    'distance at rest',
    good.at(-1)[1],
    'm'
  )
}
console.log(
  'Front left at a 32 mm bump',
  data.springs.map(row => row[16])
)
console.log(
  'At 96 mph and 100 m to turn-in',
  data.bends.map(row => row[0][28])
)
