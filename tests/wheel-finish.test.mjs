import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { suspension, colorWheels } from '../src/wheels.js'
import { specFor } from '../src/catalog.js'
import { carById } from '../src/economy.js'

function assemble(id, omitBrakes = false) {
  const spec = { ...specFor(carById(id)), omitBrakes }
  return suspension(spec, new T.Group(), 1, false, spec.body === 'truck')
}
const colors = mesh => mesh.geometry.attributes.color
const vertex = (mesh, i) => new T.Color().fromBufferAttribute(colors(mesh), i)

test('Rim paint preserves recessed spoke shading, rotor, hub, rubber and rotating mesh', () => {
  const wheels = assemble('supra')
  assert.notEqual(wheels[0].wheel.geometry, wheels[2].wheel.geometry)
  const snapshots = wheels.map(({ pivot, wheel }) => {
    wheel.rotation.x = 0.79
    return {
      original: colors(wheel).array.slice(),
      tire: colors(wheel.children[0]).array.slice(),
      brake: colors(pivot.children[1]).array.slice(),
      mesh: wheel.geometry
    }
  })
  const look = { rim: '#ccaadd' }
  colorWheels(wheels, look)
  colorWheels(wheels, look)
  for (const [i, { pivot, wheel }] of wheels.entries()) {
    const { mesh, original, tire, brake } = snapshots[i]
    assert.equal(wheel.geometry, mesh)
    assert.equal(wheel.rotation.x, 0.79)
    assert.equal(pivot.children.length, 2)
    assert.equal(colors(wheel).version, 1)
    assert.deepEqual(colors(wheel.children[0]).array, tire)
    assert.deepEqual(colors(pivot.children[1]).array, brake)
    const pos = mesh.attributes.position
    let face = 0,
      edge = 0,
      unchanged = 0
    for (let j = 0; j < pos.count; j++) {
      const c = vertex(wheel, j)
      if (c.getHex() === 0xccaadd) face++
      if (Math.abs(c.r - 0.12 * new T.Color(0xccaadd).r) < 1e-6) edge++
      // The disc, cap and lug nuts all sit inside the front plane of the wheel.
      if (pos.getX(j) < 0.02 || Math.hypot(pos.getY(j), pos.getZ(j)) < 0.06) {
        assert.deepEqual(colors(wheel).array.subarray(3 * j, 3 * j + 3), original.subarray(3 * j, 3 * j + 3))
        unchanged++
      }
    }
    assert.ok(face > 120 && edge > 100 && unchanged > 1000)
  }
  colorWheels(wheels, { rim: 'stock' })
  for (const [i, { wheel }] of wheels.entries()) assert.deepEqual(colors(wheel).array, snapshots[i].original)
})

test('Calipers are independent, fixed, restorable, and local to one car', () => {
  for (const id of ['one1', 'raptor']) {
    const wheels = assemble(id)
    const brake = wheels[0].pivot.children[1]
    const factory = colors(brake).array.slice()
    const rival = assemble(id)
    colorWheels(wheels, { caliper: '#ffaa00' })
    for (const { pivot, wheel } of wheels) {
      const fixed = pivot.children[1]
      assert.equal(fixed.parent, pivot)
      assert.equal(colors(wheel).version, 0)
      assert.equal(colors(fixed).version, 1)
      assert.equal(vertex(fixed, 15).getHex(), 0xffaa00)
      assert.deepEqual(colors(fixed).array.slice(-36), factory.slice(-36))
    }
    assert.deepEqual(colors(rival[0].pivot.children[1]).array, factory)
    colorWheels(wheels, { rim: '#ff0011', caliper: '#4400ff' })
    assert.equal(vertex(brake, 15).getHex(), 0x4400ff)
    colorWheels(wheels, { rim: '#ff0011' })
    assert.deepEqual(colors(brake).array, factory)
  }
})

test('Unfinished chassis tolerate omitted brakes and partial saved designs', () => {
  const wheels = assemble('sxt', true)
  const rim = colors(wheels[0].wheel)
  const factory = rim.array.slice()
  colorWheels(wheels, { rim: 'invalid', caliper: '#ff0000' })
  assert.equal(rim.version, 0)
  colorWheels(wheels, { rim: '#ff0000', caliper: '#ffaa00' })
  assert.notDeepEqual(rim.array, factory)
  colorWheels(wheels)
  assert.deepEqual(rim.array, factory)
})
