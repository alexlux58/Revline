import { cities } from './cities.js'
import { createTrack } from './track.js'
import { parTime } from './traffic.js'
import { benchmark } from './benchmark.js'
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
    trialTraffic: saved?.trialTraffic === true
  }
}

// Keep the two original record boards for their original rules.
function board(id, level, rivals, traffic) {
  if (id === 'drag' && level === 1 && rivals === 1) return 'drag'
  if (id === 'circuit' && level === 1 && !rivals) return 'circuit'
  return [id, level, rivals, traffic].join('/')
}

const courses = new Map()
export function course(id) {
  if (!courses.has(id)) courses.set(id, createTrack(id))
  return courses.get(id)
}
const stockDrags = new Map()
export function racePlan(selection, spec) {
  const { id, level, mode, opponents, trialTraffic } = selection
  const location = locations.find(c => c.id === id)
  const track = course(id),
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
      if (!stockDrags.has(spec.id)) stockDrags.set(spec.id, benchmark(specFor(carById(spec.id))).quarter)
      target = Math.ceil((stockDrags.get(spec.id) + [2.5, 1, 0.38, 0.1][level]) * 100) / 100
    } else if (id === 'circuit' && level === 1) target = 75
    else target = parTime(track, spec, level, traffic, adhesion)
  }
  const factor = tier.multiplier * (city ? Math.max(0.85, track.length / 1700) : 1)
  const cash = n => Math.round((n * factor) / 50) * 50
  return {
    ...selection,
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
    key: board(id, level, rivals, traffic) + (wet ? '/wet' : ''),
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
