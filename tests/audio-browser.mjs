// Render into Chrome's offline stereo buffer. No speakers, server, or microphone needed.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { cars, specFor } from '../src/catalog.js'
import { voiceFor } from '../src/engineAudio.js'

const root = new URL('../public/art/', import.meta.url)
const assets = Object.fromEntries(
  readdirSync(root)
    .filter(name => name.endsWith('.wav'))
    .map(name => [name, 'data:audio/wav;base64,' + readFileSync(new URL(name, root)).toString('base64')])
)
const source = readFileSync(new URL('../src/engineAudio.js', import.meta.url), 'utf8')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  await page.evaluate(
    async ({ assets, source }) => {
      globalThis.revlineAssets = assets
      const mod = await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })))
      globalThis.audio = mod.engineAudio
    },
    { assets, source }
  )
  const specs = []
  const seen = new Set()
  for (const car of cars) {
    for (const { id } of car.engines) {
      const spec = specFor(car, { engine: id })
      if (seen.has(id)) continue
      specs.push(spec)
      seen.add(id)
    }
  }
  for (const [i, spec] of [...specs, specs[0]].entries()) {
    const personal = i === specs.length
    const expected = voiceFor(spec).bands.length + Number(personal)
    const result = await page.evaluate(
      async ({ spec, expected, personal }) => {
        let ctx
        const sampleRate = 44100
        const decoded = []
        globalThis.AudioContext = function () {
          ctx = new OfflineAudioContext(2, 2 * sampleRate, sampleRate)
          const decode = ctx.decodeAudioData.bind(ctx)
          ctx.decodeAudioData = bytes => {
            const output = decode(bytes)
            decoded.push(output)
            return output
          }
          ctx.close = async () => {}
          return ctx
        }
        const custom = personal ? { url: revlineAssets['engine-v6.wav'], rpm: 2000 } : null
        const mix = audio(spec, true, custom)
        for (let attempt = 0; attempt < 100 && decoded.length < expected; attempt++)
          await new Promise(r => setTimeout(r, 10))
        await Promise.all(decoded)
        const car = { x: 0, z: 0, yaw: 0, rpm: 800, speed: 0, gear: 1 }
        mix.update(car)
        ctx.suspend(0.4).then(() => {
          Object.assign(car, { rpm: spec.redline * 0.9, speed: 34 })
          mix.update(car, { throttle: 1 }, [
            { x: 3, z: 2, yaw: 0, speed: 21 },
            { x: -4, z: 4, yaw: 0, speed: 25, kind: 'civilian' }
          ])
          return ctx.resume()
        })
        ctx.suspend(0.9).then(() => {
          Object.assign(car, {
            rpm: 3200,
            gear: 2,
            slipRear: 0.18,
            damage: 0.6,
            impact: { serial: 1, kind: 'barrier', side: 1, end: 1, severity: 0.86, impact: 28 }
          })
          mix.update(car, { throttle: 0 })
          return ctx.resume()
        })
        ctx.suspend(1.62).then(() => {
          mix.volume(0)
          return ctx.resume()
        })
        const samples = await ctx.startRendering()
        const power = [0, 0, 0, 0]
        let peak = 0
        for (let channel = 0; channel < 2; channel++) {
          const data = samples.getChannelData(channel)
          for (let k = 0; k < data.length; k++) {
            const t = k / sampleRate
            peak = Math.max(peak, Math.abs(data[k]))
            const part = t < 0.4 ? 0 : t < 0.9 ? 1 : t < 1.62 ? 2 : 3
            if (part === 3 && t < 1.9) continue
            power[part] += data[k] ** 2
          }
        }
        mix.close()
        mix.close()
        return { decoded: decoded.length, peak, power }
      },
      { spec, expected, personal }
    )
    console.log(spec.engine.name, personal ? 'imported' : 'stock', result)
    const { power, peak, decoded } = result
    assert.equal(decoded, expected)
    assert.ok(power[0] > 0 && power[1] > power[0] && power[2] > 0)
    assert.ok(power[3] < 1e-5)
    assert.ok(peak > 0 && peak < 1)
  }
} finally {
  await browser.close()
}
