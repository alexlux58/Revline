import { turntable } from './turntable.js'
import { icon, asset, esc, carName, money } from './ui.js'
import { preloadMedia } from './media.js'
import { parts, specFor } from './catalog.js'
import { fittedSizes } from './wheels.js'
import { invoice, factoryCar } from './economy.js'
import { categories, limits, equipment, readFit, setFit, fitID, profilePrice } from './fitment.js'
import { legend, predictions, meterRows } from './performance.js'
import './fitStudio.css'
import { axles, readAlignment, setAxle, sameAlignment } from './alignment.js'
import { alignmentStudio } from './alignmentStudio.js'
import { axleSummary, fitWarning } from './alignmentChecks.js'

const suspension = parts.find(p => p.id === 'suspension')
function signature(b) {
  const { parts, fitment, alignment, ...rest } = b
  return JSON.stringify({
    ...rest,
    parts: [...parts].sort(),
    fitment: readFit(b),
    alignment: readAlignment(b)
  })
}
const tools = {
  rim: 'Disc3',
  kit: 'CarFront',
  wide: 'Expand',
  spoiler: 'Wind',
  hood: 'PanelTop',
  ride: 'ArrowUpDown'
}
const angles = {
  alignment: 'alignment',
  rim: 'front',
  kit: 'front',
  wide: 'front',
  spoiler: 'rear',
  hood: 'hood',
  ride: 'side'
}
const signed = n => (n > 0 ? '+' : '') + n + ' mm'
const factoryLabels = {
  rim: 'Original rims',
  kit: 'Factory body',
  wide: 'Original arches',
  spoiler: 'Factory rear',
  hood: 'Original hood'
}
const labels = {
  kit: ['Standard trim', 'Low lip · Side skirts', 'Splitter · Skirts · Diffuser'],
  wide: ['Standard track', '+90 mm track', '+150 mm track'],
  spoiler: ['Original aero', 'Low profile', 'Raised blade', 'High downforce'],
  hood: ['Factory panel', 'Twin louvres', 'Exposed weave', 'Raised inlet']
}
function choicePicture(slot, key, i) {
  if (slot === 'rim') return `<img alt="" src="${asset('rim-' + key + '.webp')}">`
  const traces = {
    kit: [
      'M7 21L19 22H49L61 21',
      'M4 22L20 25H48L64 22 M7 19L21 22H47L61 19',
      'M2 22L18 27H50L66 22 M6 16L9 22 20 24H48L59 22 62 16 M22 25V30 M46 25V30'
    ],
    wide: [
      'M13 30Q14 8 34 8T55 30',
      'M7 30Q8 4 34 4T61 30 M13 30Q14 10 34 10T55 30',
      'M3 30Q4 3 34 3T65 30 M12 30Q13 10 34 10T56 30 M11 20H12 M18 11H19 M33 6H35 M49 11H50 M56 20H57'
    ],
    spoiler: [
      'M15 26L39 21H57',
      'M12 26L38 21H53L59 15 55 15 50 18H34',
      'M17 25L28 12H18L13 9 58 7 55 11 35 12 28 22',
      'M15 23L29 9H9L7 5 62 3 60 8 36 9 30 22 M55 2V13H63V2Z'
    ],
    hood: [
      'M18 13L16 24 M50 13L52 24',
      'M21 14H30 M20 18H29 M19 22H28 M38 14H47 M39 18H48 M40 22H49',
      'M14 26L30 10 M22 26L38 10 M30 26L46 10 M38 26L51 13 M46 26L54 18',
      'M20 21L24 14H44L48 21Z M24 21H44'
    ]
  }
  const outline = {
    kit: 'M6 15L11 8 22 5H46L57 8 62 15 50 20H18Z M23 12H45',
    wide: 'M2 30H12 M56 30H66 M19 30A15 15 0 0 1 49 30',
    spoiler: 'M4 28L39 21H58L61 29H14',
    hood: 'M8 28L17 7H51L60 28Z'
  }
  return `<svg viewBox="0 0 68 36" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${outline[slot]}" stroke="#757e8b" stroke-width="2"/><path d="${traces[slot][i]}" stroke="currentColor" stroke-width="2.4"/></svg>`
}
export function openFitment(state, car, owned, source, onClose, resume) {
  const trial = !owned,
    unit = owned || factoryCar(car)
  const draft = structuredClone(resume?.draft || source || unit.build)
  const baseline = unit.build.base ? factoryCar(car).build : unit.build
  const baseSpec = specFor(car, baseline, unit)
  const old = readFit(baseline)
  const before = predictions(baseSpec, state.metric)
  const baselineName = trial || unit.build.base ? 'Factory' : 'Installed'
  const dialog = document.createElement('dialog')
  dialog.className = 'paint-studio fit-studio'
  const button = (key, i, label, show = false) =>
    `<button data-look="${key}" title="${label}" aria-label="${label}">${icon(i, 17)}${show ? label : ''}</button>`
  const installed = signature(unit.build)
  let lastShape, lastRide, lastAlignment
  let slot = resume?.slot || 'rim',
    bill,
    viewer,
    closed = false,
    review = false,
    compare = false
  dialog.innerHTML = `
 <div class="fit-left">
 <div class="finish-view"><div class="finish-stage">
  <span class="finish-status">Preparing studio…</span>
  <div class="finish-heading"><span>${car.year} &nbsp; / &nbsp; ${esc(car.trim)}</span><h2>${esc(carName(car))}</h2></div>
  <div class="finish-photos">${button('compare', 'Eye', 'Compare', true)}${button('save', 'Camera', 'Save preview as PNG')}</div>
  <div class="finish-controls"><button data-rig="cutaway" hidden aria-pressed="false" title="See through the body">${icon('Layers', 16)}<span>Cutaway</span></button>${['Front', 'Side', 'Rear', 'Top'].map(a => `<button data-look="${a.toLowerCase()}">${a}</button>`).join('')}<button data-rig="stance" title="Straight view down the selected axle" hidden>End view</button>${button('closeup', 'ZoomIn', 'Wheel view')}${button('orbit', 'Orbit', 'Turntable')}</div>
 </div></div>
 <section class="rig-panel" hidden></section>
 <section class="fit-stats">
   <div class="fit-caption"><h3>Performance</h3>${legend(baselineName)}</div>
   <div class="meter-grid"></div>
   <p>Dry simulation · Braking and aero at ${state.metric ? '100 km/h' : '60 mph'} · CG is center of gravity</p>
 </section></div>
 <aside>
  <div class="finish-top"><button data-fit="parts" hidden>${icon('ArrowLeft', 16)} All parts</button><h2>Body & wheels</h2>${button('close', 'X', 'Close without saving')}</div>
  <div class="fit-categories">${Object.entries(categories)
    .map(([key, label]) => `<button data-category="${key}">${icon(tools[key], 18)}${label}</button>`)
    .join(
      ''
    )}<button data-category="alignment">${icon('SlidersVertical', 18)}Alignment & tire wear ${icon('ChevronRight', 15)}</button></div>
  <div class="finish-list"><div class="fit-content"></div></div>
  <div class="finish-buy">
   <div class="fit-alert" role="status"></div>
   <div class="fit-sub"></div>
   <div class="fit-pay"></div>
  </div>
 </aside>`
  const one = s => dialog.querySelector(s)
  document.body.append(dialog)
  dialog.showModal()
  const rig = alignmentStudio(
    dialog,
    unit,
    draft,
    baseSpec,
    baselineName,
    resume?.setup,
    () => viewer,
    refresh
  )
  function close(action = 'cancel') {
    if (closed) return
    const preview = action === 'install' || action === 'draft'
    if (preview && compare) flip(false)
    rig.close()
    const thumbnail = preview ? viewer?.thumbnail() : null
    closed = true
    viewer?.dispose()
    dialog.close()
    dialog.remove()
    onClose(action, { draft, slot, thumbnail, wear: bill.spec.wear, setup: rig.setup })
  }
  dialog.oncancel = e => {
    e.preventDefault()
    close()
  }
  function camera(key) {
    viewer?.camera(key)
  }
  function flip(on) {
    if (!viewer || compare === on) return
    compare = on
    one('[data-look=compare]').setAttribute('aria-pressed', on)
    one('[data-look=compare]').lastChild.textContent = on ? baselineName : 'Compare'
    viewer.replace(on ? baseSpec : bill.spec)
    rig.update(slot === 'alignment' && !review, bill.spec, on ? baseSpec : bill.spec)
  }
  function renderOptions() {
    const s = bill.spec,
      f = s.fitment
    const sizes = fittedSizes(s)
    const { min, max, maxPlus } = limits(car, f)
    const content = one('.fit-content')
    const title = `<div class="fit-name"><b>${categories[slot]}</b><button data-fit="reset">${icon('RotateCcw', 14)}Reset all</button></div>`
    if (review) {
      const rows = [...bill.items, ...bill.tools]
      content.innerHTML = `<div class="fit-name"><b>Review build</b><button data-fit="back">${icon('ArrowLeft', 14)}Keep editing</button></div>
      <p>${carName(car)} · ${s.hp} hp · ${s.drive}</p>
      <div class="fit-summary">${Object.entries(categories)
        .map(
          ([k, name]) =>
            `<div><span>${name}</span><strong>${k === 'ride' ? signed(f.ride) : equipment[k][f[k]].name + (k === 'rim' ? ' · ' + sizes[0] + '″ / ' + sizes[1] + '″' : '')}</strong></div>`
        )
        .join('')}${axleSummary(s)}</div>
        <p>Camber · Toe per wheel · Offset change · Spring rate</p>${fitWarning(s)}
      <h4>New purchases</h4>
      ${rows.length ? rows.map(item => `<div class="fit-item"><span>${esc(item.name)}${bill.tools.includes(item) ? ' · Tool' : ''}</span><b>${money(item.price)}</b></div>`).join('') : '<p>Everything is already owned.</p>'}
      <div class="fit-item"><strong>Total</strong><strong>${money(bill.total)}</strong></div>
      <p>Includes all changes in this workshop draft. Tools are shared across the garage. Removed parts stay with this car.</p>`
    } else if (slot === 'alignment') rig.render(content)
    else if (slot === 'ride') {
      content.innerHTML =
        title +
        `<div class="ride-card">
      <div><button data-step="-5" aria-label="Lower by 5 mm">${icon('Minus')}</button><output id="ride-label"></output><button data-step="5" aria-label="Raise by 5 mm">${icon('Plus')}</button></div>
      <input type="range" aria-label="Ride height in millimeters" min="${min}" max="${max}" step="5" value="${f.ride}" id="set-ride">
      <div class="ride-range"><span>${signed(min)}</span><span>${signed(max)}</span></div>
     </div>
     <div class="ride-presets">${[
       [min, 'Low'],
       [-25, 'Sport'],
       [0, 'Stock'],
       [max, 'High']
     ]
       .map(([v, label]) => `<button data-ride="${v}">${label}</button>`)
       .join('')}</div>
     <div class="fit-note"></div>
     <div class="fit-item"><span>Adjustable sport suspension</span><b>${unit.paid.includes('suspension') ? 'Owned' : money(suspension.price)}</b></div>
     <p>Changes are relative to factory height. The first adjustment fits the spring and damper kit. Later adjustments on this car are free.</p>`
    } else {
      content.innerHTML =
        title +
        `<div class="fit-parts ${slot === 'rim' ? 'fit-rims' : ''}">${Object.entries(equipment[slot])
          .map(([key, d], i) => {
            const price =
              key === 'stock' ? 'Free' : unit.paid.includes(fitID(slot, key)) ? 'Owned' : money(d.price)
            const off = slot === 'hood' && key === 'scoop' && car.mount !== 'front'
            return `<button data-option="${key}" ${off ? 'disabled' : ''} aria-pressed="${key === f[slot]}">
       ${choicePicture(slot, key, i)}
       <span>${key === 'stock' ? factoryLabels[slot] : d.name}${slot !== 'rim' ? `<small>${off ? 'Front engine only' : labels[slot][i]}</small>` : ''}</span>
       <em>${off ? 'Unavailable' : key === old[slot] ? baselineName : price}</em>${icon('Check', 15)}</button>`
          })
          .join('')}</div>
     ${
       slot !== 'rim'
         ? ''
         : `<div class="fit-size"><b>Diameter</b><span>${sizes[0]}″ front &nbsp; / &nbsp; ${sizes[1]}″ rear</span></div>
       <div class="ride-presets">${[0, 1, 2].map(i => `<button data-inch="${i}" aria-pressed="${i === f.inch}" ${i > maxPlus || (i && f.rim === 'stock') ? 'disabled' : ''}>${i ? '+' + i + '″' : 'Original'}</button>`).join('')}</div>
       <p>${maxPlus === 0 ? 'Larger rims leave too little sidewall on this car.' : f.rim === 'stock' ? 'Choose a new rim to increase diameter.' : f.inch ? 'Low-profile tires · ' + (unit.paid.includes(fitID('inch', f.inch)) ? 'Owned' : money(profilePrice(f.inch))) + '. Rolling radius stays the same.' : 'Larger rims use lower-profile tires and increase rotating mass.'}</p>`
     }
       <div class="fit-note"></div>
       ${slot === 'wide' ? `<div class="fit-item"><span>Tire width · Front / rear</span><b>${sizes[2]} / ${sizes[3]} mm</b></div>` : ''}`
    }
  }
  function refresh({ height = false, move = false } = {}) {
    bill = invoice(state, unit, draft)
    const current = bill.spec,
      f = current.fitment
    const shape = JSON.stringify([f.rim, f.inch, f.kit, f.wide, f.spoiler, f.hood])
    if (compare) {
      compare = false
      one('[data-look=compare]').setAttribute('aria-pressed', 'false')
      one('[data-look=compare]').lastChild.textContent = 'Compare'
      viewer.replace(current)
    } else if (viewer && (shape !== lastShape || f.ride !== lastRide))
      viewer.replace(current, shape === lastShape)
    if (viewer && slot !== 'alignment' && lastAlignment && !sameAlignment(lastAlignment, current))
      viewer.alignment(current, null)
    lastAlignment = current
    lastShape = shape
    lastRide = f.ride
    for (const el of dialog.querySelectorAll('[data-category]')) {
      const k = el.dataset.category
      el.setAttribute('aria-pressed', !review && slot === k)
      el.classList.toggle(
        'modified',
        k === 'alignment'
          ? !sameAlignment(draft, baseline) || !!draft.newTires
          : f[k] !== old[k] || (k === 'rim' && f.inch !== old.inch)
      )
    }
    if (!height) renderOptions()
    const tuning = slot === 'alignment' && !review
    rig.update(tuning, current, current)
    if (!review && !tuning) {
      if (slot === 'ride') {
        one('#ride-label').textContent = signed(f.ride)
        one('#set-ride').value = f.ride
        const { min, max } = limits(car, f)
        one('[data-step="-5"]').disabled = f.ride <= min
        one('[data-step="5"]').disabled = f.ride >= max
        for (const b of dialog.querySelectorAll('[data-ride]'))
          b.setAttribute('aria-pressed', +b.dataset.ride === f.ride)
      }
      const note =
        slot === 'ride'
          ? f.ride < 0
            ? 'Lowering reduces weight transfer. Very low setups lose grip on rough pavement.'
            : f.ride > 0
              ? 'Raising the body increases clearance and weight transfer. More air under the car increases drag.'
              : 'Original ride height. Slide left to lower the body, or right to raise it.'
          : equipment[slot][f[slot]].note
      one('.fit-note').innerHTML = icon('Info', 16) + '<span>' + note + '</span>'
    }
    if (!tuning)
      one('.meter-grid').innerHTML = meterRows(before, predictions(current, state.metric), state.metric)
    const short = bill.total > state.balance
    const ok = !bill.issues.length
    const changed = signature(draft) !== installed
    const alert = one('.fit-alert')
    alert.textContent = !ok
      ? bill.issues[0]
      : !trial && short
        ? money(bill.total - state.balance) + ' more needed to install. Preview and save for free.'
        : ''
    const disabled = v => (v || !viewer ? 'disabled' : '')
    const sub = one('.fit-sub')
    sub.innerHTML = trial
      ? `<span>Preview only · No charge</span><b>${money(bill.total)} in parts & tools</b>`
      : `<span>${money(state.balance)} available</span><button data-fit="drive" ${disabled(!ok)}>${icon('Flag', 14)}Free test drive</button>`
    one('.fit-pay').innerHTML = trial
      ? `<button data-fit="drive" class="btn primary" ${disabled(!ok)}>Test drive this build</button>`
      : review
        ? `<button data-fit="install" class="btn primary" ${disabled(!changed || short || !ok)}>${bill.total ? 'Buy & install · ' + money(bill.total) : 'Install for free'}</button>`
        : `<button data-fit="draft" class="btn" ${disabled(!changed && !unit.draft)}>Save draft</button><button data-fit="review" class="btn primary" ${disabled(!changed)}>Review · ${money(bill.total)}</button>`
    if (move) {
      const focus = rig.setup.focus
      camera(tuning && focus >= 0 ? focus : tuning && rig.setup.axle === 'rear' ? 'rear' : angles[slot])
    }
  }
  function setValue(k, value) {
    const scroll = one('.finish-list').scrollTop
    setFit(draft, k, value)
    refresh({ height: k === 'ride' })
    one('.finish-list').scrollTop = scroll
  }
  dialog.oninput = e => {
    if (rig.input(e.target)) return
    if (e.target.id === 'set-ride') setValue('ride', +e.target.value)
  }
  dialog.onclick = e => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    if (rig.click(b)) return
    const { look, fit, category, option, inch, step, ride } = b.dataset
    if (look === 'close') {
      close()
      return
    }
    if (look === 'compare') {
      flip(!compare)
      return
    }
    if (look === 'save') {
      viewer?.still()
      return
    }
    if (look) {
      camera(look)
      return
    }
    if (fit === 'draft' || fit === 'drive' || fit === 'install') {
      close(fit)
      return
    }
    if (fit === 'reset') {
      for (const axle of axles) setAxle(draft, axle, baseSpec.alignment[axle])
      delete draft.newTires
      for (const k of Object.keys(old)) setFit(draft, k, old[k])
    } else if (fit === 'review' || fit === 'back') review = fit === 'review'
    else if (fit === 'parts') {
      slot = 'rim'
      camera('front')
    } else if (category) {
      slot = category
      review = false
    } else if (option) {
      setValue(slot, option)
      return
    } else if (inch != null) {
      setValue('inch', +inch)
      return
    } else if (step != null || ride != null) {
      setValue('ride', ride != null ? +ride : bill.spec.rideMM + +step)
      return
    }
    refresh({ move: !!category })
    one('.finish-list').scrollTop = 0
  }
  refresh()
  preloadMedia('garage')
    .then(() => {
      if (closed) return
      viewer = turntable(one('.finish-stage'), bill.spec, null, state.fast, true)
      one('.finish-status').remove()
      refresh({ height: true, move: !!resume })
    })
    .catch(e => {
      console.error(e)
      if (!closed && one('.finish-status'))
        one('.finish-status').textContent = '3D preview unavailable. Close and reopen to retry.'
    })
}
