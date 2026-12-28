# 2023 Ram 1500 TRX

Revline's TRX is an original Three.js model in [src/trx.js](../src/trx.js). The player drives the U.S. Crew Cab 4×4 with the 5 ft 7 in bed. The visual configuration includes bedside graphics, side steps, an open bed and the standard roof profile. All lettering and panels are generated locally. The reference photographs and third-party meshes are outside the game files.

## Proportions

[Ram's 2023 U.S. 1500 specifications, pages 10–11](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2023_RAM_1500_SP2hm4pmdjg37oougooiugcoqvmm.pdf#page=10) give the Crew Cab measurements with separate TRX entries. The table below lists the reference dimensions, independent of the game's collision box.

| Measurement          |   Reference |
| -------------------- | ----------: |
| Wheelbase            |  3,685.5 mm |
| Front track          |  1,892.3 mm |
| Rear track           | 1,882.14 mm |
| Body width           |  2,235.2 mm |
| Height               | 2,054.86 mm |
| Front and rear tires |   325/65R18 |

The game rounds the wheelbase to 3.686 m. Wheel placement and tires live in [src/wheels.js](../src/wheels.js). The fender openings use the same wheelbase and the molded lips span about 2.24 m. The exterior contours, badge typography, cabin, underbody and lamp assemblies are visual approximations.

## Photo references

- [MoparInsiders’ 2023 ordering guide](https://moparinsiders.com/now-open-2023-ram-1500-trx-pricing-options-list/) shows the cab profile, flared arches, lower cladding and optional graphics.
- [MotorTrend's 2023 TRX gallery](https://www.motortrend.com/cars/ram/1500-trx/2023/photos) shows the tailgate stamping, lamp layout and exhaust tips.
- [Carweek's 2023 TRX listing](https://www.carweek.com/vehicle/1C6SRFU93PN585168/2023-ram-1500) shows the forward-facing hood intake, grille and bumper.

## Checking a build

Rotate the truck in the garage and check the three amber scoop markers, the crew cab door seams, the exposed ribbed bed liner and the wraparound lamps. In chase view, braking should brighten both rear LEDs and the center stop lamp together. Each truck owns its paint and geometry buffers so repainting or damaging one leaves the others unchanged.
