// Only apply actions still offered by the current bill. The install remains a separate step.
import { invoice, carById, foundation, zeroTune } from './economy.js'
import { parts } from './catalog.js'
import { money, icon, esc } from './ui.js'

export function edit(d, a) {
  if (a.kind === 'stock') d.tune = zeroTune()
  if (a.kind === 'engine' || a.kind === 'gearbox') d[a.kind] = a.id
  if (a.kind === 'base') d.base = foundation.map(f => f.id)
  if (a.kind === 'fit') {
    const slot = parts.find(p => p.id === a.id).slot
    d.parts = d.parts.filter(id => parts.find(p => p.id === id).slot !== slot).concat(a.id)
    if (slot === 'tires') delete d.newTires
  }
  if (a.kind === 'remove') {
    d.parts = d.parts.filter(id => id !== a.id)
    if (parts.find(p => p.id === a.id).slot === 'tires') delete d.newTires
  }
}
function candidates(bill) {
  const fixes = bill.remedies.flatMap(r => r.actions)
  const bundle = fixes.filter(a => a.kind === 'fit' && !['tires', 'nos50'].includes(a.id))
  return { fixes, bundle }
}
export function resolve(state, unit, d, id) {
  const { fixes, bundle } = candidates(invoice(state, unit, d))
  if (id === 'all' && bundle.length < 2) return 0
  const active = id === 'all' ? bundle : fixes.filter(a => a.kind + '-' + (a.id || '') === id)
  for (const fix of active) edit(d, fix)
  return active.length
}
export function suggestions(state, unit, d, bill) {
  if (!bill.issues.length) return ''
  const c = carById(unit.id)
  const { bundle } = candidates(bill)
  const button = (actions, key, title) => {
    const proposal = structuredClone(d)
    actions.forEach(a => edit(proposal, a))
    const change = invoice(state, unit, proposal).total - bill.total
    const delta = change ? (change > 0 ? '+' : '−') + money(Math.abs(change)) : 'No charge'
    return `<button type="button" data-do="resolve:${key}"><span>${esc(title)}</span><b>${delta} ${icon('ChevronRight', 14)}</b></button>`
  }
  const label = a =>
    a.kind === 'base'
      ? 'Fit all stock systems'
      : a.kind === 'stock'
        ? 'Restore factory tune'
        : a.kind === 'gearbox'
          ? 'Select ' + c.gearboxes.find(g => g.id === a.id).name
          : a.kind === 'engine'
            ? 'Select ' + c.engines.find(e => e.id === a.id).name
            : (a.kind === 'fit' ? 'Fit ' : 'Remove ') + parts.find(p => p.id === a.id).name
  return `<section class="dependencies warnings" aria-label="Build requirements"><div class="line"><strong>${icon('CircleAlert', 16)} Build requirements</strong><small>Draft only</small></div>
 ${bill.issues
   .map(reason => {
     const actions = bill.remedies.find(r => r.reason === reason)?.actions || []
     return `<div class="need"><p>${esc(reason)}</p>${actions.map(a => button([a], a.kind + '-' + (a.id || ''), label(a))).join('')}</div>`
   })
   .join('')}
 ${bundle.length > 1 ? button(bundle, 'all', 'Fit ' + bundle.length + ' required upgrades') : ''}
 <small>Price changes include tools. Pay only when you install.</small></section>`
}
