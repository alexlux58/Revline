export function exoticCars(car, engine, box) {
  return [
    car(
      'r8',
      'Audi',
      'R8',
      'V10 plus · quattro',
      2014,
      182595,
      'sport',
      'AWD',
      '#ffbe17',
      [1673, 0.693, 1.175, 0.425, 0.331, 2.65, 0.426],
      [
        engine(
          'fsi52',
          'FSI 5.2L V10',
          28900,
          550,
          540,
          6500,
          8000,
          8500,
          'na',
          'Ten cylinders and a high rev limit let this engine make peak power near redline without boost.'
        )
      ],
      [
        box(
          'dl800',
          'S tronic · 7DCT',
          14650,
          false,
          [3.13, 2.59, 1.88, 1.48, 1.15, 0.9, 0.73],
          3.59,
          665,
          'Two clutches alternate gears. The rear-biased all-wheel-drive system helps put power down.'
        )
      ]
    ),
    car(
      'turboS',
      'Porsche',
      '911 Turbo S',
      'Coupé · 992',
      2021,
      203500,
      'sport',
      'AWD',
      '#a3bece',
      [1649, 0.649, 1.216, 0.39, 0.338, 2.45, 0.419],
      [
        engine(
          'ma238',
          '3.8L flat-six twin turbo',
          34400,
          640,
          800,
          3100,
          6750,
          7200,
          'turbo',
          'Opposing banks keep the engine low. Rearward weight and all-wheel drive give this car exceptional traction off the line.',
          { layout: 'F6' }
        )
      ],
      [
        box(
          'pdk8',
          'PDK · 8DCT',
          17200,
          false,
          [4.89, 3.17, 2.15, 1.56, 1.18, 0.94, 0.76, 0.61],
          3.02,
          900,
          'The short first gear multiplies torque. Tall seventh and eighth gears reduce engine speed when cruising.'
        )
      ]
    ),
    car(
      'one1',
      'Koenigsegg',
      'One:1',
      'Megacar · E85',
      2015,
      2850000,
      'sport',
      'RWD',
      '#d7dcda',
      [1360, 0.72, 1.245, 0.44, 0.344, 2.662, 0.394],
      [
        engine(
          'k50',
          '5.0L V8 twin turbo',
          118000,
          1341,
          1371,
          6000,
          7500,
          8250,
          'turbo',
          'One megawatt on high-ethanol fuel puts a heavy load on the rear tires. Roll into the throttle as you unwind the steering.'
        )
      ],
      [
        box(
          'k7',
          'Paddle shift · 7-speed',
          57000,
          false,
          [3.04, 2.05, 1.49, 1.16, 0.94, 0.78, 0.67],
          3.61,
          1440,
          'Long ratios stretch each gear to limit wheelspin. Compare wheel torque before and after a shift.'
        )
      ]
    )
  ]
}
