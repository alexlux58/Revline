// Exercise the full offline race renderer with stock truck and SUV builds.
// Only this disposable browser profile receives the fixture vehicles.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initial, carById, factoryCar } from '../src/economy.js'
import { fitFinish } from '../src/livery.js'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const profile = initial()
const models = ['durango', 'trx', 'raptor']
profile.fleet = models.map(id => factoryCar(carById(id)))
const wrapped = process.env.WRAPPED === '1'
if (wrapped)
  profile.fleet.forEach((unit, i) => {
    const finish = {
      color: ['#ff600c', '#f2f5ff', '#155ce6'][i],
      accent: '#191d25',
      wrap: [1, 9, 5][i],
      finish: 'satin',
      rim: '#bdc6d3',
      caliper: '#ffa70a'
    }
    assert(fitFinish(profile, carById(unit.id), unit, finish))
  })
profile.audio = false
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.addInitScript(state => localStorage.setItem('revline-v1', JSON.stringify(state)), profile)
  const errors = []
  page.on('pageerror', e => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('request', r => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const shoot = name =>
    page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-' + name + '.png') })
  const click = action =>
    page
      .locator('[data-do="' + action + '"]:visible')
      .first()
      .click()
  await page.goto(new URL('../Revline.html', import.meta.url).href, { waitUntil: 'networkidle' })
  for (const [idx, key] of models.entries()) {
    await click('select:' + idx)
    await page.locator('.loadbay').waitFor({ state: 'detached' })
    if (wrapped) await shoot(key + '-wrapped')
    await click('go:race')
    await click('mode:solo')
    await click('level:0')
    await click('start')
    await page.locator('#drive canvas').waitFor()
    await page.keyboard.down('w')
    await page.waitForFunction(() => parseFloat(document.querySelector('#speed')?.textContent) > 25, null, {
      timeout: 50000
    })
    await shoot(key + (wrapped ? '-wrapped-race' : '-race'))
    await page.keyboard.down('d')
    await page.locator('#damage:not([hidden])').waitFor({ timeout: 36000 })
    await page.keyboard.up('d')
    await page.keyboard.up('w')
    if (wrapped) await shoot(key + '-wrapped-hit')
    // A scrape can continue during the screenshot. Read the final damage
    // and press Recover in one browser task, then verify the next HUD frame.
    const hit = await page.evaluate(() => {
      const latest = document.querySelector('#damage').innerText
      document.querySelector('[data-do="recover"]').click()
      return latest
    })
    await page.waitForFunction(() => parseFloat(document.querySelector('#speed').textContent) < 2)
    assert.equal(await page.innerText('#damage'), hit)
    await page.keyboard.press('Escape')
    await click('race')
    await click('go:garage')
    assert.deepEqual(errors, [])
    console.log(key, 'PASS chase, acceleration, corner impact and recovery', hit)
  }
} finally {
  await browser.close()
}
