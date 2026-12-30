import { icon, asset, art, btn, ibtn, esc, money, carName, clock } from './ui.js'
import { remaining } from './alignment.js'
import { levels, locations, course, mapProjection } from './events.js'
import './race-menu.css'
import { musicButton } from './radio.js'

const states = { CA: 'California', TX: 'Texas', FL: 'Florida', NY: 'New York', MA: 'Massachusetts' }
const distance = (m, metric) => (m / (metric ? 1000 : 1609.344)).toFixed(2) + (metric ? ' km' : ' mi')
export function coursePhoto(id) {
  return `background-image:url('${asset(id + (['circuit', 'drag'].includes(id) ? '.png' : '.webp'))}')`
}
function choice(action, content, on, css = '') {
  return `<button type="button" class="choice ${css}" aria-pressed="${on}" data-do="${action}">${content}</button>`
}
function routeIllustration(track) {
  const { points, coords } = mapProjection(track)
  const [x, y] = coords(track.at(0))
  return `<svg class="outline" viewBox="0 0 180 180" aria-label="Route outline" role="img">
 <polygon points="${points}" fill="#0002" stroke="#0007" stroke-width="9"/>
 <polygon points="${points}" fill="none" stroke="#fff" stroke-width="4"/>
 <circle cx="${x}" cy="${y}" r="6.5" fill="var(--hot)" stroke="white" stroke-width="2.5"/></svg>`
}
function rail(plan, metric) {
  // Keep drag accessible even when the selected city is far down the rail.
  const drag = choice(
    'event:drag',
    `<span class="course-tile" style="${coursePhoto('drag')}"></span>
    <span><strong>Drag race</strong><small>Straight · ¼ or ½ mile</small></span>
    ${icon(plan.drag ? 'Check' : 'ArrowRight', 18)}`,
    plan.drag,
    'course-item drag-link'
  )
  return `<section class="course-panel">
 <div class="line"><h2>Courses <span class="count">${locations.length}</span></h2>
 <div class="row">${ibtn('stepcourse:prev', 'ChevronLeft', 'Previous course') + ibtn('stepcourse:next', 'ChevronRight', 'Next course')}</div></div>
 ${drag}
 <div class="course-list">${locations
   .filter(place => place.id !== 'drag')
   .map(place => {
     const info = course(place.id, plan.extended)
     return choice(
       'event:' + place.id,
       `<span class="course-tile" style="${coursePhoto(place.id)}"></span>
  <span><strong>${esc(place.name)}</strong><small>${place.state || 'Track'} &nbsp;·&nbsp; ${distance(info.length, metric)}</small></span>
  ${place.id === plan.id ? icon('Check', 18) : ''}`,
       place.id === plan.id,
       'course-item'
     )
   })
   .join('')}</div></section>`
}
function lengths(plan, metric) {
  const { id, drag, extended } = plan
  const options = drag ? ['Quarter mile', 'Half mile'] : ['Original', 'Long']
  return `<div class="length-picker" role="group" aria-label="${drag ? 'Drag distance' : 'Course length'}">
    ${options
      .map((name, i) => {
        const long = i === 1
        const meters = course(id, long).length
        const value = drag
          ? Math.round(meters * (metric ? 1 : 3.28084)) + (metric ? ' m' : ' ft')
          : distance(meters, metric)
        return choice(
          'layout:' + (long ? 'long' : 'original'),
          `<span class="radio-dot"></span>${name}<small>${value}</small>`,
          extended === long
        )
      })
      .join('')}
  </div>`
}
function hero(plan, metric) {
  const { track, location, drag, city } = plan
  const corners = track.pieces.filter(p => p.r).length
  return `<div class="course-hero" style="${coursePhoto(location.id)}">
  ${city ? '<button class="location-photo wet-choice" data-do="surface" aria-pressed="' + plan.wet + '" title="Toggle wet pavement. Wet roads have 24% less grip in this simulation.">' + icon(plan.wet ? 'Droplets' : 'Sun', 16) + (plan.wet ? 'Wet road' : 'Dry road') + '</button>' : ''}
  ${city ? btn('photo', icon('Camera', 17) + 'Location photo', 'location-photo') : ''}
  <div class="course-title">
   <div class="region">${icon('MapPin', 16)}${city ? states[location.state] + ' &nbsp; / &nbsp; ' : ''}${esc(location.route)}</div>
   <h1>${drag ? 'Drag race' : esc(location.name)}</h1>
   <div class="course-details">${icon(drag ? 'ArrowRight' : 'Route', 17)}${distance(track.length, metric)}<i></i>${drag ? 'Standing start · Stay left' : '1 lap &nbsp; · &nbsp; ' + corners + ' turns'}</div>
  </div>${drag ? '' : routeIllustration(track)}
 </div>`
}
function gridDetails(plan) {
  if (!plan.rivals)
    return `<span class="trial-target">${icon('Timer', 17)} Target <strong>${clock(plan.target)}</strong></span>`
  if (plan.drag) return '<span>1 stock rival · Right lane</span>'
  const step = (action, text, i, off) =>
    `<button title="${text}" aria-label="${text}" data-do="field:${action}" ${off ? 'disabled' : ''}>${icon(i, 16)}</button>`
  return `<span class="opponents">${step('less', 'Fewer AI rivals', 'Minus', plan.opponents === 1)}<strong>${plan.opponents} AI ${plan.opponents === 1 ? 'rival' : 'rivals'}</strong>${step('more', 'More AI rivals', 'Plus', plan.opponents === 3)}</span>`
}
function traffic(plan) {
  const { traffic, tier, city, rivals, trialTraffic } = plan
  if (!city)
    return `<div class="traffic-info">${icon('Flag', 17)}Closed course &nbsp;·&nbsp; No civilian cars</div>`
  const status = !traffic ? 'No civilian cars' : tier.density + ' traffic · ' + traffic + ' civilian cars'
  return `<div class="traffic-info">
 ${icon('CarFront', 18)}<span>${status}</span>
 ${rivals ? '' : `<button class="traffic-toggle" role="switch" aria-checked="${trialTraffic && tier.traffic > 0}" data-do="trialtraffic" ${tier.traffic === 0 ? 'disabled title="Easy always has clear roads"' : ''}>City traffic<span></span></button>`}
 </div>`
}
function raceSetup(plan, unit) {
  const { level, rivals } = plan
  return `<section class="race-setup">
 <div class="rules-title"><h2>Race mode</h2>${gridDetails(plan)}</div>
 <div class="rule-options" role="group" aria-label="Race mode">
 ${choice('mode:ai', icon('Race', 19) + 'AI race', !!rivals)}
 ${choice('mode:solo', icon('Timer', 19) + 'Solo time trial', !rivals)}</div>
 <div class="rules-title"><h2>Difficulty</h2>${traffic(plan)}</div>
 <div class="rule-options difficulties" role="group" aria-label="Difficulty">
 ${levels.map((l, i) => choice('level:' + i, `<span class="bars" aria-hidden="true">${levels.map((_, k) => `<i class="${i >= k ? 'lit' : ''}"></i>`).join('')}</span>${l.name}`, level === i)).join('')}</div>
 <div class="prizes">
  <span>${icon('Trophy', 17)} Win <b>${money(plan.win)}</b></span>
  <span>Finish <b>${money(plan.finish)}</b></span>
  <span>Personal best <b>${clock(unit.best[plan.key])}</b></span>
 </div></section>`
}
export function events(state, unit, s, plan, status) {
  const shell = unit.build.base
  return `<main class="page lineup">
  <div class="line lineup-head"><h1>Race day</h1>
   <div class="keymap">${s.nitrous ? `<span><kbd>X</kbd> NOS · ${s.nitrous.lb.toFixed(1)} lb</span>` : ''}<span><kbd>W</kbd> Gas</span><span><kbd>S</kbd> Brake</span><span><kbd>A</kbd><kbd>D</kbd> Steer</span>${plan.drag ? '' : '<span><kbd>L</kbd> Racing line</span>'}</div>
   ${musicButton()}${btn('controls', icon('Wheel', 19) + esc(status) + ' ' + icon('ChevronRight', 15), 'btn compact')}</div>
  <div class="setup-grid">
   ${rail(plan, state.metric)}
   <section class="stage">${hero(plan, state.metric)}${lengths(plan, state.metric)}${raceSetup(plan, unit)}</section>
  </div>
  <div class="entry">
    <button class="change-car" data-do="go:garage" title="Change car">
     <span class="entryphoto">${art(s.id, unit.preview)}</span><span><strong>${carName(s)}</strong>
     <small>${shell ? 'Assembly required' : s.hp + ' hp · ' + s.drive + ' · ' + s.gearbox.name}</small></span>${icon('ChevronRight', 18)}</button>
    ${!shell && s.wear?.some(n => n > 0) ? btn('alignment', icon('Disc3', 17) + 'Tire life · ' + remaining(Math.max(...s.wear)) + '% min', 'race-tire-link') : ''}
    ${shell ? btn('go:workshop', 'Finish build', 'btn primary') : btn('start', icon('Race', 21) + 'Start race ' + icon('ArrowRight', 18), 'btn primary')}
  </div>
 </main>`
}

// The course menu re-renders when settings change. Keep the chosen course in view.
export function scrollCourse(app, scroll) {
  const list = app.querySelector('.course-list')
  const tile = list.querySelector('[aria-pressed=true]')
  list.scrollTop = scroll?.top || 0
  list.scrollLeft = scroll?.left || 0
  if (!tile) return
  const box = list.getBoundingClientRect(),
    item = tile.getBoundingClientRect()
  if (item.top < box.top) list.scrollTop += item.top - box.top - 3
  if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom + 3
  if (item.left < box.left) list.scrollLeft += item.left - box.left - 3
  if (item.right > box.right) list.scrollLeft += item.right - box.right + 3
}
