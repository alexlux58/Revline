// Record the actual offline UI at fixed animation steps, including a walk
// using the same automatic pathfinding and interaction as the normal player.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const fps = 24,
  url = new URL('../Revline.html', import.meta.url)
const expansion = process.env.EXPANSION === '1'
const trims = expansion || process.env.TRIMS === '1'
const showcase = trims || process.env.SHOWCASE === '1'
const out = fileURLToPath(
  new URL(
    '../docs/previews/' +
      (expansion ? 'new-arrivals' : trims ? 'model-year' : showcase ? 'showcase' : 'garage-tour') +
      '.mp4',
    import.meta.url
  )
)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const encoder = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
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
    '17',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    out
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] }
)
let count = 0
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: showcase ? 720 : 800 } })
  const errors = []
  page.on('pageerror', err => {
    errors.push(err)
    console.error(err)
  })
  await page.addInitScript(fps => {
    const native = window.requestAnimationFrame.bind(window)
    let sequence = 0,
      t = 0
    const queue = new Map()
    window.requestAnimationFrame = fn => {
      queue.set(++sequence, fn)
      return sequence
    }
    window.cancelAnimationFrame = id => queue.delete(id)
    window.step = () =>
      new Promise(resolve =>
        native(() => {
          t += 1000 / fps
          for (const [id, fn] of Array.from(queue.entries())) {
            if (queue.delete(id)) fn(t)
          }
          native(() => resolve())
        })
      )
  }, fps)
  await page.goto(url.href, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const click = s =>
    page.evaluate(s => {
      const e = document.querySelector(s)
      if (!e) throw Error('Missing ' + s)
      e.click()
    }, s)
  const cmd = k => click('[data-do="' + k + '"]')
  const part = k => click('.inspect-dialog [data-v="' + k + '"]')
  const step = async (n = 1) => {
    for (let i = 0; i < n; ++i) await page.evaluate(() => window.step())
  }
  async function frames(n = 1, repeat = 1) {
    for (let i = 0; i < n; ++i) {
      await step()
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 93 })
      for (let j = 0; j < repeat; j++) {
        if (!encoder.stdin.write(jpeg)) await once(encoder.stdin, 'drain')
        count++
      }
    }
  }
  const orbit = async (x, y, dx, dy, n) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let i = 0; i < n; i++) {
      const u = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / n)
      await page.mouse.move(x + u * dx, y + u * dy)
      await frames()
    }
    await page.mouse.up()
  }
  await step(2)
  assert.ok(await page.locator('.bay-stage canvas').count())
  if (trims) {
    const dir = new URL('../docs/previews/', import.meta.url)
    const bay = k => click('[data-bay="' + k + '"]')
    // Use the same read-only studio as the dealership. Keep the year
    // and trim visible in the movie, and export clean stills via Save PNG.
    await cmd('go:dealer')
    await page.addStyleTag({ content: '.studio-tools{visibility:hidden;pointer-events:none}' })
    const order = expansion
      ? ['svj', 'r8', '570s', 'db11', 'z370', 'miata', 'gt86', 'nsx', 'turboS', 'one1']
      : [
          'durango',
          'trx',
          'raptor',
          'm3',
          'm4',
          'm2',
          'm5',
          'amg',
          'camaro',
          'mustang',
          'gtr',
          'skyline',
          'viper',
          'sxt',
          'rt',
          'scat',
          'hellcat',
          'charger',
          'chargerSrt',
          'supra',
          'corvette'
        ]
    for (const [i, key] of order.entries()) {
      await cmd('inspect:' + key)
      await cmd('studio:' + key)
      await page.locator('.home.photograph canvas').waitFor()
      await step(3)
      if (!expansion && i < 3) {
        const pending = page.waitForEvent('download')
        await bay('export')
        await (await pending).saveAs(fileURLToPath(new URL(key + '.png', dir)))
      }
      const truck = !expansion && i < 3
      const around =
        truck ||
        expansion ||
        ['m4', 'camaro', 'gtr', 'viper', 'hellcat', 'chargerSrt', 'corvette'].includes(key)
      if (i === 1 || i === 4 || i === 10 || i === 18) {
        await bay('rear')
        await step(43)
      }
      const fromRear = [1, 4, 10, 18].includes(i)
      await frames(1, 8)
      await orbit(790, 334, fromRear ? 218 : around ? -220 : 91, truck ? 24 : 15, truck ? 104 : 56)
      await frames(1, 8)
      console.log(key, count)
      await bay('leave')
      await cmd('close')
    }
  } else if (showcase) {
    const exportDir = new URL('../docs/previews/', import.meta.url)
    const bay = key => click('[data-bay="' + key + '"]')
    await page.addStyleTag({ content: '.studio-tools{opacity:0;pointer-events:none}' })
    for (const [index, key, dx, dy] of [
      [3, 'challenger', -143, 18],
      [0, 'gtr', -155, 14],
      [1, 'm3', 92, 23],
      [2, 'supra', -213, 19]
    ]) {
      await cmd('select:' + index)
      await page.locator('.bay-stage canvas').waitFor()
      await step(3)
      if (index === 3) {
        await page.setViewportSize({ width: 1616, height: 1320 })
        await step(4)
        await page.screenshot({ path: fileURLToPath(new URL('challenger-garage.png', exportDir)) })
        await page.setViewportSize({ width: 1280, height: 720 })
        await step(3)
      }
      await bay('photo')
      await step(3)
      if (index === 3 || index === 0) {
        const pending = page.waitForEvent('download')
        await bay('export')
        const image = await pending
        await image.saveAs(fileURLToPath(new URL(key + '.png', exportDir)))
      }
      if (index === 0) {
        await bay('rear')
        await step(43)
      }
      await frames(1, 8)
      await orbit(790, 334, dx, dy, 64)
      await frames(1, 8)
      console.log(key, count)
      await bay('leave')
    }
  } else {
    await frames(1, 14)
    await orbit(790, 334, 66, 24, 36)
    await click('[data-bay=lift]')
    await frames(26)
    await click('[data-bay=cut]')
    await frames(30)
    await click('[data-bay=cut]')
    console.log('Lift', count)
    await click('[data-bay=walk]')
    await frames(13)
    await click('.destinations [data-point="0"]')
    for (let i = 0; i < 144 && !(await page.locator('[data-bay=activate]').count()); i++) await frames()
    assert.match(await page.locator('[data-bay=activate]').innerText(), /Workshop/)
    await frames(18)
    console.log('Arrived', count)
    await page.keyboard.press('e')
    await frames(30)
    await click('#part-preview [data-v=expand]')
    await page.evaluate(() => {
      const el = document.querySelector('.inspect-dialog [data-rate]')
      el.value = '2'
      el.dispatchEvent(new Event('change'))
    })
    await frames(27)
    await orbit(481, 387, -65, 16, 36)
    await part('explode')
    await frames(35)
    await part('explode')
    await frames(23)
    console.log('Engine', count)
    await click('.inspect-dialog [data-model=gearbox]')
    await frames(17)
    await part('gear3')
    await frames(20)
    await part('dismiss')
    await cmd('go:dealer')
    await cmd('inspect:sxt')
    await cmd('shell:sxt')
    await frames(1, 12)
    for (const id of ['rolling', 'stopping', 'running', 'axles', 'plumbing', 'wiring']) {
      await click('.mount-list [data-do="base:' + id + '"]')
      await frames(1, 10)
    }
    await frames(1, 12)
    await cmd('go:academy')
    await frames(1, 36)
    await click('[data-study="case:A1-1"]')
    await click('[data-study="check:0"]')
    await frames(1, 18)
    await click('[data-study="check:1"]')
    await frames(1, 42)
  }
  assert.deepEqual(errors, [])
  encoder.stdin.end()
  const [code] = await once(encoder, 'exit')
  assert.equal(code, 0)
  console.log(count + ' frames, ' + (count / fps).toFixed(2) + ' seconds')
} finally {
  if (!encoder.stdin.writableEnded) encoder.stdin.end()
  await browser.close()
}
