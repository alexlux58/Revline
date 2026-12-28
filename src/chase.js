const limit = (value, low, high) => Math.max(low, Math.min(value, high))
export const steadyCamera = state =>
  state.steadyCamera ?? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// The boom trails changes in heading. Aim back into the turn by a fraction
// of one second so an immediate countersteer doesn't whip the horizon around.
export function chaseMotion(initialYaw) {
  let heading = initialYaw,
    pace = 0,
    surge = 0,
    lean = 0,
    turn = 0,
    travel = 0,
    bounce = 0
  return (v, dt, steady = false) => {
    const follow = (a, b, rate) => a + (b - a) * -Math.expm1(-rate * dt)
    const speed = Math.abs(v.speed)
    const difference = v.yaw - heading
    const delta = Math.atan2(Math.sin(difference), Math.cos(difference))
    // Recovery can teleport the vehicle. Never swing through a building.
    heading = Math.abs(delta) > 0.84 || !speed ? v.yaw : heading + delta * -Math.expm1(-dt * 10)
    const target = limit(speed / 52, 0, 1)
    pace = follow(pace, target * (1.32 - 0.32 * target), 6)
    surge = follow(surge, limit(v.ax / 9.8, -1, 1), 6.8)
    lean = follow(lean, limit(v.ay / 9.8, -1, 1), 8)
    turn = follow(turn, limit(v.yawRate, -0.75, 0.75) * Math.min(1, speed / 12), 9)
    // Road travel drives the small amplitude vibration, so it stops at rest.
    travel += dt * speed
    const bump = v.bump ? Math.max(...v.bump) : 0
    bounce = follow(bounce, Math.min(0.054, bump * 0.0012), 15)
    const ripple = Math.sin(travel * 1.13) + 0.46 * Math.sin(travel * 1.86)
    const amount = steady ? 0 : 1
    return {
      heading,
      pace: steady ? 0.39 : pace,
      surge: surge * amount,
      lean: lean * amount,
      turn: turn * amount,
      lift: amount * (bounce + pace * pace * 0.008 * ripple)
    }
  }
}

// Vertical degrees. Keep the dashboard readable in the fixed cockpit, give
// the two external cameras the strongest acceleration and braking cues.
export function fieldOfView(motion, mode) {
  const { pace, surge } = motion
  if (mode === 3) return 68 + 4 * pace + surge
  if (mode === 1) return 67 + 12 * pace + 2 * surge
  return (mode === 2 ? 52 : 51) + 22 * pace + 4 * surge
}
