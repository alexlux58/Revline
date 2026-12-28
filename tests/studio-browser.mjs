// Smoke-test the immersive showroom with a real save in an ephemeral Chrome profile.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cars } from '../src/catalog.js'
import { initial } from '../src/economy.js'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1470, height: 886 } })
  const errors = []
  page.on('pageerror', e => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('request', r => {
    if (url.startsWith('file:') && r.url().startsWith('http')) errors.push(r.url())
  })
  page.setDefaultTimeout(10000)
  const state = initial()
  state.selected = 2
  state.balance = 250
  state.name = 'Build Shop'
  await page.addInitScript(st => localStorage.setItem('revline-v1', JSON.stringify(st)), state)
  const cmd = k =>
    page
      .locator('[data-do="' + k + '"]:visible')
      .first()
      .click()
  const bay = k =>
    page
      .locator('[data-bay="' + k + '"]:visible')
      .first()
      .click()
  const screenshot = name =>
    page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-' + name + '.png') })
  await page.goto(url, { waitUntil: 'networkidle' })
  await cmd('details:supra')
  assert.match(await page.locator('.model-notes').innerText(), /A90/)
  await cmd('close')
  await cmd('go:dealer')
  const ids = process.argv.length > 2 ? process.argv.slice(2) : cars.map(c => c.id)
  for (const [index, id] of ids.entries()) {
    const c = cars.find(c => c.id === id)
    await cmd('inspect:' + id)
    await page.locator('.dealer-viz canvas').waitFor()
    if (index === 0) await screenshot('dealer-dialog')
    await cmd('studio:' + id)
    await page.locator('.home.photograph canvas').waitFor()
    await page.locator('.loadbay').waitFor({ state: 'detached' })
    assert.match(await page.locator('.preview-id').textContent(), new RegExp(String(c.year)))
    await screenshot('studio-' + id)
    await cmd('details:' + id)
    assert.match(await page.locator('.model-notes').textContent(), /mm tire/)
    if (index === 0) await screenshot('details')
    await page.keyboard.press('Escape')
    await page.locator('.model-notes').waitFor({ state: 'detached' })
    await bay('spin')
    await bay('rear')
    if (index < 3) await page.waitForTimeout(740)
    if (index % 2 === 0) await bay('leave')
    else await page.keyboard.press('Escape')
    await page.locator('.dealer-viz canvas').waitFor()
    await cmd('close')
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1'))), state)
    assert.deepEqual(errors, [])
    console.log(c.year, c.make, c.model, c.trim)
  }
  await cmd('go:garage')
  await page.locator('.home canvas').waitFor()
  assert.match(await page.locator('.cartext h1').textContent(), /Supra/)
  assert.deepEqual(errors, [])
  console.log('PASS showroom, model notes, camera controls, exit paths and intact save')
} finally {
  await browser.close()
}
