import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const shots = process.env.REVLINE_SHOTS || tmpdir()
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 } })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', e => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', m => {
    if (m.type() === 'error' || /Unavailable artwork|Spectator unavailable/i.test(m.text())) {
      errors.push(m.text())
      console.error(m.text().slice(0, 350))
    }
  })
  page.on('request', r => {
    if (/^https?:/.test(r.url())) errors.push('Unexpected network request')
  })
  const shot = async name => page.screenshot({ path: join(shots, 'rl-' + name + '.png') })
  const click = act =>
    page
      .locator('[data-do="' + act + '"]:visible')
      .first()
      .click()
  await page.goto(new URL('../Revline.html', import.meta.url).href, { waitUntil: 'networkidle' })
  await click('soundpanel')
  await page.locator('#listen').click()
  await page.locator('#revs').fill('4800')
  await page.waitForFunction(() => parseInt(document.querySelector('#previewRPM')?.textContent) > 4500)
  await page.locator('#listen').click()
  assert.match(await page.innerText('#firings'), /240.0/)
  console.log('Engine RPM live')
  await shot('listen')
  await page
    .locator('input[name=clip]')
    .setInputFiles(fileURLToPath(new URL('../public/art/engine-boost.wav', import.meta.url)))
  await page.locator('[name=rpm]').fill('3200')
  await page.locator('.loop-settings [type=submit]').click()
  await page.locator('audio').waitFor()
  console.log('Loop saved')
  await page.reload({ waitUntil: 'networkidle' })
  await click('settings')
  await page.locator('dialog [data-do=soundpanel]').click()
  await page.locator('audio').waitFor()
  assert.match(await page.innerText('.loop-settings'), /3200 RPM/)
  console.log('Loop loaded')
  await shot('recording')
  await click('clearloop')
  await page.locator('audio').waitFor({ state: 'detached' })
  await click('close')
  await click('go:race')
  await click('photo')
  await page.locator('figure img').evaluate(im => im.decode())
  await shot('location')
  await click('close')
  await click('start')
  await page.locator('#drive canvas').waitFor()
  await page.waitForTimeout(300)
  await shot('start-new')
  await page.keyboard.down('w')
  await page.waitForFunction(() => parseInt(document.querySelector('#speed')?.textContent) > 25, null, {
    timeout: 45000
  })
  await shot('race-new')
  await page.keyboard.down('d')
  await page.locator('#damage:not([hidden])').waitFor({ timeout: 35000 })
  await shot('hit')
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  const damage = await page.innerText('#damage')
  console.log('Wall test', damage)
  await page.keyboard.press('f')
  await page.locator('.camera-bar').waitFor()
  await page.waitForTimeout(480)
  await page.mouse.move(500, 350)
  await page.mouse.down()
  await page.mouse.move(830, 320, { steps: 3 })
  await page.mouse.up()
  await page.waitForTimeout(350)
  await shot('orbit')
  const [download] = await Promise.all([page.waitForEvent('download'), click('shot')])
  assert.equal(download.suggestedFilename(), 'Revline-la-gtr.png')
  await download.saveAs(join(shots, 'rl-camera.png'))
  await page.keyboard.press('Escape')
  await click('resume')
  await page.keyboard.press('r')
  await page.waitForTimeout(650)
  assert.equal(await page.innerText('#damage'), damage)
  await page.keyboard.down('b')
  await page.waitForTimeout(550)
  await shot('reverse-camera')
  await page.keyboard.up('b')
  await page.keyboard.press('Escape')
  await click('race')
  await click('settings')
  await click('cockpit')
  await click('close')
  await click('event:santamonica')
  await click('surface')
  assert.equal(
    await page
      .locator('[data-do=surface]')
      .innerText()
      .then(s => s.toLowerCase().trim()),
    'wet road'
  )
  await click('start')
  await page.locator('#drive canvas').waitFor()
  assert.ok(await page.locator('#damage').isHidden())
  await page.keyboard.down('w')
  await page.waitForFunction(() => parseInt(document.querySelector('#speed')?.textContent) > 40, null, {
    timeout: 50000
  })
  await shot('cockpit')
  await page.keyboard.press('g')
  await page.waitForTimeout(240)
  await page.keyboard.press('g')
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await click('race')
  await click('settings')
  await click('quality')
  await click('close')
  await click('event:miami')
  await click('start')
  await page.locator('#drive canvas').waitFor()
  await page.keyboard.press('c')
  await page.waitForTimeout(450)
  await shot('fast')
  await page.keyboard.press('Escape')
  await click('race')
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline Chrome engine preview, custom recording, wet pavement, photo export, location photos, wall damage, recovery, rear view, cockpit, performance mode'
  )
} finally {
  await browser.close()
}
