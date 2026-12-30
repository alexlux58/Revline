import { cities } from './cities.js'
import { createTrack } from './track.js'
import { parTime } from './traffic.js'
import { straightRun } from './benchmark.js'
import { specFor } from './catalog.js'
import { carById } from './economy.js'

const tracks = [
  { id: 'circuit', name: 'Alpine circuit', route: 'Closed course' },
  { id: 'drag', name: 'Quarter mile', route: 'Drag strip' }
]
export const locations = [...cities, ...tracks]
export const levels = [
  { name: 'Easy', traffic: 0, density: 'Clear', reaction: 0.85, multiplier: 0.8 },
  { name: 'Normal', traffic: 4, density: 'Light', reaction: 0.34, multiplier: 1 },
  { name: 'Hard', traffic: 10, density: 'Busy', reaction: 0.17, multiplier: 1.25 },
  { name: 'Expert', traffic: 18, density: 'Heavy', reaction: 0.06, multiplier: 1.5 }
]
export function setup(saved = {}) {
  return {
    id: locations.some(p => p.id === saved?.id) ? saved.id : 'la',
    mode: saved?.mode === 'solo' ? 'solo' : 'ai',
    level: [0, 1, 2, 3].includes(saved?.level) ? saved.level : 1,
    opponents: [1, 2, 3].includes(saved?.opponents) ? saved.opponents : 3,
    wet: saved?.wet === true,
    extended: saved?.extended === true,
    trialTraffic: saved?.trialTraffic === true
  }
}

// Keep the two original record boards for their original rules.
function board(id, level, rivals, traffic, extended) {
  if (!extended && id === 'drag' && level === 1 && rivals === 1) return 'drag'
  if (!extended && id === 'circuit' && level === 1 && !rivals) return 'circuit'
  return [id, level, rivals, traffic].join('/') + (extended ? '/long' : '')
}

const courses = new Map()
export function course(id, extended = false) {
  const key = extended ? id + '/long' : id
  if (!courses.has(key)) courses.set(key, createTrack(id, extended))
  return courses.get(key)
}
export function courseName({ id, extended }) {
  const name = locations.find(c => c.id === id).name
  if (!extended) return name
  return id === 'drag' ? 'Half mile' : name + ' · Long'
}
const stockDrags = new Map()
export function racePlan(selection, spec) {
  const { id, level, mode, opponents, trialTraffic, extended = false } = selection
  const location = locations.find(c => c.id === id)
  const track = course(id, extended),
    drag = id === 'drag',
    city = !!location.state
  const wet = city && selection.wet === true
  const adhesion = wet ? 0.76 : 1
  const tier = levels[level]
  const rivals = mode === 'solo' ? 0 : drag ? 1 : opponents
  const traffic = city && (rivals || trialTraffic) ? tier.traffic : 0
  let target = null
  if (!rivals) {
    if (drag) {
      const key = spec.id + '/' + track.length
      if (!stockDrags.has(key))
        stockDrags.set(key, straightRun(specFor(carById(spec.id)), track.length).elapsed)
      target = Math.ceil((stockDrags.get(key) + [2.5, 1, 0.38, 0.1][level]) * 100) / 100
    } else if (id === 'circuit' && level === 1 && !extended) target = 75
    else target = parTime(track, spec, level, traffic, adhesion)
  }
  // Preserve original payouts. Long circuits pay for distance, the half-mile
  // pays for the extra time after the first quarter's slower standing start.
  const distanceFactor = city
    ? Math.max(0.85, track.length / 1700)
    : !extended
      ? 1
      : drag
        ? 1.6
        : track.length / course(id).length
  const factor = tier.multiplier * distanceFactor
  const cash = n => Math.round((n * factor) / 50) * 50
  return {
    ...selection,
    extended,
    title: courseName(selection),
    location,
    track,
    tier,
    city,
    drag,
    rivals,
    traffic,
    target,
    wet,
    adhesion,
    key: board(id, level, rivals, traffic, extended) + (wet ? '/wet' : ''),
    win: cash(drag ? 3300 : 12000),
    finish: cash(drag ? 1450 : 7500)
  }
}

export function position(racers, progress, finalTime = null) {
  return (
    1 +
    racers.filter(r =>
      finalTime == null
        ? r.finished != null || r.progress > progress
        : r.finished != null && r.finished <= finalTime
    ).length
  )
}

// Count signed travel at both sides of the finish line so reversing cannot complete a lap.
export function progressDelta(now, previous, len) {
  const diff = now - previous
  return diff > len / 2 ? diff - len : diff < -len / 2 ? diff + len : diff
}

// Re-use one projection in the selector, the race HUD and results.
const projections = new WeakMap()
export function mapProjection(track) {
  if (projections.has(track)) return projections.get(track)
  const pts = []
  for (let d = 0; d < track.length; d += 4) pts.push(track.at(d))
  const xmin = Math.min(...pts.map(p => p.x)),
    zmax = Math.max(...pts.map(p => p.z))
  const width = Math.max(...pts.map(p => p.x)) - xmin,
    height = zmax - Math.min(...pts.map(p => p.z))
  const scale = 150 / Math.max(width, height)
  const coords = p => [90 + (p.x - xmin - width / 2) * scale, 90 + (zmax - p.z - height / 2) * scale]
  const result = {
    coords,
    points: pts
      .map(p =>
        coords(p)
          .map(v => v.toFixed(1))
          .join(',')
      )
      .join(' ')
  }
  projections.set(track, result)
  return result
}
