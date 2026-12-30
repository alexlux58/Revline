import { suggestions } from './requirements.js'
import { refillPrice, capacity } from './nitrous.js'
import { readAlignment, remaining } from './alignment.js'
import { fitWarning, axleSummary, responseStats } from './alignmentChecks.js'
import { predictions, meterRows, legend } from './performance.js'
import { chassis } from './chassis.js'
import { icon, btn, carName, money, formatDelta, gearName, torque } from './ui.js'
import { foundation, invoice, zeroTune, carById } from './economy.js'
import { parts, specFor } from './catalog.js'
import { torqueAt } from './physics.js'

export function changeDraft(c, d, cmd, id, tab) {
  const toggle = (items, id) => (items.includes(id) ? items.filter(x => x !== id) : items.concat(id))
  switch (cmd) {
    case 'pick':
      d[tab === 'Engine' ? 'engine' : 'gearbox'] = id
      break
    case 'base':
      d.base = toggle(d.base, id)
      break
    case 'allbase':
      d.base = foundation.map(p => p.id)
      break
    case 'part': {
      const slot = parts.find(p => p.id === id).slot
      if (slot === 'tires') delete d.newTires
      if (slot === 'suspension') {
        if (d.fitment) delete d.fitment.ride
        if (d.alignment) {
          d.alignment = readAlignment(d)
          d.alignment.front.stiffness = d.alignment.rear.stiffness = 100
        }
      }
      d.parts = toggle(
        d.parts.filter(p => p === id || parts.find(x => x.id === p).slot !== slot),
        id
      )
      break
    }
    case 'tune':
      if (d.tune.mode === id) break
      d.tune = { ...zeroTune(), mode: id, power: id === 'pro' ? 3 : id === 'track' ? 7 : 0 }
      break
  }
}
const pictos = {
  nitrous: 'Zap',
  tires: 'Disc3',
  brakes: 'Gauge',
  cooling: 'Thermometer',
  driveline: 'Drive',
  exhaust: 'Wind',
  boost: 'Zap',
  suspension: 'Settings2',
  intake: 'Wind'
}
function choices(state, unit, d, tab) {
  const c = carById(unit.id)
  const opt = (action, p, on, i, extra = '') =>
    '<div class="part-row">' +
    btn(
      action + ':' + p.id,
      `<div class="optionicon">${icon(i, 23)}</div>
 <div class="opttext"><strong>${p.name}</strong>${extra ? '<small>' + extra + '</small>' : ''}<p>${p.description}</p></div>
 <div class="optright">${unit.paid.includes(p.id) ? 'Owned' : money(p.price)}
 <span class="tick">${on ? icon('Check', 13) : ''}</span></div>`,
      'option ' + (on ? 'picked' : '')
    ) +
    `<button class="peek" data-do="peek:${p.id}" aria-label="Inspect ${p.name} in 3D">${icon('Box', 19)}3D</button></div>`
  switch (tab) {
    case 'Chassis':
      return (
        '<details class="schematic"><summary>Assembly blueprint</summary>' +
        chassis(c, d) +
        '</details>' +
        `<div class="line"><span>${d.base.length} of 6 systems fitted</span>${btn('allbase', 'Fit all stock systems', 'txt', d.base.length === 6)}</div>` +
        foundation.map(p => opt('base', p, d.base.includes(p.id), 'Boxes')).join('')
      )
    case 'Engine':
      return c.engines
        .map(p =>
          opt(
            'pick',
            p,
            d.engine === p.id,
            'Engine',
            p.hp +
              ' hp · ' +
              torque(p, state.metric) +
              ' · ' +
              { na: 'Naturally aspirated', turbo: 'Turbocharged', supercharged: 'Supercharged' }[p.induction]
          )
        )
        .join('')
    case 'Transmission':
      return c.gearboxes
        .map(p =>
          opt(
            'pick',
            p,
            d.gearbox === p.id,
            'Gear',
            p.ratios.join(' / ') +
              ' · ' +
              specFor(c, { ...d, gearbox: p.id }).finalDrive.toFixed(2) +
              ' final drive'
          )
        )
        .join('')
    case 'Parts':
      return parts.map(p => opt('part', p, d.parts.includes(p.id), pictos[p.slot])).join('')
    case 'Tuning':
      return tuning(state, unit, d)
  }
}
function tuning(state, unit, d) {
  const c = carById(unit.id)
  const mode = d.tune.mode
  const map = (id, title, description, price, paid) =>
    btn(
      'tune:' + id,
      `<strong>${title}</strong><span>${description}</span><small>${unit.paid.includes(paid) ? 'Owned' : price}</small>`,
      'map ' + (id === mode ? 'picked' : '')
    )
  const slide = (
    key,
    name,
    val,
    min,
    max,
    hint
  ) => `<label class="slider"><strong>${name}</strong><output>${key === 'bias' ? val : formatDelta(val)}%</output>
 <input type="range" data-tuning="${key}" value="${val}" min="${min}" max="${max}"><span>${hint}</span></label>`
  const ready = state.tools.includes('laptop') && state.tools.includes('suite')
  return `<div class="maps">
 ${map('stock', 'Factory', 'Base map', 'Free')}
 ${map('pro', 'Street', '+3% output', '$850', 'pro')}
 ${map('track', 'Track', '+7% output', '$1,350', 'trackmap')}
 ${map('custom', 'Custom', 'DIY setup', ready ? 'Unlocked' : 'Needs tools')}</div>
 ${
   mode === 'custom'
     ? `<p>${ready ? 'Your laptop and suite are connected.' : 'Preview freely. Your first custom install adds any missing laptop and tuning suite to the bill.'}</p>
 ${slide('power', 'Engine output', d.tune.power, 0, 10, 'The simulated calibration scales engine torque. Above 5%, upgrade cooling first.')}
 ${slide('finalDrive', 'Final drive', d.tune.finalDrive, -15, 15, 'A higher ratio gives more wheel torque and less speed per gear. Requires a $1,290 gear set.')}
 ${slide('bias', 'Front brake bias', Math.round((d.tune.bias || specFor(c).brakeBias) * 100), 50, 78, 'The front axle carries more load under braking. Too much front bias wastes rear grip. A balance controller costs $360.')}
 <p class="fine">Final drive and brake balance are hardware setup changes. The laptop models their effects.</p>`
     : `<p>Choose a shop tune for this car or use a laptop and tuning suite to change the setup yourself. Track calibration needs extra cooling.</p>`
 }
 ${btn('tools', icon('Laptop', 18) + 'Shop garage tools', 'txt')}`
}
export function metrics(state, unit, d) {
  const c = carById(unit.id),
    stock = specFor(c, unit.build, unit)
  const bill = invoice(state, unit, d)
  const { spec: s, issues, total, tools } = bill
  const before = predictions(stock, state.metric),
    after = predictions(s, state.metric)
  const rub = fitWarning(s)
  const bars = mode => meterRows(before, after, state.metric, mode)
  return `<div class="line"><h3>${unit.build.base ? 'Projected build' : 'Build preview'}</h3>${btn('undo', icon('RotateCcw', 14) + 'Reset', 'txt')}</div>
 ${suggestions(state, unit, d, bill)}
 ${
   s.nitrous
     ? `<div class="bottle-info">
 <div class="line"><strong>N₂O · +${s.nitrous.shot} hp max</strong><b>${s.nitrous.lb.toFixed(2)} / ${capacity} lb</b></div>
 <meter value="${s.nitrous.lb}" max="10">${s.nitrous.lb} lb</meter>
 <small>Hold X at full throttle in 2nd gear or higher, ${s.nitrous.low}–${s.redline - 300} rpm. Peak gearbox load up to ${s.peakLoad} N·m. Dyno shows base power.</small>
 ${stock.nitrous && refillPrice(unit) ? btn('refill', 'Refill installed bottle · ' + money(refillPrice(unit)), 'btn compact') : ''}
 </div>`
     : ''
 }
 ${legend(unit.build.base ? 'Factory' : 'Installed')}
 <div class="bench-meters">${bars('bench')}</div>
 <details class="more-stats"><summary>More stats · ${s.finalDrive.toFixed(2)} final drive · ${Math.round((s.peakLoad / s.maxTorque) * 100)}% gearbox load</summary>
 <div class="bench-meters">${bars('more')}${meterRows(responseStats(stock), responseStats(s), false, 'alignment')}</div>
 <p class="fine">Dry simulation. Braking, drag and added downforce at ${state.metric ? '100 km/h' : '60 mph'}. CG is center of gravity.</p></details>
 ${issues.length ? '' : rub || `<div class="ok">${icon('CircleCheck', 17)}Compatible setup</div>`}
 ${rub || s.wear.some(w => w > 0) ? btn('alignment', icon('SlidersVertical', 15) + 'Tire life · ' + remaining(Math.max(...s.wear)) + '% minimum · Inspect', 'txt compare-link') : ''}
 ${tools.length ? '<p class="fine">Tools included · ' + tools.map(g => g.name).join(', ') + '</p>' : ''}
 ${btn('review', 'Review build &nbsp; ' + money(total) + icon('ArrowRight', 17), 'btn primary full', !!issues.length)}
 ${!issues.length ? btn('compare', icon('Activity', 17) + 'Test setup before installing', 'txt compare-link') : ''}
 ${total > state.balance ? '<p class="warning">You need ' + money(total - state.balance) + ' more.</p>' : ''}
 ${d.engine && d.gearbox ? dyno(s, state.metric) : '<p>Estimates use stock values for missing parts.</p>'}`
}
function dyno(s, metric) {
  const ratio = metric ? 1 : 0.737562,
    max = Math.ceil(Math.max(s.torque * ratio, s.hp) / 100) * 100
  const curve = power =>
    Array.from({ length: 81 }, (_, i) => {
      const rpm = 800 + ((s.redline - 800) * i) / 80,
        t = torqueAt(s, rpm)
      return i * 3.75 + ',' + (100 - (98 * (power ? (t * rpm) / 7121 : t * ratio)) / max)
    }).join(' ')
  const top = (((s.redline * Math.PI) / 30) * s.radius) / (s.finalDrive * s.ratios[0])
  const powerBand = s.engine.powerEndRpm ? s.peakPowerRpm + '–' + s.engine.powerEndRpm : s.peakPowerRpm
  return `<div class="dyno"><div class="line"><small>Estimated curves</small><small><b>Power</b> / Torque</small></div>
 <svg viewBox="0 0 300 104"><path d="M0 2H300M0 26H300M0 50H300M0 74H300M0 98H300" stroke="#ffffff1a"/>
 <polyline points="${curve(false)}" fill="none" stroke="#bec4d2" stroke-width="2"/>
 <polyline points="${curve(true)}" fill="none" stroke="var(--hot)" stroke-width="2.5"/></svg>
 <div class="line"><small>800 rpm</small><small>${s.redline} rpm</small></div>
 <p class="fine">At redline in first gear, the car travels ${Math.round(top * (metric ? 3.6 : 2.23694))} ${metric ? 'km/h' : 'mph'} without tire slip. Power peaks at ${powerBand} rpm.</p></div>`
}
export function workshop(state, unit, d, tab) {
  const c = carById(unit.id)
  const tabs = [...(d.base ? ['Chassis'] : []), 'Engine', 'Transmission', 'Parts', 'Tuning']
  return `<main class="page"><div class="page-head"><div><div class="kicker">Workshop &nbsp; / &nbsp; ${c.year} ${c.trim}</div><h1>${carName(c)}</h1></div>
 <div class="row fit-actions">${btn('bodyshop', icon('CarFront', 18) + 'Body & wheels', 'btn compact')}${btn('alignment', icon('SlidersVertical', 17) + 'Alignment', 'btn compact')}${btn('model:car', icon('Box', 17) + 'See build', 'btn compact')}${btn('tools', icon('Hammer', 18) + 'Garage tools', 'btn compact')}</div></div>
 <div class="bench"><div>
 <div class="tabs">${tabs.map(t => btn('tab:' + t, t, 'tab ' + (tab === t ? 'on' : ''))).join('')}</div>
 <div id="part-preview"></div>
 <div class="choices">${choices(state, unit, d, tab)}</div>
 <p class="fine">Your draft saves automatically. Racing uses the installed build. Removed parts stay with this car. Prices and fitment are simulated.</p>
 </div><div id="metrics" class="panel">${metrics(state, unit, d)}</div></div></main>`
}
export function review(state, unit, d) {
  const { spec: s, items, tools, total } = invoice(state, unit, d)
  return `<h3>${carName(s)}</h3><p>${s.engine.name} · ${gearName(s)} · ${s.hp} hp${s.nitrous ? ' · NOS +' + s.nitrous.shot + ' hp on demand' : ''}</p>
 <div class="fit-summary">${axleSummary(s)}</div><p>Camber · Toe per wheel · Offset change · Spring rate</p>${fitWarning(s)}
 <div class="statlist">${[...items, ...tools].map(i => `<div class="line"><span>${i.name}${tools.includes(i) ? ' · Tool' : ''}</span><b>${money(i.price)}</b></div>`).join('') || '<p>All required parts are already owned.</p>'}
 <div class="line">Total<b>${money(total)}</b></div>
 <div class="line">${state.balance >= total ? 'Remaining balance' : 'Shortfall'}<b>${money(Math.abs(state.balance - total))}</b></div></div>
 <p>Tools are shared across your garage. Components stay with this car.</p>
 ${btn('commit', icon('Wrench', 18) + 'Install build', 'btn primary full', state.balance < total)}`
}
