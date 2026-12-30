import { nitrousKits, injectionSpec } from './nitrous.js'
import { configure } from './fitment.js'
import { lineupCars } from './lineupCars.js'
import { bavarianCars } from './bavarianCars.js'
import { euroCars } from './euroCars.js'
import { japanCars } from './japanCars.js'
import { exoticCars } from './exoticCars.js'
import { additions } from './additions.js'
// Published stock ratings, estimated dynamics and gameplay rules. Sources and units in docs/catalog.md.
function engine(
  id,
  name,
  price,
  hp,
  torque,
  peakTorqueRpm,
  peakPowerRpm,
  redline,
  induction,
  description,
  extra
) {
  return {
    id,
    // The display name is allowed to omit the cylinder arrangement.
    layout: { vr38n: 'V6', whipple: 'V8' }[id] || name.match(/\b(?:V1[02]|V[68]|I[46]|F[46])\b/)?.[0],
    pushrod: /^(hemi|hellephant|trx62|v10|lt[12])/.test(id),
    name,
    price,
    hp,
    torque,
    peakTorqueRpm,
    peakPowerRpm,
    redline,
    induction,
    description,
    ...extra
  }
}
function box(id, name, price, manual, ratios, finalDrive, maxTorque, description, extra) {
  return { id, name, price, manual, ratios, finalDrive, maxTorque, description, ...extra }
}
function car(id, make, model, trim, year, price, body, drive, color, dynamics, engines, gearboxes) {
  const [mass, cdA, grip, bias, radius, wheelbase, heightCG] = dynamics
  return {
    id,
    make,
    model,
    mount: additions[id]?.mount || (id === 'corvette' ? 'mid' : 'front'),
    trim,
    year,
    price,
    body,
    drive,
    color,
    mass,
    cdA,
    grip,
    bias,
    radius,
    wheelbase,
    heightCG,
    engines,
    gearboxes,
    finalDrive: gearboxes[0].finalDrive
  }
}

const zf8 = [5, 3.2, 2.143, 1.72, 1.313, 1, 0.823, 0.64]
const ls6 = [4.11, 2.315, 1.542, 1.179, 1, 0.846]
const tf8 = [4.71, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67]
const tr6 = [2.97, 2.1, 1.46, 1, 0.74, 0.5]
const ford10 = [4.696, 2.985, 2.146, 1.769, 1.52, 1.275, 1, 0.854, 0.689, 0.636]
const bmw6 = box(
  'ls58',
  'LS58 · 6MT',
  4200,
  true,
  ls6,
  3.462,
  620,
  'Six manual gears. A direct fifth turns the output shaft at engine speed.'
)
const bmw8 = box(
  'm8hp',
  'M Steptronic · 8AT',
  5800,
  false,
  zf8,
  3.154,
  780,
  'A short first gear multiplies wheel torque. Two overdrives reduce cruising revs.'
)
const s58 = engine(
  's58',
  'S58 3.0L I6',
  13200,
  473,
  550,
  2650,
  6250,
  7200,
  'turbo',
  'Two turbos feed three cylinders each. This 473 hp setup came with the six-speed manual.',
  { matches: 'ls58' }
)
const s58c = engine(
  's58c',
  'S58 Competition 3.0L I6',
  15500,
  503,
  650,
  2750,
  6250,
  7200,
  'turbo',
  'The Competition package raises peak torque by 100 N·m. Pair it with the eight-speed automatic.',
  { matches: 'm8hp' }
)
const hemi57 = engine(
  'hemi57',
  '345 HEMI 5.7L V8',
  6550,
  375,
  555,
  4300,
  5150,
  5800,
  'na',
  'Pushrods open two valves per cylinder. The automatic version makes 372 hp and 542 N·m.'
)
const hemi64 = engine(
  'hemi64',
  '392 HEMI 6.4L V8',
  10060,
  485,
  644,
  4100,
  6100,
  6400,
  'na',
  '392 is displacement in cubic inches. The longer stroke helps generate more torque.'
)
const hemi62 = engine(
  'hemi62',
  'Hellcat HEMI 6.2L V8',
  21300,
  717,
  889,
  4800,
  6000,
  6200,
  'supercharged',
  'An engine-driven supercharger packs in more air. The charge cooler removes heat from compression.'
)
const hellephant = engine(
  'hellephant',
  'Hellephant 426 V8',
  29995,
  1000,
  1288,
  4000,
  6200,
  6500,
  'supercharged',
  'A crate engine alone excludes control electronics, mounting, fuel delivery and drivetrain conversion.',
  {
    blocked:
      'Custom fabrication required. The Hellephant crate package has no supported modern Challenger conversion here.'
  }
)
const hemiManual = box(
  'tr6060',
  'Tremec TR-6060 · 6MT',
  3950,
  true,
  tr6,
  3.9,
  705,
  'A short 3.90 axle helps the heavy coupe leave the line. Sixth halves engine rpm versus fourth.'
)
const tf70 = box(
  '8hp70',
  'TorqueFlite 8HP70 · 8AT',
  3980,
  false,
  [4.71, 3.14, 2.11, 1.67, 1.29, 1, 0.84, 0.67],
  3.09,
  710,
  'A torque converter allows an automatic to stop in gear. Close ratios help keep the V8 on power.'
)
const tf90 = box(
  '8hp90',
  'TorqueFlite 8HP90 · 8AT',
  5800,
  false,
  tf8,
  2.62,
  955,
  'Stronger internals handle supercharged torque. A tall 2.62 axle reduces wheelspin at launch.'
)
const tf95 = box(
  '8hp95',
  'TorqueFlite 8HP95 · 8AT',
  6200,
  false,
  tf8,
  3.7,
  965,
  'The heavy-duty automatic sends power through a transfer case to both axles.'
)

export const cars = [
  car(
    'gtr',
    'Nissan',
    'GT-R',
    'Premium · R35',
    2024,
    121090,
    'sport',
    'AWD',
    '#f15d21',
    [1785, 0.59, 1.12, 0.55, 0.343, 2.779, 0.49],
    [
      engine(
        'vr38',
        'VR38DETT 3.8L V6',
        20500,
        565,
        633,
        3300,
        6800,
        7100,
        'turbo',
        'Each cylinder bank feeds one turbo. All-wheel drive shares the launch load between both axles.'
      ),
      engine(
        'vr38n',
        'VR38DETT NISMO 3.8L',
        27800,
        600,
        652,
        3600,
        6800,
        7100,
        'turbo',
        'A matched pair of GT3-derived turbos helps this version breathe at high rpm. Includes engine controls.'
      )
    ],
    [
      box(
        'gr6',
        'GR6 · 6DCT',
        11500,
        false,
        [4.056, 2.301, 1.595, 1.248, 1.001, 0.796],
        3.7,
        730,
        'This rear-mounted dual-clutch gearbox preselects the next gear and shifts by alternating clutches.'
      )
    ]
  ),
  car(
    'm3',
    'BMW',
    'M3',
    'Sedan · G80',
    2021,
    69900,
    'sedan',
    'RWD',
    '#2464bf',
    [1742, 0.77, 1.11, 0.529, 0.335, 2.858, 0.51],
    [s58, s58c],
    [bmw6, { ...bmw8, kg: 23 }]
  ),
  car(
    'supra',
    'Toyota',
    'GR Supra',
    '3.0 · A90',
    2023,
    52500,
    'sport',
    'RWD',
    '#eceeef',
    [1537, 0.62, 1.08, 0.51, 0.325, 2.47, 0.46],
    [
      engine(
        'b58',
        'B58 3.0L I6',
        8900,
        382,
        499,
        1800,
        5800,
        7000,
        'turbo',
        'A single twin-scroll turbo separates exhaust pulses to build torque low in the rev range.'
      ),
      engine(
        'b48',
        'B48 2.0L I4',
        5600,
        255,
        400,
        1550,
        5000,
        7000,
        'turbo',
        'The lighter four-cylinder donor package trades power for less mass. The 2.0 came only with the automatic.',
        { kg: -99, matches: 'supra8' }
      )
    ],
    [
      box(
        'imt',
        'Toyota iMT · 6MT',
        4100,
        true,
        ls6,
        3.46,
        575,
        'The manual uses a shorter 3.46 final drive to help launch with fewer ratios.'
      ),
      box(
        'supra8',
        'ZF 8HP · 8AT',
        4500,
        false,
        [5.25, 3.36, 2.172, 1.72, 1.316, 1, 0.822, 0.64],
        3.15,
        615,
        'The automatic has a shorter first gear, even with its taller 3.15 axle.',
        { kg: 5 }
      )
    ]
  ),
  car(
    'sxt',
    'Dodge',
    'Challenger',
    'SXT',
    2023,
    32140,
    'muscle',
    'RWD',
    '#66245f',
    [1742, 0.82, 0.91, 0.52, 0.348, 2.946, 0.56],
    [
      engine(
        'pentastar',
        'Pentastar 3.6L V6',
        3600,
        303,
        363,
        4800,
        6350,
        6400,
        'na',
        'Variable valve timing shifts when valves open. The V6 makes peak power just before redline.'
      ),
      {
        ...hemi57,
        blocked:
          'A V8 needs a matched transmission, mounts, harness, controls and supporting hardware. Start with the R/T shell.'
      },
      hellephant
    ],
    [
      box(
        '8hp50',
        'TorqueFlite 8HP50 · 8AT',
        2750,
        false,
        tf8,
        2.62,
        500,
        'A lighter-duty eight-speed paired with the Pentastar. A V8 needs a matching transmission.'
      )
    ]
  ),
  car(
    'm2',
    'BMW',
    'M2',
    'Coupé · G87',
    2023,
    62200,
    'coupe',
    'RWD',
    '#8cc5e8',
    [1730, 0.77, 1.1, 0.53, 0.335, 2.747, 0.5],
    [
      engine(
        's58m2',
        'S58 3.0L I6',
        12800,
        453,
        550,
        2650,
        6250,
        7200,
        'turbo',
        'The shorter wheelbase makes the M2 quick to rotate. This S58 came with either gearbox.'
      )
    ],
    [bmw6, { ...bmw8, kg: 24 }]
  ),
  car(
    'm4',
    'BMW',
    'M4',
    'Competition · G82',
    2021,
    74700,
    'coupe',
    'RWD',
    '#d3dc33',
    [1760, 0.75, 1.12, 0.531, 0.335, 2.858, 0.5],
    [s58c, s58],
    [bmw8, { ...bmw6, kg: -23 }]
  ),
  car(
    'm5',
    'BMW',
    'M5',
    'Competition · F90',
    2021,
    111100,
    'sedan',
    'AWD',
    '#234049',
    [1971, 0.78, 1.06, 0.544, 0.336, 2.982, 0.54],
    [
      engine(
        's63',
        'S63 4.4L V8',
        19750,
        617,
        750,
        1800,
        6000,
        7200,
        'turbo',
        'The turbos sit between the cylinder banks. Short exhaust paths help them respond quickly.'
      )
    ],
    [{ ...bmw8, maxTorque: 845 }]
  ),
  car(
    'amg',
    'Mercedes-AMG',
    'C 63',
    'S Coupé',
    2021,
    78250,
    'coupe',
    'RWD',
    '#a8afb6',
    [1863, 0.73, 1.09, 0.54, 0.332, 2.84, 0.51],
    [
      engine(
        'm177',
        'M177 4.0L V8',
        18900,
        503,
        700,
        2000,
        6250,
        7000,
        'turbo',
        'This twin-turbo V8 makes peak torque early. Feed in throttle gently while cornering.'
      )
    ],
    [
      box(
        'mct',
        'AMG Speedshift · 9MCT',
        7500,
        false,
        [5.35, 3.24, 2.25, 1.64, 1.21, 1, 0.86, 0.72, 0.6],
        2.82,
        780,
        'A wet clutch connects the engine to a nine-speed automatic. Oil carries away friction heat.'
      )
    ]
  ),
  car(
    'skyline',
    'Nissan',
    'Skyline GT-R',
    'V-Spec II · R34',
    2000,
    192072,
    'coupe',
    'AWD',
    '#234db6',
    [1560, 0.72, 0.97, 0.56, 0.323, 2.665, 0.5],
    [
      engine(
        'rb26',
        'RB26DETT 2.6L I6',
        15000,
        276,
        392,
        4400,
        6800,
        8000,
        'turbo',
        'Nissan rated this twin-turbo six at 280 metric horsepower, about 276 US hp. Torque peaks relatively late.'
      )
    ],
    [
      box(
        'v160',
        'Getrag · 6MT',
        9000,
        true,
        [3.827, 2.36, 1.685, 1.312, 1, 0.793],
        3.545,
        505,
        'A direct fifth and overdrive sixth pair with an electronically controlled all-wheel drive system.'
      )
    ]
  ),
  car(
    'rt',
    'Dodge',
    'Challenger',
    'R/T',
    2023,
    40980,
    'muscle',
    'RWD',
    '#f46718',
    [1885, 0.84, 1, 0.54, 0.348, 2.946, 0.55],
    [hemi57, { ...hemi64, kg: 30, requires: ['cooling', 'brakes'] }, hellephant],
    [hemiManual, { ...tf70, finalDrive: 3.08, kg: -8 }]
  ),
  car(
    'scat',
    'Dodge',
    'Challenger',
    'R/T Scat Pack Widebody',
    2023,
    53435,
    'muscle',
    'RWD',
    '#f8ae24',
    [1949, 0.89, 1.08, 0.55, 0.338, 2.946, 0.55],
    [hemi64, hellephant],
    [hemiManual, { ...tf70, kg: 2 }]
  ),
  car(
    'hellcat',
    'Dodge',
    'Challenger',
    'SRT Hellcat Widebody',
    2023,
    77630,
    'muscle',
    'RWD',
    '#d5191a',
    [2029, 0.9, 1.11, 0.57, 0.338, 2.946, 0.55],
    [hemi62, hellephant],
    [
      tf90,
      box(
        'tr6060hc',
        'Tremec TR-6060 · 6MT',
        5200,
        true,
        [2.26, 1.58, 1.19, 1, 0.77, 0.63],
        3.7,
        950,
        'This high-torque variant has taller first and second gears than the R/T manual.',
        { kg: -12 }
      )
    ]
  ),
  car(
    'charger',
    'Dodge',
    'Charger',
    'R/T',
    2023,
    43980,
    'sedan',
    'RWD',
    '#1e4d9c',
    [1938, 0.79, 1, 0.55, 0.349, 3.048, 0.55],
    [
      engine(
        'hemi57c',
        '345 HEMI 5.7L V8',
        6650,
        370,
        536,
        4200,
        5250,
        5800,
        'na',
        'This sedan uses a different calibration and taller axle ratio than the Challenger R/T.'
      ),
      { ...hemi64, kg: 40, requires: ['cooling', 'brakes'] }
    ],
    [{ ...tf70, finalDrive: 2.62 }]
  ),
  car(
    'chargerSrt',
    'Dodge',
    'Charger',
    'SRT Hellcat Widebody',
    2023,
    79935,
    'sedan',
    'RWD',
    '#87bb1f',
    [2083, 0.87, 1.1, 0.57, 0.338, 3.048, 0.55],
    [{ ...hemi62, peakPowerRpm: 6100, torque: 881 }],
    [tf90]
  ),
  car(
    'durango',
    'Dodge',
    'Durango',
    'SRT Hellcat',
    2023,
    92780,
    'suv',
    'AWD',
    '#3a3c41',
    [2529, 1.1, 0.98, 0.54, 0.36, 3.042, 0.69],
    [
      engine(
        'hemi62d',
        'Hellcat HEMI 6.2L V8',
        21700,
        710,
        875,
        4300,
        6100,
        6300,
        'supercharged',
        'All-wheel drive helps launch this heavy SUV. A higher center of gravity increases load transfer.'
      )
    ],
    [tf95]
  ),
  car(
    'viper',
    'Dodge',
    'Viper',
    'GTS',
    2017,
    107995,
    'sport',
    'RWD',
    '#c52128',
    [1549, 0.7, 1.13, 0.496, 0.335, 2.51, 0.455],
    [
      engine(
        'v10',
        'Viper 8.4L V10',
        23900,
        645,
        814,
        5000,
        6200,
        6400,
        'na',
        'Large displacement produces high torque without boost. The long hood houses ten cylinders.'
      )
    ],
    [
      box(
        'vip6',
        'Tremec TR-6060 · 6MT',
        5700,
        true,
        [2.26, 1.58, 1.19, 1, 0.77, 0.5],
        3.55,
        915,
        'Strong low-end torque allows tall gearing. Sixth is mainly for cruising.'
      )
    ]
  ),
  car(
    'trx',
    'Ram',
    '1500',
    'TRX',
    2023,
    84850,
    'truck',
    'AWD',
    '#bf1d23',
    [2921, 1.54, 0.84, 0.573, 0.425, 3.686, 0.81],
    [
      engine(
        'trx62',
        'HEMI 6.2L V8',
        21900,
        702,
        881,
        4800,
        6100,
        6200,
        'supercharged',
        'The supercharger supplies low-speed boost. Large tires reduce tractive force for a given axle torque.'
      )
    ],
    [{ ...tf95, finalDrive: 3.55 }]
  ),
  car(
    'raptor',
    'Ford',
    'F-150',
    'Raptor',
    2024,
    78540,
    'truck',
    'AWD',
    '#1c67b6',
    [2659, 1.46, 0.85, 0.568, 0.426, 3.694, 0.81],
    [
      engine(
        'ecoboost',
        'EcoBoost 3.5L V6',
        8800,
        450,
        691,
        3000,
        5850,
        6300,
        'turbo',
        'Two turbochargers help the V6 develop substantial torque well below peak power.'
      ),
      engine(
        'raptorr',
        'Raptor R 5.2L V8',
        29500,
        720,
        868,
        4300,
        6650,
        7000,
        'supercharged',
        'A donor package includes the V8, controls and supporting hardware. Reinforce the driveline first.',
        { kg: 105, requires: ['driveline', 'cooling', 'brakes'] }
      )
    ],
    [
      box(
        '10r80r',
        'SelectShift · 10AT',
        4900,
        false,
        ford10,
        4.1,
        810,
        'A short 4.10 axle compensates for large off-road tires. A transfer case drives both axles.'
      )
    ]
  ),
  car(
    'mustang',
    'Ford',
    'Mustang',
    'GT',
    2024,
    42860,
    'muscle',
    'RWD',
    '#5a616a',
    [1697, 0.8, 1.06, 0.54, 0.333, 2.72, 0.53],
    [
      engine(
        'coyote',
        'Coyote 5.0L V8',
        12650,
        480,
        563,
        4900,
        7150,
        7500,
        'na',
        'Four overhead camshafts help this V8 breathe at high rpm. Keep the revs up when accelerating.'
      ),
      engine(
        'whipple',
        'Coyote 5.0L + Whipple',
        10500,
        800,
        834,
        4800,
        7500,
        7700,
        'supercharged',
        'Supercharger package for the original GT engine with standard exhaust. Includes a specific calibration.',
        { kg: 48, requires: ['driveline', 'cooling', 'brakes'], fixed: true }
      )
    ],
    [
      box(
        'mt82',
        'Getrag MT-82 · 6MT',
        3300,
        true,
        [3.237, 2.104, 1.422, 1, 0.814, 0.622],
        3.55,
        670,
        'The six-speed has a direct fourth gear and two overdrives.'
      ),
      box(
        '10r80',
        'SelectShift · 10AT',
        4700,
        false,
        ford10,
        3.15,
        770,
        'Ten ratios reduce rev drops. Extra shifts can cost time on short runs.',
        { kg: 20 }
      )
    ]
  ),
  car(
    'camaro',
    'Chevrolet',
    'Camaro',
    '1SS',
    2024,
    42300,
    'muscle',
    'RWD',
    '#d5a925',
    [1671, 0.77, 1.09, 0.54, 0.332, 2.812, 0.51],
    [
      engine(
        'lt1',
        'LT1 6.2L V8',
        9600,
        455,
        617,
        4400,
        6000,
        6600,
        'na',
        'The naturally aspirated small-block V8 uses direct injection and a single camshaft in the block.'
      )
    ],
    [
      box(
        'ss6',
        'Tremec TR-6060 · 6MT',
        3900,
        true,
        [2.66, 1.78, 1.3, 1, 0.74, 0.5],
        3.73,
        725,
        'A 3.73 axle multiplies the torque leaving this six-speed manual.'
      ),
      box(
        'ss10',
        'Hydra-Matic · 10AT',
        4600,
        false,
        [4.7, 2.99, 2.15, 1.77, 1.52, 1.28, 1, 0.85, 0.69, 0.64],
        2.77,
        755,
        'The automatic combines a very short first gear with a tall rear axle.',
        { kg: 15 }
      )
    ]
  ),
  car(
    'corvette',
    'Chevrolet',
    'Corvette',
    'Stingray · C8',
    2024,
    68300,
    'sport',
    'RWD',
    '#eb3532',
    [1620, 0.65, 1.12, 0.4, 0.341, 2.723, 0.445],
    [
      engine(
        'lt2',
        'LT2 6.2L V8',
        13900,
        490,
        630,
        5150,
        6450,
        6600,
        'na',
        'The engine sits behind the driver, putting more static weight on the driven rear tires.'
      )
    ],
    [
      box(
        'tr9080',
        'Tremec TR-9080 · 8DCT',
        11200,
        false,
        [2.905, 1.759, 1.22, 0.878, 0.653, 0.508, 0.397, 0.329],
        4.9,
        745,
        'The dual-clutch transaxle combines transmission and differential near the rear wheels.'
      )
    ]
  ),
  ...euroCars(car, engine, box),
  ...japanCars(car, engine, box),
  ...exoticCars(car, engine, box),
  ...lineupCars(car, engine, box),
  ...bavarianCars(car, engine, box)
]

export const parts = [
  ...nitrousKits,
  {
    id: 'intake',
    slot: 'intake',
    name: 'High-flow intake',
    price: 368,
    hp: 0.01,
    description: 'A less restrictive intake reduces pumping losses. About 1% more power in this model.'
  },
  {
    id: 'exhaust',
    slot: 'exhaust',
    name: 'Cat-back exhaust',
    price: 1700,
    hp: 0.015,
    kg: -5,
    description: 'Freer flow downstream of the catalyst cuts restriction. Adds 1.5% power and saves 5 kg.'
  },
  {
    id: 'tires',
    slot: 'tires',
    name: 'Summer performance tires',
    price: 1500,
    grip: 0.055,
    description: 'A softer compound adds 5.5% dry grip for acceleration, braking and cornering.'
  },
  {
    id: 'track',
    slot: 'tires',
    name: 'Track tire set',
    price: 2384,
    grip: 0.11,
    description: 'A warm track compound adds 11% dry grip. Sized for passenger cars only.'
  },
  {
    id: 'brakes',
    slot: 'brakes',
    name: 'Track brake kit',
    price: 2020,
    brake: 0.13,
    kg: 4,
    description: 'Larger rotors and high-friction pads increase brake torque by 13%. Tires still limit grip.'
  },
  {
    id: 'cooling',
    slot: 'cooling',
    name: 'Cooling package',
    price: 729,
    kg: 8,
    description: 'Extra heat exchanger capacity supports boost kits and power settings above 5%.'
  },
  {
    id: 'driveline',
    slot: 'driveline',
    name: 'Reinforced driveline',
    price: 5999,
    kg: 12,
    description:
      'Built transmission internals, stronger clutches and axles raise the simulated torque limit by 45%.'
  },
  {
    id: 'suspension',
    slot: 'suspension',
    name: 'Sport suspension',
    price: 2055,
    description:
      'Adjustable springs and dampers. The Parts tab starts at −25 mm. Set height and axle stiffness in Body & wheels.'
  },
  {
    id: 'boost',
    slot: 'boost',
    name: 'Boost and fueling kit',
    price: 2949,
    hp: 0.09,
    kg: 4,
    description:
      'Higher boost and matching fueling add 9% power to a factory turbo or supercharged engine. Needs cooling and driveline upgrades.'
  }
]

export function specFor(car, build = {}, unit) {
  const issues = []
  const remedies = []
  // A repair is a draft edit, never a purchase. IDs come from the owning rules.
  const issue = (reason, ...actions) => {
    issues.push(reason)
    remedies.push({ reason, actions })
  }
  const remove = id => ({ kind: 'remove', id })
  const fit = id => ({ kind: 'fit', id })
  const factory = { kind: 'engine', id: car.engines[0].id }
  const standardTune = { kind: 'stock' }
  const select = (items, id, label) => {
    const item = items.find(it => it.id === id)
    if (id != null && !item) issues.push('Choose a supported ' + label + ' for this chassis.')
    return item || items[0]
  }
  let engine = select(car.engines, build.engine, 'engine')
  const gearbox = select(car.gearboxes, build.gearbox, 'gearbox')
  const fitted = new Map()
  if (build.parts != null && !Array.isArray(build.parts)) issues.push('Check the parts list.')
  for (const id of Array.isArray(build.parts) ? build.parts : []) {
    const part = parts.find(p => p.id === id)
    if (!part) {
      issues.push('Unknown part. Check your build.')
      continue
    }
    if (fitted.has(part.slot)) issues.push('Choose only one ' + part.slot + ' upgrade.')
    fitted.set(part.slot, part)
  }
  const tune = build.tune || {}
  let power = tune.power ?? 0,
    gearing = tune.finalDrive ?? 0,
    bias = tune.bias ?? 0
  if (
    ![power, gearing, bias].every(Number.isFinite) ||
    power < 0 ||
    power > 10 ||
    Math.abs(gearing) > 15 ||
    (bias !== 0 && (bias < 0.5 || bias > 0.78))
  ) {
    issues.push('Reset the tune to its supported range.')
    power = gearing = bias = 0
  }
  if (engine.blocked) issue(engine.blocked, factory)
  if ((!build.base || build.engine) && engine.matches && engine.matches !== gearbox.id) {
    issue('This engine package requires the ' + car.gearboxes.find(g => g.id === engine.matches).name + '.', {
      kind: 'gearbox',
      id: engine.matches
    })
  }
  const required = new Set(engine.requires || [])
  if (power > 5) required.add('cooling')
  if (fitted.has('boost')) {
    if (engine.induction === 'na')
      issue('Boost needs a turbo or supercharger. This engine is naturally aspirated.', remove('boost'))
    else {
      required.add('cooling')
      required.add('driveline')
    }
  }
  if (engine.fixed && (power || fitted.has('boost') || fitted.has('intake') || fitted.has('exhaust'))) {
    issue(
      'Keep the Whipple kit’s matched calibration, intake and stock exhaust. Remove extra power upgrades.',
      ...['boost', 'intake', 'exhaust'].filter(id => fitted.has(id)).map(remove),
      ...(power ? [standardTune] : [])
    )
  }
  if (fitted.get('tires')?.id === 'track' && ['truck', 'suv'].includes(car.body)) {
    issue(
      'This track tire set lacks the required load rating. Choose the summer set.',
      fit('tires'),
      remove('track')
    )
  }
  const nitrous = injectionSpec(fitted.get('nitrous'), unit)
  if (nitrous) {
    const clear = remove(fitted.get('nitrous').id)
    if (car.id === 'crv' || engine.fixed || engine.blocked || engine.fuel === 'diesel')
      issue('This powertrain has no matching nitrous calibration.', clear)
    else if (nitrous.shot > 50 && !/[68]$|1[02]$/.test(engine.layout || ''))
      issue('The high-flow package needs a supported six-cylinder or larger engine.', fit('nos50'), clear)
    else {
      required.add('cooling')
      if (nitrous.shot > 50) required.add('driveline')
    }
  }
  for (const slot of required) {
    const need = parts.find(p => p.slot === slot)
    if (!fitted.has(slot)) issue('Required upgrade · ' + need.name, fit(need.id))
  }
  let axle = gearbox.finalDrive
  if (car.id === 'rt' && !gearbox.manual && engine.id === 'hemi57') {
    engine = { ...engine, hp: 372, torque: 542, peakTorqueRpm: 4400, peakPowerRpm: 5200 }
  }
  if (engine.id === 'hemi64' && !gearbox.manual) axle = 3.09
  const sum = key => [...fitted.values()].reduce((n, p) => n + (p[key] || 0), 0)
  const multiplier = 1 + sum('hp') + power / 100
  const torque = Math.round(engine.torque * multiplier)
  const maxTorque = Math.round(gearbox.maxTorque * (fitted.has('driveline') ? 1.45 : 1))
  // Conservative envelope combines peak base torque and maximum extra torque.
  const peakLoad = torque + (nitrous ? Math.ceil((7121 * nitrous.shot) / nitrous.low) : 0)
  if (
    !engine.blocked &&
    peakLoad > maxTorque &&
    !(required.has('driveline') && !fitted.has('driveline')) &&
    !remedies.some(r =>
      r.actions.some(a => a.kind === 'gearbox' || (a.kind === 'remove' && a.id?.startsWith('nos')))
    )
  ) {
    const stronger = !fitted.has('driveline') && peakLoad <= Math.round(gearbox.maxTorque * 1.45)
    issue(
      peakLoad +
        ' N·m exceeds the ' +
        maxTorque +
        ' N·m game limit. ' +
        (stronger ? 'Reinforce the driveline or reduce power.' : 'Reduce power.'),
      ...(stronger ? [fit('driveline')] : []),
      ...(nitrous ? [remove(fitted.get('nitrous').id)] : []),
      ...(power ? [standardTune] : []),
      ...['boost', 'exhaust', 'intake'].filter(id => fitted.has(id)).map(remove)
    )
  }
  return configure(
    {
      ...car,
      livery: build.livery,
      engine,
      gearbox,
      upgrades: Object.fromEntries(fitted),
      tune,
      issues,
      remedies,
      nitrous,
      peakLoad,
      torque,
      maxTorque,
      peakTorqueRpm: engine.peakTorqueRpm,
      peakPowerRpm: engine.peakPowerRpm,
      redline: engine.redline,
      induction: engine.induction,
      ratios: gearbox.ratios,
      manual: gearbox.manual,
      hp: Math.round(engine.hp * multiplier),
      mass: car.mass + (engine.kg || 0) + (gearbox.kg || 0) + sum('kg'),
      grip: car.grip * (1 + sum('grip')),
      brake: 1 + sum('brake'),
      brakeBias: bias || Math.min(0.72, car.bias + 0.155),
      finalDrive: axle * (1 + gearing / 100)
    },
    build,
    unit
  )
}
