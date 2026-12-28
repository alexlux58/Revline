// Record the shipped game in a fresh temporary profile, without editing a player save.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const fps = 24
const file = fileURLToPath(new URL('../docs/previews/alignment.mp4', import.meta.url))
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const encoder = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-vcodec',
    'mjpeg',
    '-i',
    '-',
    '-an',
    '-vcodec',
    'libx264',
    '-crf',
    '16',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    file
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] }
)
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const problems = []
  page.on('pageerror', e => problems.push(e.message))
  page.on('request', r => {
    if (r.url().startsWith('http')) problems.push(r.url())
  })
  await page.goto(new URL('../Revline.html', import.meta.url).href, { waitUntil: 'networkidle' })
  await page.locator('[data-do="bodyshop"]').click()
  await page.locator('.fit-studio canvas').waitFor()
  await page.locator('[data-category=alignment]').click()
  await page.waitForTimeout(1350)
  await page.evaluate(() => {
    const pending = new Map()
    let id = 0,
      t = performance.now()
    window.requestAnimationFrame = fn => {
      pending.set(++id, fn)
      return id
    }
    window.cancelAnimationFrame = i => pending.delete(i)
    window.advance = () => {
      t = Math.max(performance.now(), t + 1000 / 24)
      for (const [k, fn] of [...pending.entries()]) if (pending.delete(k)) fn(t)
    }
  })
  const set = (selector, value) =>
    page.evaluate(
      ([s, v]) => {
        const el = document.querySelector(s)
        el.value = v
        el.dispatchEvent(new Event('input', { bubbles: true }))
      },
      [selector, value]
    )
  const click = s => page.evaluate(s => document.querySelector(s).click(), s)
  let count = 0
  async function frame(repeat = 1) {
    await page.evaluate(() => window.advance())
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 93 })
    for (let k = 0; k < repeat; k++) {
      if (!encoder.stdin.write(jpeg)) await once(encoder.stdin, 'drain')
      count++
    }
  }
  async function camera(selector) {
    await click(selector)
    for (let i = 0; i < 21; i++) await frame()
  }
  async function move(selector, a, b, n) {
    for (let i = 1; i <= n; i++) {
      await set(selector, a + (b - a) * (0.5 - 0.5 * Math.cos((i * Math.PI) / n)))
      await frame()
    }
  }
  const gap = () => page.evaluate(() => Number(document.querySelector('[data-focus="0"]').dataset.gap))
  await frame(21)
  await move('#rig-ride', 0, -25, 10)
  await move('[data-adjust=offset]', 0, -15, 15)
  await move('[data-adjust=stiffness]', 100, 75, 10)
  await frame(20)
  await move('#rig-lock', 0, -100, 30)
  assert((await gap()) > 0)
  await frame(21)
  await move('#rig-bump', 0, 32, 24)
  assert((await gap()) < 0)
  await frame(38)
  console.log('Contact', await gap())
  await camera('[data-focus="0"]')
  await frame(15)
  await click('[data-rig=cutaway]')
  await frame(22)
  await camera('[data-rig=stance]')
  await frame(18)
  await move('#rig-bump', 32, 0, 19)
  await move('#rig-bump', 0, 32, 19)
  await frame(26)
  await move('[data-adjust=stiffness]', 75, 175, 31)
  console.log('Recovery', await gap())
  assert((await gap()) > 0)
  await frame(36)
  await move('#rig-lock', -100, 0, 26)
  await camera('[data-look=front]')
  await click('[data-rig=cutaway]')
  await frame(26)
  assert.deepEqual(problems, [])
  encoder.stdin.end()
  const [code] = await once(encoder, 'exit')
  assert.equal(code, 0)
  await page.context().close()
  console.log(count + ' frames, ' + (count / fps).toFixed(2) + ' seconds')
} finally {
  if (!encoder.stdin.writableEnded) encoder.stdin.end()
  await browser.close()
}
