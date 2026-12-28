import { openCamera } from './photoMode.js'
import { icon, btn, ibtn, money, esc, clock, speed } from './ui.js'
import { mapProjection, position } from './events.js'
import { createHeat, STEP } from './heat.js'
import { createView } from './view.js'
import { engineAudio } from './engineAudio.js'
import { currentLoop } from './recordings.js'
import './race.css'

const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const modeName = p => (p.rivals ? 'AI race' : 'Time trial')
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
function hud(plan, metric, cars) {
  return `<section id="drive">
 <div class="hudui">
 <div class="hudtop"><div class="hudblock"><small>${plan.loan ? 'Test drive' : esc(plan.location.name)}</small>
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
 <div id="gap"></div><div id="signal"></div><div id="advice"></div><div id="damage" hidden></div>${mapMarkup(plan, cars)}
 <div class="telemetry"><div class="rpmrow"><span id="rpm"></span><span id="assist"></span></div>
 <div class="revbar"><i></i></div><div class="hudspeed"><strong id="gear"></strong><div id="speed"></div><span>${metric ? 'km/h' : 'mph'}</span></div></div>
 </div><div id="touch"></div><div id="rmodal" hidden></div></section>`
}

function hints(heat, plan, metric, input) {
  const { elapsed, player, notice, location } = heat
  if (elapsed < 0) {
    if (input.mode === 'h' && player.gear !== 1)
      return player.spec.manual ? 'Clutch in · Select 1st' : 'Select 1st'
    return 'Hold throttle to launch'
  }
  if (notice) return notice
  if (player.message) return player.message
  if (input.mode === 'h' && player.gear === 0) return 'Neutral · Select a gear'
  if (Math.cos(location.yaw - player.yaw) < 0 || player.speed < -2) return 'Wrong way · R to recover'
  if (Math.abs(location.offset) > plan.track.width / 2) return 'Low grip · Return to asphalt'
  if (plan.drag) return ''
  const bend = plan.track.pieces.find(
    p => p.r && p.limit > location.distance && (p.limit - p.start) / Math.abs(p.r) > 0.17
  )
  if (!bend) return ''
  const gap = Math.max(0, bend.start - location.distance)
  const target = Math.sqrt(7 * Math.abs(bend.r) * Math.min(1, player.spec.grip) * plan.adhesion)
  const braking =
    player.speed > target + 1 &&
    (player.speed ** 2 - target ** 2) / (14 * plan.adhesion) + player.speed * 0.4 > gap
  const unit = metric ? ' m' : ' ft'
  return gap < 140 || braking
    ? (braking ? 'Brake · ' : '') +
        (bend.r > 0 ? 'Right' : 'Left') +
        (gap > 0 ? ' in ' + Math.ceil(gap * (metric ? 1 : 3.28084)) + unit : '') +
        ' · ' +
        speed(target, metric) +
        (metric ? ' km/h' : ' mph')
    : ''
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
       <div class="row">${btn('race', 'Back to dealership') + btn('retry', 'Drive again', 'btn primary')}</div>`
    : `<div class="row">${btn('race', 'Race day') + btn('workshop', 'Tune') + btn('retry', 'Race again', 'btn primary')}</div>
       ${btn('garage', icon('Warehouse', 16) + 'Back to garage', 'txt to-garage')}`
  return `<div class="kicker">${esc(plan.location.name)} &nbsp; / &nbsp; ${plan.tier.name}${plan.wet ? ' · Wet' : ''}${payout.record ? ' &nbsp; / &nbsp; Personal best' : ''}</div>
 <h1>${name}</h1>
 <div class="statlist">${data.map(([k, v]) => `<div class="line">${k}<strong>${v}</strong></div>`).join('')}</div>
 ${actions}`
}

export function runRace(app, controls, s, plan, state, finish, exit) {
  const { track, drag } = plan
  const { metric } = state
  const heat = createHeat(s, plan, metric, controls.read().mode === 'h')
  const { player, cars, rivals, dragCar } = heat
  app.innerHTML = hud(plan, metric, cars)
  const $ = sel => app.querySelector(sel),
    root = $('#drive'),
    modal = $('#rmodal')
  const view = createView(root, track, player, cars, state.fast, metric, state.cockpit ? 3 : 0, plan.wet),
    audio = engineAudio(s, state.audio, currentLoop(s))
  const field = Object.fromEntries(
    ['time', 'signal', 'advice', 'rpm', 'speed', 'gear', 'assist', 'gap', 'rank', 'damage'].map(k => [
      k,
      $('#' + k)
    ])
  )
  const progress = $('#progress i'),
    distance = $('#progress strong'),
    rev = $('.revbar i')
  const dots = drag
    ? []
    : [...cars, player].map(c => [c, c === player ? $('#player-dot') : $('#dot-' + c.id)])
  const map = !drag && mapProjection(track)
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
    view.rear(false)
    cancelAnimationFrame(frameId)
    showModal(`<div class="kicker">${esc(plan.location.name)} &nbsp; / &nbsp; ${plan.tier.name}${plan.wet ? ' · Wet' : ''}</div><h1>${msg}</h1>
   <p>${plan.loan ? esc(plan.loan) + ' · Stock' : modeName(plan) + ' · ' + rivals.length + ' AI · ' + plan.traffic + ' civilian cars'}</p>
   <p>WASD or arrows to drive. Space for handbrake, C for camera, hold B to look back. G toggles cockpit hands. R recovers (+2 s). Damage lasts until the next race.</p>
   <p>Q and E shift sequentially. For H-pattern use Shift for clutch, 1–9 and 0 for gears, N for neutral and Z for reverse.</p>
   <div class="stack">${btn('resume', icon('Play', 18) + 'Resume', 'btn primary') + btn('cameraMode', icon('Camera', 16) + 'Photo mode (F)') + btn('retry', plan.loan ? 'Restart test drive' : 'Restart race') + btn('race', plan.loan ? 'Back to dealership' : 'Leave event')}</div>`)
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
  function update() {
    const { elapsed: time, location, penalty } = heat
    field.time.textContent = clock(Math.max(time, 0) + penalty)
    field.rank.textContent = rivals.length
      ? position(rivals, heat.progress) + ' / ' + (rivals.length + 1)
      : clock(plan.target)
    field.signal.textContent = time < 0 ? Math.ceil(-time) : time < 0.65 ? 'GO' : ''
    field.signal.style.color = time < 0 ? 'white' : '#74ffae'
    field.advice.textContent = hints(heat, plan, metric, input)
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
      ? Math.ceil(Math.max(track.length - heat.progress, 0) * (metric ? 1 : 3.28084)) +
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
      input = controls.read()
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
    view.draw(dt, input)
    audio.update(player, input, cars, view.seated, plan.city, plan.wet)
    update()
    frameId = requestAnimationFrame(frame)
  }
  function leave(dest) {
    done = true
    cancelAnimationFrame(frameId)
    controls.setDriving(false)
    window.removeEventListener('keydown', key)
    window.removeEventListener('keyup', keyUp)
    window.removeEventListener('blur', blur)
    document.removeEventListener('visibilitychange', hidden)
    view.dispose()
    audio.close()
    exit(dest)
  }
  function action(cmd) {
    if (cmd === 'cameraMode') toggleCamera()
    else if (cmd === 'resume') resume()
    else if (['race', 'garage', 'retry', 'workshop'].includes(cmd)) leave(cmd)
    else if (cmd === 'pause') pause()
    else if (cmd === 'camera') view.camera()
    else if (cmd === 'recover') heat.recover()
  }
  const key = e => {
    if (e.repeat) return
    if (e.code === 'KeyF' && !e.metaKey && !e.ctrlKey) {
      toggleCamera()
      return
    }
    if (closeCamera) {
      if (['Escape', 'KeyP'].includes(e.code)) toggleCamera()
      return
    }
    if (['Escape', 'KeyP'].includes(e.code)) paused ? resume() : pause()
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
  view.draw(0, input)
  last = performance.now()
  frameId = requestAnimationFrame(frame)
  return { leave }
}
