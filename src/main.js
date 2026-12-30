import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import './style.css'
import { createProfiles } from './profiles.js'
import { musicButton } from './radio.js'
import './requirements.css'
import { staging } from './grid.js'
import { showPlayer, playerButton, updateStatus, saveLocation } from './accountPanel.js'
import { receiveGuest } from './guestTransfer.js'
import './controls.css'
import { additions } from './additions.js'
import './performance.css'
import { recordWear } from './alignment.js'
import { openFitment } from './fitStudio.js'
import { openPaint } from './paintStudio.js'
import { modelInfo } from './modelNotes.js'
import bodyCredits from '../docs/bodywork.md?raw'
import { mountGarage, visitor } from './garage.js'
import { instrumentTabs } from './instruments.js'
import { mountViewer, inspect3D } from './inspection.js'
import { mountAcademy } from './academy.js'
import { releaseStage } from './studio.js'
import { cars, specFor, parts } from './catalog.js'
import { createControls } from './controls.js'
import { icon, art, carName, gearName, btn, ibtn, money, esc, torque, mass, clock } from './ui.js'
import {
  carById,
  factoryCar,
  gear,
  commit,
  purchase,
  chassisPrice,
  reward,
  emptyShell,
  standard,
  foundation,
  invoice
} from './economy.js'
import { resolve as resolveRequirement } from './requirements.js'
import { refill, refillPrice } from './nitrous.js'
import { workshop, changeDraft, review, metrics } from './workshop.js'
import { compare } from './benchmark.js'
import { steadyCamera } from './chase.js'
import { runRace } from './race.js'
import { setup, racePlan, locations, courseName } from './events.js'
import { events, scrollCourse } from './race-menu.js'
import { preloadMedia, mediaURL } from './media.js'
import { recording, soundPanel, stopPreview } from './recordings.js'
import photos from './photos.json' with { type: 'json' }
import mediaCredits from '../docs/media.md?raw'
import surfaceCredits from '../docs/surfaces.md?raw'
import audioCredits from '../docs/audio.md?raw'

const app = document.querySelector('#app'),
  dialog = document.querySelector('#dialog')
const controls = createControls()
window.matchMedia('(max-width: 860px)').addEventListener('change', () => {
  if (app.querySelector('.course-list')) scrollCourse(app)
})
let lastIssue
const profiles = createProfiles(() => {
  updateStatus(profiles)
  if (profiles.issue && profiles.issue.message !== lastIssue) toast('Progress unsaved · Open Driver profile')
  lastIssue = profiles.issue?.message
})
let unmount, clearModal, previewPart, state
let page = 'garage',
  filter = 'All',
  makeFilter = '',
  dealerOrder = 'default',
  search = '',
  draft,
  tab,
  selection,
  running,
  toastID
const unit = () => state.fleet[state.selected]
const car = () => carById(unit().id)
const spec = () => specFor(car(), unit().build, unit())
const lights = { studio: 'Studio', gold: 'Amber', blue: 'Glacier', violet: 'Ultraviolet' }
function toast(msg) {
  const el = document.querySelector('#toast')
  el.innerText = msg
  el.classList.add('show')
  clearTimeout(toastID)
  toastID = setTimeout(() => el.classList.remove('show'), 3000)
}
function save() {
  profiles.save(state)
}
function switchPlayer(next, message) {
  state = next
  selection = setup(state.raceSettings)
  draft = tab = previewPart = null
  visitor.walking = false
  go('garage')
  if (message) toast(message)
  if (profiles.issue) toast(profiles.issue.message)
}
function stopModal() {
  clearModal?.()
  clearModal = null
}
function close() {
  stopModal()
  stopPreview()
  const controllerWasOpen = !!dialog.querySelector('#controller')
  controls.unmount()
  if (controllerWasOpen && page === 'race') render()
  dialog.close()
  dialog.innerHTML = ''
}
function modal(title, html, wide = false) {
  stopModal()
  stopPreview()
  controls.unmount()
  dialog.className = wide ? 'wide' : ''
  dialog.innerHTML = `<div class="modal-head"><h2>${title}</h2>${ibtn('close', 'X', 'Close')}</div><div class="modal-content">${html}</div>`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  dialog.querySelector('.modal-content').scrollTop = 0
}
dialog.oncancel = e => {
  e.preventDefault()
  close()
}
dialog.onclick = e => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  }
}
function header() {
  return `<header>
  ${btn('go:garage', '<img src="' + (globalThis.revlineAssets?.logo || './revline.svg') + '" alt="">REVLINE', 'logo')}
  <nav>${[
    ['garage', 'Warehouse', 'Garage'],
    ['workshop', 'Wrench', 'Workshop'],
    ['dealer', 'Store', 'Dealership'],
    ['academy', 'GraduationCap', 'Academy'],
    ['race', 'Race', 'Race']
  ]
    .map(([p, i, t]) => btn('go:' + p, icon(i, 19) + t, 'navbtn' + (page === p ? ' active' : '')))
    .join('')}</nav>
  <div class="utility"><button class="balance" data-do="stats" title="Career stats">${icon('Credits', 22)}${money(state.balance)}</button>
   <i></i>${musicButton(true)}${playerButton(profiles)}${ibtn('controls', 'Wheel', 'Driving controls') + ibtn('settings', 'Settings', 'Settings')}</div>
 </header>`
}
function modelCard(u, index) {
  const c = carById(u.id),
    active = index === state.selected
  return `<button data-do="select:${index}" class="tile ${active ? 'selected' : ''}" aria-pressed="${active}">
   <div class="mini">${art(u.build.base ? 'shell' : c.id, u.preview)}</div>
   ${active ? '<span class="checked">' + icon('Check', 15) + '</span>' : ''}
   <div class="tilelabel"><strong>${carName(c)}</strong><small>${c.year} &nbsp;·&nbsp; ${u.build.base ? 'Project shell' : c.trim}</small></div>
 </button>`
}
function studioTools(back, id) {
  return `<div class="bay-options studio-tools"><button data-bay="leave">${icon('ArrowLeft', 16)}${back}</button><button data-bay="front">Front</button><button data-bay="profile">Side</button><button data-bay="rear">Rear</button><button data-bay="spin" aria-label="Turntable" aria-pressed="false">${icon('Orbit', 16)}</button><button data-do="details:${id}" title="Model details" aria-label="Model details">${icon('Info', 16)}</button><button data-bay="export">${icon('Camera', 16)}Save PNG</button></div>`
}
function garage() {
  const c = car(),
    s = spec(),
    shell = unit().build.base,
    name = carName(c)
  const country =
    {
      Mazda: 'jp',
      Nissan: 'jp',
      Toyota: 'jp',
      Acura: 'jp',
      'Mercedes-AMG': 'de',
      Audi: 'de',
      Porsche: 'de',
      BMW: 'de',
      Koenigsegg: 'se',
      Lamborghini: 'it',
      McLaren: 'gb',
      'Aston Martin': 'gb'
    }[c.make] || 'us'
  const label = `<span class="tag">${c.year}</span>${c.trim.replace(' · ', ' <b>/</b> ')}`
  const rows = [
    ['Engine', 'Power', s.hp + ' hp'],
    ['Gauge', 'Torque', torque(s, state.metric)],
    ['Weight', 'Weight', mass(s, state.metric)],
    ['Drive', 'Drivetrain', s.drive]
  ]
  return `<main class="home ${visitor.walking ? 'walking' : ''}">
  <section class="hero ${state.light}"><div class="bay-stage"><span class="loadbay">Preparing the garage…</span></div><div class="walkHUD" hidden></div>
   <div class="cartext">
    <div class="eyebrow"><i class="flag ${country}"></i>${label}</div>
    <h1 class="${name.length > 15 ? 'long' : name.length > 11 ? 'medium' : ''}">${name}</h1>
    <div class="subline">${shell ? 'Project shell · Assembly required' : s.engine.name + ' &nbsp;·&nbsp; ' + gearName(s)}</div>
    ${
      shell
        ? '<p class="shellnote">Start with the bare chassis. Fit an engine, transmission and six supporting systems before racing.</p>'
        : `<div class="readout">${rows.map(([i, t, val]) => `<div>${icon(i, 19)}${t}<strong>${val}</strong></div>`).join('')}</div>`
    }
    <div class="hero-actions">${shell ? btn('go:workshop', icon('Wrench') + 'Build from scratch', 'btn primary') : btn('go:race', icon('Race', 21) + 'Race now', 'btn primary') + btn('go:workshop', icon('Wrench', 19) + 'Build & tune') + ibtn('soundpanel', 'AudioLines', 'Listen to this engine')}</div>
   </div>
   <div class="bay-menu">${shell ? '' : '<button data-do="paint" class="btn customize paint-action" title="Paint & wraps" aria-label="Paint & wraps">' + icon('Paintbrush', 17) + 'Paint & wraps</button>'}${btn('customize', icon('SlidersHorizontal', 16) + 'Customize garage', 'customize')}<button data-bay="walk" class="btn primary">${icon('Footprints', 18)}Walk garage</button></div>
   <div class="bay-fab">${shell ? '' : btn('bodyshop', icon('CarFront', 17) + 'Body & wheels', 'fit-launch')}<button data-do="details:${c.id}" title="Model details" aria-label="Model details">${icon('Info', 18)}</button><button data-bay="photo" title="Photo studio" aria-label="Photo studio">${icon('Camera', 18)}</button><button data-bay="reset" title="Reset camera" aria-label="Reset garage camera">${icon('RotateCcw', 18)}</button></div>
   ${studioTools('Garage', c.id)}
   <div class="bay-options normal-tools"><span class="spin-hint">${icon('Orbit', 17)}Drag to rotate · Scroll to zoom</span><button data-bay="spin" aria-label="Turntable" aria-pressed="false" title="Orbit the car automatically">${icon('Orbit', 16)}Turntable</button><button data-bay="lift">Lift</button>${shell ? '' : '<button data-bay="cut">Body off</button>'}${btn('model:car', icon('Box', 17) + '3D inspection', 'inspect-action')}</div>
  </section>
  <section class="collection">
   <div class="line"><h2>${esc(state.name)} <span class="count">${String(state.fleet.length).padStart(2, '0')}</span></h2>
    <div class="row">${ibtn('prev', 'ChevronLeft', 'Previous car') + ibtn('next', 'ChevronRight', 'Next car')}</div></div>
   <div class="tiles">${state.fleet.map(modelCard).join('') + btn('go:dealer', icon('Plus', 26) + 'Add car', 'tile add')}</div>
  </section></main>`
}
function showFleet() {
  const el = app.querySelector('.tiles'),
    tile = el?.querySelector('.selected')
  if (el && tile && el.scrollWidth > el.clientWidth)
    el.scrollLeft = tile.offsetLeft - (el.clientWidth - tile.clientWidth) / 2
}
function dealer() {
  const filters = ['All', 'New arrivals', 'Supercars', 'In budget']
  const makes = Array.from(new Set(cars.map(c => c.make))).sort()
  const selectBox = (id, label, choices, chosen) =>
    `<select class="tab" id="${id}" aria-label="${label}">${choices.map(([value, title]) => `<option value="${esc(value)}" ${value === chosen ? 'selected' : ''}>${esc(title)}</option>`).join('')}</select>`
  return `<main class="page"><div class="page-head"><div><div class="kicker">Showroom &nbsp; / &nbsp; ${cars.length} models</div><h1>Dealership</h1></div>
  <label class="search">${icon('Search', 17)}<input placeholder="Search cars and engines" aria-label="Search cars and engines" type="search" value="${esc(search)}" id="search"></label></div>
  <div class="dealer-options"><div class="tabs">${filters.map(m => btn('make:' + m, m, 'tab ' + (filter === m ? 'on' : ''))).join('')}</div>
    <div class="dealer-select">${selectBox('dealer-make', 'Filter by make', [['', 'All makes'], ...makes.map(m => [m, m])], makeFilter)}
    ${selectBox(
      'dealer-sort',
      'Order listings',
      [
        ['default', 'Featured'],
        ['low', 'Lowest price'],
        ['high', 'Highest price'],
        ['power', 'Most power'],
        ['year', 'Newest year']
      ],
      dealerOrder
    )}</div></div>
  <div class="line hint"><span>Test drive any car for free, buy it complete or build from a bare shell.</span>${btn('pricing', icon('Info', 16) + 'Price guide', 'txt')}</div>
  <div id="inventory" class="inventory">${inventory()}</div></main>`
}
function inventory() {
  return (
    cars
      .filter(
        c =>
          (!makeFilter || makeFilter === c.make) &&
          (filter === 'All' ||
            (filter === 'New arrivals' && additions[c.id]) ||
            (filter === 'Supercars' &&
              [
                'r8',
                'svj',
                '570s',
                'one1',
                'turboS',
                'nsx',
                'viper',
                'corvette',
                'gtr',
                'gt3rs',
                'lfa'
              ].includes(c.id)) ||
            (filter === 'In budget' && c.price <= state.balance)) &&
          [
            carName(c),
            c.year,
            c.trim,
            c.drive,
            c.make === 'Volkswagen'
              ? 'VW'
              : c.id === 'blackwing'
                ? 'Blackhaw Blackhawk'
                : c.id === 'crv'
                  ? 'CRV Sport'
                  : '',
            ...c.engines.filter(e => !e.blocked).map(e => e.name)
          ]
            .join(' ')
            .toLowerCase()
            .replace(/\s+/g, '')
            .includes(search.toLowerCase().replace(/\s+/g, ''))
      )
      .sort((a, b) =>
        dealerOrder === 'low'
          ? a.price - b.price
          : dealerOrder === 'high'
            ? b.price - a.price
            : dealerOrder === 'power'
              ? b.engines[0].hp - a.engines[0].hp
              : dealerOrder === 'year'
                ? b.year - a.year
                : 0
      )
      .map(c =>
        btn(
          'inspect:' + c.id,
          `<div class="mini">${art(c.id)}</div><div class="listing">
   <small>${c.year} &nbsp; / &nbsp; ${c.trim}</small><h3>${carName(c)}</h3>
   <div class="line"><span>${c.engines[0].hp} hp &nbsp;·&nbsp; ${c.drive}</span><strong>${money(c.price)} ${icon('ChevronRight', 16)}</strong></div></div>`,
          'lot'
        )
      )
      .join('') || '<p>No matches. Try another make or model.</p>'
  )
}
function dealerStudio(c) {
  const offset = window.scrollY
  close()
  // Keep any workshop draft, garage selection, money and visitor untouched.
  const preview = { ...state, selected: 0, fleet: [factoryCar(c)] }
  const wrap = document.createElement('main')
  wrap.className = 'home photograph'
  wrap.innerHTML = `<section class="hero"><div class="bay-stage"><span class="loadbay">Preparing the studio…</span></div><div class="walkHUD" hidden></div>
   <div class="preview-id"><b>${esc(carName(c))}</b><span>${c.year} · ${esc(c.trim)}</span></div>
   ${studioTools('Dealership', c.id)}</section>`
  app.inert = true
  document.body.append(wrap)
  const events = new AbortController()
  const done = () => {
    events.abort()
    dispose()
    wrap.remove()
    app.inert = false
    window.scrollTo(0, offset)
    inspect(c)
  }
  const dispose = mountGarage(wrap, preview, done, true)
  // Keep the exit available while the renderer is still loading.
  const leave = wrap.querySelector('[data-bay=leave]')
  leave.addEventListener('click', done, { signal: events.signal })
  window.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        done()
      }
    },
    { signal: events.signal }
  )
  leave.focus()
}

function inspect(c) {
  const s = specFor(c)
  const shell = chassisPrice(c),
    owned = state.fleet.filter(u => u.id === c.id).length
  const projectTotal =
    shell +
    invoice(state, emptyShell(c), {
      ...standard(c),
      base: foundation.map(p => p.id)
    }).total
  modal(
    carName(c),
    `<div class="dealer-viz"></div><div class="line"><h3>${c.year} · ${c.trim}</h3><small>${owned} owned</small></div>
  <p>${s.engine.name} · ${s.hp} hp · ${s.drive} · ${gearName(s)}</p>
  <div class="preview-actions"><button class="txt" data-do="studio:${c.id}">${icon('Camera', 17)}View in photo studio</button><button class="txt" data-do="paint:${c.id}">${icon('Paintbrush', 16)}Paint & wraps</button><button class="txt" data-do="bodyshop:${c.id}">${icon('CarFront', 16)}Body & wheels</button></div>
  <p>${s.engine.description}</p>
  ${btn('testdrive:' + c.id, icon('Gauge', 17) + 'Free test drive · ' + esc(courseName(selection)), 'btn full')}
  <p class="fine">Stock car on a clear track. Choose a course in Race. Test drives earn no cash or records.</p>
  <div class="stack">
  ${btn('buy:' + c.id, 'Buy complete &nbsp; ' + money(c.price), 'btn primary', c.price > state.balance)}
  ${btn('shell:' + c.id, 'Start with shell &nbsp; ' + money(shell), 'btn', shell > state.balance)}</div>
  <p class="fine">Estimated total for a stock project build is ${money(projectTotal)}, including the shell, engine, gearbox, chassis systems and any missing tools. Pay for the shell now and race your other cars to fund assembly.</p>`
  )
  clearModal = mountViewer(dialog.querySelector('.dealer-viz'), 'car', s, { dealer: true })
}
function customize() {
  modal(
    'Customize garage',
    `<label class="field">Garage name<input id="garage-name" maxlength="24" value="${esc(state.name)}"></label>
 <div class="field">Lighting<div class="swatches">${Object.entries(lights)
   .map(
     ([k, t]) =>
       `<label><input name="light" value="${k}" type="radio" ${k === state.light ? 'checked' : ''}><span class="sample ${k}">${art(car().id)}</span>${t}</label>`
   )
   .join('')}</div></div>
 ${btn('rename', 'Save changes', 'btn primary full')}<div class="line toolhead"><h3>Garage tools</h3><small>${state.tools.length} / ${gear.length} owned</small></div>
 ${toolList()}`
  )
}
function toolList() {
  const rows = diagnostic =>
    gear
      .filter(g => !!instrumentTabs[g.id] === diagnostic)
      .map(g => {
        const owned = state.tools.includes(g.id)
        const label = diagnostic ? (owned ? 'Use tool' : 'Try demo') : 'Inspect in 3D'
        const effect = btn('model:' + g.id, icon('Box', 15) + label, 'txt')
        const purchase = owned
          ? '<span class="ok">Owned</span>'
          : btn('tool:' + g.id, 'Buy ' + money(g.price), 'btn compact', g.price > state.balance)
        return `<div class="tool line"><div>${icon(g.icon)} <strong>${g.name}</strong><p>${g.info}</p>${effect}</div>${purchase}</div>`
      })
      .join('')
  return `<div class="line"><b>Testing equipment</b><small data-tool-balance>${money(state.balance)} available</small></div>
    <p class="fine">Try the GT-R demo free. Buy a tool once to use it on your own builds.</p>
    ${rows(true)}
    <div class="line toolhead"><h3>Assembly & tuning</h3></div>${rows(false)}`
}
function stats() {
  modal(
    'Career stats',
    `<div class="statlist">${[
      ['Garage balance', money(state.balance)],
      ['Cars owned', state.fleet.length],
      ['Events completed', state.starts],
      ['Wins', state.wins],
      ['Race earnings', money(state.earned)]
    ]
      .map(([k, v]) => `<div class="line">${k}<b>${v}</b></div>`)
      .join(
        ''
      )}</div><p>All money is simulated. ${saveLocation(profiles)}</p>${btn('pricing', 'Price guide ' + icon('ArrowRight', 16), 'txt')}`
  )
}
function settings() {
  modal(
    'Settings',
    `<div class="stack">
 ${btn('account', icon('UserRound') + 'Driver profile &nbsp; · &nbsp; ' + esc(profiles.label))}
 ${btn('controls', icon('Wheel') + 'Driving controls &nbsp; · &nbsp; ' + esc(controls.status()))}
 ${btn('metric', icon('Ruler') + 'Units &nbsp; · &nbsp; ' + (state.metric ? 'Metric' : 'US customary'))}
 ${btn('sound', icon(state.audio ? 'Volume2' : 'VolumeX') + 'Engine audio &nbsp; · &nbsp; ' + (state.audio ? 'On' : 'Off'))}
 ${btn('soundpanel', icon('AudioLines') + 'Engine recording')}
 ${btn('quality', icon('SlidersHorizontal') + 'Graphics &nbsp; · &nbsp; ' + (state.fast ? 'Performance' : 'Quality'))}
 ${btn('cockpit', icon('Camera') + 'Starting view &nbsp; · &nbsp; ' + (state.cockpit ? 'Cockpit' : 'Chase'))}
 ${btn('motion', icon('Activity') + 'Camera motion &nbsp; · &nbsp; ' + (steadyCamera(state) ? 'Steady' : 'Dynamic'))}
 ${btn('guide', icon('Route') + 'Racing line &nbsp; · &nbsp; ' + (state.racingLine === false ? 'Off' : 'On'))}
 ${btn('stats', icon('Trophy') + 'Career stats')}
 ${btn('pricing', icon('Info') + 'Simulation & prices')}</div><p>${saveLocation(profiles)}</p>${btn('credits', 'Photo, model and audio credits', 'txt')}`
  )
}
const foundationPreview = {
  rolling: 'suspension',
  stopping: 'brakes',
  running: 'tires',
  axles: 'driveline',
  plumbing: 'cooling',
  wiring: 'wiring'
}
function previewKey() {
  return {
    Engine: 'engine',
    Transmission: 'gearbox',
    Chassis: 'car',
    Parts: previewPart || 'intake',
    Tuning: 'laptop'
  }[tab]
}
function study(key, example) {
  if (page === 'academy' && example) {
    // A standalone teaching engine keeps the fictional case independent of the player's build.
    const diesel = example === 'diesel'
    const s = {
      make: 'Training',
      model: 'bench',
      teaching: true,
      redline: diesel ? 4400 : 6500,
      peakTorqueRpm: 2000,
      engine: { name: diesel ? 'Compression ignition' : 'Spark ignition', diesel, layout: 'I4' }
    }
    inspect3D('engine', s)
    return
  }

  const b = page === 'workshop' ? draft : unit().build
  if (instrumentTabs[key]) {
    const active = specFor(car(), b)
    const incomplete = !!b.base || active.issues.length > 0
    inspect3D(key, active, b, {
      owned: state.tools,
      demo: specFor(carById('gtr')),
      factory: specFor(car()),
      status: incomplete
        ? 'Example · Finish your build first'
        : page === 'workshop'
          ? 'Workshop draft'
          : 'Installed build',
      incomplete
    })
    return
  }
  inspect3D(key, specFor(car(), b), b)
}
function useStation(id, index) {
  if (id === 'car') {
    if (index === state.selected) study('car')
    else {
      select(index)
      toast(carName(car()) + ' moved to the lift')
    }
  } else if (id === 'tools') modal('Garage tools', toolList())
  else if (id === 'tuning') go('workshop', 'Tuning')
  else go(id)
}
function render() {
  unmount?.()
  unmount = null
  const rail = app.querySelector('.course-list')
  const scroll = rail && { top: rail.scrollTop, left: rail.scrollLeft }
  const focus = app.contains(document.activeElement) ? document.activeElement.dataset.do : null
  app.innerHTML =
    header() +
    {
      garage,
      dealer,
      academy: () => '<main class="page" id="academy"></main>',
      workshop: () => workshop(state, unit(), draft, tab),
      race: () => events(state, unit(), spec(), racePlan(selection, spec()), controls.status())
    }[page]()
  updateStatus(profiles)
  if (page === 'garage') {
    showFleet()
    unmount = mountGarage(app.querySelector('.home'), state, useStation)
  }
  if (page === 'workshop') {
    unmount = mountViewer(app.querySelector('#part-preview'), previewKey(), specFor(car(), draft), {
      build: draft
    })
  }
  if (page === 'academy') unmount = mountAcademy(app.querySelector('#academy'), state, save, study)
  if (page === 'race') {
    preloadMedia(selection.id)
    recording(spec())
    scrollCourse(app, scroll)
    if (rail && focus)
      app.querySelector('[data-do="' + CSS.escape(focus) + '"]')?.focus({ preventScroll: true })
  }
  const activeTab = app.querySelector('.tabs .on')
  if (activeTab) {
    const strip = activeTab.parentElement
    strip.scrollLeft =
      activeTab.getBoundingClientRect().left -
      strip.getBoundingClientRect().left -
      (strip.clientWidth - activeTab.offsetWidth) / 2
  }
}
function go(p, area) {
  close()
  document.querySelector('#toast').classList.remove('show')
  if (p === 'workshop') {
    draft = structuredClone(unit().draft || unit().build)
    tab = area || (draft.base ? 'Chassis' : 'Engine')
    previewPart = null
  }
  if (p === 'dealer') {
    filter = 'All'
    makeFilter = ''
    dealerOrder = 'default'
    search = ''
  }
  page = p
  render()
  window.scrollTo(0, 0)
}
function select(i) {
  state.selected = (i + state.fleet.length) % state.fleet.length
  save()
  go('garage')
}
function bodyshop(id, resume) {
  close()
  const target = id ? carById(id) : car()
  const owner = id ? null : unit()
  const source = owner && (page === 'workshop' ? draft : owner.draft || owner.build)
  openFitment(
    state,
    target,
    owner,
    source,
    (action, result) => {
      if (action === 'drive') {
        start({
          ...target,
          previewBuild: result.draft,
          previewWear: result.wear,
          fitPreview: { id, slot: result.slot, setup: result.setup }
        })
      } else if (id) inspect(target)
      else if (action === 'draft' || action === 'install') {
        if (result.thumbnail) owner.draftPreview = result.thumbnail
        if (action === 'install') {
          if (!commit(state, owner, result.draft)) {
            toast('Review your balance and build compatibility.')
            return
          }
          if (result.thumbnail) owner.preview = result.thumbnail
          save()
          go('garage')
          toast('Build installed · Ready to race')
        } else {
          owner.draft = result.draft
          if (page === 'workshop') draft = owner.draft
          save()
          render()
          toast('Workshop draft saved · No charge')
        }
      }
    },
    resume
  )
}
async function start(loan = null, offset = window.scrollY) {
  if (running || (!loan && (unit().build.base || spec().issues.length))) return
  const carUnit = loan ? factoryCar(loan) : unit()
  if (loan?.previewBuild) carUnit.build = loan.previewBuild
  if (loan?.previewFinish) carUnit.build.livery = loan.previewFinish
  const driving = loan ? specFor(carById(loan.id), carUnit.build) : spec()
  if (loan?.previewWear) driving.wear = loan.previewWear.slice()
  const plan = loan
    ? racePlan(
        {
          ...setup({ id: selection.id, extended: selection.extended, mode: 'solo', level: 0 }),
          loan: carName(loan),
          fitPreview: !!loan.fitPreview
        },
        driving
      )
    : racePlan(selection, driving)
  close()
  running = true
  const grid = staging(plan, carUnit.id ? carById(carUnit.id) : driving, app)
  try {
    await grid.phase('Preparing the grid…')
    unmount?.()
    unmount = null
    for (const id of ['garage', 'inspection', 'bench', 'dealer']) releaseStage(id)
    await grid.phase('Loading scenery and engine audio…')
    await Promise.all([preloadMedia(plan.id), recording(driving)])
    await grid.phase('Building the course…')
    running = runRace(
      app,
      controls,
      driving,
      plan,
      state,
      (time, won) => {
        if (loan) return { value: 0, record: false }
        const result = reward(state, carUnit, plan.key, time, won, plan)
        save()
        return result
      },
      dest => {
        running = null
        if (dest === 'retry') start(loan, offset)
        else if (loan) {
          render()
          window.scrollTo(0, offset)
          if (loan.fitPreview)
            bodyshop(loan.fitPreview.id, {
              draft: loan.previewBuild,
              slot: loan.fitPreview.slot,
              setup: loan.fitPreview.setup
            })
          else inspect(carById(loan.id))
        } else go(dest)
      },
      (wear, lb) => {
        if (!loan) {
          if (lb != null) carUnit.nitrousLb = lb
          recordWear(carUnit, wear)
          save()
        }
      },
      save
    )
  } catch (e) {
    console.error(e)
    running = null
    controls.setDriving(false)
    if (loan) render()
    else go('race')
    modal(
      'Race unavailable',
      '<p>Chrome could not start the 3D renderer. Check that hardware acceleration and WebGL 2 are enabled, then reload.</p>'
    )
  } finally {
    grid.close()
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]')
  if (!el || running) return
  const [cmd, id] = el.dataset.do.split(':')
  switch (cmd) {
    case 'close':
      close()
      break
    case 'go':
      go(id)
      break
    case 'select':
      select(+id)
      break
    case 'next':
    case 'prev':
      select(state.selected + (cmd === 'next' ? 1 : -1))
      break
    case 'model':
      study(id)
      break
    case 'peek': {
      const b = structuredClone(draft)
      let key
      if (tab === 'Engine') {
        b.engine = id
        key = 'engine'
      }
      if (tab === 'Transmission') {
        b.gearbox = id
        key = 'gearbox'
      }
      if (tab === 'Parts') {
        key = parts.find(p => p.id === id).slot
        b.parts = b.parts.filter(t => parts.find(p => p.id === t).slot !== key).concat(id)
      }
      if (tab === 'Chassis') key = foundationPreview[id]
      inspect3D(key, specFor(car(), b), b)
      break
    }
    case 'details': {
      const c = carById(id)
      modal(carName(c), modelInfo(c))
      break
    }
    case 'studio':
      dealerStudio(carById(id))
      break
    case 'alignment':
      bodyshop(null, { slot: 'alignment' })
      break
    case 'bodyshop':
      bodyshop(id)
      break
    case 'paint': {
      if (id) {
        const stock = carById(id)
        close()
        openPaint(state, stock, specFor(stock), null, (_, preview) =>
          preview ? start({ ...stock, previewFinish: preview }) : inspect(stock)
        )
      } else if (!unit().build.base) {
        openPaint(state, car(), spec(), unit(), changed => {
          if (changed) {
            save()
            render()
            toast('Finish applied to ' + carName(car()))
          }
        })
      }
      break
    }
    case 'inspect':
      inspect(carById(id))
      break
    case 'make':
      filter = id
      render()
      break
    case 'buy':
    case 'shell':
      if (purchase(state, carById(id), cmd === 'shell')) {
        save()
        go(cmd === 'shell' ? 'workshop' : 'garage')
        toast(cmd === 'shell' ? 'Project shell added' : 'Car added to your garage')
      }
      break
    case 'stats':
      stats()
      break
    case 'settings':
      settings()
      break
    case 'quality':
      state.fast = !state.fast
      save()
      settings()
      break
    case 'guide':
    case 'motion':
      if (cmd === 'guide') state.racingLine = state.racingLine === false
      else state.steadyCamera = !steadyCamera(state)
      save()
      settings()
      break
    case 'cockpit':
      state.cockpit = !state.cockpit
      save()
      settings()
      break
    case 'soundpanel':
      soundPanel(spec(), modal, dialog)
      break
    case 'credits':
      modal(
        'Credits',
        '<pre class="credits">' +
          esc(bodyCredits + '\n' + mediaCredits + '\n' + audioCredits + '\n' + surfaceCredits) +
          '</pre>',
        true
      )
      break
    case 'photo': {
      const p = photos[selection.id]
      if (!p) break
      modal(
        locations.find(c => c.id === selection.id).name + ' · Location photo',
        `<figure class="real-location"><img src="${mediaURL('location-' + selection.id + '.jpg')}" alt="${esc(p.name.replaceAll('_', ' '))}"><figcaption>${esc(p.author)} · <a href="${esc(p.src)}" target="_blank" rel="noreferrer">Wikimedia Commons</a> · <a href="${esc(p.link)}" rel="noreferrer" target="_blank">${esc(p.license)}</a></figcaption></figure><p>This photograph shows the real location. The circuit adapts its streets and landmarks into a drivable loop.</p>`,
        true
      )
      break
    }
    case 'account':
      close()
      showPlayer(profiles, state, switchPlayer)
      break
    case 'controls':
      modal('Driving controls', '<div id="controller"></div>', true)
      controls.mount(dialog.querySelector('#controller'))
      break
    case 'metric':
    case 'sound': {
      const key = cmd === 'metric' ? 'metric' : 'audio'
      state[key] = !state[key]
      save()
      render()
      settings()
      break
    }
    case 'customize':
      customize()
      break
    case 'rename':
      state.name =
        dialog
          .querySelector('#garage-name')
          .value.replace(/[<>\x00-\x1f\x7f]/g, '')
          .trim() || 'My garage'
      state.light = dialog.querySelector('input[name=light]:checked').value
      save()
      close()
      render()
      break
    case 'tools':
      modal('Garage tools', toolList())
      break
    case 'tool': {
      const item = gear.find(g => g.id === id)
      if (item && !state.tools.includes(id) && state.balance >= item.price) {
        state.balance -= item.price
        state.tools.push(id)
        save()
        if (instrumentTabs[id])
          el.closest('.tool').querySelector('.txt').innerHTML = icon('Box', 15) + 'Use tool'
        const funds = dialog.querySelector('[data-tool-balance]')
        if (funds) funds.textContent = money(state.balance) + ' available'
        el.outerHTML = '<span class="ok">Owned</span>'
        for (const button of dialog.querySelectorAll('.tool [data-do^="tool:"]')) {
          button.disabled = gear.find(g => 'tool:' + g.id === button.dataset.do).price > state.balance
        }
        const label = dialog.querySelector('.toolhead small')
        if (label) label.innerText = state.tools.length + ' / ' + gear.length + ' owned'
        render()
        toast(item.name + ' purchased')
      }
      break
    }
    case 'pricing':
      modal(
        'Simulation & prices',
        `<p>Every dollar here is virtual. Vehicle prices use historical US list prices, market references or estimates. The R34 uses a collector market reference. Most prices omit tax and some exclude destination. The 2023 Dodge launch prices include delivery and applicable gas-guzzler tax.</p><p>Parts and tools use representative or estimated USD prices. Paint, vinyl and wheel finishes use simulated shop prices. Each purchase stays with that vehicle. Shells cost 27% of the complete car, rounded to $50. Labor is yours. Races pay fictional prizes.</p><p>The garage and races use original 3D bodies. Mechanical cutaways illustrate how the parts work. Fitment rules, tuning limits and predicted output are educational approximations. Check manufacturer documentation before any real build.</p>`
      )
      break
    case 'tab':
      tab = id
      render()
      break
    case 'pick':
    case 'base':
    case 'part':
    case 'tune':
    case 'allbase':
      if (cmd === 'part') previewPart = parts.find(p => p.id === id).slot
      if (cmd === 'part' && id === 'suspension') delete unit().draftPreview
      changeDraft(car(), draft, cmd, id, tab)
      unit().draft = draft
      save()
      render()
      if (['pick', 'base', 'part', 'allbase'].includes(cmd))
        (app.querySelector('.dependencies') || app.querySelector('#part-preview'))?.scrollIntoView({
          block: 'nearest'
        })
      break
    case 'resolve': {
      if (page !== 'workshop' || !resolveRequirement(state, unit(), draft, id)) break
      unit().draft = draft
      save()
      render()
      const target = app.querySelector('.dependencies button, [data-do=review]')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
      toast(
        invoice(state, unit(), draft).issues.length
          ? 'Draft updated · Nothing charged'
          : 'Ready to review · Nothing charged'
      )
      break
    }
    case 'refill':
      modal(
        'Refill nitrous',
        `<p>Top up the installed bottle to 10 lb for ${money(refillPrice(unit()))} of game cash? This service applies immediately to this car.</p>${btn('fillBottle', 'Confirm refill', 'btn primary', state.balance < refillPrice(unit()))}`
      )
      break
    case 'fillBottle':
      if (refill(state, unit())) {
        save()
        close()
        render()
        toast('Nitrous refilled')
      }
      break
    case 'undo':
      draft = structuredClone(unit().build)
      delete unit().draft
      delete unit().draftPreview
      save()
      render()
      break
    case 'compare':
      modal('Test setup', compare(state, unit(), draft))
      break
    case 'review':
      modal('Review build', review(state, unit(), draft))
      break
    case 'commit':
      if (commit(state, unit(), draft)) {
        save()
        go('garage')
        toast('Build installed · Ready to race')
      }
      break
    case 'event':
    case 'layout':
    case 'stepcourse':
    case 'level':
    case 'mode':
    case 'surface':
    case 'trialtraffic':
    case 'field': {
      if (cmd === 'stepcourse') {
        const i = locations.findIndex(place => place.id === selection.id)
        selection.id = locations[(i + locations.length + (id === 'next' ? 1 : -1)) % locations.length].id
      }
      if (cmd === 'event') selection.id = id
      if (cmd === 'layout') selection.extended = id === 'long'
      if (cmd === 'mode') selection.mode = id
      if (cmd === 'level') selection.level = +id
      if (cmd === 'field') selection.opponents += id === 'more' ? 1 : -1
      if (cmd === 'surface') selection.wet = !selection.wet
      if (cmd === 'trialtraffic') selection.trialTraffic = !selection.trialTraffic
      state.raceSettings = selection = setup(selection)
      save()
      render()
      break
    }
    case 'testdrive':
      start(carById(id))
      break
    case 'start':
      start()
      break
  }
})
document.addEventListener('input', e => {
  if (e.target.id === 'dealer-make' || e.target.id === 'dealer-sort') {
    if (e.target.id === 'dealer-make') makeFilter = e.target.value
    else dealerOrder = e.target.value
    app.querySelector('#inventory').innerHTML = inventory()
  }
  if (e.target.id === 'search') {
    search = e.target.value
    app.querySelector('#inventory').innerHTML = inventory()
  }
  if (e.target.dataset.tuning) {
    const k = e.target.dataset.tuning
    draft.tune[k] = +e.target.value / (k === 'bias' ? 100 : 1)
    e.target.parentElement.querySelector('output').value =
      (k === 'bias' ? '' : e.target.value > 0 ? '+' : '') + e.target.value + '%'
    unit().draft = draft
    save()
    app.querySelector('#metrics').innerHTML = metrics(state, unit(), draft)
  }
})
document.addEventListener('keydown', e => {
  if (e.target.matches('.callout') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    return
  }
  if (
    page === 'garage' &&
    !visitor.walking &&
    !document.querySelector('.home.photograph') &&
    !document.querySelector('dialog[open]') &&
    ['ArrowLeft', 'ArrowRight'].includes(e.key)
  ) {
    e.preventDefault()
    select(state.selected + (e.key === 'ArrowRight' ? 1 : -1))
  }
})
async function startGame() {
  const [next, route] = await Promise.all([profiles.start(), profiles.hosted && receiveGuest()])
  state = next
  selection = setup(state.raceSettings)
  render()
  if (route) showPlayer(profiles, state, switchPlayer, route)
  else if (profiles.issue) toast(profiles.issue.message)
}
startGame()
