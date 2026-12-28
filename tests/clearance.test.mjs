import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { cars, specFor } from '../src/catalog.js'
import { makeCar } from '../src/car.js'
import { limits } from '../src/fitment.js'
import { halfTrack, inspectClearance } from '../src/clearance.js'
import { poseWheels } from '../src/wheels.js'

const close = (actual, expected, error = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < error, actual + ' vs ' + expected)
const gtr = specFor(cars.find(car => car.id === 'gtr'))
const setup = (front = {}, rear = {}, car = gtr) => ({ ...car, alignment: { front, rear } })
const minGap = state => Math.min(...state.map(p => p.gap))

test('Original tire envelopes clear the whole steering sweep on all chassis and both flare packages', () => {
  for (const car of cars) {
    const base = makeCar(specFor(car))
    for (let axle = 0; axle < 2; axle++) close(halfTrack(car, axle), base.children[axle * 2 + 3].position.x)
    for (const wide of ['stock', 'smooth', 'rivet']) {
      const height = limits(car, { wide }).min
      const standard = specFor(car, { fitment: { wide } })
      const low = specFor(car, { fitment: { wide, ride: height }, parts: ['suspension'] })
      const buffer = inspectClearance(low)
      for (let n = -11; n <= 11; n++) {
        const steer = (0.535 * n) / 11
        const corner = inspectClearance(low, steer, undefined, buffer)
        assert.equal(corner, buffer)
        assert(minGap(corner) > 0, car.id + ' ' + wide + ' at minimum height')
        const compressed = inspectClearance(standard, steer, [30, 30, 30, 30], buffer)
        assert(minGap(compressed) > 0, car.id + ' ' + wide + ' compressed')
      }
    }
  }
})

test('Signed distances distinguish rubbing on the seat, liner, arch and roof and clear on reset', () => {
  const inward = inspectClearance(setup({ offset: 35 }))
  assert.equal(inward[0].zone, 'Spring seat')
  assert(inward[0].gap < 0 && inward[1].gap < 0 && inward[2].gap > 0)
  const outward = setup({ offset: -45 })
  assert(minGap(inspectClearance(outward)) > 0)
  const right = inspectClearance(outward, 0.535)
  assert.equal(right[0].zone, 'Inner liner')
  assert(right[0].gap < 0)
  const left = inspectClearance(outward, -0.535)
  close(left[1].gap, right[0].gap)
  close(left[1].x, -right[0].x)
  close(left[1].z, right[0].z)
  const rear = setup({}, { offset: -40 })
  const strike = inspectClearance(rear, 0, [0, 0, 70, 0])
  assert.equal(strike[2].zone, 'Fender lip')
  assert(strike[2].gap < 0 && strike[3].gap > 0)
  const tucked = inspectClearance(setup({ camber: -3 }), 0, [100, 0, 0, 0])
  assert.equal(tucked[0].zone, 'Upper liner')
  assert(tucked[0].gap < 0 && tucked[1].gap > 0)
  assert(minGap(inspectClearance(gtr)) > 0)
})

test('Camber, toe, offset, steering and travel pose both axles, leaving the flares and brake clocking fixed', () => {
  const original = specFor(cars[0], { fitment: { wide: 'smooth', kit: 'race' } })
  const spec = setup({ camber: -5, toe: 0.8, offset: -24 }, { camber: 2.5, toe: -0.4, offset: 18 }, original)
  const car = makeCar(spec),
    standard = makeCar(original)
  const panels = c => c.children[0].getObjectByName('Fitted body panels').geometry.attributes.position.array
  assert.deepEqual(panels(car), panels(standard))
  const pivots = car.children.slice(2)
  for (const [i, pivot] of pivots.entries()) {
    const side = i % 2 ? 1 : -1
    const top = new Vector3(0, 1, 0).applyQuaternion(pivot.quaternion)
    const forward = new Vector3(0, 0, -1).applyQuaternion(pivot.quaternion)
    assert((i < 2 ? -side : side) * top.x > 0)
    assert((i < 2 ? -side : side) * forward.x > 0)
    close(Math.abs(pivot.position.x), halfTrack(spec, i >> 1), 0.00001)
  }
  const travel = [35, 0, 80, -10]
  poseWheels(car, spec, -0.5, travel)
  car.updateMatrixWorld(true)
  const checked = inspectClearance(spec, -0.5, travel)
  for (const [i, p] of pivots.entries()) {
    const tire = p.getObjectByName('Radial tire')
    const bounds = new Box3().setFromObject(tire, true)
    close(bounds.min.y, travel[i] / 1000, 1e-6)
    const c = checked[i]
    close(p.rotation.y, -c.turn)
    const point = p.worldToLocal(new Vector3(c.x, c.y, c.z))
    assert(Math.abs(point.x) <= p.userData.widthMM / 2000 + 0.00001)
    assert(Math.hypot(point.y, point.z) <= spec.radius + 0.00001)
  }
  car.userData.update({ speed: 18, steer: -0.5, compression: travel }, false, 1 / 60)
  assert(pivots.every(p => p.children[0].rotation.x < 0))
  assert(pivots.every((p, i) => p.children[1].rotation.x === standard.children[i + 2].children[1].rotation.x))
  poseWheels(car, original)
  for (const [i, p] of pivots.entries()) {
    close(p.position.distanceTo(standard.children[i + 2].position), 0)
    close(p.rotation.y, 0)
    close(p.rotation.z, 0)
  }
})

test('Race tire centers follow the road and only the sprung displacement remains on the body', () => {
  const car = makeCar(gtr)
  const state = { speed: 3, road: [32, 32, 32, 32], compression: [22, 22, 22, 22], bump: [22, 22, 22, 22] }
  const update = () => car.userData.update(state, false, 1 / 60)
  update()
  for (const pivot of car.children.slice(2)) close(pivot.position.y, gtr.radius + 0.032)
  close(car.children[0].position.y, 0.01)
  state.road.fill(0)
  state.bump.fill(0)
  state.compression = [20, -20, 20, -20]
  for (let n = 0; n < 120; n++) update()
  close(car.children[0].position.y, 0)
  assert(car.children[0].rotation.z > 0)
  for (const pivot of car.children.slice(2)) close(pivot.position.y, gtr.radius)
})
