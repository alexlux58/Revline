// Shared by the browser and the account server. Check the serialized game data
// before it reaches any renderer. Never repair or drop progress while checking.
import { parts } from './catalog.js'
import { carById, foundation, gear } from './economy.js'
import { readAlignment } from './alignment.js'
import { readFit, equipment, fitID } from './fitment.js'
import { finishes, wraps } from './livery.js'
import { locations, setup } from './events.js'
import { restoreAcademy } from './lessons.js'

const plain = o =>
  o !== null &&
  typeof o === 'object' &&
  (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null)
const fields = (o, allowed) => plain(o) && Object.keys(o).every(key => allowed.includes(key))
const list = (a, max, valid) =>
  Array.isArray(a) && a.length <= max && Object.keys(a).length === a.length && a.every(valid)
const ids = items => items.map(item => item.id)
const choices = (a, allowed) =>
  list(a, allowed.length, item => allowed.includes(item)) && new Set(a).size === a.length
const count = n => Number.isSafeInteger(n) && n >= 0
const range = (n, low, high) => Number.isFinite(n) && low <= n && n <= high
const bool = x => typeof x === 'boolean'
const optional = (value, valid) => value === undefined || valid(value)
// Older versions may omit fields introduced later. Reject unknown keys and
// values the game's ordinary defaults would silently replace.
const matches = (o, normalized) =>
  plain(o) && Object.keys(o).every(k => Object.hasOwn(normalized, k) && o[k] === normalized[k])

const partIDs = ids(parts)
const chassisIDs = ids(foundation)
const toolIDs = ids(gear)
const locationIDs = ids(locations)
const purchases = new Set([
  ...partIDs,
  ...chassisIDs,
  'pro',
  'trackmap',
  'balance',
  'diff',
  'links',
  'offset',
  fitID('inch', 1),
  fitID('inch', 2),
  ...Object.entries(equipment).flatMap(([slot, options]) => Object.keys(options).map(k => fitID(slot, k)))
])
const paintIDs = new Set([
  'rim-',
  'caliper-',
  ...Object.keys(finishes).map(key => 'respray-' + key),
  ...wraps.map((_, index) => 'vinyl-' + index)
])
const hex = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)
const coat = value => value === 'stock' || hex(value)
function livery(o) {
  return (
    fields(o, ['color', 'finish', 'accent', 'wrap', 'rim', 'caliper']) &&
    hex(o.color) &&
    typeof o.finish === 'string' &&
    Object.hasOwn(finishes, o.finish) &&
    count(o.wrap) &&
    o.wrap < wraps.length &&
    hex(o.accent) &&
    optional(o.rim, coat) &&
    optional(o.caliper, coat)
  )
}
function thumbnail(value) {
  // Only allow inline raster thumbnails from the turntable, including the PNG
  // fallback on browsers without a WebP encoder.
  return (
    typeof value === 'string' &&
    value.length <= 512 * 1024 &&
    /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  )
}
function tune(t) {
  return (
    fields(t, ['power', 'finalDrive', 'bias', 'mode']) &&
    ['stock', 'pro', 'track', 'custom'].includes(t.mode) &&
    range(t.power, 0, 10) &&
    range(t.finalDrive, -15, 15) &&
    (t.bias === 0 || range(t.bias, 0.5, 0.78))
  )
}

// A work in progress can legitimately violate workshop compatibility rules.
// Validate IDs and slider ranges here. The invoice checks fit before installation.
function build(b, engines, transmissions) {
  if (
    !fields(b, ['engine', 'gearbox', 'parts', 'tune', 'base', 'livery', 'fitment', 'alignment', 'newTires'])
  )
    return false
  const shell = b.base !== undefined
  if (shell && !choices(b.base, chassisIDs)) return false
  if (!(shell && b.engine === null) && !engines.includes(b.engine)) return false
  if (!(shell && b.gearbox === null) && !transmissions.includes(b.gearbox)) return false
  if (
    !choices(b.parts, partIDs) ||
    !tune(b.tune) ||
    !optional(b.livery, livery) ||
    !optional(b.newTires, bool)
  )
    return false
  if (b.fitment !== undefined) {
    const fit = readFit(b)
    if (!matches(b.fitment, fit) || fit.ride % 5 !== 0) return false
  }
  if (b.alignment !== undefined) {
    if (!plain(b.alignment) || !Object.values(b.alignment).every(plain)) return false
    const issues = []
    readAlignment(b, issues)
    if (issues.length) return false
  }
  return true
}
function tires(o) {
  return (
    fields(o, ['stock', 'tires', 'track']) &&
    Object.values(o).every(a => list(a, 4, n => range(n, 0, 1)) && a.length === 4)
  )
}
function records(o) {
  return (
    plain(o) &&
    Object.entries(o).every(
      ([key, time]) =>
        Number.isFinite(time) &&
        time > 0 &&
        (key === 'drag' ||
          key === 'circuit' ||
          (/^[a-z0-9-]+\/[0-3]\/[0-3]\/\d{1,2}(?:\/long)?(?:\/wet)?$/.test(key) &&
            locationIDs.includes(key.split('/')[0])))
    )
  )
}
function carSave(u) {
  if (
    !fields(u, [
      'id',
      'build',
      'paid',
      'best',
      'draft',
      'looks',
      'preview',
      'draftPreview',
      'tireWear',
      'nitrousLb'
    ])
  )
    return false
  const car = carById(u.id)
  if (!car) return false
  const engines = ids(car.engines),
    transmissions = ids(car.gearboxes)
  const paid = id =>
    typeof id === 'string' &&
    (purchases.has(id) ||
      engines.includes(id) ||
      transmissions.includes(id) ||
      (paintIDs.has(id.slice(0, -7)) && hex(id.slice(-7))))
  return (
    build(u.build, engines, transmissions) &&
    optional(u.draft, b => build(b, engines, transmissions)) &&
    list(u.paid, 16384, paid) &&
    records(u.best) &&
    optional(u.tireWear, tires) &&
    optional(u.nitrousLb, n => range(n, 0, 10)) &&
    optional(u.looks, a => list(a, 4096, livery)) &&
    optional(u.preview, thumbnail) &&
    optional(u.draftPreview, thumbnail)
  )
}
function academy(o) {
  if (!fields(o, ['scores', 'best', 'run']) || !plain(o.scores)) return false
  if (o.run != null && (!plain(o.run) || !list(o.run.ids, 5, id => typeof id === 'string'))) return false
  const restored = restoreAcademy(o)
  if (!matches(o.scores, restored.scores) || o.best !== restored.best) return false
  if (!restored.run) return o.run === null
  const { ids: cases, ...remaining } = o.run
  return Object.keys(o.run).length === Object.keys(restored.run).length && matches(remaining, restored.run)
}

export function validateSave(s) {
  return (
    fields(s, [
      'balance',
      'selected',
      'fleet',
      'tools',
      'name',
      'light',
      'audio',
      'metric',
      'starts',
      'wins',
      'earned',
      'fast',
      'cockpit',
      'racingLine',
      'steadyCamera',
      'academy',
      'raceSettings'
    ]) &&
    count(s.selected) &&
    list(s.fleet, 1024, carSave) &&
    s.selected < s.fleet.length &&
    count(s.balance) &&
    count(s.starts) &&
    count(s.wins) &&
    count(s.earned) &&
    choices(s.tools, toolIDs) &&
    typeof s.name === 'string' &&
    s.name.length <= 24 &&
    s.name.trim().length > 0 &&
    !/[<>\x00-\x1f\x7f]/.test(s.name) &&
    ['studio', 'gold', 'blue', 'violet'].includes(s.light) &&
    bool(s.audio) &&
    bool(s.metric) &&
    optional(s.fast, bool) &&
    optional(s.cockpit, bool) &&
    optional(s.racingLine, bool) &&
    optional(s.steadyCamera, bool) &&
    optional(s.raceSettings, r => matches(r, setup(r))) &&
    optional(s.academy, academy)
  )
}
