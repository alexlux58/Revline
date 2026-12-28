import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createControls, measure, learn } from '../src/controls.js'

function fakeWheel() {
  return {
    id: 'Logitech G29',
    mapping: '',
    index: 1,
    connected: true,
    axes: [0.015, 1, 1, -1],
    buttons: Array.from({ length: 24 }, () => ({ value: 0 }))
  }
}

test('center and asymmetric inverted travel normalize to right +1 and left -1', () => {
  const pad = fakeWheel()
  const capture = learn('steer', pad)
  for (const point of [-0.4, -0.9, 0, 0.35, 0.8]) {
    pad.axes[0] = point
    assert.equal(capture.sample(pad), undefined)
  }
  pad.axes[0] = 0.015
  const binding = capture.sample(pad)
  assert.equal(binding.key, 'A0')
  for (const [value, expected] of [
    [0.015, 0],
    [0.025, 0],
    [-0.9, 1],
    [0.8, -1],
    [1, -1]
  ]) {
    pad.axes[0] = value
    assert.equal(measure(pad, binding), expected)
  }
})

test('pedals accept an inverted axis, a short positive axis and an analog button', () => {
  const pad = fakeWheel()
  for (const [name, input, start, end] of [
    [
      'brake',
      x => {
        pad.axes[2] = x
      },
      1,
      -0.4
    ],
    [
      'throttle',
      x => {
        pad.axes[3] = x
      },
      -1,
      -0.15
    ],
    [
      'clutch',
      x => {
        pad.buttons[7].value = x
      },
      0,
      1
    ]
  ]) {
    const capture = learn(name, pad)
    input(end)
    capture.sample(pad)
    input(start)
    const binding = capture.sample(pad)
    assert.equal(measure(pad, binding), 0)
    input((start + end) / 2)
    assert.ok(Math.abs(measure(pad, binding) - 0.5) < 0.03)
    input(end)
    assert.equal(measure(pad, binding), 1)
    input(start)
  }
  assert.equal(measure(pad, { key: 'A60', rest: 1, max: -1 }), 0)
  assert.equal(measure(null, null), 0)
})

test('ignore transient buttons and learn a held shifter gate', () => {
  const pad = fakeWheel()
  const capture = learn('g1', pad)
  pad.buttons[4].value = 1
  assert.equal(capture.sample(pad, 0), undefined)
  pad.buttons[4].value = 0
  assert.equal(capture.sample(pad, 40), undefined)
  pad.buttons[17].value = 1
  assert.equal(capture.sample(pad, 70), undefined)
  assert.deepEqual(capture.sample(pad, 250), { key: 'B17', max: 1, rest: 0 })
})

function rig(t, mode, options = {}) {
  const pad = fakeWheel()
  const list = [null, pad]
  const id = JSON.stringify([pad.id, pad.mapping, pad.axes.length, pad.buttons.length])
  const binding = index => ({ key: 'B' + index, rest: 0, max: 1 })
  const bindings = {
    steer: { key: 'A0', rest: 0.015, min: -1, max: 1 },
    throttle: { key: 'A1', rest: 1, max: -1 },
    up: binding(3),
    down: binding(4),
    g1: binding(10),
    g2: binding(11),
    reverse: binding(16)
  }
  const settings = { mode, device: id, profiles: { [id]: { wheel: true, dead: 2, bindings } } }
  const fakeWindow = new EventTarget()
  const globals = {
    navigator: { getGamepads: () => list },
    window: fakeWindow,
    localStorage: { getItem: () => JSON.stringify(settings) },
    ...options
  }
  for (const [name, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() =>
      descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]
    )
  }
  const controls = createControls()
  controls.setDriving(true)
  const key = (code, type = 'keydown') => fakeWindow.dispatchEvent(Object.assign(new Event(type), { code }))
  return { controls, key, list, pad }
}

test('a held paddle shifts once, keyboard takes steering priority and blur releases keys', t => {
  const { controls, key, pad } = rig(t, 'sequential')
  pad.buttons[3].value = 1
  assert.equal(controls.read().shift, 1)
  assert.equal(controls.read().shift, 0)
  assert.equal(controls.read().wheel, true)
  pad.buttons[3].value = 0
  key('KeyA')
  key('KeyQ')
  key('KeyQ', 'keyup')
  const frame = controls.read()
  assert.equal(frame.shift, -1)
  assert.equal(frame.steer, -1)
  assert.equal(frame.wheel, false)
  window.dispatchEvent(new Event('blur'))
  assert.equal(controls.read().steer, 0)
  controls.setDriving(false)
  key('KeyW')
  assert.equal(controls.read().throttle, 0)
})

test('H pattern goes through neutral and handles ambiguous shifter contacts', t => {
  const { controls, key, pad } = rig(t, 'h')
  pad.buttons[10].value = 1
  assert.equal(controls.read().gear, 1)
  pad.buttons[11].value = 1
  assert.equal(controls.read().gear, 0)
  pad.buttons[10].value = 0
  assert.equal(controls.read().gear, 2)
  pad.buttons[11].value = 0
  assert.equal(controls.read().gear, 0)
  pad.buttons[16].value = 1
  assert.equal(controls.read().gear, -1)
  pad.buttons[16].value = 0
  controls.read()
  key('ShiftLeft')
  key('Digit0')
  assert.equal(controls.read().clutch, 1)
  assert.equal(controls.read().gear, 10)
  key('KeyN')
  assert.equal(controls.read().gear, 0)
})

test('index reuse or removal clears drive inputs and signals one disconnect before resume', t => {
  const { controls, list, pad } = rig(t, 'auto')
  pad.axes[1] = -1
  assert.equal(controls.read().throttle, 1)
  list[1] = { ...pad, id: 'Different gamepad' }
  assert.equal(controls.read().disconnect, true)
  assert.equal(controls.read().disconnect, false)
  list[1] = pad
  controls.status()
  assert.equal(controls.read().throttle, 0)
  controls.setDriving(true)
  assert.equal(controls.read().throttle, 1)
  list[1] = null
  assert.equal(controls.read().disconnect, true)
})

test('keyboard remains playable when gamepad permission and storage are blocked', t => {
  const denied = () => {
    throw new Error('Access denied')
  }
  const { controls, key } = rig(t, 'auto', {
    navigator: { getGamepads: denied },
    localStorage: { getItem: denied }
  })
  assert.equal(controls.status(), 'Keyboard')
  key('ArrowUp')
  assert.equal(controls.read().throttle, 1)
  key('ArrowUp', 'keyup')
  assert.equal(controls.read().throttle, 0)
})

// Optional integration test. Serve the actual modules to an isolated Chrome page from memory.
if (process.env.TEST_CONTROLS_CHROME === '1')
  test('local Chrome calibration, persistence and touch', async t => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    t.after(() => browser.close())
    const page = await browser.newPage({ viewport: { width: 880, height: 940 }, hasTouch: true })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const js = await readFile(new URL('../src/controls.js', import.meta.url))
    const css = await readFile(new URL('../src/controls.css', import.meta.url))
    const html = `<!DOCTYPE html><meta charset="UTF-8"><style>body{background:#101114;margin:22px}</style>
    <link rel="stylesheet" href="controls.css"><div id="controls"></div><div id="touch"></div>
    <script type="module">import {createControls} from './controls.js'
      window.pad = ${JSON.stringify(fakeWheel())}
      navigator.getGamepads = () => [null, window.pad]
      window.inputs = createControls()
      inputs.mount(document.querySelector('#controls'))
    </script>`
    await page.route('**/*', route => {
      const url = route.request().url()
      if (url.endsWith('controls.js')) return route.fulfill({ body: js, contentType: 'text/javascript' })
      if (url.endsWith('controls.css')) return route.fulfill({ body: css, contentType: 'text/css' })
      return route.fulfill({ body: html, contentType: 'text/html' })
    })
    await page.goto('http://localhost/')
    await page.evaluate(() => {
      window.savedPad = pad
      window.pad = null
    })
    await page.waitForSelector('#drv-device option:nth-child(2)', { state: 'detached' })
    assert.match(await page.textContent('.drv-help'), /press a wheel button/)
    await page.evaluate(() => {
      window.pad = savedPad
    })
    await page.waitForSelector('#drv-device option:nth-child(2)', { state: 'attached' })
    await page.selectOption('#drv-device', '1')
    await page.click('[data-mode="h"]')
    await page.click('[data-map="steer"]')
    const move = (axis, value) =>
      page.evaluate(
        async ([i, v]) => {
          pad.axes[i] = v
          await new Promise(requestAnimationFrame)
        },
        [axis, value]
      )
    for (const position of [0.95, 0, -1, 0.015]) await move(0, position)
    await page.waitForFunction(() => document.querySelector('#drv-steer output').textContent.includes('A0'))
    await page.click('[data-map="throttle"]')
    await move(1, -1)
    await move(1, 1)
    await page.waitForFunction(() =>
      document.querySelector('#drv-throttle output').textContent.includes('A1')
    )
    await page.click('[data-map="brake"]')
    await move(1, -1)
    await move(1, 1)
    assert.match(await page.textContent('#drv-brake small'), /Clear Throttle/)
    await page.click('[data-map="g1"]')
    await page.evaluate(() => (pad.buttons[22].value = 1))
    await page.waitForFunction(() => document.querySelector('#drv-g1 output').textContent.includes('B22'))
    await page.setViewportSize({ width: 350, height: 760 })
    await page.click('.drv-raw summary')
    assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false)
    await page.reload()
    await page.waitForFunction(() => inputs.status() === 'G29 connected')
    await page.evaluate(() => {
      inputs.unmount()
      inputs.setDriving(true, document.querySelector('#touch'))
    })
    await page.tap('[data-drive="g3"]')
    assert.equal(await page.evaluate(() => inputs.read().gear), 3)
    await page.evaluate(() => {
      pad.axes[1] = -1
      pad.buttons[22].value = 1
    })
    assert.equal(await page.evaluate(() => inputs.read().throttle), 1)
    assert.equal(await page.evaluate(() => inputs.read().gear), 1)
    await page.evaluate(() => {
      window.pad = null
    })
    assert.equal(await page.evaluate(() => inputs.read().disconnect), true)
    await page.evaluate(() => inputs.setDriving(false))
    assert.equal(await page.locator('.drv-touch').count(), 0)
    assert.deepEqual(errors, [])
  })
