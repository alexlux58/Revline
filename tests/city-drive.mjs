// Replay steering and pedals through Chrome's Gamepad interface on a clean profile.
// Only wall-clock frame delivery is accelerated. The packaged game runs every 1/120 s tick.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHeat } from '../src/heat.js'
import { specFor } from '../src/catalog.js'
import { carById, initial } from '../src/economy.js'
import { setup, racePlan } from '../src/events.js'

const spec = specFor(carById('gtr'))
const event = racePlan(setup(), spec)
const race = createHeat(spec, event, false)
const samples = []
const stick = n => Math.max(-1, Math.min(1, n))
const pedal = n => Math.max(0, stick(n))
while (!race.result && samples.length < 150 * 120) {
  const p = race.player
  const q = event.track.at(race.progress + 9 + 0.45 * p.speed)
  const steer = stick(Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw) * (0.73 + 0.001 * p.speed ** 2))
  const throttle = pedal((23 - p.speed) * 0.65)
  const brake = pedal((p.speed - 23) * 0.7)
  samples.push([steer, throttle, brake].map(n => n * 0.99))
  race.tick({ mode: 'auto', wheel: true, steer, throttle, brake })
}
assert.ok(race.result?.won)
assert.equal(race.penalty, 0)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(axes => {
    const pad = {
      id: 'G29 simulated wheel',
      index: 0,
      mapping: '',
      connected: true,
      axes: [0, 0, 0],
      buttons: []
    }
    const device = JSON.stringify([pad.id, pad.mapping, 3, 0])
    const bindings = {
      steer: { key: 'A0', min: -1, max: 1, rest: 0 },
      throttle: { key: 'A1', max: 1, rest: 0 },
      brake: { key: 'A2', max: 1, rest: 0 }
    }
    localStorage.setItem(
      'drive.controls.v1',
      JSON.stringify({ mode: 'auto', device, profiles: { [device]: { wheel: true, dead: 0, bindings } } })
    )
    window.replaying = false
    let n = 0
    navigator.getGamepads = () => {
      if (window.replaying) pad.axes = axes[n++] || [0, 0, 0]
      return [pad]
    }
    const request = window.requestAnimationFrame.bind(window)
    let timestamp
    window.requestAnimationFrame = fn =>
      request(now => {
        if (!window.replaying) return fn(now)
        timestamp = (timestamp ?? now) + 200
        return fn(timestamp)
      })
  }, samples)
  await page.goto(new URL('../Revline.html', import.meta.url).href, { waitUntil: 'networkidle' })
  for (const act of ['settings', 'quality', 'close', 'go:race'])
    await page
      .locator('[data-do="' + act + '"]:visible')
      .first()
      .click()
  assert.match(await page.innerText('.lineup-head'), /G29 connected/i)
  await page.evaluate(() => {
    const ready = new MutationObserver(() => {
      if (!document.querySelector('#drive canvas')) return
      ready.disconnect()
      window.replaying = true
    })
    ready.observe(document.body, { subtree: true, childList: true })
    document.querySelector('[data-do="start"]').click()
  })
  await page.locator('#rmodal:not([hidden])').waitFor({ timeout: 300000 })
  const modal = await page.innerText('#rmodal')
  console.log(modal)
  assert.match(modal, /race won/i)
  await page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-city-result.png') })
  await page.locator('#rmodal [data-do="race"]').click()
  await page.reload({ waitUntil: 'networkidle' })
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
  assert.equal(saved.balance, initial().balance + event.win)
  assert.equal(saved.starts, 1)
  assert.equal(saved.wins, 1)
  const time = saved.fleet[0].best[event.key]
  assert.ok(Math.abs(time - race.result.seconds) < 0.02)
  assert.deepEqual(errors, [])
  console.log('PASS offline Chrome simulated G29 lap, finish order, payout and saved time', time)
} finally {
  await browser.close()
}
