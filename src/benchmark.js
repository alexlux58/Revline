import { createVehicle, stepVehicle } from './physics.js'
import { carName, speed } from './ui.js'
import { specFor } from './catalog.js'
import { carById, invoice } from './economy.js'

// Repeatable automated runs use exactly the same time step, contact model and shift
// controller as a race. Eliminate rollout, reaction time and steering corrections.
export function straightRun(spec, distance, metric = false) {
  const v = createVehicle(spec),
    step = 1 / 120,
    target = metric ? 100 / 3.6 : 60 / 2.23694
  const traces = [[0, 0]]
  let launch,
    grip = 0,
    shifts = 0,
    n = 0
  for (; v.z < distance && n < 120 * 60; ) {
    n++
    const gear = v.gear
    stepVehicle(v, { mode: 'auto', throttle: 1, nitrous: !!spec.nitrous }, step)
    if (gear !== v.gear) shifts++
    if (!launch && v.traction) grip += step
    if (!launch && v.speed >= target) launch = n * step
    if (n % 10 === 0) traces.push([n * step, v.speed])
  }
  traces.push([n * step, v.speed])
  return { launch, elapsed: n * step, terminal: v.speed, grip, shifts, traces }
}
export function benchmark(spec, metric = false) {
  const { elapsed, ...run } = straightRun(spec, 402.336, metric)
  const target = metric ? 100 / 3.6 : 60 / 2.23694
  const stop = createVehicle(spec)
  stop.speed = target
  stop.gear = 3
  for (let i = 0; stop.speed > 0.05 && i < 2400; i++) stepVehicle(stop, { mode: 'auto', brake: 1 }, 1 / 120)
  return { ...run, quarter: elapsed, stop: stop.z }
}
export function compare(state, unit, d) {
  const s = invoice(state, unit, d).spec
  const stock = specFor(carById(unit.id), unit.build.base ? {} : unit.build, unit)
  const metric = state.metric,
    name = unit.build.base ? 'Factory' : 'Installed'
  const a = benchmark(stock, metric),
    b = benchmark(s, metric)
  const vmax = Math.max(a.terminal, b.terminal),
    tmax = Math.max(a.quarter, b.quarter)
  const trace = (data, color) =>
    `<polyline stroke="${color}" stroke-width="2.6" stroke-linecap="round" fill="none" points="${data.traces.map(([x, y]) => (396 * x) / tmax + 2 + ',' + (120 - (115 * y) / vmax)).join(' ')}"/>`
  const target = metric ? '100 km/h' : '60 mph',
    factor = metric ? 1 : 3.28084
  const rows = [
    ['0–' + target, 'launch', t => t.toFixed(2) + ' s'],
    ['¼ mile', 'quarter', t => t.toFixed(2) + ' s'],
    ['Finish speed', 'terminal', t => speed(t, metric) + (metric ? ' km/h' : ' mph')],
    ['Shifts', 'shifts', t => t],
    ['Time at grip limit', 'grip', t => t.toFixed(2) + ' s'],
    [target + ' to rest', 'stop', t => (t * factor).toFixed(1) + (metric ? ' m' : ' ft')]
  ]
  const lesson =
    b.shifts !== a.shifts
      ? 'Gearing changed how often you shift. Each shift briefly interrupts power. Check whether the shorter gears save enough time to cover the interruption.'
      : b.grip > 0.3
        ? 'The tires hit their grip limit during the launch. More engine torque alone can’t get through the contact patches at that point. Compare a different tire compound.'
        : 'This launch spends little time at the grip limit. Test a shorter final drive to increase force at the wheels, then watch the shift count.'
  return `<div class="line"><h3>${carName(s)}</h3><small>Dry asphalt · Automatic shifts</small></div>
 <p>Full throttle from rest${s.nitrous || stock.nitrous ? ' with NOS requested where fitted, using current bottle levels' : ''}, then a separate stop from ${target}. This free test leaves the car and your balance unchanged.</p>
 <div class="comparison"><div class="line"><small>Speed over time</small><small>${name} &nbsp; / &nbsp; <b>Preview</b></small></div>
 <svg viewBox="0 0 400 124" aria-label="Simulated speed from launch to the quarter mile"><path d="M0 5H400 M0 43H400 M0 81H400 M0 120H400" stroke="#ffffff1f"/>${trace(a, '#d1d6df')}${trace(b, '#ff5828')}</svg>
 <div class="line"><small>0 s</small><small>${tmax.toFixed(2)} s</small></div></div>
 <table class="compare"><thead><tr><th>Test</th><th>${name}</th><th>Preview</th></tr></thead><tbody>
 ${rows.map(([label, k, f]) => `<tr><td>${label}</td><td>${f(a[k])}</td><td>${f(b[k])}</td></tr>`).join('')}</tbody></table>
 <p>${lesson}</p>`
}
