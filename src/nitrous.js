// Closed-course game model. Values describe simulation balance, not real tuning.
export const capacity = 10 // lb of usable charge
export const nitrousKits = [
  {
    id: 'nos50',
    slot: 'nitrous',
    name: 'NOS · 50 hp wet kit',
    price: 1099,
    kg: 13,
    shot: 50,
    description:
      'A 10 lb bottle, progressive controller and matched fuel delivery. Adds up to 50 hp on demand. Requires cooling.'
  },
  {
    id: 'nos100',
    slot: 'nitrous',
    name: 'NOS · 100 hp wet kit',
    price: 1499,
    kg: 15,
    shot: 100,
    description:
      'Higher flow for supported engines with six or more cylinders. Includes fuel control and a 10 lb bottle. Requires cooling and a reinforced driveline.'
  }
]
export function injectionSpec(kit, unit) {
  if (!kit) return null
  return { shot: kit.shot, lb: unit?.nitrousLb ?? capacity, low: kit.shot === 50 ? 3200 : 3600 }
}
export function bottle(spec) {
  if (!spec.nitrous) return null
  return { lb: spec.nitrous.lb, flow: 0, power: 0, pressure: 1, burst: 0, status: 'Ready' }
}
export function deliver(v, input, dt, gas, clutch) {
  const b = v.bottle
  if (!b) return 0
  const { low, shot } = v.spec.nitrous
  const held = input.nitrous > 0.5
  // Bottle cooling during discharge, slow thermal recovery at rest.
  b.pressure = Math.min(1, b.pressure + (dt * (1 - b.pressure)) / 22)
  if (!held) b.burst = 0
  if (b.pressure < 0.7) b.cold = true
  if (b.pressure > 0.78) b.cold = false
  let lock =
    b.lb <= 0
      ? 'Empty'
      : (v.damage || 0) > 0.25
        ? 'Damage lock'
        : !held
          ? 'Ready'
          : input.brake > 0.01 || input.handbrake > 0.05
            ? 'Braking'
            : v.gear < 2
              ? '2nd gear +'
              : v.driveCut || clutch > 0.02
                ? 'Shifting'
                : gas < 0.95
                  ? 'Full throttle'
                  : v.rpm < low
                    ? 'Low RPM'
                    : v.rpm > v.spec.redline - 300
                      ? 'High RPM'
                      : b.burst >= 12
                        ? 'Release X'
                        : b.cold
                          ? 'Warming'
                          : ''
  if (lock) {
    b.flow = 0
    b.power = 0
    b.status = lock
    return 0
  }
  b.burst += dt
  b.flow = Math.min(1, b.flow + dt / 0.55)
  // Approx. 80 s total at a nominal 125 hp from 10 lb. Fade at the tail of the charge.
  const desired = shot * b.flow * Math.sqrt(b.pressure) * Math.min(1, 0.35 + 0.65 * b.lb)
  const used = Math.min(b.lb, (desired * dt) / 1000)
  b.lb -= used
  b.power = (used * 1000) / dt
  b.pressure = Math.max(0.64, b.pressure - used * 0.14)
  b.status = 'Spraying'
  return (b.power * 7121) / v.rpm
}
export const refillPrice = unit => Math.ceil((capacity - (unit.nitrousLb ?? capacity)) * 9)
export function refill(state, unit) {
  const price = refillPrice(unit)
  if (!price || price > state.balance || !nitrousKits.some(p => unit.build.parts.includes(p.id))) return false
  state.balance -= price
  unit.nitrousLb = capacity
  return true
}
