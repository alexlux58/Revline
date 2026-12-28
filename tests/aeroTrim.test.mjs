import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { makeCar } from '../src/car.js'

const create = (car, fitment, livery) => makeCar(specFor(car, { fitment, livery })).children[0]
const aero = body => body.children.filter(m => m.name.startsWith('Aero · '))

test('Every shell accepts the hood and spoiler surfaces on the correct end, with finite normals', () => {
  for (const car of cars) {
    const body = create(car, { hood: 'vented', spoiler: 'gt' })
    const meshes = aero(body)
    assert.equal(meshes.length, 2, car.id)
    for (const m of meshes) {
      const g = m.geometry
      g.computeBoundingBox()
      assert(g.boundingBox.min.z < -1.15 && g.boundingBox.max.z > 1.45, car.id)
      assert(g.boundingBox.min.y > 0.36 && g.boundingBox.max.y < 2.42, car.id)
      assert(g.attributes.normal.array.every(Number.isFinite), car.id)
    }
    assert(meshes[0].geometry.attributes.uv.array.every(Number.isFinite))
  }
})
test('Removing a factory blade during preview preserves the original and later factory builds', () => {
  for (const car of cars.filter(c => ['gtr', 'skyline', 'svj', 'one1'].includes(c.id))) {
    const original = create(car)
    const snapshot = original.children.map(m => m.geometry.index?.array.slice())
    const custom = create(car, { hood: 'carbon', spoiler: 'lip' })
    assert(aero(custom).some(m => m.material.map?.isDataTexture))
    const restored = create(car)
    assert.equal(aero(restored).length, 0)
    for (const [i, mesh] of original.children.entries()) {
      assert.deepEqual(mesh.geometry.index?.array, snapshot[i], car.id)
      assert.deepEqual(restored.children[i].geometry.index?.array, snapshot[i], car.id)
    }
  }
})
test('A scooped hood follows the body livery while brackets and wing keep their own material', () => {
  const car = cars.find(c => c.id === 'sxt')
  const body = create(car, { hood: 'scoop', spoiler: 'wing' }, { color: '#d51d21', wrap: 1 })
  const scoop = aero(body).find(m => m.userData.paint)
  const other = aero(body).filter(m => !m.userData.paint)
  assert.equal(scoop.material.color.getHexString(), 'd51d21')
  assert(scoop.geometry.attributes.rlRest)
  assert.equal(other.length, 2)
  body.userData.updateFinish({ color: '#e7f741', wrap: 2 })
  assert.equal(scoop.material.color.getHexString(), 'e7f741')
  assert(other.every(m => !m.geometry.attributes.rlRest))
})
