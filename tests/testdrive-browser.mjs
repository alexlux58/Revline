// A complete stock loan, including a retry, from a garage with a bare project and no cash.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initial, carById, emptyShell } from '../src/economy.js'

const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1240, height: 825 } })
  const errors = []
  page.on('pageerror', error => {
    console.error(error.message)
    errors.push(error.message)
  })
  page.on('request', req => {
    if (url.startsWith('file:') && req.url().startsWith('http')) errors.push(req.url())
  })
  page.setDefaultTimeout(15000)
  const profile = initial()
  profile.audio = false
  profile.fast = true
  profile.balance = 0
  profile.fleet.push(emptyShell(carById('sxt')))
  profile.selected = profile.fleet.length - 1
  profile.raceSettings = { id: 'drag', mode: 'ai', level: 3 }
  await page.addInitScript(state => {
    localStorage.setItem('revline-v1', JSON.stringify(state))
    // Speed up wall time only. The game still integrates every 1/120 second tick.
    const schedule = window.requestAnimationFrame.bind(window)
    let t
    window.requestAnimationFrame = fn =>
      schedule(now => {
        if (!document.querySelector('#drive')) return fn(now)
        t = (t ?? now) + 200
        return fn(t)
      })
  }, profile)
  const click = key =>
    page
      .locator('[data-do="' + key + '"]:visible')
      .first()
      .click()
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
  const shot = name =>
    page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-testdrive-' + name + '.png') })
  await page.goto(url, { waitUntil: 'networkidle' })
  await click('go:dealer')
  await click('make:Supercars')
  await page.fill('#search', 'Koenigsegg')
  await click('inspect:one1')
  await page.locator('.dealer-viz canvas').waitFor()
  assert.equal(await page.isDisabled('[data-do="buy:one1"]'), true)
  assert.match(await page.innerText('[data-do="testdrive:one1"]'), /Quarter mile/i)
  await shot('loan')
  await click('testdrive:one1')
  await page.locator('#drive canvas').waitFor()
  await page.keyboard.press('Escape')
  assert.match(await page.innerText('#rmodal'), /Koenigsegg One:1/i)
  await click('retry')
  await page.locator('#rmodal[hidden]').waitFor({ state: 'attached' })
  await page.keyboard.down('w')
  await page.locator('#rmodal:not([hidden])').waitFor({ timeout: 65000 })
  await page.keyboard.up('w')
  assert.match(await page.innerText('#rmodal'), /Test drive complete/i)
  assert.doesNotMatch(await page.innerText('#rmodal'), /Earnings|personal best/i)
  await shot('complete')
  assert.deepEqual(await save(), profile)
  await click('race')
  await page.locator('.dealer-viz canvas').waitFor()
  assert.equal(await page.inputValue('#search'), 'Koenigsegg')
  assert.equal(await page.locator('.tabs .on').textContent(), 'Supercars')
  assert.match(await page.innerText('.modal-head'), /Koenigsegg One:1/i)
  await click('close')
  await click('go:garage')
  assert.deepEqual(await save(), profile)
  assert.deepEqual(errors, [])
  console.log('PASS dealership stock loan, restart, finish, preserved save and return to selected car')
} finally {
  await browser.close()
}
