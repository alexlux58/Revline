// Optional teaching instruments. All six can be tried on the same demo car.
// Owning one lets it use any installed car or complete workshop draft.
import { torqueAt } from './physics.js'
const num = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
const pressureLoad = s => (s.mass * s.bias * 9.80665) / 2
const atHub = (s, x) => ((torqueAt(s, x) * x * Math.PI) / (30 * 745.7)) * (s.drive === 'AWD' ? 0.84 : 0.89)
const instruments = [
  {
    id: 'manometer',
    name: 'Tire pressure gauge',
    price: 100,
    icon: 'CircleGauge',
    tab: 'Pressure',
    info: 'Estimate the footprint of one loaded front tire.',
    lesson:
      'The gauge reads pressure above the surrounding air. Try increasing pressure at the same wheel load. What happens to the area supporting that load?',
    range: () => ['Gauge pressure', 'psi', 20, 50, 32, 1],
    read(s, x) {
      const load = pressureLoad(s)
      return [
        'Ideal contact area',
        num((load * 1e4) / (x * 6894.757)) + ' cm²',
        num(load) +
          ' N per front wheel ÷ ' +
          num(x * 6.894757) +
          ' kPa. The estimate ignores sidewall stiffness. These example pressures are for simulation only.',
        x / 60
      ]
    }
  },
  {
    id: 'torqueKey',
    name: 'Click torque wrench',
    price: 125,
    icon: 'Wrench',
    tab: 'Torque',
    info: 'Find the force that triggers a click on a practice fixture.',
    lesson:
      'A force acting at a right angle to a handle creates torque. Find the smallest force that trips the mechanism on a 0.4 m lever with a fictional 100 N·m target.',
    range: () => ['Hand force', 'N', 0, 360, 180, 5],
    read(s, x) {
      return [
        x >= 250 ? 'Click point reached' : 'Applied torque',
        num(0.4 * x) + ' N·m',
        x >= 250
          ? 'The simulated wrench clicks at 250 N. A click signals the set point. It does not limit torque if the force keeps rising.'
          : 'Force × 0.4 m. The arrow shows the applied force. This bench target is unrelated to the fasteners on any specific car.',
        x / 360
      ]
    }
  },
  {
    id: 'pyrometer',
    name: 'Infrared thermometer',
    price: 153,
    icon: 'Thermometer',
    tab: 'Brake heat',
    info: 'Explore heat generated in a single simulated stop.',
    lesson:
      'A brake rotor stores some of the kinetic energy lost during a stop. Double the initial speed and compare the temperature rise on the same front rotor.',
    range: () => ['Initial road speed', 'km/h', 0, 240, 100, 5],
    read(s, x) {
      const kj = (0.5 * s.mass * (x / 3.6) ** 2) / 1000
      const rise = (kj * s.brakeBias * 0.5) / (8 * 0.46)
      return [
        'Front rotor estimate',
        num(20 + rise, 1) + ' °C',
        num(kj) +
          ' kJ total · ' +
          num(100 * s.brakeBias) +
          '% front braking. Two example 8 kg front rotors share that heat. Starting at 20 °C, each gains ' +
          num(rise, 1) +
          ' °C. Cooling and road losses are ignored.',
        rise / 350
      ]
    }
  },
  {
    id: 'scanner',
    name: 'OBD-II scan tablet',
    price: 899,
    icon: 'Activity',
    tab: 'Scan data',
    info: 'Compare engine speed and road speed in different gears.',
    lesson:
      'On-board diagnostics (OBD-II) can report engine and road speed. Select two gears at the same rpm. Which one produces the higher road speed?',
    range: s => ['Engine speed', 'rpm', 800, s.redline, Math.min(3000, s.redline), 50],
    read(s, x, g = 1) {
      const reduction = s.ratios[g - 1] * s.finalDrive,
        wheel = x / reduction
      const speed = (wheel * 2 * Math.PI * s.radius * 60) / 1000
      return [
        'Ideal road speed',
        num(speed, 1) + ' km/h',
        num(speed / 1.609344, 1) +
          ' mph · Gear ' +
          g +
          ' × final drive gives ' +
          num(reduction, 2) +
          ' total reduction. Wheels turn ' +
          num(wheel) +
          ' rpm without slip. Power and drag can limit actual speed.',
        x / s.redline
      ]
    }
  },
  {
    id: 'scales',
    name: 'Four-corner scales',
    price: 1734,
    icon: 'Weight',
    tab: 'Scales',
    info: 'Shift ballast along the wheelbase and see each axle load.',
    lesson:
      'The four pads measure how the load is shared at rest. Move a 60 kg test mass from the front axle to the rear axle. The orange marker shows its position.',
    range: () => ['Distance from front axle', '%', 0, 100, 50, 1],
    read(s, x) {
      const f = s.mass * s.bias + 60 * (1 - x / 100),
        r = s.mass + 60 - f
      return [
        'Front weight share',
        num((100 * f) / (s.mass + 60), 1) + '%',
        num(f / 2, 1) +
          ' kg per front wheel · ' +
          num(r / 2, 1) +
          ' kg per rear. At ' +
          num((x * s.wheelbase) / 100, 2) +
          ' m from the front axle, the added mass brings the total to ' +
          num(s.mass + 60) +
          ' kg. Assumes equal left and right loads.',
        f / (s.mass + 60)
      ]
    }
  },
  {
    id: 'hubDyno',
    name: 'Hub dyno kit',
    price: 6435,
    icon: 'Gauge',
    tab: 'Hub dyno',
    info: 'Sweep the torque curve and estimate power at the hubs.',
    lesson:
      'A hub dynamometer measures torque at a turning hub. Multiplying torque by angular speed gives power. Find the peak on this simulated full-throttle pull.',
    range: s => ['Engine speed', 'rpm', 800, s.redline, s.peakPowerRpm, 50],
    read(s, x) {
      const hp = atHub(s, x),
        eta = s.drive === 'AWD' ? 0.84 : 0.89
      return [
        'Predicted hub power',
        num(hp, 1) + ' hp',
        num(torqueAt(s, x)) +
          ' N·m at the crank · ' +
          num(hp / eta, 1) +
          ' engine hp. This estimate uses the game’s torque curve and ' +
          num(eta * 100) +
          '% drivetrain efficiency. The test assumes no slip or shift interruptions.',
        hp / s.hp
      ]
    }
  }
]
export const instrumentsById = Object.fromEntries(instruments.map(t => [t.id, t]))
export const instrumentGear = instruments.map(({ id, name, info, price, icon }) => ({
  id,
  name,
  info,
  price,
  icon
}))
export const instrumentGuides = Object.fromEntries(instruments.map(t => [t.id, [t.name, t.lesson]]))
export const instrumentTabs = Object.fromEntries(instruments.map(t => [t.id, t.tab]))
export function instrumentExercise(key, s) {
  const item = instrumentsById[key]
  return [...item.range(s), (x, g) => item.read(s, x, g)]
}
