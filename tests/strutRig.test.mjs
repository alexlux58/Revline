import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { makeCar } from '../src/car.js'
import { cars, specFor } from '../src/catalog.js'
import { limits } from '../src/fitment.js'
import { poseWheels } from '../src/wheels.js'
import { inspectClearance } from '../src/clearance.js'
import { makeStrutRig } from '../src/strutRig.js'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)
function update(rig, model, spec, steer = 0, travel = [0, 0, 0, 0]) {
  const contacts = inspectClearance(spec, steer, travel)
  poseWheels(model, spec, steer, travel)
  rig.userData.update(model, spec, { steer, travel, contacts, cutaway: true })
  rig.updateMatrixWorld(true)
  return contacts
}

test('Compress only the left-front coil, keep the tower fixed, restore it, and move offset without moving the spring', () => {
  const spec = specFor(cars.find(c => c.id === 'gtr'))
  const model = makeCar(spec),
    rig = makeStrutRig()
  update(rig, model, spec)
  const top = rig.getObjectByName('FL upper mount')
  const base = rig.getObjectByName('FL lower perch')
  const upper = top.position.clone(),
    lower = base.position.clone()
  const wheel = model.children[2]
  const x = wheel.position.x
  const length = code => rig.getObjectByName(code + ' spring').morphTargetInfluences[0]
  const initial = length('FL')
  const buffers = rig.children.map(m => m.geometry)
  update(rig, model, spec, 0.44, [70, 0, 0, 0])
  close(base.position.y - lower.y, 0.07)
  close(upper.distanceTo(top.position), 0)
  assert(length('FL') < initial)
  close(length('FR'), initial)
  const offset = { ...spec, alignment: { front: { offset: 35 } } }
  const [contact] = update(rig, model, offset)
  assert.equal(contact.zone, 'Spring seat')
  close(contact.gap / 1000, lower.x - 0.081 - contact.x)
  close(base.position.distanceTo(lower), 0)
  close(wheel.position.x - x, 0.035)
  close(length('FL'), initial)
  assert(rig.children.every((m, i) => m.geometry === buffers[i]))
})

test('Coils meet both seats at the highest and lowest settings across every body', () => {
  const rig = makeStrutRig()
  for (const car of cars) {
    const spec = specFor(car),
      model = makeCar(spec)
    const range = limits(spec)
    for (const [ride, travel] of [
      [range.max, 0],
      [range.min, 99]
    ]) {
      model.children[0].position.y = ride / 1000
      update(rig, model, spec, -0.535, Array(4).fill(travel))
      for (const part of rig.children) {
        if (part.isInstancedMesh) assert(part.instanceMatrix.array.every(Number.isFinite))
      }
      for (const code of ['FL', 'FR', 'RL', 'RR']) {
        const coil = rig.getObjectByName(code + ' spring')
        const count = coil.geometry.attributes.position.count
        for (const [start, name] of [
          [0, ' lower perch'],
          [count - 10, ' upper mount']
        ]) {
          const center = new Vector3()
          for (let i = 0; i < 10; i++) center.add(coil.getVertexPosition(start + i, new Vector3()))
          center.divideScalar(10).applyMatrix4(coil.matrixWorld)
          const local = rig.getObjectByName(code + name).worldToLocal(center)
          close(local.y, 0)
          close(Math.hypot(local.x, local.z), 0.061)
        }
      }
    }
  }
})
