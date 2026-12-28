import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { cars, specFor } from '../src/catalog.js'
import { gear, invoice, initial, standard, carById } from '../src/economy.js'
import { instrumentGear, instrumentsById } from '../src/instruments.js'
import { mechanism } from '../src/mechanisms.js'
import { exercise } from '../src/partGuide.js'
import { releaseScene } from '../src/studio.js'

const gtr = specFor(carById('gtr'))
test('Testing equipment stays optional, unique and priced in simulated dollars', () => {
  assert.equal(new Set(gear.map(g => g.id)).size, gear.length)
  assert.equal(instrumentGear.length, 6)
  const state = initial()
  const build = { ...standard(carById('gtr')), parts: ['intake'], tune: { mode: 'pro' } }
  const base = invoice(state, state.fleet[0], build)
  state.tools = instrumentGear.map(g => g.id)
  const owned = invoice(state, state.fleet[0], build)
  assert.equal(base.total, owned.total)
  assert.deepEqual(base.issues, owned.issues)
  for (const tool of instrumentGear) assert.ok(Number.isInteger(tool.price) && tool.price > 0)
})
test('The instruments render finite 3D models with the same readings as the learning panel', () => {
  for (const { id } of instrumentGear) {
    const model = mechanism(id, gtr)
    const [, , low, high, start, , expected] = exercise(id, gtr, model)
    for (const x of [low, high, start]) {
      assert.deepEqual(model.setReading(x), expected(x, 1))
      model.update(0)
      const size = new Box3().setFromObject(model.group, true).getSize(new Vector3())
      assert.ok(
        size.toArray().every(n => n > 0 && Number.isFinite(n)),
        id
      )
    }
    releaseScene(model.group)
  }
})
test('Instrument sweeps stay finite across every supported vehicle and gearbox', () => {
  for (const c of cars)
    for (const box of c.gearboxes) {
      const s = specFor(c, { gearbox: box.id })
      for (const t of Object.values(instrumentsById)) {
        const [, , min, max, initial] = t.range(s)
        assert.ok(initial >= min && initial <= max)
        for (const x of [min, initial, max]) {
          for (const g of [1, s.ratios.length]) {
            const read = t.read(s, x, g)
            assert.doesNotMatch(read.join(' '), /NaN|Infinity|undefined/)
            assert.ok(Number.isFinite(read[3]))
          }
        }
      }
    }
})
test('OBD gears, load transfer, thermal energy and dyno calculations respond to changes', () => {
  const { scanner, manometer, scales, pyrometer, hubDyno, torqueKey } = instrumentsById
  const value = (t, x, g = 1, s = gtr) => parseFloat(t.read(s, x, g)[1].replaceAll(',', ''))
  assert.equal(value(torqueKey, 250), 100)
  assert.match(torqueKey.read(gtr, 250)[0], /Click/)
  assert.ok(Math.abs(value(manometer, 20) - 2 * value(manometer, 40)) <= 1)
  assert.ok(value(scales, 0) > value(scales, 100))
  assert.ok(value(scanner, 3000, 2) > value(scanner, 3000, 1))
  assert.ok(value(scanner, 3000, 2, { ...gtr, finalDrive: gtr.finalDrive * 1.12 }) < value(scanner, 3000, 2))
  assert.ok(Math.abs((value(pyrometer, 200) - 20) / (value(pyrometer, 100) - 20) - 4) < 0.01)
  assert.ok(Math.abs(value(hubDyno, gtr.peakPowerRpm) - gtr.hp * 0.84) < 0.1)
  const tuned = specFor(carById('gtr'), { parts: ['intake'] })
  assert.ok(value(hubDyno, gtr.peakPowerRpm, 1, tuned) > value(hubDyno, gtr.peakPowerRpm))
})
