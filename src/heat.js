import { strikeWall } from './impacts.js'
import { createVehicle, stepVehicle } from './physics.js'
import { createField } from './traffic.js'
import { specFor } from './catalog.js'
import { carById } from './economy.js'
import { position, progressDelta } from './events.js'

export const STEP = 1 / 120
// The same simulation drives the live race and repeatable headless tests.
export function createHeat(spec, plan, metric, manualStart = false) {
  const { drag, track, tier } = plan
  const player = { ...createVehicle(spec), damage: 0, impact: null }
  const dragCar = drag && plan.rivals ? createVehicle(specFor(carById(spec.id))) : null
  if (drag) player.x = -3
  if (dragCar) Object.assign(dragCar, { x: 3, kind: 'rival', index: 0, finished: null, progress: 0 })
  if (manualStart) player.gear = 0
  const field = drag ? null : createField(track, spec, plan)
  const cars = field?.cars || (dragCar ? [dragCar] : [])
  const rivals = field?.racers || cars
  const race = {
    player,
    cars,
    rivals,
    dragCar,
    elapsed: -3,
    penalty: 0,
    top: 0,
    launch: null,
    progress: 0,
    location: track.nearest(player.x, player.z),
    result: null,
    notice: '',
    contacts: 0,
    tick,
    recover
  }
  let ticks = -360,
    noticeUntil = 0
  function alert(text, seconds) {
    race.notice = text
    noticeUntil = race.elapsed + seconds
  }
  function recover(msg = 'Recovered') {
    if (race.elapsed < 0 || race.result) return
    // Reserve space for both the length and width of a vehicle. If all lanes
    // are occupied, move back along the course until there is a free one.
    let lane = -3
    if (!drag) {
      const length = track.length
      for (let i = 0; i <= cars.length; i++) {
        const d = ((race.progress % length) + length) % length
        lane = [0, -4, 4, -6, 6].find(
          offset =>
            !cars.some(
              c =>
                !c.hidden &&
                Math.abs(progressDelta(c.progress % length, d, length)) < 6.8 &&
                Math.abs(c.offset - offset) < 2.8
            )
        )
        if (lane !== undefined) break
        race.progress -= 14
      }
    }
    const pos = track.at(race.progress, lane ?? 0)
    Object.assign(player, createVehicle(spec), pos)
    race.penalty += 2
    race.location = track.nearest(player.x, player.z)
    alert(msg + ' · +2 s', 1.6)
  }
  function moveDrag(t) {
    if (!dragCar || dragCar.finished !== null || t < tier.reaction) return
    stepVehicle(dragCar, { throttle: 1, mode: 'auto' }, STEP)
    dragCar.progress = dragCar.z
    if (dragCar.z >= track.length) dragCar.finished = t
  }
  function finish() {
    const seconds = race.elapsed + race.penalty
    // Resolve the drag opponent's time for the results. For circuit penalties
    // let others cross during the penalty window with the player off the road.
    if (dragCar) {
      for (let t = race.elapsed + STEP; t < 60 && dragCar.finished === null; t += STEP) moveDrag(t)
    } else if (rivals.length && race.penalty) {
      // Keep the stationary proxy abreast of the finish on a road-normal far outside all lanes.
      const offCourse = { ...player, ...track.at(0, 500), speed: 0, lateral: 0 }
      for (
        let t = race.elapsed + STEP;
        t <= seconds + 1e-7 && rivals.some(r => r.finished === null);
        t += STEP
      ) {
        field.step(offCourse, track.length, t, STEP)
      }
    }
    const rank = position(rivals, race.progress, seconds)
    const won = rivals.length ? rank === 1 : seconds < plan.target
    race.result = { won, rank, seconds }
  }
  function tick(input) {
    if (race.result) return
    race.elapsed = ++ticks * STEP
    if (ticks <= 0) {
      if (input.mode === 'h') stepVehicle(player, { ...input, throttle: 0, brake: 0, handbrake: 0 }, STEP)
      return
    }
    if (race.elapsed >= noticeUntil) race.notice = ''
    moveDrag(race.elapsed)
    const lastImpact = player.impact
    const surface = Math.abs(race.location.offset) > track.width / 2 ? 0.53 : 1
    const damage = player.damage
    const controls = damage
      ? { ...input, throttle: Math.min(1, input.throttle || 0) * (1 - 0.48 * damage) }
      : input
    stepVehicle(player, controls, STEP, surface * (1 - 0.14 * damage), plan.adhesion)
    const loc = track.nearest(player.x, player.z)
    race.progress += drag
      ? loc.distance - race.location.distance
      : progressDelta(loc.distance, race.location.distance, track.length)
    race.location = loc
    if (drag && race.progress < -20) {
      race.progress = 0
      recover('Return to start')
    }
    if (drag && player.x > -0.95) recover('Lane violation')
    const beforeX = player.x,
      beforeZ = player.z
    field?.step(player, race.progress, race.elapsed, STEP)
    const moved = player.x !== beforeX || player.z !== beforeZ
    const corrected = moved ? track.nearest(player.x, player.z) : race.location
    const wall = strikeWall(player, track, corrected, race.elapsed)
    if (moved || wall) {
      const prev = race.location.distance
      race.location = wall ? track.nearest(player.x, player.z) : corrected
      race.progress += drag
        ? race.location.distance - prev
        : progressDelta(race.location.distance, prev, track.length)
    }
    const hit = player.impact
    if (hit !== lastImpact) {
      race.contacts++
      alert(
        hit.kind === 'barrier'
          ? 'Barrier impact'
          : hit.kind === 'civilian'
            ? 'Traffic contact'
            : 'Rival contact',
        0.95
      )
    }
    race.top = Math.max(race.top, player.speed)
    if (!race.launch && race.top >= (metric ? 100 / 3.6 : 60 / 2.23694)) race.launch = race.elapsed
    if (race.progress >= track.length) finish()
  }
  return race
}
