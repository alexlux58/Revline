// Start npm run dev before rendering. A fresh headless Chrome session only loads localhost.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { cities } from '../src/cities.js'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
// Distance and lateral offset on track, eye height, aim offset and height, vertical field, lookahead.
const shots = {
  la: [34, 2, 5, -12, 13, 52],
  santamonica: [22, 1, 5, -16, 9, 46],
  santabarbara: [26, 0, 5, -15, 6, 41],
  sf: [24, 0, 4, -14, 6, 46],
  sandiego: [22, 0, 4, -18, 9, 48],
  calabasas: [24, 2, 4, -9, 5, 42],
  malibu: [46, 0, 6, -13, 6, 42],
  orlando: [33, 0, 4, -16, 6, 43],
  miami: [23, -2, 4, 6, 7, 43],
  houston: [26, 0, 4, -8, 9, 47],
  austin: [70, 0, 5, -19, 6, 40],
  nyc: [23, 0, 5, -4, 12, 52],
  boston: [25, 0, 3, -17, 10, 51],
  drag: [-5, -1, 2.6, 1, 3.8, 46],
  circuit: [107, -3.3, 2.35, -4, 3.4, 47, 58]
}
try {
  const page = await browser.newPage({ viewport: { width: 1320, height: 854 } })
  await page.route('**/contact-sheet.html', r =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,1fr);gap:3px">'
    })
  )
  await page.goto('http://127.0.0.1:5173/contact-sheet.html')
  const files = new Map()
  for (const id of [...cities.map(c => c.id), 'drag', 'circuit']) {
    const encoded = await page.evaluate(
      async ({ id, params }) => {
        const { shot } = await import('/tools/preview-scene.js')
        const img = new Image()
        img.src = await shot(id, params)
        img.style.width = '100%'
        await img.decode()
        document.body.append(img)
        return img.src.split(',')[1]
      },
      { id, params: shots[id] }
    )
    const file = Buffer.from(encoded, 'base64')
    files.set(id, file)
    console.log(id, Math.round(file.length / 1024) + ' KB')
  }
  await page.screenshot({
    path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-previews.png'),
    fullPage: true
  })
  for (const [id, file] of files)
    writeFileSync(
      new URL('../public/art/' + id + (['drag', 'circuit'].includes(id) ? '.png' : '.webp'), import.meta.url),
      file
    )
  await page.context().close()
} finally {
  await browser.close()
}
