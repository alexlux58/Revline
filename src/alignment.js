// Angles are per wheel in degrees. Offset in mm is relative to the selected
// rim and widebody. Rates are % of that axle's simulated factory spring rate.
export const axles = ['front', 'rear']
export const adjusters = {
  camber: {
    name: 'Camber',
    min: -6,
    max: 3,
    step: 0.1,
    stock: 0,
    unit: '°',
    digits: 1,
    note: 'Negative leans the top inward. Excess tilt wears the shoulder.'
  },
  toe: {
    name: 'Toe per wheel',
    min: -1,
    max: 1,
    step: 0.05,
    stock: 0,
    unit: '°',
    digits: 2,
    note: 'Positive points the tire noses inward. More angle adds scrub.'
  },
  offset: {
    name: 'Wheel offset',
    min: -45,
    max: 35,
    step: 1,
    stock: 0,
    unit: ' mm',
    digits: 0,
    note: 'Negative pushes wheels out. Positive moves them toward the strut.'
  },
  stiffness: {
    name: 'Spring stiffness',
    min: 50,
    max: 200,
    step: 5,
    stock: 100,
    unit: '%',
    digits: 0,
    note: 'Firmer springs reduce travel but can lose grip on uneven roads.'
  }
}
export const neutral = () => Object.fromEntries(Object.entries(adjusters).map(([k, d]) => [k, d.stock]))
const valid = (d, v) =>
  Number.isFinite(v) && v >= d.min && v <= d.max && Math.abs(v / d.step - Math.round(v / d.step)) < 1e-6
const record = o => o !== null && typeof o === 'object' && !Array.isArray(o)
export function readAlignment(build = {}, issues) {
  const a = { front: neutral(), rear: neutral() },
    data = build.alignment
  if (data == null) return a
  let bad = !record(data)
  if (!bad)
    for (const [axle, values] of Object.entries(data)) {
      if (!axles.includes(axle) || !record(values)) {
        bad = true
        continue
      }
      for (const [key, v] of Object.entries(values)) {
        if (!Object.hasOwn(adjusters, key) || !valid(adjusters[key], v)) bad = true
        else a[axle][key] = v
      }
    }
  if (bad) issues?.push('Invalid alignment. Reset the axle settings.')
  return a
}
export const customSprings = a => axles.some(k => a[k].stiffness !== 100)
export function updateSuspension(build, ride) {
  const needed = ride !== 0 || customSprings(readAlignment(build))
  if (needed && !build.parts.includes('suspension')) build.parts.push('suspension')
  if (!needed) build.parts = build.parts.filter(id => id !== 'suspension')
}
export function setAxle(build, axle, patch) {
  if (!axles.includes(axle)) throw new RangeError('Unknown axle')
  const ride = build.fitment?.ride ?? (build.parts.includes('suspension') ? -25 : 0)
  build.alignment = readAlignment(build)
  Object.assign(build.alignment[axle], patch)
  if (Object.hasOwn(patch, 'stiffness')) {
    build.fitment = { ...build.fitment, ride }
    updateSuspension(build, ride)
  }
}
export const sameAlignment = (a, b) => JSON.stringify(readAlignment(a)) === JSON.stringify(readAlignment(b))
export function alignmentItems(a) {
  const list = []
  if (axles.some(k => a[k].camber || a[k].toe))
    list.push({ id: 'links', name: 'Adjustable alignment links', price: 640 })
  if (axles.some(k => a[k].offset)) list.push({ id: 'offset', name: 'Custom-offset wheel set', price: 1280 })
  return list
}

// Keep wear with a car's compound. Drafts can outlive races, so wear is
// never copied into a build or restored by reapplying an old setup.
export const tireSet = build =>
  build.parts?.includes('track') ? 'track' : build.parts?.includes('tires') ? 'tires' : 'stock'
const clean = values =>
  [0, 1, 2, 3].map(i => (Number.isFinite(values?.[i]) ? Math.min(1, Math.max(0, values[i])) : 0))
export const wearFor = (unit, b) => clean(unit?.tireWear?.[tireSet(b)])
export function recordWear(unit, wear) {
  unit.tireWear ??= {}
  unit.tireWear[tireSet(unit.build)] = clean(wear)
}
export const remaining = f => Math.round(1000 * (1 - f)) / 10
export function tireService(build) {
  const key = tireSet(build)
  return {
    id: 'replacement',
    service: true,
    name: 'Replace ' + { stock: 'factory', tires: 'summer', track: 'track' }[key] + ' tires · 4',
    price: { stock: 1080, tires: 1500, track: 2384 }[key]
  }
}
