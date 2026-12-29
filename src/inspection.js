import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { stage, releaseScene, lightStudio, viewport } from './studio.js'
import { mechanism } from './mechanisms.js'
import { garageCar } from './garageModel.js'
import { icon, esc, carName } from './ui.js'
import { strokeNames, strokes, guides, exercise } from './partGuide.js'
import { instrumentTabs, instrumentsById } from './instruments.js'
import './inspection.css'

const V = T.Vector3
const control = (key, i, text, tip) =>
  `<button type="button" data-v="${key}" title="${tip || text}" aria-label="${tip || text}">${i ? icon(i, 16) : ''}${text}</button>`
const labels = {
  engine: 'Engine',
  gearbox: 'Transmission',
  car: 'Car',
  tires: 'Wheels',
  driveline: 'Driveline',
  brakes: 'Brakes',
  intake: 'Intake',
  exhaust: 'Exhaust',
  cooling: 'Cooling',
  nitrous: 'Nitrous',
  boost: 'Boost',
  suspension: 'Suspension',
  wiring: 'Electrical',
  jack: 'Jack',
  crane: 'Hoist',
  laptop: 'Laptop',
  suite: 'Interface'
}

function instrumentControls(key, spec) {
  const gears =
    key === 'scanner'
      ? `<div class="gears"><span>Gear</span>${spec.ratios.map((_, i) => control('testgear' + (i + 1), null, i + 1)).join('')}</div>`
      : ''
  return `<div class="gears">${control('sweep', 'Play', 'Run sweep')}${control('initial', 'RotateCcw', 'Reset reading')}</div>${gears}`
}
function animations(model, key) {
  return `<div class="motion-tools">
   ${control('play', 'Pause', '', 'Play or pause animation')}
   <input type="range" data-time min="0" max="7.999" step=".001" value="0" aria-label="Animation timeline">
   <select aria-label="Playback speed" data-rate>
      <option value=".25">¼×</option><option value=".5">½×</option><option selected value="1">1×</option><option value="2">2×</option>
   </select>
   ${model.explode ? control('explode', 'Layers', 'Separate', 'Separate components') : ''}
 </div>
 ${key === 'engine' ? `<div class="cycle-steps">${strokeNames.map((n, i) => control('phase' + i, null, n)).join('')}</div><div class="phase-note"><strong></strong><span></span></div>` : ''}
 ${key === 'gearbox' ? `<div class="gears"><span>Gear</span>${model.ratios.map((_, i) => control('gear' + (i + 1), null, i + 1)).join('')}</div>` : ''}`
}

function inputPanel(key, spec, model) {
  const [label, unit, min, max, initial, step] = exercise(key, spec, model)
  return `<section class="math-panel"><div class="kicker">${instrumentTabs[key] ? 'Test input' : 'Try a calculation'}</div>
 <label><span>${label}</span><b data-number></b><input type="range" data-fact aria-label="${label}" value="${initial}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"></label>
 <div class="calc-answer"><span></span><strong></strong></div>${instrumentTabs[key] ? '<small data-stock hidden></small>' : ''}<p></p></section>`
}

// Pick points are expressed in car coordinates. Project them each frame
// so the labels follow a rotated, panned or zoomed chassis.
const assemblyActions = {
  engine: 'tab:Engine',
  gearbox: 'tab:Transmission',
  suspension: 'base:rolling',
  tires: 'base:running',
  driveline: 'base:axles',
  brakes: 'base:stopping',
  cooling: 'base:plumbing',
  exhaust: 'base:wiring'
}
const foundationLabels = {
  exhaust: 'Wiring & exhaust',
  cooling: 'Cooling & fuel',
  suspension: 'Suspension',
  tires: 'Wheels'
}
function servicePoints(spec, build, assemble) {
  const half = spec.wheelbase / 2,
    h = spec.radius,
    aft = spec.mount === 'mid' || spec.mount === 'rear'
  const motor = spec.mount === 'rear' ? half + 0.291 : aft ? half - 0.34 : -half + 0.14
  const has = k => !build?.base || build.base.includes(k)
  const active = [
    ['engine', new V(0, h + 0.3, motor), !build?.base || build.engine],
    [
      'gearbox',
      new V(0, h, spec.id === 'gtr' ? half - 0.38 : spec.mount === 'rear' ? motor - 0.54 : motor + 0.54),
      !build?.base || build.gearbox
    ],
    ['driveline', new V(0, h, half), has('axles')],
    ['brakes', new V(0.66, h, -half), has('stopping')],
    ['suspension', new V(-0.59, h + 0.24, half), has('rolling')],
    ['tires', new V(0.84, h, half), has('running')],
    ['cooling', new V(0, h + 0.11, -half - 0.5), has('plumbing')],
    ['exhaust', new V(0.49, 0.25, half + 0.57), has('wiring')]
  ]
  return active.filter(p => p[2] || assemble)
}

export function mountViewer(host, key, spec, { build, expanded = false, dealer = false, instrument } = {}) {
  const isCar = key === 'car'
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(36, 1, 0.02, 180)
  const { renderer, environment } = stage(expanded ? 'inspection' : dealer ? 'dealer' : 'bench')
  lightStudio(scene, environment, isCar ? 1 : 1.01)
  const vehicle = isCar ? garageCar(spec, build, { studio: true }) : null
  const model = isCar ? { group: vehicle.car } : mechanism(key, spec)
  if (vehicle) vehicle.car.remove(vehicle.shadow)
  const group = model.group
  const holder = new T.Group()
  holder.add(group)
  scene.add(holder)
  const engine = key === 'engine'
  let [title, desc] = guides[key]
  const diesel = !!spec.engine.diesel
  const phases = diesel
    ? [
        strokes[0],
        'The piston compresses air. Its temperature rises as the volume shrinks.',
        'The injector sprays fuel into hot compressed air. Combustion drives the piston down without a spark.',
        strokes[3]
      ]
    : strokes
  if (isCar && build?.base)
    desc =
      'The current draft shows only fitted systems. Use the Chassis tab to fit a system. Choose an engine and a transmission in their own tabs.'
  if (engine && diesel) {
    title = 'Diesel cycle'
    desc =
      'The gold ring marks the reference cylinder. The engine compresses air before fuel injection. The temperature of the air starts combustion. A glow plug can help cold starts.'
  } else if (engine && spec.engine.pushrod) {
    title = 'Pushrod engine'
    desc =
      'A camshaft inside the block turns at half crank speed. Each lobe raises a lifter and pushrod. The rocker arm pivots and pushes the valve open against its spring.'
  }
  if (spec.upgrades?.[key]) desc += ' ' + spec.upgrades[key].description
  const name = engine
    ? spec.engine.name
    : key === 'gearbox'
      ? spec.gearbox.name
      : isCar
        ? carName(spec)
        : key === 'boost'
          ? model.kind === 'supercharged'
            ? 'Supercharger'
            : 'Turbocharger'
          : spec.upgrades?.[key]?.name || title
  let time = 0,
    speed = 1,
    rate = 1,
    play = !instrument && !isCar && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    explosion = 0,
    split = false,
    gear = 1,
    shown = -1,
    dirty = true,
    frame,
    last = 0
  let cut = !!build?.base,
    labelsOn = true
  const engineHint = engine
    ? model.layout + ' · ' + model.cylinders + ' cylinders'
    : key === 'gearbox'
      ? model.gearCount + ' ratios'
      : isCar
        ? spec.year + ' · ' + spec.drive
        : instrument?.status || 'Working model'
  const assemble = isCar && !!build?.base && !expanded
  const markers = isCar ? servicePoints(spec, build, assemble) : []
  function marker([id, , fitted], i, legend = false) {
    const name = foundationLabels[id] || labels[id]
    if (fitted)
      return control(
        'pin-' + id,
        null,
        legend ? '<b>' + (i + 1) + '</b>' + name : i + 1,
        'Inspect ' + labels[id]
      )
    const action = assemblyActions[id]
    const hint = (action.startsWith('tab:') ? 'Choose ' : 'Fit ') + name
    return `<button class="empty-mount" data-do="${action}" title="${hint}" aria-label="${hint}">${legend ? '<b>+</b>' + name : '+'}</button>`
  }

  const markerList = markers.map((m, i) => marker(m, i, true)).join('')
  host.classList.add('viz')
  host.classList.toggle('expanded', expanded)
  host.innerHTML = `<div class="diagram">
 <div class="model-space" tabindex="0" aria-label="Rotate with a drag or arrow keys. Scroll to zoom.">
 <div class="model-title"><strong>${esc(name)}</strong><small>${engineHint}</small></div>
 <div class="model-controls">${!expanded ? control('expand', 'Expand', '', 'Inspect in 3D') : ''}${control('reset', 'RotateCcw', '', 'Reset view')}${control('zoomin', 'ZoomIn', '', 'Zoom in')}${control('zoomout', 'ZoomOut', '', 'Zoom out')}</div>
 <div class="orbit-note">${icon('Orbit', 15)}Drag to rotate</div>
 ${isCar ? '<div class="pin-map" hidden>' + markers.map((m, i) => marker(m, i)).join('') + '</div>' : `<div class="model-readout"></div>`}</div>
 ${assemble ? `<div class="mount-list"><small>Choose + to fit a system to your draft. Select a number to inspect it.</small><div class="pin-list">${markerList}</div></div>` : ''}
 ${isCar ? `<div class="car-angles">${control('pins', 'MapPin', '', 'Show or hide chassis markers') + control('front', null, 'Front') + control('side', null, 'Side') + control('rear', null, 'Rear') + control('under', null, 'Underneath') + (!build?.base ? control('cut', 'Layers', 'Body off') : '')}</div>` : instrument ? instrumentControls(key, spec) : animations(model, key)}
 </div>
 ${
   expanded
     ? `<aside class="learn-column"><div class="kicker">${esc(carName(spec))} &nbsp;/&nbsp; ${esc(instrumentTabs[key] || labels[key])}</div>
 <h3>${esc(title)}</h3><p>${desc}</p>
 ${isCar ? '<div class="pin-list" hidden>' + markerList + '</div>' : ''}
 ${inputPanel(key, spec, model)}
 <p class="fine">${instrument ? instrument.note : engine ? 'The gold ring marks the reference cylinder. Valve timing and crank layout are simplified.' : key === 'boost' && spec.induction === 'na' ? 'This engine has no factory boost. The turbo shown is an example only.' : 'This teaching model illustrates the principle. Geometry and motion are approximate.'}</p></aside>`
     : ''
 }`
  const $ = s => host.querySelector(s)
  const el = $('.model-space')
  const canvas = renderer.domElement
  el.prepend(canvas)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = true
  controls.enableDamping = false
  controls.zoomSpeed = 0.72
  controls.rotateSpeed = 0.84
  controls.addEventListener('change', () => (dirty = true))
  const bounds = new T.Box3().setFromObject(group, true)
  const center = bounds.getCenter(new V()),
    extent = bounds.getSize(new V())
  group.position.sub(center)
  const point = new V()
  const pins = [...el.querySelectorAll('.pin-map button')]
  function projectMarkers() {
    if (!isCar || !cut) return
    const used = []
    pins.forEach((pin, i) => {
      point.copy(markers[i][1])
      group.localToWorld(point).project(camera)
      const x = ((point.x + 1) * el.clientWidth) / 2,
        y = ((1 - point.y) * el.clientHeight) / 2
      pin.hidden =
        point.z > 1 ||
        point.z < 0 ||
        x < 16 ||
        x > el.clientWidth - 35 ||
        y < 18 ||
        y > el.clientHeight - 16 ||
        used.some(([a, b]) => Math.hypot(x - a, y - b) < 28)
      if (pin.hidden) return
      pin.style.left = x + 'px'
      pin.style.top = y + 'px'
      used.push([x, y])
    })
  }
  const home = new V(
    ...(assemble
      ? [1.5, 3, 0.14]
      : isCar
        ? [1.15, 0.39, -1.57]
        : engine
          ? [1.3, 0.62, 2.25]
          : key === 'gearbox'
            ? [1.26, 0.51, 2.13]
            : key === 'brakes'
              ? [1.75, 0.5, 1.5]
              : [0.9, 0.61, 2])
  )
  const up = new V(0, 1, 0)
  function reset(vec = home) {
    const fov = T.MathUtils.degToRad(camera.fov / 2)
    const dir = vec.clone().normalize(),
      right = up.clone().cross(dir).normalize(),
      vertical = dir.clone().cross(right)
    let dist = 0
    for (const a of [-0.5, 0.5])
      for (const b of [-0.5, 0.5])
        for (const c of [-0.5, 0.5]) {
          const p = new V(extent.x * a, extent.y * b, extent.z * c)
          const h = Math.abs(p.dot(vertical)),
            w = Math.abs(p.dot(right)) / camera.aspect
          dist = Math.max(dist, p.dot(dir) + (Math.max(h, w) * 1.09) / Math.tan(fov))
        }
    camera.position.copy(dir).multiplyScalar(dist * (isCar ? (vec === home ? 0.93 : 1) : engine ? 0.9 : 0.92))
    controls.target.set(0, 0, 0)
    controls.minDistance = dist * 0.17
    controls.maxDistance = dist * 2.9
    controls.update()
    dirty = true
  }
  let firstSize = true
  const remove = viewport(
    el,
    renderer,
    camera,
    () => {
      if (firstSize) reset()
      else reset(camera.position.clone().sub(controls.target))
      firstSize = false
    },
    expanded ? 2400000 : 1030000
  )
  const abort = new AbortController()
  const on = (el, event, fn) => el?.addEventListener(event, fn, { signal: abort.signal })
  const zoom = f => {
    const pos = camera.position.sub(controls.target)
    pos
      .setLength(T.MathUtils.clamp(pos.length() * f, controls.minDistance, controls.maxDistance))
      .add(controls.target)
    controls.update()
    dirty = true
  }
  const toggle = (k, on) => $('[data-v="' + k + '"]')?.setAttribute('aria-pressed', String(on))
  function showStructure(on) {
    cut = on
    vehicle.cutaway(cut)
    toggle('cut', cut)
    if ($('[data-v=cut]')) $('[data-v=cut]').innerHTML = icon('Layers', 16) + (cut ? 'Body on' : 'Body off')
    for (const p of host.querySelectorAll('.pin-list')) p.hidden = !cut
    $('.pin-map').hidden = !cut || !labelsOn
    $('[data-v=pins]').hidden = !cut
    toggle('pins', labelsOn)
    dirty = true
  }
  if (isCar) showStructure(cut)
  function setGear(n) {
    gear = n
    model.setGear(n)
    dirty = true
    for (let j = 1; j <= model.gearCount; j++) toggle('gear' + j, j === gear)
    $('.model-readout').innerText = spec.ratios[gear - 1].toFixed(2) + ' : 1'
    calculate()
  }
  function calculate() {
    const control = $('[data-fact]')
    if (!control) return
    const x = control.valueAsNumber
    const example = exercise(key, spec, model)
    if (['engine', 'gearbox', 'tires', 'intake', 'cooling', 'nitrous'].includes(key)) rate = x / example[4]
    if (model.setBend) model.setBend(x)
    const [label, value, detail] = model.setReading ? model.setReading(x, gear) : example[6](x, gear)
    if (instrument) {
      $('.model-readout').innerText = value
      const stock = instrument.factory
      if (stock && key !== 'torqueKey') {
        const item = instrumentsById[key]
        const comparable = key !== 'scanner' || gear <= stock.ratios.length
        const within = x <= item.range(stock)[3]
        const line = $('[data-stock]')
        line.hidden = false
        line.textContent =
          'Factory reference · ' +
          (!comparable ? 'No matching gear' : !within ? 'Above redline' : item.read(stock, x, gear)[1])
      }
    }
    $('[data-number]').innerText = x.toLocaleString('en-US') + ' ' + control.dataset.unit
    $('.calc-answer span').innerText = label
    $('.calc-answer strong').innerText = value
    $('.math-panel p').innerText = detail
  }
  function setPlay(active) {
    play = active
    if (active) model.setPressure?.(null)
    const button = $('[data-v=play]')
    if (button) {
      button.innerHTML = icon(play ? 'Pause' : 'Play', 16)
      button.setAttribute('aria-label', play ? 'Pause animation' : 'Play animation')
    }
  }
  setPlay(play)
  if (model.setGear) setGear(1)
  calculate()
  const input = $('[data-fact]')
  let sweepTime = null
  function sweep(start) {
    sweepTime = start ? 0 : null
    const button = $('[data-v=sweep]')
    if (!button) return
    const caption = start ? 'Stop sweep' : 'Run sweep'
    button.setAttribute('aria-label', caption)
    button.title = caption
    button.innerHTML = icon(start ? 'Pause' : 'Play', 16) + caption
    dirty = true
  }
  function testGear(n) {
    gear = n
    for (let i = 1; i <= spec.ratios.length; i++) toggle('testgear' + i, i === n)
    calculate()
    dirty = true
  }
  if (key === 'scanner') testGear(1)
  on(input, 'input', () => {
    if (instrument) sweep(false)
    const x = input.valueAsNumber
    if (key === 'suspension') {
      // Invert the first half of the coil's cosine travel, 0–80 mm.
      setPlay(false)
      time = (2 * Math.acos(1 - x / 40)) / Math.PI
    }
    if (model.setPressure) {
      setPlay(false)
      model.setPressure(x)
    }
    calculate()
    dirty = true
  })
  on($('[data-time]'), 'input', e => {
    setPlay(false)
    model.setPressure?.(null)
    time = e.target.valueAsNumber
    dirty = true
  })
  on($('[data-rate]'), 'change', e => {
    speed = Number(e.target.value)
    setPlay(true)
  })
  on(el, 'keydown', e => {
    const dir = { ArrowLeft: [-0.24, 0], ArrowRight: [0.24, 0], ArrowDown: [0, 0.18], ArrowUp: [0, -0.18] }[
      e.code
    ]
    if (!dir) return
    e.preventDefault()
    e.stopPropagation()
    const sph = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    sph.theta += dir[0]
    sph.phi += dir[1]
    sph.makeSafe()
    camera.position.setFromSpherical(sph).add(controls.target)
    controls.update()
  })
  on(host, 'click', e => {
    const k = e.target.closest('[data-v]')?.dataset.v
    if (!k) return
    if (k === 'expand') inspect3D(key, spec, build)
    if (k === 'play') setPlay(!play)
    if (k === 'sweep') sweep(sweepTime === null)
    if (k === 'initial') {
      sweep(false)
      input.value = input.defaultValue
      if (key === 'scanner') testGear(1)
      else calculate()
      dirty = true
    }
    if (k.startsWith('testgear')) testGear(Number(k.slice(8)))
    if (k === 'explode') {
      split = !split
      toggle(k, split)
      e.target.closest('button').innerHTML = icon('Layers', 16) + (split ? 'Reassemble' : 'Separate')
    }
    if (k === 'pins') {
      labelsOn = !labelsOn
      showStructure(cut)
    }
    if (k === 'cut') showStructure(!cut)
    if (k.startsWith('pin-')) {
      const id = k.slice(4)
      if (expanded)
        host
          .closest('dialog')
          .querySelector('[data-model="' + id + '"]')
          .click()
      else inspect3D(id, spec, build)
      return
    }
    if (k === 'zoomin' || k === 'zoomout') zoom(k === 'zoomin' ? 0.77 : 1.3)
    if (k === 'reset') reset()
    if (k === 'under') {
      showStructure(true)
      reset(new V(0.01, -1, 0))
    }
    if (k === 'front') reset(new V(0, 0.07, -1))
    if (k === 'side') reset(new V(1, 0.06, 0))
    if (k === 'rear') reset(new V(0, 0.09, 1))
    if (k.startsWith('gear')) setGear(+k.slice(4))
    if (k.startsWith('phase')) {
      setPlay(false)
      time = +k.slice(5) * 2 + 1
    }
    dirty = true
  })
  const timeline = $('[data-time]')
  const output = $('.model-readout')
  function tick(t) {
    frame = requestAnimationFrame(tick)
    const dt = Math.min(0.075, Math.max(0, (t - last) * 0.001))
    last = t
    if (
      !host.isConnected ||
      document.hidden ||
      (!expanded && document.querySelector('.inspect-dialog[open]'))
    )
      return
    if (sweepTime !== null) {
      sweepTime = Math.min(6, sweepTime + dt)
      const before = input.value
      input.value = String(T.MathUtils.lerp(Number(input.min), Number(input.max), sweepTime / 6))
      if (before !== input.value) {
        calculate()
        dirty = true
      }
      if (sweepTime === 6) sweep(false)
    }
    if (play && rate > 0) {
      time = (time + speed * rate * dt) % 8
      dirty = true
    }
    if (model.explode && explosion !== Number(split)) {
      explosion += T.MathUtils.clamp(Number(split) - explosion, -dt * 1.5, dt * 1.5)
      model.explode(explosion)
      dirty = true
    }
    if (!dirty) return
    model.update?.(time)
    if (timeline) timeline.value = String(time)
    if (key === 'suspension') {
      const mm = Math.round(40 * (1 - Math.cos((Math.PI * time) / 2)))
      if (input && input.valueAsNumber !== mm) {
        input.value = String(mm)
        calculate()
      }
      output.textContent = mm + ' mm'
    }
    if (engine) {
      const step = Math.min(3, Math.floor(time / 2))
      if (shown !== step) {
        shown = step
        for (let i = 0; i < 4; i++) toggle('phase' + i, i === step)
        $('.phase-note strong').textContent = strokeNames[step]
        $('.phase-note span').textContent = phases[step]
      }
      output.textContent = Math.floor(time * 90) + '° / 720°'
    }
    renderer.render(scene, camera)
    projectMarkers()
    dirty = false
  }
  frame = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(frame)
    controls.dispose()
    abort.abort()
    remove()
    releaseScene(scene)
  }
}
export function inspect3D(key, spec, build, lab) {
  const entries = lab ? instrumentTabs : labels
  const layer = document.createElement('dialog')
  layer.className = 'inspect-dialog'
  layer.innerHTML = `<div class="modal-head"><h2>${lab ? 'Tool lab' : '3D inspection'}</h2>${control('dismiss', 'X', '', 'Close inspection')}</div><div class="switch-parts">${(spec.teaching ? ['engine'] : Object.keys(entries)).map(k => `<button data-model="${k}" aria-pressed="${k === key}">${entries[k]}</button>`).join('')}</div><div class="inspection-content"></div>`
  document.body.append(layer)
  layer.showModal()
  const root = layer.querySelector('.inspection-content')
  let release
  const change = k => {
    release?.()
    for (const button of layer.querySelectorAll('[data-model]')) {
      button.setAttribute('aria-pressed', String(button.dataset.model === k))
      if (button.dataset.model === k) button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    const owned = lab?.owned.includes(k)
    const instrument = lab && {
      status: owned ? lab.status : 'Free demo · GT-R',
      factory: owned && !lab.incomplete ? lab.factory : null,
      note: !owned
        ? 'Buy this instrument in Garage tools to test your cars. The demo uses a stock GT-R.'
        : lab.incomplete
          ? 'Your build is incomplete or incompatible. This example uses its stock configuration.'
          : 'Simulated readings for this build. Changing test inputs leaves your tune and parts untouched.'
    }
    const tested = !lab ? spec : !owned ? lab.demo : lab.incomplete ? lab.factory : spec
    release = mountViewer(root, k, tested, { build, expanded: true, instrument })
  }
  layer.addEventListener(
    'close',
    () => {
      release?.()
      layer.remove()
    },
    { once: true }
  )
  layer.addEventListener('click', e => {
    if (e.target.closest('[data-v=dismiss]')) layer.close()
    const id = e.target.closest('[data-model]')?.dataset.model
    if (id) change(id)
  })
  change(key)
}
