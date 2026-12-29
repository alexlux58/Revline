# Seven ways to put power down

Try **Dealership → Test drive** on the same course and surface. The prices below are in-game dollars based on historical U.S. launch prices. Cadillac includes destination in its quoted price. Options, taxes, inflation and resale values are outside the simulation. Each picture is a render of the mesh you can rotate in the garage.

| In-game view | Model and U.S. references | Stock output and drive | Price |
| --- | --- | --- | ---: |
| ![Blue CR-V](../public/art/bay-crv.webp) | 2025 Honda CR-V Sport Hybrid 2WD · [Honda price](https://hondanews.com/en-US/releases/release-f43bcac5ded8efe77b071fcb0c09529c-2025-honda-cr-v-pricing-and-epa-ratings) · [specifications](https://www.hondainfocenter.com/2025/cr-v/feature-guide/specifications/) | 204 hp combined · front · two-motor hybrid | $34,350 |
| ![White Civic](../public/art/bay-civicR.webp) | 2025 Honda Civic Type R · [Honda price](https://hondanews.com/en-US/honda-automobiles/releases/release-a0290fb377b9a07ba1686b6591082f20-2025-honda-civic-type-r-pricing-and-epa-ratings) · [specifications](https://hondanews.com/en-US/honda-automobiles/releases/release-a0290fb377b9a07ba1686b65910857e4-2025-honda-civic-type-r-specifications-features) | 315 hp · front · 6-speed manual | $45,595 |
| ![Red Golf GTI](../public/art/bay-gti.webp) | 2025 Volkswagen Golf GTI S · [VW order guide](https://volkswagenorderguides.com/wp-content/uploads/2025/08/2025_Volkswagen_Golf_GTI_Order_Guide.pdf) | 241 hp · front · 7-speed dual clutch | $32,445 |
| ![Lime 911 GT3 RS](../public/art/bay-gt3rs.webp) | 2023 Porsche 911 GT3 RS · [Porsche launch sheet](https://newsroom.porsche.com/dam/jcr%3A4e7dd56a-0c23-4803-816b-56162dd93e8a/78_Purpose-built_for_performance_the_new_Porsche_911_GT3_RS.pdf) | 518 hp · rear · 7-speed dual clutch | $223,800 |
| ![Gold LFA](../public/art/bay-lfa.webp) | 2012 Lexus LFA · [Lexus launch](https://pressroom.lexus.com/lexus-announces-price-of-all-new-lfa-supercar/) | 552 hp · rear · 6-speed automated manual | $375,000 |
| ![Blue CT5-V](../public/art/bay-blackwing.webp) | 2022 Cadillac CT5-V Blackwing · [Cadillac data sheet](https://media.cadillac.com/content/dam/Media/images/US/Vehicles/Cadillac/CT5-V_Blackwing/2022/2022%20Cadillac%20CT5-V%20Blackwing.pdf) · [drive test](https://www.caranddriver.com/reviews/a37418534/2022-cadillac-ct5-v-blackwing-by-the-numbers/) | 668 hp · rear · 6-speed manual or optional 10-speed automatic | $84,990 |
| ![Silver Grand Cherokee](../public/art/bay-trackhawk.webp) | 2018 Jeep Grand Cherokee Trackhawk · [Jeep pricing](https://www.prnewswire.com/news-releases/jeep-announces-pricing-for-2018-grand-cherokee-trackhawk-most-powerful-and-quickest-suv-ever-300500970.html) · [specifications](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2018_JP_GrCherokee_Trackhawk_SP10kge6g0tjfo0bkv87ru3cehu4.pdf) | 707 hp · all wheels · 8-speed automatic | $85,900 |

## Garage experiment

Select the Blackwing. In the Workshop preview the two transmissions. Multiply first gear by final drive to estimate how much torque reaches the axle before losses. Keep tires, road and throttle the same for both runs.

```text
6-speed manual      2.66 × 3.73    9.92 × engine torque   ██████████
10-speed automatic  4.70 × 2.85   13.40 × engine torque   █████████████
```

The automatic's first gear delivers about 35% more axle torque at equal engine torque. Does it accelerate 35% faster? Watch for wheelspin and the first gear change. Tire grip caps the useful force, and a shorter gear runs out of road speed sooner.

## What the models represent

- A hybrid combines power sources with different operating speeds. The CR-V's 335 N·m figure describes the traction motor. Adding the gasoline engine's peak torque to it would misrepresent what reaches the wheels. Revline uses a single equivalent curve and six virtual steps for this e-CVT. Battery charge, regeneration, clutch transitions and motor speed are unmodeled. The course clock measures the game model.
- Game transmission ratios can represent equivalent reductions. The Golf's real gearbox uses multiple final reductions. Gearbox limits, parts prices, tires, inertias, drag, centers of gravity and engine sounds include estimates. Test drives illustrate trends. They cannot certify real-world fit or predict a timed run.
- Six original bodies use cross sections aligned with the axles. The [shape records](../src/lineupDetails.js) define cabin, glass and wheel stations. The [mesh builder](../src/lineupBodies.js) cuts the arches and follows the same surfaces for running lights and trim. Look for the Type R's center triple exhaust, the Lexus triangle and the seven-slot Jeep grille. Cabin details, badges, light signatures and body shapes are simplified.
- The RS reuses the [credited 911 Turbo S body](exotic07.md), with new static wing, vents, rocker trim and different wheel fitment. It retains the donor's front and rear fasciae. Active aero is outside the model. All preview images come from these same meshes.
- [Vehicle data](../src/lineupCars.js) appends seven stable IDs to the original roster. Regenerate only these thumbnails with the Vite development server running on port 5173 and Chrome available.

```sh
node tools/car-previews.mjs crv civicR gti gt3rs lfa blackwing trackhawk
```
