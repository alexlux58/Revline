import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { voiceFor, engineAudio } from '../src/engineAudio.js'
import { cars, specFor } from '../src/catalog.js'

test('Each engine selects its own combustion and resonator profile', () => {
  const profiles = new Map()
  for (const car of cars) {
    for (const engine of car.engines) {
      const spec = specFor(car, { engine: engine.id })
      const voice = voiceFor(spec)
      assert.equal(voice.banks.length, Number(voice.layout.slice(1)))
      assert.ok(voice.bark > 0.5 && voice.bark < 2)
      profiles.set(engine.id, voice)
    }
  }
  assert.equal(profiles.get('vr38n').layout, 'V6')
  assert.equal(profiles.get('whipple').layout, 'V8')
  assert.equal(profiles.get('v10').layout, 'V10')
  assert.equal(profiles.get('rb26').layout, 'I6')
  assert.equal(profiles.get('b48').layout, 'I4')
  for (const id of ['vr38', 'vr38n', 'rb26', 'b48']) {
    assert.deepEqual(profiles.get(id).bands, [], id + ' uses synthesized combustion only')
  }
  for (const [id, band] of [
    ['v10', 'r8-mid'],
    ['coyote', 'mustang'],
    ['hemi64', 'ram'],
    ['s58', 'boost'],
    ['lt2', 'v8']
  ]) {
    assert.ok(profiles.get(id).bands.some(([name]) => name === band))
  }
  assert.equal(new Set([...profiles.values()].map(v => v.bark)).size, profiles.size)
})

test('RPM matched recordings are mono 24 kHz PCM with headroom', () => {
  const visited = new Set()
  for (const car of cars)
    for (const { id } of car.engines) {
      const { bands } = voiceFor(specFor(car, { engine: id }))
      let last = 0
      for (const [name, rpm] of bands) {
        assert.ok(rpm > last)
        last = rpm
        if (visited.has(name)) continue
        visited.add(name)
        const bytes = readFileSync(new URL('../public/art/engine-' + name + '.wav', import.meta.url))
        assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
        assert.equal(bytes.readUInt16LE(20), 1)
        assert.equal(bytes.readUInt16LE(22), 1)
        assert.equal(bytes.readUInt32LE(24), 24000)
        assert.equal(bytes.readUInt16LE(34), 16)
        assert.equal(bytes.readUInt32LE(40), bytes.length - 44)
        let energy = 0,
          peak = 0
        for (let i = 44; i < bytes.length; i += 2) {
          const x = bytes.readInt16LE(i) / 32768
          energy += x * x
          peak = Math.max(peak, Math.abs(x))
        }
        assert.ok(peak < 0.95)
        assert.ok(Math.sqrt(energy / ((bytes.length - 44) / 2)) > 0.1)
      }
    }
  assert.equal(visited.size, 11)
  const files = readdirSync(new URL('../public/art/', import.meta.url)).filter(name =>
    /^engine-.*\.wav$/.test(name)
  )
  const credits = readFileSync(new URL('../docs/audio.md', import.meta.url), 'utf8')
  assert.deepEqual(files.sort(), [...visited].map(name => 'engine-' + name + '.wav').sort())
  for (const file of files) assert.ok(credits.includes(file), 'Missing credit for ' + file)
})

test('Muted or missing Web Audio exits safely', () => {
  for (const enabled of [true, false]) {
    const mixer = engineAudio(specFor(cars[0]), enabled)
    mixer.update({ rpm: 900 }, { throttle: 1 })
    mixer.volume(0)
    mixer.close()
  }
})
