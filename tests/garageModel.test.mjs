import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { garageCar } from '../src/garageModel.js'
import { cars, specFor, parts } from '../src/catalog.js'
import { standard, foundation } from '../src/economy.js'
import { voiceFor } from '../src/engineAudio.js'
import { exercise } from '../src/partGuide.js'
import { mechanism } from '../src/mechanisms.js'
import { releaseScene } from '../src/studio.js'

test('Each car exposes an intact body, a fitted chassis and a bare shell', () => {
  for (const car of cars) {
    const build = standard(car)
    const spec = specFor(car, build)
    const full = garageCar(spec, build)
    assert.ok(full.body.visible && !full.interior.visible)
    full.cutaway(true)
    assert.ok(!full.body.visible && full.interior.visible)
    const box = new Box3().setFromObject(full.interior, true)
    assert.ok(box.min.y > 0 && box.max.y < 1.3, car.id)
    const shell = garageCar(spec, { base: [], parts: [] })
    assert.ok(!shell.body.visible && shell.interior.visible)
    assert.equal(shell.car.children.slice(2, 6).filter(w => w.visible).length, 0)
    const fitted = garageCar(spec, { ...build, base: foundation.map(p => p.id) })
    assert.equal(fitted.car.children.slice(2, 6).filter(w => w.visible).length, 4)
    assert.ok(
      shell.interior.children[0].geometry.attributes.position.count <
        fitted.interior.children[0].geometry.attributes.position.count
    )
    for (const m of [full, shell, fitted]) releaseScene(m.car)
  }
})
test('Engine layout, firing frequency and intake events match every catalog engine', () => {
  const layouts = {
    F4: ['fa20'],
    F6: ['ma238', 'rs40'],
    V12: ['ae31', 'l539'],
    I4: ['b48', 'b6ze', 'honda2m', 'k20c1', 'ea888'],
    I6: ['b58', 's58', 's58m2', 's58c', 'rb26'],
    V6: ['c30a', 'vq37', 'vr38', 'vr38n', 'pentastar', 'ecoboost'],
    V10: ['v10', 'fsi52', '1lr'],
    V8: [
      'm838te',
      'k50',
      's63',
      'n63b7',
      's68',
      'm177',
      'hemi57',
      'hemi57c',
      'hemi64',
      'hemi62',
      'hemi62d',
      'hellephant',
      'trx62',
      'raptorr',
      'coyote',
      'whipple',
      'lt1',
      'lt2',
      'lt4',
      'hemiTH'
    ]
  }
  const seen = new Set()
  for (const car of cars)
    for (const engine of car.engines) {
      const s = specFor(car, { engine: engine.id }),
        layout = Object.keys(layouts).find(k => layouts[k].includes(engine.id))
      assert.equal(engine.layout, layout, engine.id)
      assert.equal(voiceFor(s).layout, layout, engine.id)
      if (seen.has(engine.id)) continue
      seen.add(engine.id)
      const model = mechanism('engine', s)
      assert.equal(model.layout, layout)
      const expected = Number(layout.slice(1)) * 20 + ' / sec'
      for (const source of ['intake', 'engine'])
        assert.equal(exercise(source, s, model)[6](2400)[1], expected)
      releaseScene(model.group)
    }
  assert.equal(seen.size, Object.values(layouts).flat().length)
})
test('All parts generate a working model and a finite calculation, with distinct street and track tire meshes', () => {
  const tread = []
  for (const p of parts) {
    const s = specFor(cars[0], { parts: [p.id] })
    assert.equal(s.upgrades[p.slot], p)
    const model = mechanism(p.slot, s)
    model.update(4)
    if (p.slot === 'tires') {
      let count = 0
      model.group.traverse(m => {
        if (m.geometry) count += m.geometry.attributes.position.count
      })
      tread.push(count)
    }
    const [, , min, max, , , calc] = exercise(p.slot, s, model)
    for (const x of [min, max]) assert.doesNotMatch(calc(x, 1).join(' '), /undefined|NaN|Infinity/)
    releaseScene(model.group)
  }
  assert.notEqual(tread[0], tread[1])
})
test('The gear calculator uses the actual selected ratio before the final drive', () => {
  for (const c of cars)
    for (const gearbox of c.gearboxes) {
      const s = specFor(c, { gearbox: gearbox.id })
      for (const [i, ratio] of gearbox.ratios.entries()) {
        const text = exercise('gearbox', s, {})[6](3600, i + 1)[1]
        assert.equal(text, Math.round(3600 / ratio).toLocaleString('en-US') + ' rpm')
      }
    }
})

test('Brake force vectors grow with line pressure and collapse on release', () => {
  const m = mechanism('brakes')
  const arrows = [-1, 1].map(side => m.group.getObjectByName('Clamping force ' + side))
  function measure(pressure) {
    m.setPressure(pressure)
    m.update(1)
    for (const arrow of arrows) assert.equal(arrow.visible, pressure > 0)
    return arrows[0].scale.y
  }
  const base = measure(4)
  assert.equal(measure(8), 2 * base)
  measure(0)
  releaseScene(m.group)
})

test('The suspension travel and differential speed follow their controls', () => {
  const spring = mechanism('suspension')
  const coil = spring.group.getObjectByName('Compression spring')
  const y = coil.scale.y
  spring.update(2)
  assert.ok(Math.abs(y - coil.scale.y - 0.55) < 1e-6)
  const axle = mechanism('driveline', { drive: 'RWD' })
  function speeds(rpm) {
    axle.setBend(rpm)
    const wheels = [1, -1].map(side => axle.group.getObjectByName('Axle 0 ' + side))
    axle.update(2)
    const before = wheels.map(w => w.rotation.z)
    axle.update(2.00001)
    return wheels.map((w, i) => Math.round(((w.rotation.z - before[i]) * 500 * 8) / (2 * Math.PI * 0.00001)))
  }
  assert.deepEqual(speeds(350), [650, 350])
  assert.deepEqual(speeds(500), [500, 500])
  for (const m of [spring, axle]) releaseScene(m.group)
})
