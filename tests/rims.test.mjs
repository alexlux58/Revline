import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cars, specFor } from '../src/catalog.js'
import { suspension, colorWheels, fittedSizes, fitments } from '../src/wheels.js'

const designs = ['five', 'mesh', 'split', 'dish', 'rally']
const build = spec => suspension(spec, new T.Group(), 1, false, spec.body === 'truck')
const stock = id => specFor(cars.find(c => c.id === id))
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' differs from ' + b)

test('All wheel designs have distinct spoke geometry and independent paintable faces', () => {
  for (const id of ['miata', 'supra', 'trx']) {
    const shapes = new Set()
    const spec = stock(id)
    for (const rim of ['stock', ...designs]) {
      const wheels = build({ ...spec, fitment: { rim } })
      const { pivot, wheel } = wheels[0]
      const g = wheel.geometry
      const positions = g.attributes.position
      assert.ok(positions.array.every(Number.isFinite))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      assert.ok(g.index.array.every(i => i < positions.count))
      assert.equal(pivot.userData.rimDesign, rim)
      assert.equal(pivot.children.length, 2)
      assert.equal(wheel.children.length, 1)
      assert.equal(wheel.geometry, wheels[1].wheel.geometry)
      shapes.add(positions.count)
      const factory = g.attributes.color.array.slice()
      colorWheels(wheels, { rim: '#bf230f', caliper: '#edc734' })
      assert.notDeepEqual(g.attributes.color.array, factory)
      assert.equal(pivot.children[1].geometry.attributes.color.version, 1)
      colorWheels(wheels, {})
      assert.deepEqual(g.attributes.color.array, factory)
    }
    assert.equal(shapes.size, 6)
  }
})

test('Plus sizing keeps the tire outer diameter and brake geometry fixed', () => {
  for (const id of ['miata', 'm3', 'gtr', 'raptor']) {
    const base = stock(id)
    const wheels = build(base)
    for (const inch of [1, 2]) {
      const pairs = build({ ...base, fitment: { rim: 'mesh', inch } })
      for (const [idx, { pivot, wheel }] of pairs.entries()) {
        const previous = wheels[idx].pivot
        assert.equal(pivot.userData.rimInches, previous.userData.rimInches + inch)
        assert.deepEqual(
          pivot.children[1].geometry.attributes.position.array,
          previous.children[1].geometry.attributes.position.array
        )
        near(new T.Box3().setFromObject(wheel.children[0]).max.y, base.radius)
        const oldRadius = new T.Box3().setFromObject(wheels[idx].wheel).max.y
        near(new T.Box3().setFromObject(wheel).max.y, oldRadius)
        const lip = geometry => {
          const p = geometry.attributes.position
          let r = 0
          for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getY(i), p.getZ(i)))
          return r
        }
        near(lip(wheel.geometry) - lip(wheels[idx].wheel.geometry), inch * 0.0127)
      }
    }
  }
})

test('All vehicles retain axle stagger and move their tire centers outward by the specified track offset', () => {
  for (const c of cars) {
    const base = specFor(c)
    const [f, r, fw, rw] = fitments[c.id]
    const stockWheels = build(base)
    for (const [wide, trackOut, increase] of [
      ['smooth', 0.045, 20],
      ['rivet', 0.075, 30]
    ]) {
      const spec = { ...base, fitment: { rim: 'split', wide }, trackOut }
      assert.deepEqual(fittedSizes(spec), [f, r, fw + increase, rw + increase])
      const wheels = build(spec)
      for (const [idx, { pivot, front }] of wheels.entries()) {
        const center = stockWheels[idx].pivot.position
        near(pivot.position.x, center.x + Math.sign(center.x) * trackOut)
        near(pivot.position.z, center.z)
        near(pivot.position.y, spec.radius)
        assert.equal(pivot.userData.widthMM, (front ? fw : rw) + increase)
      }
    }
    assert.deepEqual(fittedSizes(base), fitments[c.id])
  }
})
