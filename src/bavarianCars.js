// US launch specifications and the limits of the model are in docs/bmw.md.
export function bavarianCars(car, engine, box) {
  return [
    car(
      'b7',
      'BMW',
      'ALPINA B7',
      'xDrive · G12',
      2020,
      141700,
      'sedan',
      'AWD',
      '#055946',
      [2202, 0.742, 1.025, 0.525, 0.357, 3.21, 0.553],
      [
        engine(
          'n63b7',
          'ALPINA N63 4.4L V8',
          22850,
          600,
          800,
          2000,
          5500,
          7000,
          'turbo',
          'Two twin-scroll turbos help hold peak torque from 2,000 to 5,000 rpm. Move the engine speed slider past 5,500 rpm and watch torque fall while power stays flat.',
          { torqueEndRpm: 5000, powerEndRpm: 6500 }
        )
      ],
      [
        box(
          'b7hp76',
          'ALPINA SWITCH-TRONIC · 8AT',
          8150,
          false,
          [5, 3.2, 2.14, 1.72, 1.31, 1, 0.82, 0.64],
          2.81,
          865,
          'ALPINA reinforced the ZF 8HP76 for the B7. First gear and the final drive multiply input torque by 14.05 before losses. Eighth gear reduces engine speed on a long straight.'
        )
      ]
    ),
    car(
      'x6m',
      'BMW',
      'X6 M',
      'Competition · F96',
      2024,
      127200,
      'suv',
      'AWD',
      '#1855ab',
      [2474, 1.012, 1.028, 0.54, 0.372, 2.972, 0.648],
      [
        engine(
          's68',
          'S68 4.4L V8',
          22500,
          617,
          750,
          1800,
          6000,
          7200,
          'turbo',
          'Two turbos sit between the cylinder banks. The M5 Competition also makes 617 hp, but this heavier SUV has more mass to accelerate and slow down.',
          { torqueEndRpm: 5500 }
        )
      ],
      [
        box(
          'x6step',
          'M Steptronic · 8AT',
          8590,
          false,
          [5.5, 3.52, 2.2, 1.72, 1.3, 1, 0.83, 0.64],
          3.15,
          850,
          'A 48-volt motor inside the transmission helps at low speed. Revline uses one power curve for the powertrain and omits battery charge and regeneration. Compare the shorter first gear with the B7.'
        )
      ]
    )
  ]
}
