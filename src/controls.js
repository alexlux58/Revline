// Chrome exposes the driver’s layout, which can differ by mode, OS and firmware.
// Learn the rest position and travel rather than guessing the G29's axis numbers.
const storageKey = 'drive.controls.v1'
const labels = {
  steer: 'Steering',
  throttle: 'Throttle',
  brake: 'Brake',
  clutch: 'Clutch',
  handbrake: 'Handbrake',
  nitrous: 'Nitrous',
  down: 'Downshift',
  up: 'Upshift',
  g1: '1st',
  g2: '2nd',
  g3: '3rd',
  g4: '4th',
  g5: '5th',
  g6: '6th',
  reverse: 'Reverse'
}
const gates = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'reverse']
const modes = { auto: 'Automatic', sequential: 'Paddles', h: 'H-pattern' }
const clamp = n => Math.max(0, Math.min(1, n))
const isGate = name => gates.includes(name)
const layout = pad => JSON.stringify([pad.id, pad.mapping, pad.axes.length, pad.buttons.length])
const isWheel = pad => /wheel|driving force|\bg(29|920|923|27|25)\b|c24f/i.test(pad.id)
const raw = (pad, key) => (key[0] === 'A' ? pad.axes[+key.slice(1)] : pad.buttons[+key.slice(1)]?.value)

function channels(pad) {
  return [...pad.axes.map((_, i) => 'A' + i), ...pad.buttons.map((_, i) => 'B' + i)]
}

// Exposed separately for deterministic testing without needing a USB rig.
export function measure(pad, binding, dead = 0.03) {
  if (!pad || !binding || typeof binding.key !== 'string') return 0
  const { key, rest, max, min } = binding
  const value = raw(pad, key)
  if (![rest, max, value].every(Number.isFinite) || max === rest) return 0
  const positive = (value - rest) / (max - rest)
  const negative = Number.isFinite(min) && min !== rest ? (value - rest) / (min - rest) : 0
  // A small end-stop allowance accommodates pedal pressure changing between laps.
  const adjusted = n => clamp((n - dead) / (0.99 - dead))
  return adjusted(positive) - adjusted(negative)
}

export function learn(name, pad) {
  const steering = name === 'steer'
  const latch = isGate(name) || name === 'up' || name === 'down' || name === 'handbrake' || name === 'nitrous'
  const inputs = channels(pad).filter(key => !steering || key[0] === 'A')
  const baseline = Object.fromEntries(inputs.map(key => [key, raw(pad, key)]))
  let key, max, min, started
  return {
    name,
    hint: steering
      ? 'Turn fully right, then fully left and center.'
      : latch
        ? 'Engage and hold the control.'
        : 'Press all the way down, then release.',
    sample(pad, now) {
      if (!key) {
        let best = latch ? 0.5 : 0.22
        for (const channel of inputs) {
          const delta = Math.abs(raw(pad, channel) - baseline[channel])
          if (delta > best) {
            key = channel
            best = delta
          }
        }
        if (!key) return
        started = now
        max = raw(pad, key)
      }
      const rest = baseline[key]
      const here = raw(pad, key)
      const travel = (here - rest) / (max - rest)
      if (travel > 1) max = here
      if (latch) {
        if (travel < 0.5) key = null
        else if (now - started > 150) return { key, rest, max }
      } else if (steering) {
        // The first excursion is right even when the driver reports an inverted axis.
        if (travel < 0 && (min === undefined || Math.abs(here - rest) > Math.abs(min - rest))) min = here
        if (Math.abs(min - rest) > 0.22 && Math.abs(here - rest) < 0.075) return { key, rest, max, min }
      } else if (Math.abs(here - rest) < 0.075) return { key, rest, max }
    }
  }
}

function loadSettings() {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(storageKey))
  } catch {
    /* Private browsing or reset. */
  }
  return {
    mode: Object.hasOwn(modes, saved?.mode) ? saved.mode : 'auto',
    touch: ['always', 'never'].includes(saved?.touch) ? saved.touch : 'auto',
    device: typeof saved?.device === 'string' ? saved.device : '',
    profiles: saved?.profiles && typeof saved.profiles === 'object' ? saved.profiles : {}
  }
}

const driveKeys = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'throttle',
  ArrowUp: 'throttle',
  KeyS: 'brake',
  ArrowDown: 'brake',
  Space: 'handbrake',
  KeyX: 'nitrous',
  KeyQ: 'down',
  KeyE: 'up',
  ShiftLeft: 'clutch',
  ShiftRight: 'clutch',
  KeyZ: 'reverse',
  KeyN: 'neutral',
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['Digit' + ((i + 1) % 10), 'g' + (i + 1)]))
}

function keyboardHelp(mode) {
  const rows = [
    ['Steer', 'A D', '← →'],
    ['Throttle', 'W', '↑'],
    ['Brake', 'S', '↓'],
    ['Handbrake', 'Space']
  ]
  if (mode === 'sequential') rows.push(['Downshift', 'Q'], ['Upshift', 'E'])
  if (mode === 'h')
    rows.push(['Clutch', 'Shift'], ['Gears', '1–9', '0 = 10'], ['Neutral', 'N'], ['Reverse', 'Z'])
  return rows
    .map(
      ([action, ...keys]) => `<div><span>${action}</span>${keys.map(k => `<kbd>${k}</kbd>`).join('')}</div>`
    )
    .join('')
}

function renderBindings(names) {
  return names
    .map(
      name => `<div class="drv-row" id="drv-${name}">
    <div><b>${labels[name]}</b><div class="drv-meter"><i></i></div></div>
    <output>—</output>
    <button type="button" data-map="${name}" aria-label="Map ${labels[name]}">Map</button>
    <button type="button" data-clear="${name}" title="Clear ${labels[name]}" aria-label="Clear ${labels[name]}">×</button>
    <small></small>
  </div>`
    )
    .join('')
}

export function createControls() {
  const prefs = loadSettings()
  let root,
    frame,
    capture,
    deviceList = '',
    selectedIndex
  let touchRoot,
    driving = false,
    disconnected = false,
    apiError = '',
    saveError = ''
  let previousGate = 0,
    gear = 0,
    pendingShift = 0,
    lastShift = 0
  const held = new Map()
  // Replay pedal and steering edges at the end of each fixed physics tick.
  // Sampling only the current state would erase an entire tap between frames.
  const edges = []
  const pressedAt = new Map()
  const timed = new Set(['left', 'right', 'brake', 'throttle'])
  const active = name => {
    for (const input of held.values()) if (input === name) return 1
    return 0
  }

  function pads() {
    if (!navigator.getGamepads) {
      apiError = 'Gamepad input unavailable. Use desktop Chrome with localhost or HTTPS.'
      return []
    }
    try {
      const list = Array.from(navigator.getGamepads()).filter(p => p && p.connected !== false)
      apiError = ''
      return list
    } catch {
      apiError = 'This page cannot access gamepads. Open the game directly in Chrome.'
      return []
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs))
    } catch {
      saveError = 'Storage blocked. Settings apply to this page until reload.'
    }
  }

  function selected(list) {
    if (!prefs.device) return
    // Chrome can reuse a disconnected gamepad's index for a different device.
    const pad = list.find(p => p.index === selectedIndex && layout(p) === prefs.device)
    if (pad || driving) return pad
    const match = list.find(p => layout(p) === prefs.device)
    selectedIndex = match?.index
    return match
  }

  function profile(pad) {
    const id = layout(pad)
    let saved = prefs.profiles[id]
    if (!saved?.bindings || typeof saved.bindings !== 'object') {
      saved = prefs.profiles[id] = { bindings: {}, dead: isWheel(pad) ? 2 : 7, wheel: isWheel(pad) }
    }
    return saved
  }

  function resetInputs() {
    held.clear()
    pressedAt.clear()
    edges.length = 0
    pendingShift = lastShift = gear = previousGate = 0
  }

  function press(source, input) {
    if (held.has(source)) return
    held.set(source, input)
    if (input === 'down' || input === 'up') pendingShift = input === 'up' ? 1 : -1
    if (input === 'neutral') gear = 0
    if (input === 'reverse') gear = -1
    if (input[0] === 'g') gear = +input.slice(1)
  }

  function keyDown(event) {
    const input = driveKeys[event.code]
    if (!driving || !input || event.metaKey || event.altKey || event.ctrlKey) return
    event.preventDefault()
    if (event.repeat) return
    if (timed.has(input)) edges.push({ at: event.timeStamp, code: event.code, input })
    else press(event.code, input)
  }

  function keyUp(event) {
    if (timed.has(driveKeys[event.code])) edges.push({ at: event.timeStamp, code: event.code })
    else held.delete(event.code)
  }

  function read(sampleAt = Infinity) {
    if (!driving)
      return {
        mode: prefs.mode,
        steer: 0,
        throttle: 0,
        brake: 0,
        handbrake: 0,
        nitrous: 0,
        clutch: 0,
        shift: 0,
        gear: 0,
        wheel: false,
        disconnect: false
      }
    const pad = prefs.device && selectedIndex !== undefined ? selected(pads()) : null
    if (!pad && selectedIndex !== undefined) {
      selectedIndex = undefined
      disconnected = true
      resetInputs()
    }
    while (edges.length && edges[0].at <= sampleAt) {
      const { code, input } = edges[0]
      if (input) {
        press(code, input)
        if (Number.isFinite(sampleAt)) pressedAt.set(code, sampleAt)
      } else {
        // If the frame stalled past the catch-up window, keep even a
        // compressed tap for two 120 Hz ticks, in original event order.
        if (sampleAt - pressedAt.get(code) < 12) break
        held.delete(code)
        pressedAt.delete(code)
      }
      edges.shift()
    }
    const current = pad ? profile(pad) : null
    const value = name => (current ? measure(pad, current.bindings[name], current.dead / 100) : 0)
    const pedal = name => Math.max(active(name), value(name))
    const digital = active('left') || active('right')
    const steer = digital ? active('right') - active('left') : value('steer')
    const paddle = (value('up') > 0.5 ? 1 : 0) - (value('down') > 0.5 ? 1 : 0)
    const shift = pendingShift || (paddle !== lastShift ? paddle : 0)
    pendingShift = 0
    lastShift = paddle
    // If a real shifter has two contacts high during a change, coast in neutral.
    if (current && prefs.mode === 'h') {
      const latched = gates.filter(name => value(name) > 0.5)
      const gate = latched.length !== 1 ? 0 : latched[0] === 'reverse' ? -1 : +latched[0][1]
      if (gate !== previousGate) gear = previousGate = gate
    }
    const disconnect = disconnected
    disconnected = false
    return {
      mode: prefs.mode,
      steer,
      digitalSteer: !!(digital || !current?.bindings.steer),
      digitalBrake: !!active('brake'),
      throttle: pedal('throttle'),
      brake: pedal('brake'),
      handbrake: pedal('handbrake'),
      nitrous: pedal('nitrous'),
      clutch: pedal('clutch'),
      shift: prefs.mode === 'sequential' ? shift : 0,
      gear: prefs.mode === 'h' ? gear : 0,
      wheel: !!(!digital && current?.bindings.steer && current.wheel),
      disconnect
    }
  }

  function renderTouch(el) {
    const button = (name, label) => `<button type="button" data-drive="${name}">${label}</button>`
    const row = (...buttons) => `<div>${buttons.join('')}</div>`
    const group = (...rows) => `<section>${rows.join('')}</section>`
    const h = prefs.mode === 'h'
    const seq = prefs.mode === 'sequential'
    const gearButtons = h
      ? [
          row(button('g1', '1'), button('g3', '3'), button('g5', '5'), button('neutral', 'N')),
          row(button('g2', '2'), button('g4', '4'), button('g6', '6'), button('reverse', 'R'))
        ]
      : []
    const overlay = document.createElement('div')
    overlay.className = 'drv-touch'
    overlay.innerHTML =
      group(
        el.dataset.nitrous === 'on' ? row(button('nitrous', 'NOS')) : '',
        row(h ? button('clutch', 'Clutch') : '', button('handbrake', 'Handbrake')),
        row(button('left', '←'), button('right', '→'))
      ) +
      group(
        ...gearButtons,
        seq ? row(button('down', '−'), button('up', '+')) : '',
        row(button('brake', 'Brake'), button('throttle', 'Gas'))
      )
    overlay.addEventListener('contextmenu', event => event.preventDefault())
    overlay.addEventListener('pointerdown', event => {
      const key = event.target.closest('[data-drive]')
      if (!key) return
      event.preventDefault()
      key.setPointerCapture(event.pointerId)
      key.classList.add('drv-held')
      press(event.pointerId, key.dataset.drive)
    })
    const release = event => {
      event.target.classList.remove('drv-held')
      held.delete(event.pointerId)
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      overlay.addEventListener(type, release)
    el.append(overlay)
    return overlay
  }

  function setDriving(on, el) {
    driving = false
    resetInputs()
    disconnected = false
    touchRoot?.remove()
    touchRoot = null
    window.removeEventListener('keydown', keyDown)
    window.removeEventListener('keyup', keyUp)
    window.removeEventListener('blur', resetInputs)
    if (!on) return
    const pad = selected(pads())
    selectedIndex = pad?.index
    driving = true
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', resetInputs)
    if (
      el &&
      (prefs.touch === 'always' || (prefs.touch === 'auto' && matchMedia('(any-pointer: coarse)').matches))
    ) {
      touchRoot = renderTouch(el)
    }
  }

  function status() {
    const list = pads()
    const pad = selected(list)
    if (!pad) return list.length ? 'Set up wheel' : 'Keyboard'
    if (!profile(pad).bindings.steer) return 'Map controls'
    if (/g29\b|c24f/i.test(pad.id)) return 'G29 connected'
    return profile(pad).wheel ? 'Wheel connected' : 'Controller'
  }

  const $ = selector => root.querySelector(selector)

  function calibrate(pad, current, now) {
    if (!capture) return
    const binding = capture.sample(pad, now)
    if (!binding) return
    const { name } = capture
    capture = null
    const conflict = Object.entries(current.bindings).find(
      ([other, old]) =>
        other !== name &&
        old.key === binding.key &&
        // Two pedals can share an axis around a common rest value in opposite directions.
        !(
          other !== 'steer' &&
          name !== 'steer' &&
          Math.abs(binding.rest - old.rest) < 0.1 &&
          (binding.max - binding.rest) * (old.max - old.rest) < 0
        )
    )
    if (conflict) {
      $('#drv-' + name + ' small').textContent = 'In use. Clear ' + labels[conflict[0]] + ' first.'
      return
    }
    current.bindings[name] = binding
    $('#drv-' + name + ' small').textContent = ''
    save()
  }

  function updateMeasurements(pad, now) {
    const current = profile(pad)
    calibrate(pad, current, now)
    for (const name of Object.keys(labels)) {
      const row = $('#drv-' + name)
      const binding = current.bindings[name]
      const progress = measure(pad, binding, current.dead / 100)
      const mapping = name === capture?.name
      const meter = row.querySelector('i')
      const percent = Math.round(progress * 100)
      meter.style.width = Math.abs(percent) * (name === 'steer' ? 0.5 : 1) + '%'
      if (name === 'steer') meter.style.left = 50 + Math.min(percent, 0) / 2 + '%'
      const value = binding ? binding.key + ' · ' + percent + '%' : '—'
      const out = row.querySelector('output')
      if (out.textContent !== value) out.textContent = value
      const map = row.querySelector('[data-map]')
      if (mapping !== row.classList.contains('drv-listening')) {
        row.classList.toggle('drv-listening', mapping)
        map.textContent = mapping ? 'Cancel' : 'Map'
      }
      row.querySelector('[data-clear]').disabled = !binding || mapping
    }
    if ($('.drv-raw').open) {
      for (const channel of root.querySelectorAll('[data-channel]')) {
        const value = raw(pad, channel.dataset.channel)
        const text = channel.dataset.channel + ' ' + value.toFixed(2)
        if (channel.textContent !== text) channel.textContent = text
        channel.classList.toggle('drv-on', Math.abs(value) > 0.1)
      }
    }
  }

  function refresh() {
    const now = performance.now()
    const list = pads()
    const key = JSON.stringify([apiError, prefs.device, list.map(p => [p.index, layout(p)])])
    if (key !== deviceList) render(list)
    const pad = selected(list)
    if (pad) updateMeasurements(pad, now)
    if (saveError) $('.drv-save').textContent = saveError
    frame = requestAnimationFrame(refresh)
  }

  function render(list) {
    capture = null
    const pad = selected(list)
    const current = pad && profile(pad)
    deviceList = JSON.stringify([apiError, prefs.device, list.map(p => [p.index, layout(p)])])
    const modeHint = {
      auto: 'S or ↓ brakes even while accelerating. After stopping, release and hold the key again to reverse. W or ↑ returns to drive. For a mapped brake pedal, hold it at rest to reverse.',
      sequential:
        'Tap up or down once per gear. Shift down twice from first to reach reverse. The clutch is assisted.',
      h: 'Every car needs the clutch in H-pattern. Press it fully before selecting a gear, then ease it out. Missed a shift? Return to neutral and try again.'
    }
    root.innerHTML = `<div class="drv-setup">
      <div class="drv-selects">
        <label>Input device<select id="drv-device"><option value="">Keyboard</option></select></label>
        <label>Touch controls<select id="drv-touch"><option value="auto">Auto</option>
          <option value="always">Always</option><option value="never">Off</option></select></label>
      </div>
      <div class="drv-modes">${Object.entries(modes)
        .map(
          ([mode, name]) =>
            `<button type="button" data-mode="${mode}" aria-pressed="${prefs.mode === mode}">${name}</button>`
        )
        .join('')}
      </div>
      <p>${modeHint[prefs.mode]}</p>
      ${
        pad
          ? `
        <div class="drv-tools">
          <h3>Calibration</h3>
          <label title="Disable for speed-sensitive steering with a thumbstick"><input type="checkbox" ${current.wheel ? 'checked' : ''}> Full wheel travel</label>
          <label>Dead zone <input type="range" min="0" max="15" step="1" value="${current.dead}"><output>${current.dead}%</output></label>
        </div>
        <p>Press and release each pedal once. Start each mapping with the wheel centered, pedals released and shifter in neutral. Check that the bars return to zero.</p>
        <div class="drv-grid">${renderBindings(['steer', 'throttle', 'brake', 'clutch', 'handbrake', 'nitrous', 'down', 'up'])}</div>
        <h3>Six-speed shifter</h3>
        <div class="drv-grid">${renderBindings(gates)}</div>
        <details class="drv-raw"><summary>Raw signals · ${pad.axes.length} axes / ${pad.buttons.length} buttons</summary>
          <div>${channels(pad)
            .map(key => `<code data-channel="${key}"></code>`)
            .join('')}</div>
        </details>
        <p>A = axis · B = button. If a control produces no signal, use the keyboard for that function. Wheel torque is unavailable.</p>`
          : `
        <div class="drv-help">
          <svg viewBox="0 0 44 44" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <circle cx="22" cy="22" r="19"/><circle cx="22" cy="22" r="4"/>
            <path d="M3.5 19Q22 11 40.5 19M4 23Q18 22 18 40M40 23Q26 22 26 40"/>
          </svg>
          <div><h3>Logitech G29 &amp; shifter</h3>
          <p>${
            apiError ||
            (list.length
              ? 'Choose the wheel under Input device to map the pedals, paddles and gear positions.'
              : 'Connect the pedals and shifter to the wheel base, then connect power and USB. With this tab focused, press a wheel button. Select the device above to calibrate.')
          }</p>
          <p>Chrome must expose each control. Availability varies on Mac. Steering force feedback is unavailable.</p></div>
        </div>`
      }
      <h3>Keyboard</h3><div class="drv-keys">${keyboardHelp(prefs.mode)}</div>
      <p class="drv-save" role="status">Changes save automatically in this browser.</p>
    </div>`
    const device = $('#drv-device')
    for (const item of list) device.add(new Option(`#${item.index + 1} · ${item.id}`, item.index))
    device.value = pad ? String(pad.index) : ''
    $('#drv-touch').value = prefs.touch
    device.onchange = () => {
      const item = list.find(p => String(p.index) === device.value)
      selectedIndex = item?.index
      prefs.device = item ? layout(item) : ''
      save()
      render(pads())
    }
    $('#drv-touch').onchange = e => {
      prefs.touch = e.target.value
      save()
    }
    for (const button of root.querySelectorAll('[data-mode]')) {
      button.onclick = () => {
        prefs.mode = button.dataset.mode
        save()
        render(pads())
        $(`[data-mode="${prefs.mode}"]`).focus({ preventScroll: true })
      }
    }
    if (!pad) return
    $('.drv-tools input[type=checkbox]').onchange = e => {
      current.wheel = e.target.checked
      save()
    }
    $('.drv-tools input[type=range]').oninput = e => {
      current.dead = +e.target.value
      $('.drv-tools output').value = current.dead + '%'
      save()
    }
    for (const button of root.querySelectorAll('[data-map], [data-clear]')) {
      button.onclick = () => {
        const name = button.dataset.map || button.dataset.clear
        const currentPad = selected(pads())
        if (!currentPad || currentPad.index !== pad.index) return
        const cancel = capture?.name === name
        capture = null
        for (const note of root.querySelectorAll('.drv-row small')) note.textContent = ''
        if (button.dataset.clear) {
          delete current.bindings[name]
          save()
        } else if (!cancel) {
          capture = learn(name, currentPad)
          $('#drv-' + name + ' small').textContent = capture.hint
        }
        updateMeasurements(currentPad, performance.now())
      }
    }
  }

  function unmount() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    capture = frame = null
    root?.replaceChildren()
    root = null
    deviceList = ''
  }

  function mount(el) {
    unmount()
    root = el
    refresh()
  }

  return { mount, unmount, setDriving, read, status }
}
