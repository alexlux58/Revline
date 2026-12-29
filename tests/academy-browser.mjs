// Exercises the public Academy in a disposable profile. Set REVLINE_URL to use a dev page.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { subjects } from '../src/lessons.js'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 940 } })
  page.setDefaultTimeout(20000)
  page.on('response', r => {
    if (r.status() >= 400) console.error(r.status(), r.url())
  })
  page.on('pageerror', e => {
    console.error(e)
    errors.push(e.message)
  })
  if (url.startsWith('file:'))
    page.on('request', r => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  const shot = async name => {
    const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth)
    assert.ok(overflow <= 1, name + ' page overflow ' + overflow)
    if (process.env.REVLINE_SHOTS)
      await page.screenshot({
        path: join(process.env.REVLINE_SHOTS, 'rl-academy-' + name + '.png'),
        fullPage: true
      })
  }
  const study = k =>
    page
      .locator('[data-study="' + k + '"]')
      .first()
      .click()
  const enter = async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('[data-do="go:academy"]:visible').first().click()
    await page.locator('.ac-summary').waitFor()
  }
  const pick = label => page.locator('button.ac-answer').filter({ hasText: label }).click()
  const item = subjects[5].cases[3]
  await enter()
  await shot('overview')
  await study('filter:labs')
  assert.equal(await page.locator('.ac-course').count(), 9)
  await shot('labs')
  await study('case:' + item.id)
  await study('check:0')
  await study('check:1')
  assert.match(await page.innerText('.ac-try'), /larger gap/)
  assert.equal(await page.locator('.ac-answer:disabled').count(), 3)
  await page.locator('#sample-index').fill('3')
  await shot('trace')
  await page.locator('#sample-index').fill(String(item.trace.target))
  await study('check:1')
  assert.equal(await page.locator('.ac-answer:enabled').count(), 3)
  await pick(item.diagnoses[1][0])
  await study('retry')
  await pick(item.diagnoses[0][0])
  await study('next')
  await enter()
  await study('resume')
  assert.equal(await page.inputValue('#sample-index'), String(item.trace.target))
  await pick(item.verification[0])
  await study('repair')
  assert.match(await page.innerText('.ac-measurements'), /Restored/)
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('repaired-mobile')
  await study('repair')
  await study('next')
  await study('home')
  await study('filter:review')
  assert.equal(await page.locator('.ac-course').count(), 1)
  assert.equal(await page.locator('.ac-numbers strong').first().innerText(), '80')
  await shot('review-mobile')
  await study('case:' + item.id)
  await study('check:0')
  await page.locator('#sample-index').fill(String(item.trace.target))
  await study('check:1')
  await pick(item.diagnoses[0][0])
  await study('next')
  await pick(item.verification[0])
  await study('next')
  await study('home')
  assert.equal(await page.locator('.ac-numbers strong').first().innerText(), '100')
  assert.equal(await page.locator('.ac-course').count(), 0)
  await study('filter:labs')
  for (const subject of subjects) {
    const challenge = subject.cases[3]
    await study('case:' + challenge.id)
    await study('check:0')
    await page.locator('#sample-index').fill(String(challenge.trace.target))
    await study('check:1')
    assert.equal(await page.locator('.ac-answer:enabled').count(), 3)
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    await study('topic:' + subject.id)
    await study('home')
  }
  assert.deepEqual(errors, [])
  console.log(
    'Academy passed · 9 signal labs, incorrect measurement, retry, reload, correction, review and mobile layout'
  )
} finally {
  await browser.close()
}
