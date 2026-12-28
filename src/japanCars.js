// U.S. stock builds. The matching parts prices are estimates in game dollars.
export function japanCars(car, engine, box) {
  return [
    car(
      'miata',
      'Mazda',
      'MX-5 Miata',
      'Roadster · NA',
      1990,
      13800,
      'sport',
      'RWD',
      '#18aec6',
      [980, 0.644, 0.938, 0.518, 0.289, 2.266, 0.439],
      [
        engine(
          'b6ze',
          'B6-ZE 1.6L I4',
          2240,
          116,
          136,
          5500,
          6500,
          7000,
          'na',
          'A light chassis makes each pound saved count. Compare the quarter-mile prediction before and after fitting a lighter exhaust.'
        )
      ],
      [
        box(
          'na5',
          'NA · 5MT',
          1330,
          true,
          [3.136, 1.888, 1.33, 1, 0.814],
          4.3,
          176,
          'Fourth gear drives straight through. In fifth the output shaft spins faster than the input, lowering highway rpm.'
        )
      ]
    ),
    car(
      'gt86',
      'Toyota',
      '86',
      'Base · ZN6',
      2017,
      26255,
      'sport',
      'RWD',
      '#ee5328',
      [1251, 0.542, 0.965, 0.533, 0.316, 2.57, 0.46],
      [
        engine(
          'fa20',
          'FA20 2.0L F4',
          4820,
          205,
          212,
          6400,
          7000,
          7400,
          'na',
          'Opposing cylinders lie flat. This puts the heads low and leaves room for a short hood.',
          { layout: 'F4' }
        )
      ],
      [
        box(
          'tl70',
          'TL70 · 6MT',
          2675,
          true,
          [3.626, 2.188, 1.541, 1.213, 1, 0.767],
          4.3,
          260,
          'A shorter 4.30 axle helps the manual 86 accelerate. Compare wheel torque with a taller final drive in Tuning.'
        )
      ]
    ),
    car(
      'z370',
      'Nissan',
      '370Z',
      'Base · Z34',
      2009,
      29930,
      'sport',
      'RWD',
      '#e8bf11',
      [1466, 0.617, 1.014, 0.54, 0.339, 2.55, 0.479],
      [
        engine(
          'vq37',
          'VQ37VHR 3.7L V6',
          5620,
          332,
          366,
          5200,
          7000,
          7500,
          'na',
          'Variable valve lift changes how far the intake valves open, helping the engine breathe across its rev range.'
        )
      ],
      [
        box(
          'jk41',
          'FS6R31A · 6MT',
          2920,
          true,
          [3.794, 2.324, 1.624, 1.271, 1, 0.794],
          3.692,
          436,
          'The six-speed manual has a taller first gear than the automatic. Multiply first by the axle ratio to compare launches.'
        ),
        box(
          're7r',
          'RE7R01A · 7AT',
          3480,
          false,
          [4.924, 3.194, 2.043, 1.412, 1, 0.862, 0.772],
          3.357,
          460,
          'Seven ratios and a shorter first gear give the engine more leverage at launch.',
          { kg: 17 }
        )
      ]
    ),
    car(
      'nsx',
      'Acura',
      'NSX',
      'Coupe · NA1',
      1991,
      60000,
      'sport',
      'RWD',
      '#ee1824',
      [1365, 0.575, 0.995, 0.42, 0.308, 2.53, 0.422],
      [
        engine(
          'c30a',
          'C30A 3.0L V6',
          9640,
          270,
          285,
          5300,
          7100,
          8000,
          'na',
          'The V6 sits across the car behind the seats. More static load on the rear tires improves launch grip.'
        )
      ],
      [
        box(
          'nsx5',
          'NA1 · 5MT',
          5860,
          true,
          [3.071, 1.727, 1.23, 0.967, 0.771],
          4.062,
          348,
          'A transaxle combines the transmission and differential next to the mid-mounted V6. Watch the large rpm drop when moving up from first.'
        )
      ]
    )
  ]
}
