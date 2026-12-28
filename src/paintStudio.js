import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { stage, viewport, releaseScene, releaseStage } from './studio.js'
import { photoBay } from './photoBay.js'
import { wetFloor } from './showroom.js'
import { makeCar } from './car.js'
import { preloadMedia } from './media.js'
import {
  paints,
  wheelCoats,
  finishes,
  wraps,
  readFinish,
  factoryFinish,
  paintQuote,
  fitFinish,
  sameFinish
} from './livery.js'
import { esc, icon, money, carName } from './ui.js'
import './paintStudio.css'

function turntable(host, spec, look, fast) {
  const { renderer, environment } = stage('finish')
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 1, 0.04, 100)
  const model = makeCar({ ...spec, livery: look })
  const apply = model.children[0].userData.updateFinish
  const room = photoBay()
  const reflection = wetFloor(renderer, scene, fast)
  scene.add(room, model)
  scene.background = new T.Color(0x191c22)
  scene.environment = environment
  scene.environmentIntensity = 1.21
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = !fast
  renderer.shadowMap.type = T.PCFShadowMap
  const sky = new T.HemisphereLight(0xfff7ed, 0x9297ab, 0.61)
  scene.add(sky)
  const key = new T.DirectionalLight(0xfff8ef, 1.68)
  key.position.set(-5, 9, -3)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.1, far: 28 })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00018
  const rim = new T.DirectionalLight(0xc8defe, 0.76)
  rim.position.set(4, 3, 6)
  scene.add(key, rim)
  model.children[0].traverse(m => {
    if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true
  })
  const controls = new OrbitControls(cam, renderer.domElement)
  const size = spec.body === 'truck' ? 1.22 : spec.body === 'suv' ? 1.085 : 1
  const mid = spec.body === 'truck' ? 1 : spec.body === 'suv' ? 0.93 : 0.703
  const draw = () => renderer.render(scene, cam)
  controls.enablePan = false
  controls.maxPolarAngle = Math.PI * 0.488
  controls.minPolarAngle = 0.115
  controls.minDistance = 2.25
  controls.maxDistance = 10
  controls.rotateSpeed = 0.61
  controls.zoomSpeed = 0.68
  controls.target.set(0, mid, 0)
  const center = controls.target.clone()
  const wheelFocus = new T.Vector3(-0.76, spec.radius + 0.081, -spec.wheelbase / 2)
  let target = null
  const pose = (yaw, tilt, distance = 8.1 * size) => {
    cam.position.setFromSphericalCoords(distance, Math.PI / 2 - tilt, yaw).add(controls.target)
    controls.update()
  }
  pose(-2.31, 0.142)
  const stop = viewport(
    host,
    renderer,
    cam,
    () => {
      cam.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.187, 0.399 / cam.aspect)))
      cam.updateProjectionMatrix()
      draw()
    },
    2600000,
    1.22
  )
  controls.addEventListener('change', draw)
  let frame,
    spin = false,
    previous = 0
  const halt = () => {
    target = null
    spin = false
    cancelAnimationFrame(frame)
  }
  const toggle = host.querySelector('[data-look="orbit"]')
  const release = () => {
    halt()
    toggle.setAttribute('aria-pressed', 'false')
  }
  controls.addEventListener('start', release)
  function step(now) {
    const dt = Math.min((now - previous) * 0.001, 0.05)
    previous = now
    const y = controls.getAzimuthalAngle(),
      t = Math.PI / 2 - controls.getPolarAngle()
    if (spin) pose(y + 0.41 * dt, t, controls.getDistance())
    else if (target) {
      const error = Math.atan2(Math.sin(target[0] - y), Math.cos(target[0] - y))
      const f = 1 - Math.exp(-8 * dt)
      const distance = controls.getDistance()
      const destination = target[2] || 8.1 * size
      const focus = target[3] || center
      controls.target.lerp(focus, f)
      pose(y + error * f, T.MathUtils.lerp(t, target[1], f), T.MathUtils.lerp(distance, destination, f))
      if (
        Math.abs(error) +
          Math.abs(t - target[1]) +
          Math.abs(controls.getDistance() - destination) +
          controls.target.distanceTo(focus) <
        0.001
      )
        target = null
    }
    if (target || spin) frame = requestAnimationFrame(step)
  }
  function camera(key) {
    const was = spin
    release()
    if (key === 'orbit') {
      spin = !was
      toggle.setAttribute('aria-pressed', spin)
    } else
      target = {
        closeup: [-1.9, 0.144, 3.03 * size, wheelFocus],
        front: [-2.31, 0.142],
        side: [-Math.PI / 2, 0.069],
        rear: [-0.707, 0.135],
        top: [-Math.PI, 1.193]
      }[key]
    previous = performance.now()
    frame = requestAnimationFrame(step)
  }
  return {
    update(v) {
      apply(v)
      draw()
    },
    camera,
    still() {
      draw()
      const a = document.createElement('a')
      a.download = 'Revline-' + spec.id + '-paint.png'
      a.href = renderer.domElement.toDataURL('image/png')
      a.click()
    },
    thumbnail() {
      // The selected car also gets a real, transparent rendering in the garage strip.
      halt()
      room.visible = false
      if (reflection) reflection.visible = false
      scene.background = null
      renderer.setPixelRatio(1)
      renderer.setSize(432, 170, false)
      cam.aspect = 432 / 170
      cam.fov = 23
      cam.updateProjectionMatrix()
      cam.position.set(-4.58 * size, 1.34 * size, -3.88 * size)
      cam.lookAt(0, mid, 0)
      draw()
      return renderer.domElement.toDataURL('image/webp', 0.88)
    },
    dispose() {
      halt()
      controls.dispose()
      stop()
      reflection?.material.uniforms.wear.value?.dispose()
      reflection?.getRenderTarget().dispose()
      releaseScene(scene)
      releaseStage('finish')
    }
  }
}

const labelColor = hex =>
  hex === 'stock' ? 'Factory' : paints.find(p => p[1] === hex)?.[0] || hex.toUpperCase()
export function openPaint(state, c, spec, unit, onClose) {
  const trial = !unit
  const base = factoryFinish(c)
  const original = readFinish(c, unit?.build.livery)
  const draft = { ...original }
  const dialog = document.createElement('dialog')
  dialog.className = 'paint-studio'
  const iconButton = (id, glyph, label) =>
    `<button data-look="${id}" title="${label}" aria-label="${label}">${icon(glyph, 17)}</button>`
  const swatches = key =>
    paints
      .map(
        ([name, hex]) =>
          `<button data-${key}="${hex}" title="${name}" aria-label="${name}" style="--tint:${hex}">${icon('Check', 16)}</button>`
      )
      .join('')
  const palette = (
    key,
    title
  ) => `<div class="paint-label"><b>${title}</b><output data-value="${key}"></output></div>
 <div class="pigments">${swatches(key)}</div><label class="paint-custom"><input type="color" aria-label="Custom ${title.toLowerCase()}" data-picker="${key}"><span>Custom color</span><output data-code="${key}"></output></label>`
  const history = unit?.looks || []
  dialog.innerHTML = `
 <div class="finish-view"><div class="finish-stage"><span class="finish-status">Preparing studio…</span>
 <div class="finish-heading"><span>${c.year} &nbsp; / &nbsp; ${esc(c.trim)}</span><h2>${esc(carName(c))}</h2></div>
 <div class="finish-photos">${iconButton('compare', 'Eye', 'Hold to compare with current paint')}${iconButton('save', 'Camera', 'Save preview as PNG')}</div>
 <div class="finish-controls">${['Front', 'Side', 'Rear', 'Top'].map(t => `<button data-look="${t.toLowerCase()}">${t}</button>`).join('')}${iconButton('orbit', 'Orbit', 'Turntable')}</div>
 </div></div>
 <aside>
  <div class="finish-top"><h2>Paint & wraps</h2>${iconButton('close', 'X', 'Close without applying')}</div>
  <div class="finish-tabs">${[
    ['paint', 'Body paint'],
    ['wrap', 'Wraps'],
    ['wheels', 'Wheels'],
    ['looks', 'My looks']
  ]
    .filter(([key]) => !trial || key !== 'looks')
    .map(([key, v]) => `<button data-page="${key}">${v}</button>`)
    .join('')}</div>
  <div class="finish-list">
   <section data-sheet="paint">${palette('color', 'Body color')}
     <div class="paint-label"><b>Finish</b><output data-value="finish"></output></div>
     <div class="film-type">${Object.entries(finishes)
       .map(([key, [name]]) => `<button data-finish="${key}"><i class="sample-${key}"></i>${name}</button>`)
       .join('')}</div>
   </section>
   <section data-sheet="wrap" hidden>
    <div class="paint-label"><b>Vinyl design</b><output data-value="wrap"></output></div>
    <div class="wrap-grid">${wraps.map(([name, , pattern], i) => `<button data-wrap="${i}"><i class="wrap-${pattern}"></i>${name}</button>`).join('')}</div>
    <div class="vinyl-ink">${palette('accent', 'Accent color')}</div>
   </section>

   <section data-sheet="wheels" hidden>
     <div class="coat-tabs">${Object.entries(wheelCoats)
       .map(
         ([k, [title]]) => `<button data-coat="${k}" aria-pressed="${k === 'rim'}"><i></i>${title}</button>`
       )
       .join('')}</div>
     ${Object.entries(wheelCoats)
       .map(
         ([k, [, price]]) => `<div data-part-paint="${k}" ${k === 'rim' ? '' : 'hidden'}>
      ${palette(k, k === 'rim' ? 'Rim color' : 'Caliper color')}
      <div class="coat-controls"><button data-${k}="stock">Factory color</button><button data-look="closeup">${icon('ZoomIn', 15)}Wheel view</button></div>
      <p>${money(price)} per new color for the full set. You can reuse it on this car for free.</p>
      </div>`
       )
       .join('')}
   </section>
   <section data-sheet="looks" hidden>
   <div class="paint-label"><b>Saved on this car</b></div>
   <div class="finish-history">${
     history.length
       ? history
           .map((entry, i) => {
             const x = readFinish(c, entry)
             return `<button data-history="${i}"><i style="--base:${x.color};--vinyl:${x.accent}" class="wrap-${wraps[x.wrap][2]}"></i><span>${labelColor(x.color)} · ${finishes[x.finish][0]}<small>${wraps[x.wrap][0]}${x.wrap ? ' · ' + labelColor(x.accent) : ''}</small>${x.rim === 'stock' && x.caliper === 'stock' ? '' : `<small>Rims ${labelColor(x.rim)} · Calipers ${labelColor(x.caliper)}</small>`}</span></button>`
           })
           .join('')
       : '<p>Apply a design to save it here. Returning to a saved look on this car is free.</p>'
   }</div>
   </section>
   <div class="finish-reset"><button data-look="undo">${icon('RotateCcw', 14)}Undo changes</button><button data-look="factory">Factory look</button></div>
  </div>
  <div class="finish-buy"><div class="finish-cost" aria-live="polite"></div><button class="btn primary full" data-look="apply" disabled></button></div>
 </aside>`
  document.body.append(dialog)
  dialog.showModal()
  const one = s => dialog.querySelector(s)
  const all = s => dialog.querySelectorAll(s)
  const applyButton = one('[data-look="apply"]')
  let viewer,
    closed = false,
    comparing = false
  const close = (changed = false, preview = null) => {
    if (closed) return
    closed = true
    viewer?.dispose()
    dialog.close()
    dialog.remove()
    onClose(changed, preview)
  }
  dialog.oncancel = e => {
    e.preventDefault()
    close()
  }
  function show(key) {
    if (key === 'wheels') viewer?.camera('closeup')
    else if (!one('[data-sheet=wheels]').hidden) viewer?.camera('front')
    for (const el of all('[data-page]')) el.setAttribute('aria-pressed', el.dataset.page === key)
    for (const el of all('[data-sheet]')) el.hidden = el.dataset.sheet !== key
    one('.finish-list').scrollTop = 0
  }
  function refresh() {
    dialog.style.setProperty('--base', draft.color)
    dialog.style.setProperty('--vinyl', draft.accent)
    for (const k of Object.keys(wheelCoats)) {
      const el = one('[data-coat="' + k + '"] i')
      el.style.background = draft[k] === 'stock' ? 'linear-gradient(120deg,#d7d9df,#37393e)' : draft[k]
    }
    for (const key of ['color', 'accent', 'wrap', 'finish', 'rim', 'caliper']) {
      for (const el of all('[data-' + key + ']'))
        el.setAttribute('aria-pressed', el.dataset[key] === String(draft[key]))
      const value = draft[key]
      one('[data-value="' + key + '"]').textContent =
        key === 'wrap' ? wraps[value][0] : key === 'finish' ? finishes[value][0] : labelColor(value)
      if (key !== 'finish' && key !== 'wrap') {
        one('[data-picker="' + key + '"]').value = value === 'stock' ? '#888888' : value
        one('[data-code="' + key + '"]').textContent = value === 'stock' ? 'Custom' : value.toUpperCase()
      }
    }
    one('.vinyl-ink').hidden = !draft.wrap
    one('[data-look=undo]').disabled = sameFinish(original, draft)
    one('[data-look=factory]').disabled = sameFinish(base, draft)
    viewer?.update(comparing ? original : draft)
    const cost = one('.finish-cost')
    if (trial) {
      cost.textContent = 'Preview only · Your garage stays unchanged'
      applyButton.textContent = 'Free test drive with this look'
      applyButton.disabled = !viewer
    } else {
      const bill = paintQuote(c, unit, draft)
      const short = bill.total > state.balance
      cost.innerHTML = `<span>${bill.items.map(x => x.name).join(' + ') || (bill.stock ? 'Factory look' : 'Owned finish')}</span><strong>${money(state.balance)} available</strong>`
      applyButton.textContent = !bill.changed
        ? 'Current look'
        : short
          ? money(bill.total - state.balance) + ' more needed'
          : 'Apply · ' + (bill.total ? money(bill.total) : 'Free')
      applyButton.disabled = !viewer || !bill.changed || short
    }
  }
  function compare(on) {
    comparing = on
    one('[data-look=compare]').setAttribute('aria-pressed', on)
    viewer?.update(on ? original : draft)
  }
  const compareBtn = one('[data-look=compare]')
  compareBtn.onpointerdown = e => {
    compareBtn.setPointerCapture(e.pointerId)
    compare(true)
  }
  compareBtn.onlostpointercapture = () => compare(false)
  compareBtn.onkeydown = e => {
    if (['Enter', ' '].includes(e.key)) compare(true)
  }
  compareBtn.onkeyup = compareBtn.onblur = () => compare(false)
  dialog.oninput = e => {
    if (e.target.dataset.picker) {
      draft[e.target.dataset.picker] = e.target.value
      refresh()
    }
  }
  dialog.onclick = e => {
    const btn = e.target.closest('button')
    if (!btn || btn.disabled) return
    const { look, page, wrap, finish, color, accent, coat, rim, caliper, history: index } = btn.dataset
    if (coat) {
      for (const el of all('[data-coat]')) el.setAttribute('aria-pressed', el.dataset.coat === coat)
      for (const el of all('[data-part-paint]')) el.hidden = el.dataset.partPaint !== coat
      return
    }
    if (page) {
      show(page)
      return
    }
    if (look === 'close' || (look === 'apply' && trial)) {
      close(false, look === 'apply' ? { ...draft } : null)
      return
    }
    if (look === 'apply') {
      if (fitFinish(state, c, unit, draft)) {
        if (unit.build.livery) {
          unit.looks = [{ ...draft }, ...history.filter(x => !sameFinish(x, draft))]
          viewer.update(draft)
          unit.preview = viewer.thumbnail()
        } else delete unit.preview
        close(true)
      }
      return
    }
    if (look === 'save') {
      viewer?.still()
      return
    }
    if (look === 'undo' || look === 'factory') Object.assign(draft, look === 'undo' ? original : base)
    else if (look) {
      if (look !== 'compare') viewer?.camera(look)
      return
    }
    if (index != null) Object.assign(draft, readFinish(c, history[+index]))
    if (rim) draft.rim = rim
    if (caliper) draft.caliper = caliper
    if (color) draft.color = color
    if (accent) draft.accent = accent
    if (finish) draft.finish = finish
    if (wrap != null) {
      draft.wrap = +wrap
      if (+wrap === 11) draft.accent = '#444954'
      else if (draft.wrap && draft.accent === draft.color)
        draft.accent = draft.color === '#191d25' ? '#f2f5ff' : '#191d25'
    }
    refresh()
  }
  show('paint')
  refresh()
  preloadMedia('garage')
    .then(() => {
      if (closed) return
      viewer = turntable(one('.finish-stage'), spec, draft, state.fast)
      one('.finish-status').remove()
      if (!one('[data-sheet=wheels]').hidden) viewer.camera('closeup')
      refresh()
    })
    .catch(e => {
      console.error(e)
      if (!closed && one('.finish-status'))
        one('.finish-status').textContent = 'Unable to start the 3D studio. Close and reopen it to try again.'
    })
}
