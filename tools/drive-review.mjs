// Render driving views in a fresh profile independent of the user's save.
import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 } })
  const base = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
  const errors = []
  page.on('console', m => {
    if (['warning', 'error'].includes(m.type()) && !m.text().includes('GPU stall'))
      console.log(m.text().slice(0, 600))
  })
  page.on('pageerror', e => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('requestfailed', r => console.log('Fetch error', r.url().slice(0, 72)))
  const click = k =>
    page
      .locator('[data-do="' + k + '"]:visible')
      .first()
      .click()
  const image = name =>
    page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-review-' + name + '.png') })
  await page.goto(base, { waitUntil: 'networkidle' })
  await click('go:race')
  for (const id of process.argv.slice(2)) {
    await click('event:' + id)
    await click('start')
    await page.locator('#drive canvas').waitFor({ timeout: 10000 })
    await page.keyboard.down('w')
    await page.waitForFunction(() => parseInt(document.querySelector('#speed')?.textContent) > 22, null, {
      timeout: 40000
    })
    await page.keyboard.up('w')
    await image(id)
    console.log('Course', id, await page.innerText('#time'))
    if (id === 'la') {
      await page.keyboard.down('w')
      await page.keyboard.down('d')
      await page.locator('#damage:not([hidden])').waitFor({ timeout: 20000 })
      await page.keyboard.up('d')
      await page.keyboard.up('w')
      await image('crash')
      console.log(await page.innerText('#damage'))
      await page.keyboard.press('r')
      await page.waitForTimeout(350)
      await image('recovery')
    }
    await page.keyboard.press('Escape')
    await click('race')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
