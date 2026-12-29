// Worked examples have their own input units. They do not write a tune or
// certify an installation. Catalog values are used where explicitly shown.
import { instrumentGuides, instrumentExercise } from './instruments.js'
import { torqueAt } from './physics.js'

export const strokeNames = ['Intake', 'Compression', 'Power', 'Exhaust']
export const strokes = [
  'The intake valve opens. As the piston descends, fresh air enters the cylinder. Fuel delivery depends on the injection system.',
  'Both valves close. The rising piston compresses the trapped charge, raising its pressure and temperature.',
  'The spark initiates combustion. Expanding gas pushes the piston down. The connecting rod transfers that force to the crankshaft.',
  'The exhaust valve opens. The piston rises and displaces burned gas into the exhaust port. The cycle then repeats.'
]
export const guides = {
  ...instrumentGuides,
  car: [
    'Service view',
    'Select Underneath to reveal the chassis. Follow the driveshaft from the transmission to the driven wheels. Select a numbered marker to study that component.'
  ],
  engine: [
    'Four-stroke engine',
    'Follow the cylinder with the gold ring. The crankshaft turns twice for each turn of the camshaft. The cams open the valves against their springs.'
  ],
  gearbox: [
    'Transmission',
    'Choose a gear and compare the blue input gear with its orange partner. Reducing shaft speed increases available torque. Each pair illustrates a ratio, even where the real transmission uses planetary gears or two clutches.'
  ],
  brakes: [
    'Disc brakes',
    'Watch the pads close on the rotating disc. Pressure applied to piston area becomes a clamping force. Friction at the disc converts motion to heat.'
  ],
  suspension: [
    'Suspension',
    'As the wheel rises, the spring compresses and stores energy. A damper resists motion and dissipates energy to control rebound.'
  ],
  nitrous: [
    'Wet nitrous injection',
    'Blue traces nitrous oxide from the bottle and red traces extra fuel. Both streams meet at the intake nozzle. Heat releases oxygen from nitrous oxide so the engine can burn the additional fuel.'
  ],
  cooling: [
    'Cooling circuit',
    'Coolant transports heat from the engine to the radiator. Air flowing through the fins carries heat away. A fan helps at low road speeds.'
  ],
  intake: [
    'Air intake',
    'Follow incoming air from the filter to the intake runners. Pressure losses in the filter, bends and throttle can limit cylinder filling.'
  ],
  exhaust: [
    'Exhaust system',
    'Pulses from each cylinder enter the collector and travel down the exhaust. Mufflers reduce pressure fluctuations that you hear as sound.'
  ],
  boost: [
    'Forced induction',
    'Compressed intake air can carry more oxygen into each cylinder. Compression also heats the air, so charge cooling and adequate fuel delivery matter.'
  ],
  tires: [
    'Wheel and tire',
    'The contact patch transfers cornering, driving and braking forces. Each wheel revolution advances the car by one rolling circumference when there is no slip.'
  ],
  driveline: [
    'Driveline',
    'The shaft carries rotation to the final drive. On a bend the outside wheel travels farther. A differential allows unequal axle speeds.'
  ],
  wiring: [
    'Electrical circuit',
    'A circuit needs a source, load and return path. Extra resistance at a connector can waste voltage and generate heat under load.'
  ],
  laptop: [
    'Workshop laptop',
    'A scan tool reads live data from control modules. Compare requested and measured values under the same operating conditions before suspecting a component.'
  ],
  suite: [
    'Tuning interface',
    'The interface carries data between a computer and the engine controller. Revline uses simplified torque changes. Real calibrations require measurements across load and speed.'
  ],
  jack: [
    'Jack and stand set',
    'Hydraulic pressure transfers force to a lifting piston. A stand supports a load mechanically. This animation illustrates the mechanism and omits real lifting procedures.'
  ],
  crane: [
    'Engine hoist',
    'The cylinder rotates the boom around a pivot. Moving a load farther from the pivot increases its turning moment even when its weight is unchanged.'
  ]
}
const decimal = (x, n = 1) => Number(x.toFixed(n)).toLocaleString('en-US', { maximumFractionDigits: n })
export function exercise(key, s, model) {
  if (Object.hasOwn(instrumentGuides, key)) return instrumentExercise(key, s)
  const rpm = ['Engine speed', 'rpm', 800, s.redline, Math.min(s.peakTorqueRpm, s.redline), 50]
  const axle = gear => s.ratios[gear - 1] * s.finalDrive
  const items = {
    car: [
      ...rpm,
      x => [
        'Wheel speed in 1st',
        decimal(x / axle(1), 0) + ' rpm',
        'Engine speed ÷ first gear ratio ÷ final drive, ignoring slip.'
      ]
    ],
    engine: [
      ...rpm,
      x => [
        'Firing events',
        decimal((x * model.cylinders) / 120) + ' / sec',
        decimal(x / 2, 0) +
          ' cam rpm · ' +
          (s.teaching
            ? 'Four cylinders fire once each in two crank revolutions.'
            : decimal(torqueAt(s, x), 0) + ' N·m estimated full-load torque.') +
          ' The cutaway runs in slow motion. Increase rpm to speed it up.'
      ]
    ],
    gearbox: [
      ...rpm,
      (x, g) => [
        'Output before final drive',
        decimal(x / s.ratios[g - 1], 0) + ' rpm',
        decimal(torqueAt(s, x) * s.ratios[g - 1], 0) +
          ' N·m at full load before losses. Catalog ratio ' +
          s.ratios[g - 1].toFixed(2) +
          ' to 1. Shown gear teeth are approximate.'
      ]
    ],
    brakes: [
      'Line pressure',
      'MPa',
      0,
      10,
      4,
      0.1,
      x => [
        'Single piston force',
        decimal(x * 1200, 0) + ' N',
        'Pressure × 1,200 mm². Adjust pressure to see force arrows. Once the pads touch, additional pressure increases force. Play resumes the automatic cycle.'
      ]
    ],
    suspension: [
      'Spring deflection',
      'mm',
      0,
      80,
      30,
      1,
      x => [
        'Spring force',
        decimal(x * 35, 0) + ' N',
        'Spring rate × compression. This spring stores ' +
          decimal((0.5 * 35 * x * x) / 1000, 2) +
          ' J. Move the slider to hold the spring in place.'
      ]
    ],
    nitrous: [
      'Requested power',
      'hp',
      0,
      100,
      s.nitrous?.shot || 50,
      5,
      x => [
        'Extra crank torque',
        decimal((x * 7121) / 4500) + ' N·m',
        'At 4,500 rpm, torque equals horsepower × 7,121 ÷ rpm. Change power to adjust the flow. Actual delivery also depends on bottle pressure.'
      ]
    ],
    cooling: [
      'Coolant flow',
      'kg/s',
      0.1,
      2.2,
      1,
      0.1,
      x => [
        'Heat transported',
        decimal(3.6 * x * 8) + ' kW',
        'Flow × specific heat × temperature drop, using 3.6 kJ/kg·K and an 8 °C drop.'
      ]
    ],
    intake: [
      ...rpm,
      x => [
        'Intake strokes',
        decimal((x * Number(s.engine.layout.slice(1))) / 120) + ' / sec',
        'Each cylinder draws in air once every two crankshaft revolutions.'
      ]
    ],
    exhaust: [
      'Sound frequency',
      'Hz',
      40,
      600,
      160,
      10,
      x => [
        'Wavelength in air',
        decimal(343 / x, 2) + ' m',
        'At a sound speed of 343 m/s, wavelength equals speed ÷ frequency. Hot exhaust gas has a different sound speed.'
      ]
    ],
    boost: [
      'Gauge pressure',
      'kPa',
      0,
      120,
      45,
      5,
      x => [
        'Pressure ratio',
        decimal((100 + x) / 100, 2) + ' ×',
        'Assume 100 kPa ambient pressure. Absolute manifold pressure divided by ambient pressure gives this idealized ratio.'
      ]
    ],
    tires: [
      'Road speed',
      'km/h',
      0,
      200,
      100,
      5,
      x => [
        'Wheel speed',
        decimal((x * 1000) / (60 * Math.PI * 2 * s.radius), 0) + ' rpm',
        'Wheel radius ' +
          decimal(s.radius * 1000, 0) +
          ' mm. Divide metres per minute by rolling circumference.'
      ]
    ],
    driveline: [
      'Inside wheel',
      'rpm',
      250,
      500,
      420,
      5,
      x => [
        'Outside wheel',
        decimal(1000 - x) + ' rpm',
        'These speeds apply at the tightest point of the bend. They average 500 rpm. Set 500 rpm for a straight path.'
      ]
    ],
    wiring: [
      'Added resistance',
      'Ω',
      0,
      1,
      0.2,
      0.01,
      x => [
        'Voltage lost',
        decimal(6 * x, 2) + ' V',
        'At a fixed 6 A, voltage drop equals current × resistance. The connector dissipates ' +
          decimal(36 * x, 2) +
          ' W as heat.'
      ]
    ],
    laptop: [
      'Sample rate',
      'Hz',
      2,
      50,
      10,
      1,
      x => [
        'Time between samples',
        decimal(1000 / x) + ' ms',
        'Slower logging can miss a brief signal drop between samples.'
      ]
    ],
    suite: [
      'Output adjustment',
      '%',
      0,
      10,
      3,
      1,
      x => [
        'Example torque',
        decimal(300 * (1 + x / 100)) + ' N·m',
        'A 300 N·m example scaled by the simulated percentage. This exercise does not change your build.'
      ]
    ],
    jack: [
      'Hydraulic pressure',
      'MPa',
      0,
      5,
      3,
      0.1,
      x => [
        'Ideal piston force',
        decimal(x * 800, 0) + ' N',
        'Pressure × 800 mm². This example omits linkage, losses and equipment limits.'
      ]
    ],
    crane: [
      'Horizontal reach',
      'm',
      0.3,
      1.5,
      0.75,
      0.05,
      x => [
        'Load moment',
        decimal(980 * x, 0) + ' N·m',
        'For a 980 N example load, moment is force × horizontal distance. This is not a lifting capacity.'
      ]
    ]
  }
  return items[key]
}
