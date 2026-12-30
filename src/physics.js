import { bottle, deliver } from './nitrous.js'
import { stepTires, tireState } from './tireDynamics.js'

export const H_CLUTCH = 0.65

// SI units, positive yaw and steering to the right. Integrate at 120 Hz.
const G = 9.80665,
  IDLE = 800,
  WATTS_PER_HP = 745.7,
  RPM = 30 / Math.PI
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const mix = (a, b, t) => a + (b - a) * t
const ease = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))

// Smooth through published peak torque and power. This is not a measured dyno trace.
export function torqueAt(s, rpm) {
  const x = clamp(rpm, IDLE, s.redline)
  const hpRpm = s.peakPowerRpm
  // Engines rated across a range hold their peaks until the published end of each band.
  const torqueEnd = s.engine?.torqueEndRpm ?? s.peakTorqueRpm
  const powerEnd = s.engine?.powerEndRpm ?? hpRpm
  const nmAtPower = (s.hp * WATTS_PER_HP * RPM) / hpRpm
  const low = s.induction === 'turbo' ? 0.49 : s.induction === 'supercharged' ? 0.75 : 0.64
  const rise = clamp((x - IDLE) / Math.max(1, s.peakTorqueRpm - IDLE))
  const fall = clamp((x - torqueEnd) / Math.max(1, hpRpm - torqueEnd))
  const beyond = clamp((x - powerEnd) / Math.max(400, s.redline - powerEnd))
  const nm =
    x <= s.peakTorqueRpm ? s.torque * mix(low, 1, rise * (2 - rise)) : mix(s.torque, nmAtPower, fall * fall)
  return Math.min(nm, s.torque, (s.hp * WATTS_PER_HP * RPM) / x) * (1 - 0.09 * beyond ** 2)
}

const geometry = {
  coupe: [2.72, 0.5],
  sedan: [2.93, 0.55],
  sport: [2.57, 0.46],
  muscle: [2.91, 0.53],
  suv: [3.03, 0.7],
  truck: [3.69, 0.81]
}

export function createVehicle(spec) {
  const [base, height] = geometry[spec.body] || geometry.coupe
  return {
    spec,
    ...tireState(spec),
    bottle: bottle(spec),
    wheelbase: spec.wheelbase || base,
    heightCG: spec.heightCG || height,
    x: 0,
    z: 0,
    yaw: 0,
    yawRate: 0,
    speed: 0,
    lateral: 0,
    ax: 0,
    ay: 0,
    gear: 1,
    lastGate: null,
    clutch: 0,
    rpm: IDLE,
    steer: 0,
    throttle: 0,
    brake: 0,
    driveCut: 0,
    shiftLock: 0,
    reverseHold: 0,
    reverseBlocked: false,
    frontLoad: spec.bias,
    gripUsed: 0,
    traction: false,
    abs: false,
    stability: false,
    slipFront: 0,
    slipRear: 0,
    message: '',
    messageTime: 0
  }
}

function ratio(s, gear) {
  return (gear === -1 ? -Math.min(3.6, s.ratios[0]) : s.ratios[gear - 1] || 0) * s.finalDrive
}

function shift(v, gear, h, clutch) {
  if (gear === v.gear) return
  const s = v.spec
  const warn = text => {
    v.message = text
    v.messageTime = 0.8
  }
  if (!Number.isInteger(gear) || gear > s.ratios.length || gear < -1) return warn('Gear unavailable')
  if (h && gear && clutch < H_CLUTCH) return warn('Press clutch · Return to N · Reselect')
  if (v.speed * Math.sign(gear) < -1) return warn('Stop before changing direction')
  if ((Math.abs(v.speed * ratio(s, gear)) * RPM) / s.radius > s.redline)
    return warn('Downshift would over-rev')
  v.driveCut = !v.gear || gear === 0 ? 0 : h ? 0.06 : s.manual ? 0.22 : 0.1
  v.gear = gear
  v.shiftLock = 0.35
  v.message = ''
}

function gearbox(v, input, dt, gas, brake, clutch) {
  const s = v.spec
  const k = (Math.abs(v.speed) * RPM) / s.radius
  v.driveCut = Math.max(0, v.driveCut - dt)
  v.shiftLock = Math.max(0, v.shiftLock - dt)
  if (input.mode === 'h') {
    // A held lever requests one shift. After a rejection, pressing the clutch
    // late or losing speed must never engage the gear by itself.
    const gate = input.gear ?? 0
    if (gate !== v.lastGate) {
      v.lastGate = gate
      v.message = ''
      shift(v, gate, true, clutch)
    }
    return
  }
  v.lastGate = null
  v.messageTime -= dt
  if (v.messageTime <= 0) v.message = ''
  if (input.mode === 'sequential') {
    if (input.shift) shift(v, v.gear + Math.sign(input.shift))
  } else {
    // In automatic mode the brake becomes reverse only after holding at rest.
    if (v.gear === -1) {
      if (gas > 0.05 && v.speed > -0.4) shift(v, 1)
    } else {
      v.reverseHold =
        !v.reverseBlocked && brake > 0.3 && gas < 0.05 && Math.abs(v.speed) < 0.4 ? v.reverseHold + dt : 0
      if (v.reverseHold >= 0.4) {
        shift(v, -1)
        v.reverseHold = 0
      } else if (!v.gear || Math.abs(v.speed) < 1.5) {
        shift(v, 1)
      } else if (!v.shiftLock) {
        const rpm = k * ratio(s, v.gear)
        const up = s.redline * (0.47 + 0.515 * gas)
        const lower = k * ratio(s, v.gear - 1)
        if (v.gear < s.ratios.length && rpm > up && gas > 0.04) shift(v, v.gear + 1)
        else if (v.gear > 1 && lower < up * 0.87 && rpm < s.redline * (0.24 + 0.4 * gas)) shift(v, v.gear - 1)
      }
    }
  }
}

function engine(v, dt, gas, clutch, input) {
  const s = v.spec
  const drive = ratio(s, v.gear)
  const coupled = (Math.abs(v.speed * drive) * RPM) / s.radius
  const launch = IDLE + gas * (v.gear === 1 || v.gear === -1 ? 0.31 : 0.09) * s.redline
  const target = mix(Math.max(launch, coupled), IDLE + gas * (s.redline - IDLE), drive ? clutch : 1)
  v.rpm = ease(v.rpm, Math.min(target, s.redline), drive && !clutch ? 32 : 8, dt)
  const addedNm = deliver(v, input, dt, gas, clutch)
  if (v.driveCut || !drive) return 0
  const limiter = clamp((s.redline - coupled) / 70)
  const driveNm = limiter * (gas * torqueAt(s, v.rpm) + addedNm)
  const resistance =
    (0.025 + (0.095 * coupled) / s.redline) *
    s.torque *
    (1 - gas) *
    clamp((coupled - IDLE) / 800) *
    Math.sign(v.speed * drive)
  const efficiency = s.drive === 'AWD' ? 0.84 : 0.89
  return ((driveNm - resistance) * drive * efficiency * (1 - clutch)) / s.radius
}

// Two contact patches, one per axle. Allocate limited friction to steering
// and propulsion together. Braking gets more authority than acceleration.
function tire(v, slip, fx, capacity, stiffness, brakeReserve, lock, longitudinal = 1) {
  const lateral = Math.tanh(stiffness * slip) * (1 - 0.95 * lock)
  const keep = brakeReserve || 0.995
  const maxX = longitudinal * capacity * Math.sqrt(1 - (keep * lateral) ** 2)
  if (Math.abs(fx) > maxX) {
    if (brakeReserve) v.abs = true
    else v.traction = true
  }
  const x = clamp(fx, -maxX, maxX)
  const maxY = Math.sqrt(Math.max(0, capacity * capacity - (x / longitudinal) ** 2))
  const y = clamp(lateral * capacity, -maxY, maxY)
  v.gripUsed = Math.max(v.gripUsed, Math.hypot(x / longitudinal, y) / capacity)
  return [x, y]
}

// Digital steering needs a quick initial response for a tap and a tighter
// arc for a sustained turn. Taper both at speed. Fast unwinding also means
// a change of direction needn't wait for the previous input to decay.
function steering(v, input, dt, speed) {
  const command = clamp(input.steer || 0, -1, 1)
  if (input.wheel) return ease(v.steer, command * 0.535, 48, dt)
  const keys = input.digitalSteer
  const limit = 0.035 + 0.5 / (1 + (speed / (keys ? 10.6 : 8.8)) ** 2)
  const angle = command * limit
  if (!keys) return ease(v.steer, angle, angle ? 6.5 : 14, dt)
  const turnIn = 13 - 4 * clamp((speed - 23) / 22)
  return ease(v.steer, angle, angle * v.steer < 0 ? 23 : angle ? turnIn : 21, dt)
}

export function stepVehicle(v, input, dt, surface = 1, adhesion = 1, bumpMM = 0) {
  const s = v.spec,
    u = v.speed,
    w = v.lateral
  const speed = Math.abs(u),
    roughness = clamp(1 - surface)
  const mu = s.grip * Math.max(0.05, surface) * adhesion * (1 - roughness * (s.roughLoss || 0))
  let gas = clamp(input.throttle || 0),
    brake = clamp(input.brake || 0)
  // H-pattern is a manual practice mode even on a stock automatic or DCT.
  const clutch = input.mode === 'h' ? clamp(input.clutch || 0) : 0
  v.clutch = clutch
  const lock = clamp(Number(input.handbrake || 0))
  // Digital service braking cuts power, even with W still down. A press
  // begun in motion must be released before it can request reverse.
  v.reverseBlocked = !!(
    input.digitalBrake &&
    brake &&
    (v.reverseBlocked || gas > 0.05 || (v.gear >= 0 && speed > 0.05))
  )
  if (v.reverseBlocked) gas = 0
  gearbox(v, input, dt, gas, brake, clutch)
  if (!v.reverseBlocked && v.gear < 0 && input.mode !== 'h' && input.mode !== 'sequential')
    [gas, brake] = [brake, gas]
  v.throttle = gas
  v.brake = brake
  // A forward scoop trades drag for a small dynamic-pressure recovery at speed.
  const ram =
    s.fitment?.hood === 'scoop' && gas > 0.5 && u > 0
      ? Math.min(0.021, (0.5 * 1.225 * u * u * 0.46) / 101325)
      : 0
  const force = engine(v, dt, gas, clutch, input) * (1 + ram)

  v.steer = steering(v, input, dt, speed)
  const cs = Math.cos(v.steer),
    sn = Math.sin(v.steer)
  const a = v.wheelbase * (1 - s.bias),
    b = v.wheelbase * s.bias
  const frontVelocity = w + a * v.yawRate
  // Rotate into the steered tire's coordinate frame. The speed floor
  // regularizes slip at walking pace and gives zero tire force at rest.
  v.slipFront = Math.atan2(u * sn - frontVelocity * cs, Math.max(2.4, Math.abs(u * cs + frontVelocity * sn)))
  v.slipRear = Math.atan2(b * v.yawRate - w, Math.max(2.4, speed))
  const weight = s.mass * G
  const front = clamp(s.bias - (v.heightCG * v.ax) / (G * v.wheelbase), 0.15, 0.85)
  const dynamic = 0.5 * 1.225 * speed * speed
  const normalFront = weight * front + dynamic * (s.aeroFront || 0)
  const normalRear = weight * (1 - front) + dynamic * (s.aeroRear || 0)
  v.frontLoad = normalFront / (normalFront + normalRear)
  const split = s.drive === 'AWD' ? front : s.drive === 'FWD' ? 1 : 0
  const bias = s.brakeBias || s.tune?.bias || clamp(s.bias + 0.155, 0.55, 0.72)
  const sign = Math.sign(u || force)
  const brakes =
    sign * Math.min(brake * weight * 1.11 * (s.brake || 1), (s.mass * speed) / dt + Math.abs(force))
  const driveFront = force * split - bias * brakes
  const driveRear = force * (1 - split) - (1 - bias) * brakes - sign * lock * weight
  const scrub = stepTires(v, dt, bumpMM, roughness, lock)
  const [frontTire, rearTire] = v.tireAxles
  const frontCapacity = mu * normalFront * frontTire.grip
  const rearCapacity = mu * normalRear * rearTire.grip
  v.traction = v.abs = false
  v.gripUsed = 0
  // Keys can't feather a brake pedal. Trade a little braking for cornering
  // only under lateral load, still within the same tire friction ellipse.
  const brakeReserve =
    brake > 0.01 ? (input.digitalBrake && input.digitalSteer && !input.wheel ? 0.81 : 0.76) : 0
  let [xf, yf] = tire(v, v.slipFront, driveFront, frontCapacity, 12.3 * frontTire.response, brakeReserve, 0)
  // Empirical longitudinal axis of the rear-drive traction ellipse.
  const driveGrip =
    s.drive === 'RWD' && driveRear > 0 && !lock && !brake ? 1 + 0.11 * clamp((s.grip - 0.9) / 0.16) : 1
  const [xr, yr] = tire(
    v,
    v.slipRear,
    driveRear,
    rearCapacity,
    15.1 * rearTire.response,
    brakeReserve,
    lock,
    driveGrip
  )
  // Stability aid: as the rear starts to slide, trade a share of front
  // cornering force for braking to reduce the yaw moment. Handbrake opts out.
  const sustainableYawRate = yr / (s.mass * (1 - s.bias) * Math.max(u, 3))
  const excess = Math.sign(yr) * (v.yawRate - sustainableYawRate)
  const intervention =
    u > 3 && yf * yr > 0
      ? clamp((Math.abs(v.slipRear) + excess * 0.26 - 0.075) * 10, 0, 0.75) * (1 - lock)
      : 0
  v.stability = intervention > 0.01
  if (intervention) {
    const capacity = frontCapacity
    xf = Math.max(-capacity, xf - Math.abs(yf) * intervention * 0.4)
    const limit = Math.sqrt(capacity ** 2 - xf ** 2)
    yf = clamp(yf * (1 - intervention), -limit, limit)
  }
  const fy = yf * cs + xf * sn
  const drag = 0.5 * 1.225 * s.cdA * u * Math.hypot(u, w)
  const rolling = sign * weight * Math.min(0.013 + roughness * 0.23 + scrub, mu * 0.21)
  let ax = (xf * cs - yf * sn + xr - drag - rolling) / (s.mass * 1.035 + (s.rotating || 0))
  // Static friction at rest. Applying brakes alone cannot propel the vehicle.
  if (u * (u + ax * dt) <= 0 && ax * force <= 0) ax = -u / dt
  const ay = (fy + yr) / s.mass
  v.ax = ease(v.ax, ax, 14, dt)
  v.ay = ay
  const inertia = 0.225 * s.mass * v.wheelbase ** 2
  v.yawRate += ((a * fy - b * yr) / inertia) * dt
  const dYaw = v.yawRate * dt
  // Rotate inertial velocity back into the new body frame without adding energy.
  const forward = u + ax * dt,
    lateral = w + ay * dt
  v.speed = forward * Math.cos(dYaw) + lateral * Math.sin(dYaw)
  v.lateral = lateral * Math.cos(dYaw) - forward * Math.sin(dYaw)
  v.yaw += dYaw
  v.x += (v.speed * Math.sin(v.yaw) + v.lateral * Math.cos(v.yaw)) * dt
  v.z += (v.speed * Math.cos(v.yaw) - v.lateral * Math.sin(v.yaw)) * dt
  return v
}
