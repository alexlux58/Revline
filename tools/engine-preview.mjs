// Offline capture of the game's real mixer, driven by its automatic gearbox.
// Licensed engine sources and processing notes are in docs/audio.md.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { voiceFor } from '../src/engineAudio.js'
import { createVehicle, stepVehicle } from '../src/physics.js'
import { specFor } from '../src/catalog.js'
import { carById } from '../src/economy.js'
const source = readFileSync(new URL('../src/engineAudio.js', import.meta.url), 'utf8')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  for (const id of process.argv.slice(2)) {
    const spec = specFor(carById(id))
    const files = {}
    for (const [key] of voiceFor(spec).bands) {
      const name = 'engine-' + key + '.wav'
      files[name] =
        'data:audio/wav;base64,' +
        readFileSync(new URL('../public/art/' + name, import.meta.url)).toString('base64')
    }
    const car = createVehicle(spec),
      records = []
    const seconds = 7,
      rate = 32000
    for (let k = 0; k < 120 * seconds; k++) {
      const input = { mode: 'auto', throttle: k < 120 || k >= 650 ? 0 : 1 }
      stepVehicle(car, input, 1 / 120)
      if (k % 3 === 0) {
        const { x, z, yaw, rpm, speed, gear, driveCut, traction } = car
        records.push({ t: k / 120, v: { x, z, yaw, rpm, speed, gear, driveCut, traction }, input })
      }
    }
    const data = await page.evaluate(
      async ({ source, spec, records, files, rate, seconds }) => {
        const ctx = new OfflineAudioContext(1, rate * seconds, rate)
        globalThis.revlineAssets = files
        globalThis.AudioContext = function () {
          return ctx
        }
        const clips = []
        const decode = ctx.decodeAudioData.bind(ctx)
        ctx.decodeAudioData = buffer => {
          const p = decode(buffer)
          clips.push(p)
          return p
        }
        const { engineAudio } = await import(
          URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
        )
        const audio = engineAudio(spec, true)
        for (let t = 0; clips.length < Object.keys(files).length && t < 150; t++)
          await new Promise(r => setTimeout(r, 10))
        if (clips.length !== Object.keys(files).length) throw new Error('Missing clip')
        await Promise.all(clips)
        for (const { t, v, input } of records) {
          const step = () => {
            audio.update(v, input)
            if (t >= seconds - 0.2) audio.volume(0)
          }
          if (!t) step()
          else
            ctx.suspend(t).then(() => {
              step()
              return ctx.resume()
            })
        }
        const out = await ctx.startRendering()
        const bytes = new Uint8Array(out.length * 2)
        const view = new DataView(bytes.buffer)
        out
          .getChannelData(0)
          .forEach((v, i) => view.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true))
        return bytes.toBase64()
      },
      { source, spec, records, files, rate, seconds }
    )
    const bytes = Buffer.from(data, 'base64'),
      header = Buffer.alloc(44)
    header.write('RIFF')
    header.writeUInt32LE(36 + bytes.length, 4)
    header.write('WAVEfmt ', 8)
    header.writeUInt32LE(16, 16)
    header.writeUInt16LE(1, 20)
    header.writeUInt16LE(1, 22)
    header.writeUInt32LE(rate, 24)
    header.writeUInt32LE(rate * 2, 28)
    header.writeUInt16LE(2, 32)
    header.writeUInt16LE(16, 34)
    header.write('data', 36)
    header.writeUInt32LE(bytes.length, 40)
    writeFileSync(new URL('../docs/previews/' + id + '.wav', import.meta.url), Buffer.concat([header, bytes]))
    console.log('Captured launch', id, bytes.length)
  }
} finally {
  await browser.close()
}
