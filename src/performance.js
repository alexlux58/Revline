import { createVehicle } from './physics.js'
import { stepTires } from './tireDynamics.js'
import { benchmark } from './benchmark.js'

// Bars indicate differences from the installed baseline. Each row has its
// own range in physical units. Color follows benefit, signs follow quantity.
export function predictions(spec, metric = false) {
  const test = benchmark(spec, metric)
  const car = createVehicle(spec)
  stepTires(car, 0, 0, 0, 0)
  const [front, rear] = car.tireAxles
  const velocity = metric ? 100 / 3.6 : 60 / 2.23694
  const pressure = 0.5 * 1.225 * velocity ** 2
  const force = metric ? 1 : 1 / 4.44822
  return {
    launch: test.launch || 0,
    quarter: test.quarter,
    braking: test.stop * (metric ? 1 : 3.28084),
    mass: spec.mass * (metric ? 1 : 2.204623),
    drag: pressure * spec.cdA * force,
    downforce: pressure * (spec.aeroFront + spec.aeroRear) * force,
    grip: spec.grip * (front.grip * spec.bias + rear.grip * (1 - spec.bias)),
    center: spec.heightCG * 1000,
    hp: spec.hp,
    torque: spec.torque * (metric ? 1 : 0.737562)
  }
}
export function measures(metric, mode = 'fit') {
  const target = metric ? '100 km/h' : '60 mph',
    force = metric ? 'N' : 'lbf'
  const launch = ['launch', '0–' + target, 's', 2, -1, 0.35]
  const braking = ['braking', 'Stopping distance', metric ? 'm' : 'ft', 2, -1, metric ? 4 : 12]
  const mass = ['mass', 'Mass', metric ? 'kg' : 'lb', 0, -1, metric ? 55 : 120]
  const grip = ['grip', 'Tire grip', 'μ', 3, 1, 0.105]
  const quarter = ['quarter', '¼ mile', 's', 2, -1, 0.46]
  const aero = [
    ['drag', 'Air resistance', force, 1, -1, metric ? 45 : 10],
    ['downforce', 'Added downforce', force, 1, 1, metric ? 270 : 60]
  ]
  if (mode === 'alignment')
    return [
      ['frontGrip', 'Front grip', '%', 1, 1, 9],
      ['rearGrip', 'Rear grip', '%', 1, 1, 9],
      ['frontWear', 'Front wear', '×', 2, -1, 1],
      ['rearWear', 'Rear wear', '×', 2, -1, 1]
    ]
  if (mode === 'more') return [quarter, ['center', 'CG height', 'mm', 0, -1, 58], ...aero]
  if (mode === 'bench')
    return [
      ['hp', 'Power', 'hp', 0, 1, 85],
      ['torque', 'Torque', metric ? 'N·m' : 'lb-ft', 0, 1, 80],
      mass,
      grip,
      launch,
      braking
    ]
  return [launch, braking, quarter, grip, mass, ['center', 'CG height', 'mm', 0, -1, 58], ...aero]
}
export function meterRows(original, current, metric, mode) {
  return measures(metric, mode)
    .map(([key, label, unit, digits, direction, range]) => {
      const from = +original[key].toFixed(digits),
        to = +current[key].toFixed(digits)
      const delta = +(to - from).toFixed(digits)
      const change = Math.sign(delta) * direction
      const benefit = change > 0 ? 'gain' : change < 0 ? 'loss' : 'same'
      const signed = delta ? (delta > 0 ? '+' : '−') + Math.abs(delta).toFixed(digits) : '—'
      const represents = change > 0 ? 'improved' : change < 0 ? 'trade-off' : 'unchanged'
      const extent = delta ? Math.min(50, Math.max(2.5, (Math.abs(delta) / range) * 50)) : 0
      const a = from.toFixed(digits),
        b = to.toFixed(digits)
      return `<div class="stat-meter ${benefit}" data-stat="${key}" aria-label="${label}, ${a} to ${b} ${unit}, ${represents}" title="${label} · ${a} → ${b} ${unit} · ${represents}">
    <div><span>${label}</span><b>${signed}${delta ? ' <span class="delta-unit">' + unit + '</span>' : ''}</b></div>
    <div class="stat-reading"><span>${a} → </span><strong>${b} ${unit}</strong></div>
    <div class="stat-scale"><i style="width:${extent.toFixed(2)}%"></i></div>
   </div>`
    })
    .join('')
}
export function legend(baseline = 'Installed') {
  return `<div class="delta-key"><span>${baseline} → Preview</span><span class="gain">Better</span><span class="loss">Trade-off</span></div>`
}
