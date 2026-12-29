import { sameAlignment, alignmentItems, recordWear, tireService, wearFor } from './alignment.js'
import { hardware, readFit } from './fitment.js'
import { instrumentGear } from './instruments.js'
import { cars, parts, specFor } from './catalog.js'
export const carById = id => cars.find(c => c.id === id)
export const gear = [
  {
    id: 'crane',
    name: 'Engine hoist',
    price: 380,
    icon: 'Hammer',
    info: 'Required for engine and transmission swaps, including an empty shell.'
  },
  {
    id: 'jack',
    name: 'Jack & stand set',
    price: 275,
    icon: 'CarFront',
    info: 'Required to fit wheels, brakes, axles, exhaust or suspension.'
  },
  {
    id: 'laptop',
    name: 'Workshop laptop',
    price: 749,
    icon: 'Laptop',
    info: 'Runs the custom tuning suite. You can also buy ready-made tunes without a computer.'
  },
  {
    id: 'suite',
    name: 'Tuning suite + interface',
    price: 500,
    icon: 'Cpu',
    info: 'Unlocks custom calibration and chassis setup with the workshop laptop.'
  },
  ...instrumentGear
]
export const zeroTune = () => ({ power: 0, finalDrive: 0, bias: 0, mode: 'stock' })
export const standard = c => ({
  engine: c.engines[0].id,
  gearbox: c.gearboxes[0].id,
  parts: [],
  tune: zeroTune()
})
export const factoryCar = c => ({
  id: c.id,
  build: standard(c),
  paid: [c.engines[0].id, c.gearboxes[0].id],
  best: {}
})
export const initial = () => ({
  balance: 38500,
  selected: 0,
  fleet: ['gtr', 'm3', 'supra', 'sxt'].map(id => factoryCar(carById(id))),
  tools: [],
  name: 'My garage',
  light: 'studio',
  audio: true,
  metric: false,
  starts: 0,
  wins: 0,
  earned: 0
})
export const chassisPrice = c => Math.round((c.price * 0.27) / 50) * 50
export const foundation = [
  [
    'rolling',
    'Suspension & steering',
    1875,
    'Springs and dampers control wheel travel. The steering rack turns both front wheels.'
  ],
  [
    'stopping',
    'Brake system',
    1120,
    'Calipers squeeze the rotors to slow the wheels. The tire contact patches supply the stopping force.'
  ],
  [
    'running',
    'Wheels & tires',
    1580,
    'A matched set keeps rolling diameters consistent. Compound and temperature determine grip.'
  ],
  [
    'axles',
    'Differential & axles',
    1880,
    'The differential lets the outside wheel turn faster in a bend. Axles deliver torque to the hubs.'
  ],
  [
    'plumbing',
    'Cooling & fuel systems',
    1450,
    'Fuel supply must keep up with airflow. The radiator rejects heat carried away by coolant.'
  ],
  [
    'wiring',
    'Harness, ECU & exhaust',
    2110,
    'The engine control unit reads sensors to control fuel and ignition. The exhaust carries gases away.'
  ]
].map(([id, name, price, description]) => ({ id, name, price, description }))
export function emptyShell(c) {
  return {
    id: c.id,
    build: { engine: null, gearbox: null, parts: [], tune: zeroTune(), base: [] },
    paid: [],
    best: {}
  }
}
export function invoice(state, unit, b) {
  const c = carById(unit.id)
  const spec = specFor(c, b, unit)
  const issues = [...spec.issues],
    remedies = [...spec.remedies]
  const items = [],
    tools = []
  const add = p => {
    if (p && !unit.paid.includes(p.id)) items.push(p)
  }
  const tool = id => {
    if (!state.tools.includes(id)) tools.push(gear.find(g => g.id === id))
  }
  const old = readFit(unit.build),
    next = spec.fitment
  hardware(next).forEach(add)
  alignmentItems(spec.alignment).forEach(add)
  if (b.newTires === true && wearFor(unit, b).some(w => w > 0)) items.push(tireService(b))
  function need(reason, actions) {
    issues.push(reason)
    remedies.push({ reason, actions })
  }
  if (!b.engine)
    need(
      'Choose an engine.',
      c.engines.filter(e => !e.blocked).map(e => ({ kind: 'engine', id: e.id }))
    )
  if (!b.gearbox && !spec.remedies.some(r => r.actions.some(a => a.kind === 'gearbox')))
    need(
      'Choose a transmission.',
      c.gearboxes
        .filter(g => !b.engine || !spec.engine.matches || spec.engine.matches === g.id)
        .map(g => ({ kind: 'gearbox', id: g.id }))
    )
  if (unit.build.base) {
    if (!foundation.every(p => b.base?.includes(p.id)))
      need('Fit all six chassis systems.', [{ kind: 'base' }])
    foundation.filter(p => b.base?.includes(p.id)).forEach(add)
  }
  if (b.engine !== unit.build.engine || b.gearbox !== unit.build.gearbox) tool('crane')
  if (
    b.base ||
    b.newTires === true ||
    !sameAlignment(unit.build, b) ||
    ['rim', 'inch', 'wide', 'ride'].some(k => next[k] !== old[k]) ||
    ['tires', 'brakes', 'suspension', 'exhaust', 'driveline'].some(slot =>
      parts.some(p => p.slot === slot && b.parts.includes(p.id) !== unit.build.parts.includes(p.id))
    )
  )
    tool('jack')
  if (b.engine) {
    if (b.engine === 'whipple') add(c.engines[0])
    add(spec.engine)
  }
  if (b.gearbox) add(spec.gearbox)
  parts.filter(p => b.parts.includes(p.id)).forEach(add)
  if (b.tune.mode === 'pro') add({ id: 'pro', name: 'Street tune', price: 850 })
  if (b.tune.mode === 'track') add({ id: 'trackmap', name: 'Track tune', price: 1350 })
  if (b.tune.mode === 'custom') {
    tool('laptop')
    tool('suite')
    if (b.tune.bias) add({ id: 'balance', name: 'Brake balance controller', price: 360 })
    if (b.tune.finalDrive) add({ id: 'diff', name: 'Alternative final drive set', price: 1290 })
  }
  const total = [...items, ...tools].reduce((sum, p) => sum + p.price, 0)
  return { issues, remedies, items, tools, total, spec }
}
export function commit(state, unit, draft) {
  const bill = invoice(state, unit, draft)
  if (bill.issues.length || bill.total > state.balance) return false
  state.balance -= bill.total
  unit.paid.push(...bill.items.filter(p => !p.service).map(p => p.id))
  state.tools.push(...bill.tools.map(p => p.id))
  if (
    !sameAlignment(unit.build, draft) ||
    JSON.stringify(readFit(unit.build)) !== JSON.stringify(readFit(draft))
  ) {
    if (unit.draftPreview) unit.preview = unit.draftPreview
    else delete unit.preview
  }
  delete unit.draftPreview
  unit.build = structuredClone(draft)
  if (draft.newTires === true) recordWear(unit, [0, 0, 0, 0])
  delete unit.build.newTires
  delete unit.build.base
  delete unit.draft
  return true
}
export function purchase(state, c, shell) {
  const price = shell ? chassisPrice(c) : c.price
  if (state.balance < price) return false
  state.fleet.push(shell ? emptyShell(c) : factoryCar(c))
  state.selected = state.fleet.length - 1
  state.balance -= price
  return true
}
export function reward(state, unit, type, seconds, won, prizes) {
  const record = !unit.best[type] || seconds < unit.best[type]
  const value = prizes
    ? won
      ? prizes.win
      : prizes.finish
    : type === 'drag'
      ? won
        ? 3300
        : 1450
      : won
        ? 12000
        : 7500
  state.starts++
  if (won) state.wins++
  if (record) unit.best[type] = seconds
  state.balance += value
  state.earned += value
  return { record, value }
}
