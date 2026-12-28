import test from 'node:test'
import assert from 'node:assert/strict'
import { cars, specFor } from '../src/catalog.js'
import { makeCar } from '../src/car.js'
import { limits } from '../src/fitment.js'

const fitted = 'Fitted body panels'
const trim = 'Carbon trim'
const hardware = 'Fitting hardware'

// Inverse-rotate vertices into the steering knuckle frame. A cylinder
// encloses the tire, including the rounded tread shoulders. This checks
// the new panels at rest, before any pitch or roll is applied.
function steeringClearance(car, spec, body, pivot) {
  let gap = Infinity
  const half = pivot.userData.widthMM / 2000
  const panels = [fitted, trim, hardware].map(name => body.getObjectByName(name).geometry.attributes.position)
  // Mirror symmetry lets the left knuckle test both inside and outside angles.
  for (let step = -11; step <= 11; step++) {
    car.userData.update({ speed: 0, steer: (0.535 * step) / 11 }, false, 1 / 120)
    const cos = Math.cos(pivot.rotation.y),
      sin = Math.sin(pivot.rotation.y)
    for (const p of panels)
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) - pivot.position.x,
          z = p.getZ(i) - pivot.position.z
        if (Math.abs(x * cos - z * sin) > half) continue
        const y = p.getY(i) + body.position.y - pivot.position.y
        gap = Math.min(gap, Math.hypot(y, z * cos + x * sin) - spec.radius)
      }
  }
  return gap
}

test('Lower aero panels and both types of flare clear the road and tires at 23 steering positions on every model', () => {
  for (const c of cars)
    for (const wide of ['smooth', 'rivet']) {
      const ride = limits(c, { wide }).min
      const s = specFor(c, { parts: ['suspension'], fitment: { wide, ride, kit: 'race' } })
      const car = makeCar(s)
      const [body, , front, , rear] = car.children
      const label = c.id + ' ' + wide
      assert.equal(body.position.y, ride / 1000, label)
      let low = Infinity,
        gap = Infinity
      for (const name of [fitted, trim, hardware]) {
        const mesh = body.getObjectByName(name)
        assert(mesh?.isMesh, label + ' ' + name)
        const p = mesh.geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          const x = Math.abs(p.getX(i)),
            y = p.getY(i) + body.position.y,
            z = p.getZ(i)
          const pivot = z < 0 ? front : rear
          low = Math.min(low, y)
          if (Math.abs(x - Math.abs(pivot.position.x)) < pivot.userData.widthMM / 2000)
            gap = Math.min(gap, Math.hypot(z - pivot.position.z, y - s.radius) - s.radius)
        }
      }
      assert(low > 0.039, label + ' static clearance ' + low)
      assert(gap > 0, label + ' tire gap ' + gap)
      const turning = steeringClearance(car, s, body, front)
      assert(turning > 0.002, label + ' steering clearance ' + turning)
    }
})

test('Street and track kits have different profiles, bolt hardware and paintable geometry', () => {
  const c = cars.find(c => c.id === 'gtr')
  const body = (kit, wide) =>
    makeCar(specFor(c, { fitment: { kit, wide }, livery: { color: '#3fa321', wrap: 1 } })).children[0]
  const stock = body('stock', 'stock')
  assert.equal(stock.getObjectByName(fitted), undefined)
  const extents = (g, name) => {
    const m = g.getObjectByName(name)
    m.geometry.computeBoundingBox()
    return m.geometry.boundingBox
  }
  const street = body('street', 'stock'),
    race = body('race', 'stock')
  assert(extents(race, trim).min.z < extents(street, trim).min.z - 0.035)
  const molded = body('stock', 'smooth'),
    bolted = body('stock', 'rivet')
  assert(extents(bolted, fitted).max.x > extents(molded, fitted).max.x + 0.02)
  assert.equal(molded.getObjectByName(hardware), undefined)
  assert(bolted.getObjectByName(hardware).isMesh)
  const skin = bolted.getObjectByName(fitted)
  assert.equal(skin.material.color.getHexString(), '3fa321')
  assert(skin.geometry.attributes.rlRest)
  bolted.userData.updateFinish({ color: '#0077aa', wrap: 3 })
  assert.equal(skin.material.color.getHexString(), '0077aa')
  assert(!bolted.getObjectByName(hardware).geometry.attributes.rlRest)
})
