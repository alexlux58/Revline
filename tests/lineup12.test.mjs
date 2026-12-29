import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cars, specFor } from '../src/catalog.js'
import { makeCar } from '../src/car.js'
import { lineupDetails } from '../src/lineupDetails.js'
import { releaseScene } from '../src/studio.js'

const ratings = {
  crv: [2025, 204, 'FWD', 34350],
  civicR: [2025, 315, 'FWD', 45595],
  gti: [2025, 241, 'FWD', 32445],
  gt3rs: [2023, 518, 'RWD', 223800],
  lfa: [2012, 552, 'RWD', 375000],
  blackwing: [2022, 668, 'RWD', 84990],
  trackhawk: [2018, 707, 'AWD', 85900]
}
const get = id => cars.find(c => c.id === id)
test('Every 0.12 showroom entry has the selected US trim, a stable ID and game-rendered art', () => {
  assert.deepEqual(Object.keys(lineupDetails), Object.keys(ratings))
  for (const [id, rating] of Object.entries(ratings)) {
    const s = specFor(get(id))
    assert.deepEqual([s.year, s.hp, s.drive, s.price], rating, id)
    assert.deepEqual(s.issues, [])
    const image = readFileSync(new URL('../public/art/bay-' + id + '.webp', import.meta.url))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP', id)
  }
  assert.equal(specFor(get('crv')).gearbox.hybrid, true)
  assert.equal(specFor(get('gt3rs')).mount, 'rear')
  assert.equal(specFor(get('blackwing'), { gearbox: 'bw10' }).ratios.length, 10)
})

test('Each 0.12 body can be wrapped and its brake lights are independently animated', () => {
  for (const id of Object.keys(ratings)) {
    const s = specFor(get(id), { livery: { color: '#7e12d3', wrap: 1 } })
    const car = makeCar(s)
    const body = car.children[0]
    assert.ok(
      body.children.some(mesh => mesh.geometry.attributes.rlRest),
      id
    )
    const lamps = body.children.find(m => m.material.emissive?.r > 0.8).material
    car.userData.update({ speed: 0 }, false, 0.01)
    const dim = lamps.emissiveIntensity
    car.userData.update({ speed: 0 }, true, 0.01)
    assert.ok(lamps.emissiveIntensity > dim, id)
    car.userData.update({ speed: 0 }, false, 0.01)
    assert.equal(lamps.emissiveIntensity, dim, id)
    releaseScene(car)
  }
})
