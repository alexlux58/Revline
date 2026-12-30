import { drivingGuide } from './drivingGuide.js'
import { steadyCamera } from './chase.js'
import { openCamera } from './photoMode.js'
import { icon, btn, ibtn, money, esc, clock, speed } from './ui.js'
import { mapProjection, position } from './events.js'
import { createHeat, STEP } from './heat.js'
import { H_CLUTCH } from './physics.js'
import { createView } from './view.js'
import { engineAudio } from './engineAudio.js'
import { currentLoop } from './recordings.js'
import './race.css'
import { musicButton, radioKey } from './radio.js'

const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const modeName = p => (p.rivals ? 'AI race' : 'Time trial')
const splitName = (i, metric) => (metric ? ['18.3 m', '201 m', '402 m'] : ['60 ft', '⅛ mi', '¼ mi'])[i]
const corners = ['FL', 'FR', 'RL', 'RR']
const tireNames = ['Front left', 'Front right', 'Rear left', 'Rear right']
const tireLife = (wear, digits = 0) => ((1 - wear) * 100).toFixed(digits) + '%'

function tireReport(heat, loan) {
  const { player, tires } = heat
  const worst = tires.reduce((best, t, i) => (t.peak > tires[best].peak ? i : best), 0)
  const { peak, zone } = tires[worst]
  const loss = Math.max(...tires.map((t, i) => player.wear[i] - t.start)) * 100
  const detail = peak
    ? 'Peak rub · ' +
      tireNames[worst] +
      ' · ' +
      esc(zone) +
      ' · ' +
      (peak < 0.1 ? '&lt;0.1' : peak.toFixed(1)) +
      ' mm'
    : 'No rubbing · ' + (loss > 0 && loss < 0.1 ? '&lt;0.1' : loss.toFixed(1)) + '% max wear this run'
  return `<div class="tire-report">
    <div><strong>Tire life</strong><span>${loan ? 'Test wear is discarded' : 'Wear carries over'}</span></div>
    <div>${tires.map((t, i) => `<span title="${tireNames[i]}" class="${t.peak || player.wear[i] > 0.8 ? 'tire-alert' : ''}">${corners[i]} <b>${tireLife(player.wear[i], 1)}</b></span>`).join('')}</div>
    <div class="${peak ? 'tire-alert' : ''}">${detail}</div>
  </div>`
}

// A short hold keeps transient contacts readable when a tire passes a
// raised crossing in just a few frames. The report retains the worst one.
function tireDisplay(root, heat) {
  const alert = root.querySelector('#rub')
  const cells = [...root.querySelectorAll('[data-corner]')].map(el => ({ el, value: el.querySelector('b') }))
  return () => {
    const recent = []
    let active = false
    for (const [i, tire] of heat.tires.entries()) {
      const wear = heat.player.wear[i],
        rubbing = heat.elapsed - tire.last <= 1.6
      if (rubbing) {
        recent.push(corners[i])
        if (tire.last === heat.elapsed) active = true
      }
      const { el, value } = cells[i]
      const life = tireLife(wear)
      if (value.textContent !== life) {
        value.textContent = life
        el.style.setProperty('--life', life)
      }
      el.classList.toggle('tire-low', wear >= 0.55)
      el.classList.toggle('tire-alert', rubbing || wear >= 0.8)
    }
    const label = recent.length ? (active ? 'Rub' : 'Rubbed') + ' · ' + recent.join(' ') : ''
    if (alert.textContent !== label) alert.textContent = label
  }
}
function mapMarkup(plan, cars) {
  if (plan.drag) return ''
  const { points } = mapProjection(plan.track)
  return `<svg class="minimap" viewBox="0 0 180 180" aria-label="Route and surrounding cars">
  <polygon points="${points}" stroke="#12161bcc" stroke-width="9" fill="none"/>
  <polygon points="${points}" stroke="#ffffffde" stroke-width="4" fill="none"/>
  ${cars
    .slice()
    .reverse()
    .map(c => `<circle id="dot-${c.id}" class="dot ${c.kind}" r="${c.kind === 'rival' ? 4 : 2.7}"/>`)
    .join('')}
  <circle id="player-dot" fill="#ff5926" stroke="white" stroke-width="2" r="5.5"/>
 </svg>`
}
function hud(plan, metric, cars, manual) {
  return `<section id="drive">
 <div class="hudui">
 <div class="hudtop"><div class="hudblock"><small>${plan.loan ? 'Test drive' : esc(plan.title)}</small>
 <div id="time">0:00.000</div>
 <div class="standing">${plan.rivals ? 'Position' : 'Target'} <b id="rank"></b></div></div>
 <div id="progress"><div><i></i></div><strong></strong></div>
 <div class="hudbtns">${[
   ['camera', 'Camera', 'Camera (C)'],
   ['recover', 'RotateCcw', 'Recover (R)'],
   ['pause', 'Pause', 'Pause (Esc)']
 ]
   .map(([a, i, t]) => ibtn(a, i, t))
   .join('')}</div></div>
 <div id="cue" hidden><div class="corner-sign"><svg viewBox="0 0 36 36" aria-hidden="true"><path d="M7 32V18q0-6 6-6h16m-9-9 9 9-9 9"/></svg></div>
    <div class="corner-action"><b></b><span></span></div><div class="corner-speed"><strong></strong>${metric ? 'km/h' : 'mph'}</div>
   </div>
 <div id="gap"></div><div id="signal"></div><div id="advice"></div>${mapMarkup(plan, cars)}
 ${plan.drag ? '<div id="launch-tree" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div id="drag-split" hidden></div>' : ''}
 <div class="telemetry"><div id="nos-meter" hidden></div><div id="damage" hidden></div><div class="rpmrow"><span id="rpm"></span><span id="assist"></span></div>
 <div class="revbar"><i></i></div><div class="hudspeed"><strong id="gear"></strong><div id="speed"></div><span>${metric ? 'km/h' : 'mph'}</span></div>
 ${manual ? `<div class="pedals"><div id="clutch-pedal" style="--threshold:${H_CLUTCH * 100}%"><span>Clutch</span><i></i><output>0%</output></div></div>` : ''}
 <div class="pedals"><div id="brake-pedal"><span>Brake</span><i></i></div><div id="gas-pedal"><span>Gas</span><i></i></div></div>
 <div id="tire-status"><div>Tire life <span id="rub" role="status"></span></div>
 ${corners.map((c, i) => `<span data-corner="${c}" title="${tireNames[i]}">${c} <b></b></span>`).join('')}</div></div>
 </div><div id="touch"></div><div id="rmodal" hidden></div></section>`
}

function hints(heat, plan, metric, input) {
  const { elapsed, player, notice, location } = heat
  if (input.mode === 'h' && player.message) return player.message
  if (elapsed < 0) {
    if (input.mode === 'h') {
      if (player.gear !== 1) return player.clutch >= H_CLUTCH ? 'Select 1st' : 'Clutch in · Select 1st'
      return 'On green · Ease off clutch and add gas'
    }
    return input.brake > 0.05 ? 'Release brake to launch' : 'Hold throttle to launch'
  }
  if (notice) return notice
  if (player.message) return player.message
  if (input.mode === 'h') {
    if (player.gear === 0)
      return player.clutch >= H_CLUTCH ? 'Neutral · Select a gear' : 'Neutral · Press clutch'
    if (player.clutch >= H_CLUTCH && Math.abs(player.speed) < 1) return 'Ease off clutch and add gas'
  }
  if (Math.cos(location.yaw - player.yaw) < 0 || player.speed < -2) return 'Wrong way · R to recover'
  if (Math.abs(location.offset) > plan.track.width / 2) return 'Low grip · Return to asphalt'
  return ''
}

function results(plan, heat, metric, payout) {
  const { seconds, rank, won } = heat.result
  const { launch, penalty, top, dragCar, rivals } = heat
  const name = plan.loan
    ? 'Test drive complete'
    : won
      ? plan.rivals
        ? 'Race won'
        : 'Target beaten'
      : 'Finish'
  const data = [
    ['Your time', clock(seconds)],
    ...(plan.rivals ? [['Position', rank + ' / ' + (rivals.length + 1)]] : [['Target', clock(plan.target)]]),
    ...(dragCar ? [['Stock rival', clock(dragCar.finished)]] : []),
    ['0–' + (metric ? '100 km/h' : '60 mph'), launch ? launch.toFixed(2) + ' s' : '—'],
    ['Top speed', speed(top, metric) + (metric ? ' km/h' : ' mph')],
    ...(heat.contacts
      ? [
          ['Impacts', heat.contacts],
          ['Body damage', Math.round(heat.player.damage * 100) + '%']
        ]
      : []),
    ['Penalty', '+' + penalty + ' s'],
    ...(plan.loan ? [] : [['Earnings', money(payout.value)]])
  ]
  const actions = plan.loan
    ? `<p>${esc(plan.loan)} · No cash or records saved.</p>
       <div class="row">${btn('race', plan.fitPreview ? 'Back to build' : 'Back to dealership') + btn('retry', 'Drive again', 'btn primary')}</div>`
    : `<div class="row">${btn('race', 'Race day') + btn('workshop', 'Tune') + btn('retry', 'Race again', 'btn primary')}</div>
       ${btn('garage', icon('Warehouse', 16) + 'Back to garage', 'txt to-garage')}`
  const slip = plan.drag
    ? `<div class="time-slip" aria-label="Drag splits from green">
  ${heat.splits
    .map(
      ({ seconds, speed: velocity }, i) => `<div><small>${splitName(i, metric)}</small>
    <b>${seconds.toFixed(3)} s</b><small>${speed(velocity, metric)} ${metric ? 'km/h' : 'mph'}</small></div>`
    )
    .join('')}
    <div><small>Finish</small><b>${heat.elapsed.toFixed(3)} s</b><small>${speed(heat.player.speed, metric)} ${metric ? 'km/h' : 'mph'}</small></div>
  </div>`
    : ''
  return `<div class="kicker">${esc(plan.title)} &nbsp; / &nbsp; ${plan.tier.name}${plan.wet ? ' · Wet' : ''}${payout.record ? ' &nbsp; / &nbsp; Personal best' : ''}</div>
 <h1>${name}</h1>
 ${slip}
 <div class="statlist">${data.map(([k, v]) => `<div class="line">${k}<strong>${v}</strong></div>`).join('')}</div>
 ${tireReport(heat, plan.loan)}
 ${actions}`
}

export function runRace(app, controls, s, plan, state, finish, exit, onWear, savePrefs) {
  const { track, drag } = plan
  const { metric } = state
  const manual = controls.read().mode === 'h'
  const heat = createHeat(s, plan, metric, manual)
  const { player, cars, rivals, dragCar } = heat
  app.innerHTML = hud(plan, metric, cars, manual)
  const $ = sel => app.querySelector(sel),
    root = $('#drive'),
    modal = $('#rmodal')
  const guide = drivingGuide(track, s, plan.adhesion)
  const preferences = { guide, line: state.racingLine !== false, steady: steadyCamera(state) }
  const view = createView(
      root,
      track,
      player,
      cars,
      state.fast,
      metric,
      state.cockpit ? 3 : 0,
      plan.wet,
      preferences
    ),
    audio = engineAudio(s, state.audio, currentLoop(s))
  const updateTires = tireDisplay(root, heat)
  let savedWear = player.wear.slice(),
    savedLb = player.bottle?.lb
  const meter = $('#nos-meter')
  $('#touch').dataset.nitrous = player.bottle ? 'on' : 'off'
  function saveTires() {
    if (
      !onWear ||
      plan.loan ||
      (savedLb === player.bottle?.lb && player.wear.every((w, i) => w === savedWear[i]))
    )
      return
    savedWear = player.wear.slice()
    savedLb = player.bottle?.lb
    onWear(savedWear.slice(), savedLb)
  }
  const field = Object.fromEntries(
    ['time', 'signal', 'advice', 'rpm', 'speed', 'gear', 'assist', 'gap', 'rank', 'damage'].map(k => [
      k,
      $('#' + k)
    ])
  )
  const cue = $('#cue'),
    cornerTitle = $('.corner-action b'),
    cornerDistance = $('.corner-action span'),
    cornerSpeed = $('.corner-speed strong')
  const gasBar = $('#gas-pedal'),
    clutchBar = $('#clutch-pedal'),
    brakeBar = $('#brake-pedal')
  const progress = $('#progress i'),
    distance = $('#progress strong'),
    rev = $('.revbar i')
  const dots = drag
    ? []
    : [...cars, player].map(c => [c, c === player ? $('#player-dot') : $('#dot-' + c.id)])
  const map = !drag && mapProjection(track)
  const lights = $('#launch-tree'),
    split = $('#drag-split')
  let closeCamera,
    paused = false,
    ended = false,
    done = false,
    frameId,
    last = performance.now(),
    acc = 0,
    input = controls.read()
  controls.setDriving(true, $('#touch'))

  function endScreen() {
    ended = true
    saveTires()
    const { seconds, won } = heat.result
    showModal(results(plan, heat, metric, finish(seconds, won)))
  }
  function showModal(content) {
    audio.volume(0)
    controls.setDriving(false)
    modal.hidden = false
    modal.innerHTML = `<div class="panel">${content}</div>`
  }
  function pause(msg = plan.loan ? 'Test drive paused' : 'Race paused') {
    if (ended || paused || done) return
    paused = true
    saveTires()
    view.rear(false)
    cancelAnimationFrame(frameId)
    showModal(`<div class="kicker">${esc(plan.title)} &nbsp; / &nbsp; ${plan.tier.name}${plan.wet ? ' · Wet' : ''}</div><h1>${msg}</h1>
   <p>${plan.loan ? esc(plan.loan) + (plan.fitPreview ? ' · Draft' : ' · Stock') : modeName(plan) + ' · ' + rivals.length + ' AI · ' + plan.traffic + ' civilian cars'}</p>
   ${tireReport(heat, plan.loan)}
   ${s.nitrous ? `<p><b>Hold X</b> for NOS at full throttle in 2nd gear or higher, ${s.nitrous.low}–${s.redline - 300} rpm. Release after each 12-second burst.</p>` : ''}
   <p><b>W</b> gas · <b>S</b> brake · <b>A / D</b> steer · <b>Space</b> handbrake. In automatic, stop, release S and hold it again for reverse. Press W to drive forward.</p>
   <p>C cycles cameras. Hold B to look back. G toggles cockpit hands. R recovers (+2 s). Body damage resets each race.</p>
   <div class="camera-options">${drag ? '' : btn('line', 'Racing line (L) · ' + (preferences.line ? 'On' : 'Off'), 'btn compact')}${btn('motion', 'Camera · ' + (preferences.steady ? 'Steady' : 'Dynamic'), 'btn compact')}</div>
   ${drag ? '' : '<div class="line-key"><span>Follow</span><span>Lift</span><span>Brake</span></div>'}
   <p>Q and E shift sequentially. In H-pattern, press the clutch (Shift) before selecting a gear (1–9, 0 or Z for reverse). If a shift is refused, return to neutral (N) and try again.</p>
   <div class="stack">${btn('resume', icon('Play', 18) + 'Resume', 'btn primary') + musicButton() + btn('cameraMode', icon('Camera', 16) + 'Photo mode (F)') + btn('retry', plan.loan ? 'Restart test drive' : 'Restart race') + btn('race', plan.fitPreview ? 'Back to build' : plan.loan ? 'Back to dealership' : 'Leave event')}</div>`)
  }
  function toggleCamera() {
    if (ended || done) return
    if (closeCamera) {
      closeCamera()
      closeCamera = null
      modal.hidden = false
      return
    }
    if (!paused) pause()
    modal.hidden = true
    closeCamera = openCamera(root, view, plan, player, metric, toggleCamera)
  }
  function resume() {
    if (!paused || ended) return
    paused = false
    modal.hidden = true
    controls.setDriving(true, $('#touch'))
    last = performance.now()
    acc = 0
    audio.volume(1)
    frameId = requestAnimationFrame(frame)
  }
  function update(advice) {
    const { elapsed: time, location, penalty } = heat
    updateTires()
    field.time.textContent = clock(Math.max(time, 0) + penalty)
    field.rank.textContent = rivals.length
      ? position(rivals, heat.progress) + ' / ' + (rivals.length + 1)
      : clock(plan.target)
    field.signal.textContent = time < 0 ? Math.ceil(-time) : time < 0.65 ? 'GO' : ''
    field.signal.style.color = time < 0 ? 'white' : '#74ffae'
    if (drag) {
      lights.hidden = time >= 0.65
      if (!lights.hidden) {
        const lit = time < 0 ? 3 - Math.ceil(-time) : 3
        for (let i = 0; i < 4; i++) lights.children[i].classList.toggle('lit', i === lit)
      }
      const last = heat.splits.at(-1)
      split.hidden = !last || time - last.seconds > 2.3
      if (!split.hidden && split.dataset.beam !== String(last.distance)) {
        split.dataset.beam = last.distance
        split.textContent = splitName(heat.splits.length - 1, metric) + ' · ' + last.seconds.toFixed(3) + ' s'
      }
    }
    field.advice.textContent = hints(heat, plan, metric, input)
    cue.hidden = !advice?.visible || advice.phase === 'exit' || !!field.advice.textContent
    if (!cue.hidden) {
      const { gap, phase, right, target } = advice
      const direction = right ? 'Right' : 'Left'
      cue.dataset.phase = phase
      cue.classList.toggle('left', !right)
      cornerTitle.textContent =
        phase === 'brake' ? 'Brake' : phase === 'lift' ? 'Lift' : gap > 0 ? direction : 'Turn ' + direction
      const distanceLeft = Math.ceil(gap * (metric ? 1 : 3.28084))
      cornerDistance.textContent =
        gap > 0
          ? (phase === 'brake' || phase === 'lift' ? direction + ' · ' : '') +
            distanceLeft +
            (metric ? ' m' : ' ft')
          : phase === 'turn'
            ? 'Corner speed'
            : direction
      cornerSpeed.textContent = speed(target, metric)
    }
    const gas = time <= 0 ? (input.brake ? 0 : input.throttle) : player.throttle
    const brake = time <= 0 ? input.brake : player.brake
    if (clutchBar) {
      clutchBar.style.setProperty('--input', player.clutch)
      clutchBar.classList.toggle('ready', player.clutch >= H_CLUTCH)
      const label = Math.floor(player.clutch * 100) + '%'
      if (clutchBar.lastElementChild.textContent !== label) clutchBar.lastElementChild.textContent = label
    }
    for (const [bar, value] of [
      [gasBar, gas],
      [brakeBar, brake]
    ]) {
      bar.style.setProperty('--input', value || 0)
      bar.classList.toggle('active', value > 0.01)
    }
    brakeBar.classList.toggle('locked', !!input.handbrake)
    brakeBar.firstElementChild.textContent = input.handbrake ? 'Handbrake' : 'Brake'
    if (player.bottle) {
      const { lb, power, status } = player.bottle
      meter.hidden = false
      meter.classList.toggle('live', power > 0)
      meter.style.setProperty('--lb', lb * 10 + '%')
      meter.textContent = `NOS · ${metric ? (lb * 0.453592).toFixed(2) + ' kg' : lb.toFixed(2) + ' lb'}   ${power > 0 ? '+' + Math.round(power) + ' hp' : status === 'Ready' ? 'Hold X' : status}`
    }
    field.damage.hidden = player.damage < 0.005
    if (!field.damage.hidden)
      field.damage.textContent =
        Math.round(player.damage * 100) +
        '% damage · ' +
        (player.damage > 0.35 ? 'Reduced power' : 'Grip affected')
    if (dragCar) {
      const lead = player.z - dragCar.z
      field.gap.textContent =
        time < 0
          ? 'Stock rival · Right lane'
          : dragCar.finished
            ? 'Rival · ' + clock(dragCar.finished)
            : (lead < 0 ? 'Behind' : 'Ahead') +
              ' · ' +
              (Math.abs(lead) * (metric ? 1 : 3.28084)).toFixed(1) +
              (metric ? ' m' : ' ft')
    } else if (plan.city) {
      field.gap.textContent = track.pieces.find(p => location.distance < p.limit)?.road || ''
    }
    field.rpm.textContent = Math.round(player.rpm) + ' RPM'
    field.gear.textContent = player.gear < 0 ? 'R' : player.gear || 'N'
    field.speed.textContent = speed(player.speed, metric)
    field.assist.textContent = player.abs ? 'ABS' : player.traction ? 'TC' : player.stability ? 'ESC' : ''
    rev.style.transform = 'scaleX(' + player.rpm / s.redline + ')'
    const pct = clamp(heat.progress / track.length, 0, 1)
    progress.style.transform = 'scaleX(' + pct + ')'
    distance.textContent = drag
      ? Math.ceil(Math.max(track.length - heat.progress, 0) / (metric ? 1 : 0.3048)) +
        (metric ? ' m' : ' ft') +
        ' left'
      : Math.floor(pct * 100) + '%  /  1 lap'
    for (const [car, dot] of dots) {
      dot.style.display = car.hidden ? 'none' : ''
      if (car.hidden) continue
      const [x, y] = map.coords(car)
      dot.setAttribute('cx', x)
      dot.setAttribute('cy', y)
    }
  }
  function frame(now) {
    if (paused || done || ended) return
    const dt = clamp((now - last) / 1000, 0, 0.22)
    last = now
    acc += dt
    while (acc >= STEP) {
      input = controls.read(now - (acc - STEP) * 1000)
      if (input.disconnect) {
        pause('Device lost')
        return
      }
      heat.tick(input)
      if (heat.result) {
        endScreen()
        return
      }
      acc -= STEP
    }
    const station = heat.location.distance
    const following =
      plan.drag || player.speed < -0.5 || Math.cos(heat.location.yaw - player.yaw) < 0 ? null : station
    const advice = following === null ? null : guide.read(player, station)
    view.draw(dt, input, following, advice)
    audio.update(player, input, cars, view.seated, plan.city, plan.wet)
    update(advice)
    frameId = requestAnimationFrame(frame)
  }
  function leave(dest) {
    done = true
    saveTires()
    cancelAnimationFrame(frameId)
    controls.setDriving(false)
    window.removeEventListener('keydown', key)
    window.removeEventListener('keyup', keyUp)
    window.removeEventListener('blur', blur)
    window.removeEventListener('pagehide', saveTires)
    document.removeEventListener('visibilitychange', hidden)
    view.dispose()
    audio.close()
    exit(dest)
  }
  function action(cmd) {
    if (cmd === 'line' && !drag) {
      preferences.line = state.racingLine = !preferences.line
      const toggle = modal.querySelector('[data-do=line]')
      if (toggle) toggle.textContent = 'Racing line (L) · ' + (preferences.line ? 'On' : 'Off')
      savePrefs?.()
    } else if (cmd === 'motion') {
      preferences.steady = state.steadyCamera = !preferences.steady
      const toggle = modal.querySelector('[data-do=motion]')
      if (toggle) toggle.textContent = 'Camera · ' + (preferences.steady ? 'Steady' : 'Dynamic')
      savePrefs?.()
    } else if (cmd === 'cameraMode') toggleCamera()
    else if (cmd === 'resume') resume()
    else if (['race', 'garage', 'retry', 'workshop'].includes(cmd)) leave(cmd)
    else if (cmd === 'pause') pause()
    else if (cmd === 'camera') view.camera()
    else if (cmd === 'recover') heat.recover()
  }
  const key = e => {
    if (e.repeat || radioKey(e)) return
    if (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey) {
      toggleCamera()
      return
    }
    if (closeCamera) {
      if (['Escape', 'KeyP'].includes(e.code)) toggleCamera()
      return
    }
    if (['Escape', 'KeyP'].includes(e.code)) paused ? resume() : pause()
    if (!ended && e.code === 'KeyL' && !e.metaKey && !e.ctrlKey && !e.altKey) action('line')
    if (!paused && !ended && e.code === 'KeyC') view.camera()
    if (!paused && !ended && e.code === 'KeyG') view.gloves()
    if (!paused && !ended && e.code === 'KeyB') view.rear(true)
    if (!paused && !ended && e.code === 'KeyR') heat.recover()
  }
  const keyUp = e => {
    if (e.code === 'KeyB') view.rear(false)
  }
  const blur = () => pause(),
    hidden = () => {
      if (document.hidden) pause()
    }
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', blur)
  window.addEventListener('pagehide', saveTires)
  document.addEventListener('visibilitychange', hidden)
  root.addEventListener('click', e => {
    e.stopPropagation()
    const actionBtn = e.target.closest('[data-do]')
    if (actionBtn) {
      actionBtn.blur()
      action(actionBtn.dataset.do)
    }
  })
  update()
  view.draw(0, input, drag ? null : heat.location.distance)
  last = performance.now()
  frameId = requestAnimationFrame(frame)
  return { leave }
}
