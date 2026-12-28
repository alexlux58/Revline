import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { mechanism } from '../src/mechanisms.js'
import { specFor, cars } from '../src/catalog.js'

const spec = specFor(cars.find(c => c.id === 'gtr'))
const keys = [
  'engine',
  'gearbox',
  'brakes',
  'suspension',
  'cooling',
  'intake',
  'exhaust',
  'boost',
  'tires',
  'driveline',
  'wiring',
  'laptop',
  'suite',
  'jack',
  'crane'
]
function pose(m, t) {
  m.update(t)
  m.group.updateMatrixWorld(true)
  const result = []
  m.group.traverse(o => {
    if (o.isMesh) {
      result.push(...o.matrixWorld.elements)
      assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    }
  })
  return result
}

test('Every workshop assembly has finite bounds and repeatable eight-second motion', () => {
  for (const key of keys) {
    const model = mechanism(key, spec)
    const start = pose(model, 0)
    assert.ok(start.length >= 4 * 16, key)
    const bounds = new Box3().setFromObject(model.group, true)
    assert.ok(
      bounds
        .getSize(new Vector3())
        .toArray()
        .every(n => n > 0 && Number.isFinite(n)),
      key
    )
    const next = pose(model, 1.125)
    assert.notDeepEqual(next, start, key)
    assert.deepEqual(pose(model, 8), start, key)
    assert.deepEqual(pose(model, -6.875), next, key)
    if (model.explode) {
      model.explode(1)
      assert.notDeepEqual(pose(model, 0), start)
      model.explode(0)
      assert.deepEqual(pose(model, 0), start)
    }
  }
})

test('Four-stroke reference cylinder opens the correct valve and reverses at each dead centre', () => {
  const model = mechanism('engine', spec)
  for (const [t, phase, min, max, inlet, outlet] of [
    [0, 0, 2.19, 2.21, false, false],
    [1, 0, 1.66, 1.69, true, false],
    [2, 1, 1.27, 1.29, false, false],
    [3, 1, 1.66, 1.69, false, false],
    [4, 2, 2.19, 2.21, false, false],
    [5, 2, 1.66, 1.69, false, false],
    [6, 3, 1.27, 1.29, false, false],
    [7, 3, 1.66, 1.69, false, true]
  ]) {
    model.update(t)
    const s = model.samples[0]
    assert.equal(s.phase, phase)
    assert.ok(s.travel >= min && s.travel <= max)
    assert.equal(s.inlet > 1e-7, inlet)
    assert.equal(s.outlet > 1e-7, outlet)
  }
})

test('Both ends of each connecting rod stay on their pins for inline and V layouts', () => {
  for (const layout of ['I4', 'I6', 'V6', 'V8', 'V10', 'V12', 'F4', 'F6']) {
    const model = mechanism('engine', { engine: { name: 'Test ' + layout } })
    assert.equal(model.layout, layout)
    assert.equal(model.cylinders, Number(layout.slice(1)))
    const parts = model.samples.map((_, i) =>
      ['Crank pin ', 'Connecting rod ', 'Piston '].map(name => model.group.getObjectByName(name + i))
    )
    for (const t of [0, 0.418, 1.125, 2.5, 3, 4.98, 6.22, 7.97]) {
      model.update(t)
      model.group.updateMatrixWorld(true)
      for (const [pin, rod, piston] of parts) {
        const at = (part, y) => new Vector3(0, y, 0).applyMatrix4(part.matrixWorld)
        assert.ok(at(pin, 0.46).distanceTo(at(rod, 0)) < 1e-9, layout)
        assert.ok(at(rod, 1.74).distanceTo(at(piston, 0)) < 1e-9, layout)
      }
    }
  }
})

test('Engaged gears counter-rotate at their actual tooth-count ratios', () => {
  const m = mechanism('gearbox', spec)
  assert.equal(m.gearCount, spec.ratios.length)
  for (let i = 1; i <= m.gearCount; i++) {
    const ratio = m.setGear(i),
      a = m.group.getObjectByName('Drive ' + i),
      b = m.group.getObjectByName('Driven ' + i)
    assert.equal(ratio, b.userData.teeth / a.userData.teeth)
    assert.ok(Math.abs(1 - ratio / spec.ratios[i - 1]) < 0.065)
    m.update(0.25)
    const start = a.rotation.z,
      other = b.rotation.z
    m.update(0.75)
    assert.ok(Math.abs(a.rotation.z - start + ratio * (b.rotation.z - other)) < 1e-9)
  }
})
test('The supercharger and turbo assemblies both animate and have different geometry', () => {
  const turbo = mechanism('boost', spec)
  const blower = mechanism('boost', specFor(cars.find(c => c.id === 'hellcat')))
  assert.notEqual(turbo.kind, blower.kind)
  assert.notEqual(pose(turbo, 0).length, pose(blower, 0).length)
  assert.notDeepEqual(pose(blower, 1.2), pose(blower, 8))
})
test('The spark and moving gas particles survive mesh batching in the visible engine', () => {
  const model = mechanism('engine', spec)
  const spark = model.group.getObjectByName('Ignition 0')
  const inlet = model.group.getObjectByName('Intake 0:0')
  const outlet = model.group.getObjectByName('Exhaust 0:0')
  model.update(1.24)
  assert.ok(inlet.visible && !outlet.visible && !spark.visible)
  const pos = inlet.position.clone()
  model.update(1.4)
  assert.ok(inlet.position.distanceTo(pos) > 0.006)
  model.update(4.1)
  assert.ok(!inlet.visible && !outlet.visible && spark.visible && spark.scale.x > 0.8)
  model.update(7.1)
  assert.ok(!inlet.visible && outlet.visible && !spark.visible)
})

test('Engine metadata overrides the name and older fixtures can still identify pushrod engines', () => {
  const overhead = mechanism('engine', { engine: { name: 'Viper V10', layout: 'V6', pushrod: false } })
  assert.equal(overhead.layout, 'V6')
  assert.equal(overhead.pushrod, false)
  assert.ok(overhead.group.getObjectByName('Overhead cam pulley 0:1'))
  assert.equal(overhead.group.getObjectByName('Block camshaft'), undefined)
  for (const name of ['LS3 V8', 'LT1 V8', 'HEMI V8', 'Viper V10']) {
    const m = mechanism('engine', { engine: { name } })
    assert.equal(m.pushrod, true, name)
    assert.ok(m.group.getObjectByName('Block camshaft'), name)
    assert.equal(m.group.getObjectByName('Overhead cam pulley 0:1'), undefined, name)
  }
})

test('One block cam at half crank speed drives the lifters, rigid pushrods and rockers on both banks', () => {
  for (const layout of ['V8', 'V10']) {
    const m = mechanism('engine', { engine: { layout, pushrod: true } })
    const shaft = m.group.getObjectByName('Block camshaft')
    const crank = m.group.getObjectByName('Crankshaft')
    const links = m.samples.flatMap((sample, i) =>
      ['inlet', 'outlet'].map(port => {
        const part = name => m.group.getObjectByName(name + ' ' + i + ':' + port)
        return { sample, port, rocker: part('Rocker'), lifter: part('Lifter'), rod: part('Pushrod') }
      })
    )
    const start = pose(m, 0)
    for (const t of [0, 0.5, 1, 2.6, 3.42, 4.91, 6.4, 7, 7.5]) {
      m.update(t)
      m.group.updateMatrixWorld(true)
      assert.equal(shaft.rotation.z * 2, crank.rotation.z)
      for (const { sample, port, rocker, lifter, rod } of links) {
        const arm = (port === 'inlet' ? -0.246 : 0.246) - rocker.position.x
        const lower = rod.localToWorld(new Vector3())
        const upper = rod.localToWorld(new Vector3(0, rod.userData.length, 0))
        assert.ok(lower.distanceTo(lifter.getWorldPosition(new Vector3())) < 1e-9)
        assert.ok(upper.distanceTo(rocker.localToWorld(new Vector3(-arm, 0, 0))) < 1e-9)
        assert.ok(Math.abs(arm * Math.sin(rocker.rotation.z) + sample[port]) < 1e-9)
      }
    }
    assert.deepEqual(pose(m, 8), start)
    m.explode(1)
    assert.notDeepEqual(pose(m, 0), start)
    m.explode(0)
    assert.deepEqual(pose(m, 0), start)
  }
})

test('Compression ignition replaces plugs and sparks with a timed spray in each cylinder', () => {
  const m = mechanism('engine', { engine: { name: 'Compression ignition', layout: 'I4', diesel: true } })
  assert.equal(m.diesel, true)
  const jets = m.samples.map((_, i) => {
    assert.equal(m.group.getObjectByName('Spark plug ' + i), undefined)
    assert.equal(m.group.getObjectByName('Ignition ' + i), undefined)
    assert.ok(m.group.getObjectByName('Injector ' + i))
    return m.group.getObjectByName('Fuel spray ' + i)
  })
  const start = pose(m, 0)
  for (const [i, t] of [
    [0, 4],
    [1, 2],
    [2, 6],
    [3, 0]
  ]) {
    m.update(t - 0.1)
    assert.equal(m.samples[i].phase, 1)
    assert.ok(jets[i].visible)
    m.update(t)
    assert.equal(m.samples[i].phase, 2)
    assert.ok(jets[i].visible && jets[i].scale.x > 0.99)
    assert.equal(jets.filter(jet => jet.visible).length, 1)
    m.update(t + 0.6)
    assert.ok(!jets[i].visible)
  }
  assert.deepEqual(pose(m, 8), start)
  const petrol = mechanism('engine', spec)
  assert.ok(petrol.group.getObjectByName('Spark plug 0'))
  assert.equal(petrol.group.getObjectByName('Fuel spray 0'), undefined)
})

test('Opposite axle speeds average out to the carrier speed in a bend', () => {
  const model = mechanism('driveline', spec)
  model.update(2)
  const left = model.group.getObjectByName('Axle 1 -1').rotation.z
  const right = model.group.getObjectByName('Axle 1 1').rotation.z
  assert.ok(right > left)
  assert.ok(Math.abs(left + right - Math.PI) < 1e-8)
})
