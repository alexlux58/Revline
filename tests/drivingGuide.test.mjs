import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { drivingGuide, lineOffset, guideMesh } from '../src/drivingGuide.js'
import { chaseMotion, fieldOfView, steadyCamera } from '../src/chase.js'
import { locations, course } from '../src/events.js'
import { specFor } from '../src/catalog.js'
import { carById, initial } from '../src/economy.js'
import { validateSave } from '../src/saveFormat.js'

const spec = specFor(carById('gtr'))
const driver = { speed: 46, damage: 0, wear: [0, 0, 0, 0] }
test('Brake earlier and aim for less speed on wet pavement or worn tires', () => {
  const track = course('la')
  const dry = drivingGuide(track, spec, 1)
  const clean = dry.read(driver, 0)
  assert.equal(clean.visible, false)
  const { start, limit } = clean.bend
  assert.equal(clean.right, true)
  for (const a of [
    drivingGuide(track, spec, 0.76).read(driver, 0),
    dry.read({ ...driver, wear: [0.7, 0, 0.1, 0] }, 0),
    dry.read({ ...driver, damage: 0.45 }, 0)
  ]) {
    assert.ok(a.target < clean.target)
    assert.ok(a.brakingDistance > clean.brakingDistance)
  }
  assert.equal(dry.read(driver, start - clean.brakingDistance - 14).phase, 'lift')
  assert.equal(dry.read(driver, start - clean.brakingDistance + 1).phase, 'brake')
  const slower = { ...driver, speed: clean.target }
  assert.equal(dry.read(slower, start).phase, 'turn')
  assert.equal(dry.read(slower, limit - 1).phase, 'exit')
  assert.notEqual(dry.read(slower, limit).bend, clean.bend)
})
test('The road guide stays on the route and submits a bounded section across the finish', () => {
  const tracks = locations.filter(({ id }) => id !== 'drag')
  assert.ok(tracks.length >= 14)
  for (const { id } of tracks) {
    const track = course(id),
      guide = drivingGuide(track, spec, 1)
    const scene = new Scene(),
      update = guideMesh(scene, track, guide.turns)
    const [mesh] = scene.children
    const g = mesh.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    for (let d = 0; d < track.length; d += 3) assert.ok(Math.abs(lineOffset(guide.turns, d)) <= 3.1)
    for (const d of [0, track.length / 2, track.length - 29]) {
      update(d, guide.read(driver, d), driver.speed)
      assert.ok(mesh.visible)
      const { start, count } = g.drawRange
      assert.ok(start >= 0 && count > 0 && count <= 26 * 12 && start + count <= g.index.count)
      assert.ok(g.attributes.color.array.every(v => Number.isFinite(v) && v >= 0 && v <= 1))
    }
    update(track.length - 1, null, 0)
    assert.equal(mesh.visible, false)
    update(0, guide.read(driver, 0), driver.speed)
    assert.ok(mesh.visible)
    update(null)
    assert.equal(mesh.visible, false)
    g.dispose()
    mesh.material.dispose()
  }
})
test('Dynamic camera gives acceleration and braking distinct cues. Steady mode suppresses both', () => {
  const motion = chaseMotion(0)
  const v = { speed: 0, ax: 0, ay: 0, yaw: 0, yawRate: 0 }
  const rest = motion(v, 1)
  const fast = motion({ ...v, speed: 48, ax: 7 }, 1)
  const brake = motion({ ...v, speed: 48, ax: -10 }, 1)
  const pan = motion({ ...v, speed: 120, ax: 20, yaw: 2, ay: 9, yawRate: 1 }, 1)
  assert.equal(pan.heading, 2)
  const fixed = motion({ ...v, speed: 45, ax: 8, ay: 6, bump: [60, 0, 0, 0] }, 1, true)
  assert.equal(fixed.lift, 0)
  assert.equal(fixed.lean, 0)
  for (let mode = 0; mode <= 3; mode++) {
    assert.ok(fieldOfView(fast, mode) > fieldOfView(brake, mode))
    assert.ok(fieldOfView(fast, mode) > fieldOfView(rest, mode))
    assert.ok(fieldOfView(pan, mode) <= 81)
    assert.equal(fieldOfView(fixed, mode), fieldOfView(motion(v, 1, true), mode))
  }
})
test('Accept older saves and only boolean camera and racing line settings', () => {
  const save = initial()
  delete save.steadyCamera
  delete save.racingLine
  assert.ok(validateSave(save))
  for (const value of [true, false]) {
    const s = { ...save, racingLine: !value, steadyCamera: value }
    assert.equal(steadyCamera(s), value)
    assert.ok(validateSave(s))
  }
  assert.equal(validateSave({ ...save, racingLine: 'on' }), false)
  assert.equal(validateSave({ ...save, steadyCamera: 1 }), false)
})
