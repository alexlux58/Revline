// Public US trims. Reference prices, rating sources and modelling limits in docs/lineup12.md.
export function lineupCars(car, engine, box) {
  return [
    car(
      'crv',
      'Honda',
      'CR-V',
      'Sport Hybrid · 2WD',
      2025,
      34350,
      'suv',
      'FWD',
      '#477289',
      [1702, 0.862, 0.916, 0.596, 0.371, 2.7, 0.63],
      [
        engine(
          'honda2m',
          '2.0L I4 · two-motor hybrid',
          6280,
          204,
          335,
          1900,
          6100,
          6400,
          'na',
          '204 hp is the combined system rating. The 335 N·m rating belongs to the traction motor. The simulation uses one equivalent curve and does not model battery charge.',
          { hybrid: true }
        )
      ],
      [
        box(
          'immd',
          'Two-motor e-CVT · simulated steps',
          4110,
          false,
          [3.78, 2.31, 1.59, 1.19, 0.89, 0.72],
          4.12,
          395,
          'At low speed electric traction drives the wheels. The engine can couple directly at cruising speeds. Six virtual ratios approximate the response in this simulation.',
          { hybrid: true }
        )
      ]
    ),
    car(
      'civicR',
      'Honda',
      'Civic Type R',
      'FL5 · 6MT',
      2025,
      45595,
      'sedan',
      'FWD',
      '#f5f2e8',
      [1446, 0.707, 1.087, 0.618, 0.334, 2.735, 0.482],
      [
        engine(
          'k20c1',
          'K20C1 2.0L I4',
          6450,
          315,
          420,
          2600,
          6500,
          7000,
          'turbo',
          'The front tires do the steering and put down power. Too much throttle while cornering uses their remaining grip and can send the car wide.'
        )
      ],
      [
        box(
          'fl5six',
          'Type R · 6MT',
          3190,
          true,
          [3.625, 2.115, 1.529, 1.125, 0.911, 0.734],
          3.842,
          490,
          'The helical limited-slip differential helps share torque between the front tires. The simulation combines their forces at the axle.'
        )
      ]
    ),
    car(
      'gti',
      'Volkswagen',
      'Golf GTI',
      'S · Mk8.5',
      2025,
      32445,
      'sport',
      'FWD',
      '#df1e38',
      [1445, 0.648, 1.003, 0.61, 0.318, 2.632, 0.525],
      [
        engine(
          'ea888',
          'EA888 2.0L I4',
          5260,
          241,
          370,
          1600,
          5000,
          6500,
          'turbo',
          'A broad torque plateau makes an early upshift useful when the front tires spin. Compare second and third on a wet launch.'
        )
      ],
      [
        box(
          'dq381',
          'DSG · 7DCT',
          3990,
          false,
          [3.43, 2.16, 1.52, 1.14, 0.86, 0.69, 0.55],
          4.24,
          430,
          'Two clutches alternate gears. The real gearbox uses more than one final reduction. These effective ratios use one equivalent axle ratio.'
        )
      ]
    ),
    car(
      'gt3rs',
      'Porsche',
      '911 GT3 RS',
      '992 · PDK',
      2023,
      223800,
      'sport',
      'RWD',
      '#b8dc3b',
      [1482, 0.95, 1.16, 0.397, 0.344, 2.457, 0.428],
      [
        engine(
          'rs40',
          '4.0L F6',
          45980,
          518,
          465,
          6300,
          8500,
          9000,
          'na',
          'Naturally aspirated flat-six behind the rear axle. Peak power arrives high in the rev range. Try a later upshift to stay near the peak.',
          { layout: 'F6' }
        )
      ],
      [
        box(
          'rs7',
          'PDK · 7DCT',
          15500,
          false,
          [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84],
          4.54,
          565,
          'The short final drive trades road speed in each gear for more torque at the rear wheels.'
        )
      ]
    ),
    car(
      'lfa',
      'Lexus',
      'LFA',
      'V10 · standard',
      2012,
      375000,
      'sport',
      'RWD',
      '#efa922',
      [1480, 0.61, 1.085, 0.48, 0.343, 2.605, 0.456],
      [
        engine(
          '1lr',
          '1LR-GUE 4.8L V10',
          67900,
          552,
          480,
          6800,
          8700,
          9000,
          'na',
          'The ten-cylinder engine makes its rated power just 300 rpm below redline. Watch how much speed the engine regains between shifts.'
        )
      ],
      [
        box(
          'asglfa',
          'ASG · 6-speed automated manual',
          22750,
          false,
          [3.231, 2.188, 1.609, 1.233, 0.97, 0.795],
          3.417,
          570,
          'A single clutch interrupts torque during shifts. The rear transaxle moves gearbox mass away from the front engine.'
        )
      ]
    ),
    car(
      'blackwing',
      'Cadillac',
      'CT5-V Blackwing',
      'Supercharged · 6MT',
      2022,
      84990,
      'sedan',
      'RWD',
      '#23448b',
      [1856, 0.807, 1.064, 0.535, 0.34, 2.947, 0.514],
      [
        engine(
          'lt4',
          'LT4 6.2L V8',
          19840,
          668,
          894,
          3600,
          6500,
          6500,
          'supercharged',
          'The crank-driven supercharger adds air at low engine speeds. The rear tires can reach their traction limit well before peak power.',
          { pushrod: true }
        )
      ],
      [
        box(
          'bw6',
          'Tremec TR-6060 · 6MT',
          5820,
          true,
          [2.66, 1.78, 1.3, 1, 0.8, 0.63],
          3.73,
          955,
          'Fourth is direct drive. The two taller overdrives reduce cruise rpm.'
        ),
        box(
          'bw10',
          'Hydra-Matic · 10AT',
          8090,
          false,
          [4.7, 2.99, 2.15, 1.77, 1.52, 1.28, 1, 0.85, 0.69, 0.64],
          2.85,
          965,
          'The first ratio is shorter than the manual. Check its product with final drive to understand launch gearing.',
          { kg: 25 }
        )
      ]
    ),
    car(
      'trackhawk',
      'Jeep',
      'Grand Cherokee',
      'Trackhawk · WK2',
      2018,
      85900,
      'suv',
      'AWD',
      '#c4c6c9',
      [2433, 0.994, 0.984, 0.548, 0.375, 2.915, 0.662],
      [
        engine(
          'hemiTH',
          'HEMI 6.2L V8',
          22900,
          707,
          875,
          4800,
          6000,
          6200,
          'supercharged',
          'Torque reaches both axles. The all-wheel-drive launch can mask how much energy the brakes must dissipate at the next corner.'
        )
      ],
      [
        box(
          'th8hp95',
          'TorqueFlite 8HP95 · 8AT',
          6990,
          false,
          [4.71, 3.14, 2.1, 1.67, 1.29, 1, 0.84, 0.67],
          3.7,
          950,
          'The high-capacity eight-speed sends engine torque through a transfer case. Work out the launch multiplication before adding power.'
        )
      ]
    )
  ]
}
