// U.S. coupe configurations. Published data and estimated game values are
// separated in docs/euro07.md. The stock gearboxes stay paired to their engines.
export function euroCars(car, engine, box) {
  return [
    car(
      'svj',
      'Lamborghini',
      'Aventador',
      'SVJ · LP 770-4',
      2020,
      525465,
      'sport',
      'AWD',
      '#92d329',
      [1640, 0.78, 1.24, 0.43, 0.347, 2.7, 0.418],
      [
        engine(
          'l539',
          'L539 6.5L V12',
          79800,
          759,
          720,
          6750,
          8500,
          8700,
          'na',
          'This naturally aspirated V12 makes peak power close to redline. Compare the rev drop on an upshift to the twin-turbo 570S.',
          { layout: 'V12' }
        )
      ],
      [
        box(
          'isr7',
          'ISR · 7-speed automated manual',
          32500,
          false,
          [3.91, 2.44, 1.81, 1.46, 1.19, 0.97, 0.89],
          2.86,
          805,
          'A single clutch interrupts torque during shifts. Independent shifting rods help the next gear engage sooner.'
        )
      ]
    ),
    car(
      '570s',
      'McLaren',
      '570S',
      'Coupé · Sports Series',
      2016,
      187300,
      'sport',
      'RWD',
      '#ff7623',
      [1445, 0.64, 1.19, 0.42, 0.336, 2.67, 0.428],
      [
        engine(
          'm838te',
          'M838TE 3.8L V8',
          38400,
          562,
          600,
          5000,
          7500,
          8500,
          'turbo',
          'A compact twin-turbo V8 sits behind the seats. Its torque loads the rear tires, so ease in the throttle on corner exit.'
        )
      ],
      [
        box(
          'ssg7',
          'SSG · 7DCT',
          18700,
          false,
          [3.98, 2.61, 1.9, 1.48, 1.16, 0.91, 0.69],
          3.3,
          675,
          'A second clutch prepares the next ratio. The shift transfers drive between the clutches, shortening the interruption in wheel torque.'
        )
      ]
    ),
    car(
      'db11',
      'Aston Martin',
      'DB11',
      'V12 Coupé',
      2017,
      214820,
      'sport',
      'RWD',
      '#316e86',
      [1851, 0.694, 1.1, 0.51, 0.346, 2.805, 0.477],
      [
        engine(
          'ae31',
          'AE31 5.2L V12',
          43750,
          600,
          700,
          1500,
          6500,
          7200,
          'turbo',
          'A turbo on each bank helps this grand tourer deliver peak torque from low rpm. Compare the launch with the higher-revving Aventador.',
          { layout: 'V12' }
        )
      ],
      [
        box(
          'dbzf8',
          'ZF 8HP · 8AT',
          12600,
          false,
          [4.71, 3.14, 2.11, 1.67, 1.28, 1, 0.84, 0.66],
          2.7,
          805,
          'The rear-mounted transmission places mass over the driven axle. A tall eighth gear lowers engine speed on long straights.'
        )
      ]
    )
  ]
}
