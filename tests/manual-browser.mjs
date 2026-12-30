// Exercise the G29 input path in a fresh Chrome profile, including a stock dual-clutch Corvette.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { carById, factoryCar, initial } from '../src/economy.js'

const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: url.startsWith('file:')
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const state = {
    ...initial(),
    audio: false,
    fast: true,
    raceSettings: { id: 'drag', mode: 'solo', level: 0 }
  }
  state.fleet = [factoryCar(carById('corvette'))]
  await page.addInitScript(state => {
    const pad = {
      id: 'G29 simulated wheel',
      index: 0,
      mapping: '',
      connected: true,
      axes: [0, 1, 1, 0, 0, 1],
      buttons: Array.from({ length: 19 }, () => ({ value: 0 }))
    }
    const device = JSON.stringify([pad.id, pad.mapping, pad.axes.length, pad.buttons.length])
    const bindings = {
      steer: { key: 'A0', rest: 0, min: -1, max: 1 },
      clutch: { key: 'A1', rest: 1, max: -1 },
      throttle: { key: 'A2', rest: 1, max: -1 },
      g1: { key: 'B12', rest: 0, max: 1 },
      g2: { key: 'B13', rest: 0, max: 1 },
      reverse: { key: 'B18', rest: 0, max: 1 }
    }
    localStorage.setItem('revline-v1', JSON.stringify(state))
    localStorage.setItem(
      'drive.controls.v1',
      JSON.stringify({ mode: 'h', device, profiles: { [device]: { wheel: true, dead: 2, bindings } } })
    )
    navigator.getGamepads = () => [pad]
  }, state)
  await page.goto(url, { waitUntil: 'networkidle' })
  const click = name => page.locator(`[data-do="${name}"]:visible`).first().click()
  await click('go:race')
  assert.match(await page.innerText('.lineup-head'), /G29 connected/i)
  await click('start')
  await page.locator('#drive canvas').waitFor()
  const shot = name =>
    process.env.REVLINE_SHOTS &&
    page
      .locator('.telemetry')
      .screenshot({ path: join(process.env.REVLINE_SHOTS, 'clutch-' + name + '.png') })
  const drive = async (button, clutch, expected, gas = false) => {
    await page.evaluate(
      async ([button, clutch, gas]) => {
        const [pad] = navigator.getGamepads()
        pad.axes[1] = clutch ? -1 : 1
        pad.axes[2] = gas ? -1 : 1
        pad.buttons.forEach((b, i) => (b.value = Number(i === button)))
        // Hold each position through multiple rendered frames and at least one physics tick.
        const start = performance.now()
        do {
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
        } while (performance.now() - start < 40)
      },
      [button, clutch, gas]
    )
    assert.equal(await page.innerText('#gear'), expected)
    assert.equal(await page.innerText('#clutch-pedal output'), clutch ? '100%' : '0%')
    assert.equal(await page.locator('#clutch-pedal.ready').count(), Number(clutch))
  }

  await drive(12, false, 'N')
  assert.match(await page.innerText('#advice'), /clutch/i)
  await shot('missed')
  await drive(12, true, 'N') // A late press must never engage the held lever.
  await drive(null, true, 'N')
  await drive(18, true, 'R')
  await drive(null, true, 'N')
  await drive(12, true, '1')
  assert.equal(await page.innerText('#speed'), '0')
  await shot('ready')
  await drive(12, true, '1', true)
  assert.equal(await page.innerText('#speed'), '0')
  await drive(12, false, '1', true)
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 20)
  await drive(null, false, 'N')
  await drive(13, false, 'N')
  assert.match(await page.innerText('#advice'), /clutch/i)
  await drive(null, true, 'N')
  await drive(13, true, '2')
  await drive(13, false, '2', true)
  await shot('second')
  await drive(null, true, 'N')
  await drive(12, true, '1')
  await drive(12, false, '1')
  await page.keyboard.press('r')
  await drive(12, false, 'N', true)
  assert.equal(await page.innerText('#speed'), '0')
  await drive(null, true, 'N')
  await drive(12, true, '1')
  assert.deepEqual(errors, [])
  console.log(
    'PASS simulated G29 · Corvette missed shifts, neutral retry, reverse, launch, second and recovery'
  )
} finally {
  await browser.close()
}
