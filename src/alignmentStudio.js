import { icon, money } from './ui.js'
import { axles, adjusters, setAxle, neutral, wearFor, remaining, tireService } from './alignment.js'
import { corners, codes, signed, fmt, mm, responseStats, poseAt, worstPose } from './alignmentChecks.js'
import { setFit, limits } from './fitment.js'
import { legend, meterRows } from './performance.js'
import './alignmentStudio.css'

const slider = (label, key, min, max, step) =>
  `<label class="rig-range"><span>${label}</span><output></output><input aria-label="${label}" id="rig-${key}" type="range" min="${min}" max="${max}" step="${step}" value="0"></label>`
const deck = () => `<div class="test-line">
  <div><h3>Clearance test</h3><b class="rig-state"></b></div>
  <button data-rig="level" title="Center wheels and remove bump">${icon('RotateCcw', 14)}Level</button>
  <button data-rig="sweep">${icon('Play', 14)}Run sweep</button>
</div>
<div class="rig-controls">${slider('Steering', 'lock', -100, 100, 1)}${slider('Bump height', 'bump', 0, 100, 1)}${slider('Ride height', 'ride', -55, 65, 5)}
<button data-rig="city" title="32 mm city seam">City · 32 mm</button></div>
<div class="rig-corners">${corners
  .map(
    (
      name,
      i
    ) => `<button data-focus="${i}" aria-label="Inspect ${name.toLowerCase()}" title="Inspect ${name.toLowerCase()} tire">
 <div><strong><span>${name}</span><abbr>${codes[i]}</abbr></strong><b></b></div>
 <div><small></small><em></em></div><i></i></button>`
  )
  .join('')}</div>`
const diagram = (key, config) => {
  const angle = config[key],
    rot = key === 'camber' ? angle * 3 : key === 'toe' ? angle * 14 : 0
  const offset = key === 'offset' ? angle * 0.095 : 0
  const tire = side =>
    `<rect x="-3.3" y="-9" width="6.6" height="18" rx="1.4" transform="translate(${18 + side * (10 - offset)} 14) rotate(${side * (key === 'toe' ? -rot : rot)})"/>`
  const coil = key === 'stiffness'
  return `<svg viewBox="0 0 36 28" aria-hidden="true"><path d="${coil ? 'M6 3H30 M6 25H30 M18 3V25' : 'M2 25H34 M7 14H29 M18 2V25'}" stroke="#747f8f" fill="none" stroke-width="1.5" stroke-dasharray="${key === 'toe' ? 3 : 0}"/><g stroke="currentColor" fill="#232830" stroke-width="1.65">${coil ? `<path fill="none" d="M18 3L10 6L26 9L10 12L26 15L10 18L26 21L18 25" stroke-width="${angle * 0.011 + 1}"/>` : tire(-1) + tire(1)}</g></svg>`
}

export function alignmentStudio(dialog, unit, draft, baseline, name, setup, viewer, refresh) {
  const one = s => dialog.querySelector(s)
  const panel = one('.rig-panel')
  panel.innerHTML = deck()
  const lockInput = one('#rig-lock'),
    bumpInput = one('#rig-bump')
  const rideInput = one('#rig-ride')
  const buttons = [...panel.querySelectorAll('[data-focus]')]
  const before = responseStats(baseline)
  const local = { axle: 'front', lock: 0, bump: 0, focus: -1, cutaway: false, ...setup }
  let active = false,
    display,
    raf = 0,
    pausedWorst = false
  const sweep = one('[data-rig="sweep"]')
  const back = one('[data-fit=parts]'),
    cutaway = one('[data-rig=cutaway]')
  function render(content) {
    content.innerHTML = `<div class="fit-name"><b>Alignment</b><button data-rig="life" title="Inspect or replace tires"></button><button data-rig="reset">${icon('RotateCcw', 14)}Reset alignment</button></div>
   <div class="ride-presets axle-tabs"><button data-axle="front">Front axle</button><button data-axle="rear">Rear axle</button></div>
   <div class="setup-sliders">${Object.entries(adjusters)
     .map(
       ([k, d]) => `<label class="setup-slider" data-row="${k}">
      <i></i><strong>${d.name}</strong><output></output>
      <input aria-label="${d.name}" data-adjust="${k}" type="range" min="${d.min}" max="${d.max}" step="${d.step}">
      <small>${d.note}</small>
      </label>`
     )
     .join('')}</div>
   <div class="ride-presets axle-presets">
   <button data-rig="factory" title="Restore the selected axle to neutral">Factory</button>
   <button data-rig="sport" title="Try a sport alignment on the selected axle">Sport</button>
   <button data-rig="demo" title="Try an extreme setup on this axle. A tall or flared body may still clear.">Rub test</button></div>
   <section class="alignment-effects">
    <div class="fit-caption">${legend(name)}</div><div class="axle-meters"></div>
    <p>Dry grip in a 0.8 g turn and steady wear relative to neutral alignment. These estimates assume fresh tires without rubbing.</p>
   </section>
   <div class="fit-item tire-service"><span>Tire life by corner</span><button data-rig="renew"></button></div>
   <div class="life-list"></div>
   <p class="rig-help">Offset is relative to the selected wheels. A first adjustment adds the required hardware to your invoice. Purchased hardware can be readjusted for free.</p>`
  }
  function fields(spec) {
    const a = spec.alignment[local.axle]
    for (const b of dialog.querySelectorAll('[data-axle]'))
      b.setAttribute('aria-pressed', b.dataset.axle === local.axle)
    for (const [k, d] of Object.entries(adjusters)) {
      const row = one('[data-row=' + k + ']')
      row.querySelector('i').innerHTML = diagram(k, a)
      row.querySelector('output').textContent = fmt(k, a[k])
      const input = row.querySelector('input')
      input.value = a[k]
      input.setAttribute('aria-valuetext', fmt(k, a[k]))
      row.classList.toggle('touched', a[k] !== baseline.alignment[local.axle][k])
    }
    one('.axle-meters').innerHTML = meterRows(before, responseStats(spec), false, 'alignment')
    const renew = one('[data-rig=renew]')
    one('[data-rig=life]').innerHTML =
      'Tires · ' + remaining(Math.max(...spec.wear)) + '% ' + icon('ChevronRight', 13)
    const used = wearFor(unit, draft).some(w => w > 0)
    renew.disabled = !used
    renew.textContent = draft.newTires
      ? 'Undo replacement'
      : used
        ? 'Replace set · ' + money(tireService(draft).price)
        : 'Fresh set'
    one('.life-list').innerHTML = spec.wear
      .map(
        (n, i) =>
          `<span>${codes[i]} <strong>${remaining(n)}%</strong><i style="width:${remaining(n)}%"></i></span>`
      )
      .join('')
  }
  function draw() {
    if (!active || !display) return
    const p = poseAt(display, local.lock, local.bump)
    viewer()?.alignment(display, { ...p, focus: local.focus, cutaway: local.cutaway })
    const rub = p.gap < 0
    panel.dataset.status = rub ? 'rub' : p.gap < 5 ? 'near' : 'clear'
    const corner = p.contacts[p.closest]
    one('.rig-state').textContent =
      (pausedWorst ? 'Sweep · ' : '') +
      (rub ? 'Rubbing' : p.gap < 5 ? 'Tight' : 'Clear') +
      ' · ' +
      codes[p.closest] +
      ' · ' +
      corner.zone +
      ' · ' +
      (p.gap === 0 ? '0 mm' : mm(p.gap))
    lockInput.value = local.lock
    bumpInput.value = local.bump
    lockInput.previousElementSibling.textContent = local.lock
      ? Math.abs((p.steer * 180) / Math.PI).toFixed(1) + '° ' + (local.lock < 0 ? 'left' : 'right')
      : 'Straight'
    bumpInput.previousElementSibling.textContent = local.bump + ' mm'
    const range = limits(display, display.fitment)
    rideInput.min = range.min
    rideInput.max = range.max
    rideInput.value = display.rideMM
    rideInput.previousElementSibling.textContent = signed(display.rideMM) + ' mm'
    cutaway.setAttribute('aria-pressed', local.cutaway)
    one('[data-rig=city]').setAttribute('aria-pressed', local.bump === 32)
    buttons.forEach((b, i) => {
      const c = p.contacts[i],
        hit = c.gap < 0
      b.dataset.status = hit ? 'rub' : c.gap < 5 ? 'near' : 'clear'
      b.dataset.gap = c.gap.toFixed(3)
      b.setAttribute('aria-pressed', i === local.focus)
      b.querySelector('b').textContent = (hit ? 'Rub ' : '') + (c.gap === 0 ? '0 mm' : mm(c.gap))
      b.querySelector('small').textContent = c.zone
      b.querySelector('em').textContent = p.travel[i].toFixed(0) + ' mm travel'
      b.querySelector('i').style.width = Math.min(100, Math.max(5, Math.abs(c.gap) * 2.5)) + '%'
      b.title =
        corners[i] +
        ' · ' +
        (hit ? 'Contact ' : 'Clearance ') +
        mm(c.gap) +
        ' · ' +
        c.zone +
        ' · ' +
        p.travel[i].toFixed(1) +
        ' mm travel · ' +
        signed((c.turn * 180) / Math.PI, 1) +
        '°'
    })
  }
  function halt() {
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
      sweep.innerHTML = icon('Play', 14) + 'Run sweep'
    }
    pausedWorst = false
  }
  function run() {
    if (raf) {
      halt()
      draw()
      return
    }
    const height = local.bump || 32
    const worst = worstPose(display, height)
    const start = performance.now()
    sweep.innerHTML = icon('Pause', 14) + 'Pause'
    function tick(now) {
      const t = Math.min(1, (now - start) / 4600)
      if (t === 1) {
        halt()
        pausedWorst = true
        local.bump = worst.bump
        local.lock = worst.lock
      } else {
        const wave = t < 0.5 ? t * 2 : (t - 0.5) * 2
        local.bump = t < 0.5 ? 0 : Math.round(height * Math.min(1, wave * 8))
        local.lock = Math.round(-100 * Math.sin(wave * 2 * Math.PI))
        raf = requestAnimationFrame(tick)
      }
      draw()
    }
    raf = requestAnimationFrame(tick)
  }
  function update(isActive, spec, visible) {
    const was = active
    if (was) halt()
    active = isActive
    panel.hidden = !active
    cutaway.hidden = !active
    back.hidden = !active
    one('[data-rig=stance]').hidden = !active
    dialog.classList.toggle('aligning', active)
    display = visible
    if (!active) {
      if (was) viewer()?.alignment(display, null)
      return
    }
    fields(spec)
    draw()
  }
  function input(el) {
    if (!active) return false
    halt()
    if (el === rideInput) {
      setFit(draft, 'ride', +el.value)
      refresh({ height: true })
    } else if (el.dataset.adjust) {
      setAxle(draft, local.axle, { [el.dataset.adjust]: +el.value })
      refresh({ height: true })
    } else if (el === lockInput || el === bumpInput) {
      local[el === lockInput ? 'lock' : 'bump'] = +el.value
      draw()
    } else return false
    return true
  }
  function click(b) {
    if (!active) return false
    const { axle, focus, rig, look } = b.dataset
    if (look) {
      if (look !== 'compare' && look !== 'save' && look !== 'orbit') {
        local.focus = -1
        draw()
      }
      return false
    }
    if (rig === 'life') {
      one('.tire-service').scrollIntoView({ block: 'center', behavior: 'smooth' })
      return true
    }
    if (rig === 'sweep') {
      run()
      return true
    }
    if (rig === 'stance') {
      local.focus = -1
      viewer()?.camera(local.axle === 'front' ? 'stance' : 'rearstance')
      draw()
      return true
    }
    if (rig === 'cutaway') {
      local.cutaway = !local.cutaway
      draw()
      return true
    }
    if (focus != null) {
      local.focus = local.focus === +focus ? -1 : +focus
      if (local.focus >= 0) local.axle = local.focus < 2 ? 'front' : 'rear'
      viewer()?.camera(local.focus >= 0 ? local.focus : 'alignment')
      refresh({ height: true })
      return true
    }
    halt()
    if (axle) {
      local.axle = axle
      local.focus = -1
      viewer()?.camera(axle === 'rear' ? 'rear' : 'alignment')
    } else if (rig === 'renew') {
      if (draft.newTires) delete draft.newTires
      else draft.newTires = true
    } else if (rig === 'reset') {
      for (const key of axles) setAxle(draft, key, baseline.alignment[key])
    } else if (['factory', 'sport', 'demo'].includes(rig)) {
      const front = local.axle === 'front'
      const patch =
        rig === 'sport'
          ? { camber: front ? -1.5 : -1, toe: front ? -0.05 : 0.1, offset: -5, stiffness: front ? 125 : 115 }
          : rig === 'demo'
            ? { camber: 3, toe: 0.75, offset: -45, stiffness: 50 }
            : neutral()
      setAxle(draft, local.axle, patch)
      if (rig === 'demo') {
        local.lock = front ? -90 : 0
        local.bump = 80
        local.focus = front ? 0 : 2
        viewer()?.camera(local.focus)
      }
    } else if (rig === 'level' || rig === 'city') {
      if (rig === 'level') local.lock = 0
      local.bump = rig === 'level' ? 0 : 32
      draw()
      return true
    } else return false
    refresh({ height: true })
    return true
  }
  return { render, update, click, input, setup: local, close: halt }
}
