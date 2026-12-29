// The body, shop invoice and driving model share the same set of dimensions.
// Changes are relative to the configured chassis. Areas are in square metres.
// Each rim entry is for a set of four with unchanged tire circumference.
import { readAlignment, customSprings, updateSuspension, wearFor } from './alignment.js'
import { fitments } from './wheels.js'
export const categories = {
  rim: 'Rims',
  kit: 'Body kits',
  wide: 'Widebody',
  spoiler: 'Spoilers',
  hood: 'Hoods',
  ride: 'Ride height'
}
export const factoryFit = {
  rim: 'stock',
  inch: 0,
  kit: 'stock',
  wide: 'stock',
  spoiler: 'stock',
  hood: 'stock',
  ride: 0
}
function part(name, price, kg, drag, front, rear, note) {
  return { name, price, kg, drag, front, rear, note }
}
const base = part('Factory', 0, 0, 0, 0, 0, 'Reinstall the original equipment for free.')
export const equipment = {
  rim: {
    stock: base,
    five: part(
      'Five spoke',
      1420,
      -5,
      0,
      0,
      0,
      'Flow-formed spokes save mass at each corner. Less energy goes into spinning the wheels.'
    ),
    mesh: part(
      'Cross mesh',
      2160,
      -3,
      0.002,
      0,
      0,
      'A dense lattice spreads the load across the barrel. More exposed edges add a little drag.'
    ),
    split: part(
      'Forged Y',
      3636,
      -11,
      0,
      0,
      0,
      'Thin forged branches reduce rotating mass. The tires still set the traction limit.'
    ),
    dish: part(
      'Deep dish',
      1840,
      8,
      -0.004,
      0,
      0,
      'The recessed face carries a heavier outer lip. A smoother face trims drag at speed.'
    ),
    rally: part(
      'Rally',
      1675,
      4,
      0.003,
      0,
      0,
      'Reinforced spokes add rotating weight. This setup keeps more of its grip on rough ground.'
    )
  },
  kit: {
    stock: base,
    street: part(
      'Street lip kit',
      1480,
      6,
      -0.009,
      0.038,
      0.018,
      'A shallow lip and side skirts reduce airflow under the body. Lower drag helps at speed.'
    ),
    race: part(
      'Track aero kit',
      3360,
      12,
      0.024,
      0.19,
      0.075,
      'A projecting splitter, skirts and rear diffuser trade straight-line speed for more tire load.'
    )
  },
  wide: {
    stock: base,
    smooth: part(
      'Molded flares',
      3280,
      16,
      0.034,
      0,
      0,
      'Smooth arches move each wheel 45 mm outward. The package includes tires 20 mm wider on each corner.'
    ),
    rivet: part(
      'Bolt-on flares',
      4590,
      23,
      0.059,
      0,
      0,
      'Exposed fasteners, 75 mm extra track per side and 30 mm wider tires improve cornering but increase drag.'
    )
  },
  spoiler: {
    stock: base,
    lip: part(
      'Deck lip',
      495,
      2,
      0.004,
      0,
      0.056,
      'A small trailing edge reduces rear lift with little drag.'
    ),
    wing: part(
      'Sport wing',
      1320,
      6,
      0.023,
      0,
      0.163,
      'The raised blade adds rear tire load. It also takes more power to push through the air.'
    ),
    gt: part(
      'GT wing',
      2395,
      9,
      0.056,
      0,
      0.357,
      'The high wing favors rear grip at speed. Pair it with a splitter for better front balance.'
    )
  },
  hood: {
    stock: base,
    vented: part(
      'Heat extractor',
      1080,
      -2,
      0.003,
      0.05,
      0,
      'Louvres let high-pressure air escape, reducing front lift. No engine power is added.'
    ),
    carbon: part(
      'Carbon panel',
      1620,
      -8,
      0,
      0,
      0,
      'The lighter panel reduces mass over the front axle. This is a replacement panel, separate from the vinyl wrap.'
    ),
    scoop: part(
      'Intake scoop',
      1240,
      3,
      0.017,
      0,
      0,
      'At speed, inlet pressure can recover a little engine output. The scoop also creates drag. Available on front-engine builds.'
    )
  }
}
export function limits(c, config = {}) {
  const tall = ['truck', 'suv'].includes(c.body)
  const low = c.mount !== 'front' || ['db11', 'viper', 'lfa'].includes(c.id)
  const maxRim = Math.max(...(fitments[c.id] || [19, 19]).slice(0, 2))
  const maxPlus = Math.max(0, Math.min(2, Math.floor((c.radius - 0.062) / 0.0127 - maxRim)))
  const min = tall ? -55 : low ? -30 : -40
  return { min: config.wide === 'rivet' ? Math.max(min, -30) : min, max: tall ? 65 : 20, maxPlus }
}
export function readFit(build = {}) {
  const defaults = { ...factoryFit, ride: build.parts?.includes?.('suspension') ? -25 : 0 }
  const f = build.fitment || {}
  for (const slot of Object.keys(equipment)) {
    if (typeof f[slot] === 'string' && Object.hasOwn(equipment[slot], f[slot])) defaults[slot] = f[slot]
  }
  if (Number.isInteger(f.inch) && f.inch >= 0 && f.inch <= 2) defaults.inch = f.inch
  if (Number.isInteger(f.ride) && Math.abs(f.ride) <= 65) defaults.ride = f.ride
  return defaults
}
export function setFit(build, slot, value) {
  const fit = readFit(build)
  fit[slot] = value
  if (slot === 'ride') updateSuspension(build, value)
  if (slot === 'rim' && value === 'stock') fit.inch = 0
  build.fitment = fit
}
export const fitID = (slot, key) => 'fit-' + slot + '-' + key
export const profilePrice = inch => (inch ? 880 + 280 * inch : 0)
export function hardware(f) {
  const list = []
  for (const [k, opts] of Object.entries(equipment)) {
    if (f[k] === 'stock') continue
    const item = opts[f[k]]
    list.push({ id: fitID(k, f[k]), price: item.price, name: item.name + (k === 'rim' ? ' · set of 4' : '') })
  }
  if (f.inch)
    list.push({
      id: fitID('inch', f.inch),
      name: 'Low-profile tire package · +' + f.inch + ' in',
      price: profilePrice(f.inch)
    })
  return list
}

export function configure(s, build, unit) {
  const alignment = readAlignment(build, s.issues)
  const f = readFit(build)
  const { min, max, maxPlus } = limits(s, f)
  const bad = message => s.issues.push(message)
  if (build.fitment != null) {
    if (
      typeof build.fitment !== 'object' ||
      Object.keys(build.fitment).some(k => !Object.hasOwn(factoryFit, k) || f[k] !== build.fitment[k])
    )
      bad('Unknown exterior option. Reset the fitment.')
  }
  if (f.inch > maxPlus) bad('That diameter leaves too little tire sidewall. Use a smaller rim.')
  if (f.inch && f.rim === 'stock') bad('Select an aftermarket rim before increasing diameter.')
  if (f.hood === 'scoop' && s.mount !== 'front')
    bad('The scoop needs a front-mounted engine. Choose a different hood.')
  if (f.ride < min || f.ride > max)
    bad('Wheel clearance requires a ride height between ' + min + ' and +' + max + ' mm.')
  if ((!!f.ride || customSprings(alignment)) !== !!s.upgrades.suspension)
    bad('Set ride height again to match the suspension kit.')
  if (f.ride % 5 !== 0) bad('Set ride height in 5 mm steps.')
  const trackOut = { stock: 0, smooth: 0.045, rivet: 0.075 }[f.wide]
  const mounted = Object.entries(equipment).map(([k, options]) => options[f[k]])
  const sum = k => mounted.reduce((n, p) => n + p[k], 0)
  const newMass = sum('kg') + f.inch * 4
  // Approximate changes to polar inertia as an equivalent translational mass.
  const rotating = equipment.rim[f.rim].kg * 0.58 + f.inch * 5 + trackOut * 60
  const height = f.ride / 1000
  const lower = -height
  const frontMass =
    equipment.hood[f.hood].kg +
    equipment.kit[f.kit].kg * 0.61 +
    (equipment.wide[f.wide].kg + equipment.rim[f.rim].kg + f.inch * 4) * 0.5
  const mass = s.mass + newMass
  const bias = newMass || frontMass ? (s.mass * s.bias + frontMass) / mass : s.bias
  const heightCG = s.heightCG + height
  // A simple tire-load-sensitivity correction for the wider stance. Grip is
  // shared by longitudinal and lateral forces in the existing friction ellipse.
  const grip = s.grip * (1 + trackOut * 0.58 + f.inch * 0.003)
  return {
    ...s,
    fitment: f,
    alignment,
    wear: build.newTires === true ? [0, 0, 0, 0] : wearFor(unit, build),
    trackOut,
    mass,
    bias,
    grip,
    heightCG,
    rideMM: f.ride,
    cdA: s.cdA + sum('drag') - lower * 0.24,
    aeroFront: sum('front'),
    aeroRear: sum('rear'),
    rotating,
    roughLoss: f.inch * 0.18 + (f.rim === 'rally' ? -0.22 : 0) + Math.max(0, lower - 0.025) * 8
  }
}
