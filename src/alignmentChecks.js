import { icon } from './ui.js'
import { axles, adjusters } from './alignment.js'
import { compressionFor, handling, wearRate } from './tireDynamics.js'
import { inspectClearance } from './clearance.js'
export const corners = ['Front left', 'Front right', 'Rear left', 'Rear right']
export const codes = ['FL', 'FR', 'RL', 'RR']
export const signed = (n, d = 0) => (n > 0 ? '+' : '') + n.toFixed(d).replace('-', '−')
export const fmt = (key, n) => {
  const def = adjusters[key]
  return (key === 'stiffness' ? n : signed(n, def.digits)) + def.unit
}
export const poseAt = (spec, lock, bump) => {
  const steer = lock * 0.00535,
    travel = compressionFor(spec, bump)
  const contacts = inspectClearance(spec, steer, travel)
  let closest = 0
  for (let i = 1; i < 4; i++) if (contacts[i].gap < contacts[closest].gap) closest = i
  return { steer, travel, contacts, closest, gap: contacts[closest].gap, lock, bump }
}
// Test even when the frame rate is low. The sweep samples exactly the same
// travel and steering positions as the rig and pauses at the smallest gap.
export function worstPose(spec, bump = 32) {
  let worst = poseAt(spec, 0, 0)
  for (const rise of [0, bump])
    for (let lock = -100; lock <= 100; lock += 5) {
      const sample = poseAt(spec, lock, rise)
      if (sample.gap < worst.gap) worst = sample
    }
  return worst
}
export const mm = n => Math.max(0.1, Math.abs(n)).toFixed(1) + ' mm'
export function fitWarning(spec) {
  const p = worstPose(spec)
  if (p.gap >= 0) return ''
  const c = p.contacts[p.closest]
  return `<div class="rub-warning">${icon('CircleAlert', 17)}<span><b>${corners[p.closest]} rub · ${mm(c.gap)}</b><br>${c.zone} with ${p.lock ? Math.abs(p.lock) + '% ' + (p.lock < 0 ? 'left' : 'right') + ' lock' : 'straight wheels'} ${p.bump ? 'over a ' + p.bump + ' mm bump' : 'on level ground'}. Contact reduces grip and wears tires faster.</span></div>`
}
export function axleSummary(s) {
  return axles
    .map(
      axle =>
        `<div><span>${axle === 'front' ? 'Front' : 'Rear'}</span><strong>${Object.entries(adjusters)
          .map(([k]) => fmt(k, s.alignment[axle][k]))
          .join(' &nbsp;·&nbsp; ')}</strong></div>`
    )
    .join('')
}
export function responseStats(s) {
  return {
    frontGrip: handling(s, 'front') * 100,
    rearGrip: handling(s, 'rear') * 100,
    frontWear: wearRate(s, 'front'),
    rearWear: wearRate(s, 'rear')
  }
}
