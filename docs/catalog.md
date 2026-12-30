# Garage field guide

The garage uses US dollars as play money. Car prices use historical US model-year prices, a collector-market example for the Skyline and a published estimate for the One:1. The 2023 Dodge launch prices include destination and applicable gas-guzzler tax. Other list prices generally exclude destination. Equipment, dealer markup, inflation, tax, shipping and labor vary. This offline catalog contains a snapshot, with no live quotes or checkout.

See [Body & wheels](fitment.md) for the rim, ride height, body kit, widebody, spoiler and hood options, simulated costs and fitment limits.

The [BMW comparison](bmw.md) shows how gearing, mass and traction affect the ALPINA B7, M4, M5 and X6 M over a quarter mile and a half mile.

The [0.12 lineup guide](lineup12.md) includes the launch prices, drivetrain comparison, in-game renders and simulation limits for both Hondas, the Golf GTI, GT3 RS, LFA, Blackwing and Trackhawk.

## Three experiments

1. **Build a Supra.** Choose a 3.0L inline six and the six-speed manual. Switch to the automatic and compare the first gear and final drive. The axle ratio alone can be misleading. First gear multiplies engine torque by 4.11 × 3.46 = 14.22 in the manual and 5.25 × 3.15 = 16.54 in the automatic before losses. A wheel can still run out of grip. Try both over the same distance.
2. **Change a powertrain.** Select a BMW M3 Competition engine package. A 2021 US Competition has 650 newton-meters of peak torque and came with an eight-speed automatic. Fit the matched gearbox. The standard M3 pairs 550 newton-meters with a six-speed manual. Compare shift count, elapsed time and finish speed.
3. **Find the limit.** Set a Challenger R/T Scat Pack Widebody to 10% extra power. The game requires cooling. The calculated torque also exceeds the manual gearbox's simulated limit. Fit a reinforced driveline or reduce power. Run the same car twice and change just the tires. If the launch improves but finish speed barely changes, the launch was likely grip-limited.

## What counts as compatible

A car starts from a specific year and trim. Engine and transmission choices represent **matched packages**, including the necessary donor controls and interfaces unless explicitly blocked. A car keeps its original chassis label after conversion. A factory alternative on the same platform establishes a useful starting point. The simulation does not assess clearances, mounting geometry, wiring diagrams, computer locks, fuel flow, axle fatigue, road legality or safety.

- **Challenger SXT** uses a Pentastar V6. Dodge also built V8 Challengers. Physical fit alone cannot establish whether an SXT drivetrain and electronics would support a V8. The simulation excludes custom SXT-to-V8 fabrication and directs the player to the R/T chassis. A matched 392 HEMI package on the R/T requires cooling and brakes in the game.
- **Hellephant** is a 1,000 hp 426 crate engine. [Mopar's introduction](https://blog.stellantisnorthamerica.com/2018/10/30/holy-hellephant-mopar-unveils-1000-hp-426-hemi-supercharged-crate-engine-at-sema/) targeted older builds. Its [parts sheet](https://www.mopar.com/content/dam/mopar/pdf/store/MOP143119_MOP_SEMA_HeroCard_F2.pdf) listed $29,995 for the engine and $2,265 separately for its installation kit. It appears for comparison only.
- **Mustang GT** can retain the original Coyote and add a [Ford and Whipple supercharger package](https://performanceparts.ford.com/part/M-6066-M8800). The catalog uses the standard-exhaust rating of 800 hp and a fixed calibration. Ford advertises 810 hp with active exhaust. A shell also needs the base engine.
- **Truck names** follow the manufacturers. TRX belongs to Ram and Raptor to Ford. The model approximates their four-wheel-drive systems with both axles driven on pavement. There is no low range or transfer-case simulation.
- **Upgrades** use a matching generic variant for each car. Charge cooling, gearbox strength, load rating, additional brake capacity and the 5% tuning threshold are deliberately simplified game rules. Torque limits, percentage gains, part masses and suspension changes are modeling assumptions. Ratings in the game cannot certify a real build. A final-drive change represents replacement hardware, and brake balance represents an adjustable controller.

## Vehicle references

Power is US mechanical horsepower at the crankshaft for conventional engines. The CR-V uses Honda’s combined system rating. Torque is in newton-meters, converted from pound-feet where needed. Most engines use one point on each published rpm plateau. The B7 and X6 M also model the upper edges of their rated bands. MT means manual, AT means automatic and DCT means dual-clutch transmission. The listed values describe the stock vehicle.

| Model year and trim | Game price | hp | Source |
|---|---:|---:|---|
| 2024 Nissan GT-R Premium | $121,090 | 565 | [Nissan pricing](https://usa.nissannews.com/en-US/releases/2024-nissan-gt-r-pricing?lang=en-US) and [specifications](https://usa.nissannews.com/en-US/releases/2024-nissan-gt-r-press-kit) |
| 2000 Nissan Skyline GT-R V-Spec II | $192,072 | 276 | [Nissan Heritage](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/280_skyline_gt-r_v-spec_ii.html) lists 280 metric hp. [CLASSIC.COM's V-Spec II benchmark](https://www.classic.com/m/nissan/skyline/r34/gt-r/v-spec-ii/) supplies a collector value across 2000–2002. |
| 2023 Toyota GR Supra 3.0 manual | $52,500 | 382 | [Launch price](https://pressroom.toyota.com/power-shift-gr-supra-manual-transmission-now-on-sale-at-us-toyota-dealerships/), [US powertrains](https://www.toyota.com/content/dam/toyota/brochures/pdf/2023/grsupra_ebrochure.pdf), [manual weight](https://www.cars.com/research/toyota-gr_supra-2023/specs/428445/) and [Toyota gear ratios](https://media.toyota.co.uk/wp-content/uploads/sites/5/pdf/220607M-GR-Supra-Tech-Spec.pdf) |
| 2023 BMW M2 | $62,200 | 453 | [BMW M2 release](https://newsroom.bmwgroup.com/americas/the-all-new-bmw-m2-purebred-driving-pleasure-intensely-concentrated) |
| 2021 BMW M3 and M4 Competition | $69,900 and $74,700 | 473 and 503 | [BMW engine, transmission, mass and pricing tables](https://newsroom.bmwgroup.com/americas/the-new-2021-bmw-m3-sedan-and-m4-coupe/) |
| 2021 BMW M5 Competition | $111,100 | 617 | [BMW M5 release](https://newsroom.bmwgroup.com/americas/the-new-2021-bmw-m5-sedan/) |
| 2020 BMW ALPINA B7 xDrive | $141,700 | 600 | [BMW US B7 launch and specifications](https://www.press.bmwgroup.com/usa/article/attachment/T0291804EN_US/430107) |
| 2024 BMW X6 M Competition | $127,200 | 617 | [BMW US X6 M launch and specifications](https://www.press.bmwgroup.com/usa/article/attachment/T0409477EN_US/574979) |
| 2021 Mercedes-AMG C 63 S Coupé | $78,250 | 503 | [Mercedes-Benz USA](https://media.mbusa.com/news/2021-c-class-coupe-quick-reference-guide) and [prior-year gearbox ratios](https://media.mbusa.com/news/2020-mercedes-amg-c-63-coupe-and-c-63-s-coupe-specifications) |
| 2023 Dodge Challenger SXT and R/T | $32,140 and $40,980 | 303 and 375 | [Launch prices](https://www.cars.com/articles/2023-dodge-challenger-charger-orders-open-prices-start-from-low-30000s-458771/) and [Dodge specifications](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2023_DG_Challenger_ChallengerSRT_SP.pdf). The automatic R/T makes 372 hp. |
| 2023 Challenger R/T Scat Pack Widebody and SRT Hellcat Widebody | $53,435 and $77,630 | 485 and 717 | [Launch pricing](https://www.cars.com/articles/2023-dodge-challenger-charger-orders-open-prices-start-from-low-30000s-458771/) includes the respective $5,995 and $6,000 Widebody options in these totals. |
| 2023 Charger R/T and SRT Hellcat Widebody | $43,980 and $79,935 | 370 and 717 | [US launch pricing](https://www.cars.com/articles/2023-dodge-challenger-charger-orders-open-prices-start-from-low-30000s-458771/) and [Canadian Dodge mechanical data](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/CANADA_2023_DG_Charger_ChargerSRT_SP.pdf) |
| 2023 Durango SRT Hellcat | $92,780 | 710 | [Price](https://www.cars.com/articles/2023-dodge-durango-brings-back-srt-hellcat-minor-changes-otherwise-463245/) and [Dodge data](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2023_DG_Durango_DurangoSRT_SP.pdf). The source's two torque units disagree. The game converts 645 lb-ft to 875 N·m. |
| 2017 Dodge Viper GTS | $107,995 | 645 | [Price and weight](https://www.cars.com/research/dodge-viper-2017/specs/385726/) and [Dodge mechanical data](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2017_DG_Viper_SPfla4qp9pu01chim5ofhl9bmqdd.pdf) |
| 2023 Ram 1500 TRX | $84,850 | 702 | [Cars.com technical data](https://www.cars.com/research/ram-1500-2023/specs/428692/) |
| 2024 Ford F-150 Raptor | $78,540 | 450 | [Price](https://www.cars.com/research/ford-f_150-2024/specs/448787/) and [Ford specifications including Raptor R](https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2024/f150/2024%20Ford%20Raptor%20and%20Raptor%20R%20Tech%20Specs.pdf) |
| 2024 Ford Mustang GT | $42,860 | 480 | [Price and output](https://www.cars.com/research/ford-mustang-2024/specs/439075/) and [Ford transmission data](https://media.ford.com/content/dam/fordmedia/North%20America/US/2022/09/14/2024-mustang-technical-specifications.pdf) |
| 2024 Chevrolet Camaro 1SS | $42,300 | 455 | [Cars.com coupe specifications](https://www.cars.com/research/chevrolet-camaro-2024/specs/441907/) |
| 2024 Chevrolet Corvette Stingray 1LT | $68,300 | 490 | [Price and output](https://www.cars.com/research/chevrolet-corvette-2024/specs/), [gearbox ratios](https://media.chevrolet.com/content/dam/Media/documents/INTL/chevrolet/tech-data/corvette-stingray/Chevrolet-Corvette-Stingray-TechSpecs_EN.pdf) and [US axle ratio](https://www.caranddriver.com/chevrolet/corvette/specs/2024/chevrolet_corvette_chevrolet-corvette-coupe_2024). [Chevrolet](https://media.chevrolet.com/content/dam/Media/documents/INTL/chevrolet/2020/vehicles/next-gen-corvette/Tech%20Data_Corvette%20Stingray.pdf) calls 3,366 lb dry weight. The game estimates 1,620 kg ready to drive. |
| 1990 Mazda MX-5 Miata | $13,800 | 116 | [Miata references](japan07.md) |
| 2017 Toyota 86 Base | $26,255 | 205 | [Toyota references](japan07.md) |
| 2009 Nissan 370Z Base | $29,930 | 332 | [Nissan references](japan07.md) |
| 1991 Acura NSX | $60,000 | 270 | [Acura references](japan07.md) |
| 2014 Audi R8 V10 plus | $182,595 | 550 | [Audi references](exotic07.md) |
| 2016 McLaren 570S | $187,300 | 562 | [McLaren references](euro07.md) |
| 2021 Porsche 911 Turbo S | $203,500 | 640 | [Porsche references](exotic07.md) |
| 2017 Aston Martin DB11 V12 | $214,820 | 600 | [Aston Martin references](euro07.md) |
| 2020 Lamborghini Aventador SVJ | $525,465 | 759 | [Lamborghini references](euro07.md) |
| 2015 Koenigsegg One:1 | $2,850,000 | 1,341 | [Koenigsegg references](exotic07.md) |
| 2025 Honda CR-V Sport Hybrid 2WD | $34,350 | 204 combined | [Honda pricing and hybrid specifications](lineup12.md) |
| 2025 Honda Civic Type R | $45,595 | 315 | [Honda pricing and specifications](lineup12.md) |
| 2025 Volkswagen Golf GTI S | $32,445 | 241 | [Volkswagen order guide](lineup12.md) |
| 2023 Porsche 911 GT3 RS | $223,800 | 518 | [Porsche launch sheet](lineup12.md) |
| 2012 Lexus LFA | $375,000 | 552 | [Lexus launch](lineup12.md) |
| 2022 Cadillac CT5-V Blackwing | $84,990 | 668 | [Cadillac data sheet](lineup12.md) |
| 2018 Jeep Grand Cherokee Trackhawk | $85,900 | 707 | [Jeep pricing and specifications](lineup12.md) |

Curb mass, weight distribution, wheelbase and ratios use available specification sheets, with estimates for missing or conflicting values. Effective tire radius, center-of-gravity height, drag area and peak grip are estimates. No individual car has a measured dyno curve in the simulation. See [the dynamics notes](physics.md).

## Custom finishes and tools

[The six instruments](tool-lab.md) have free demonstrations and optional purchases for garage use. Cosmetic prices are game estimates. Paint costs $2,350–4,500 per color and finish, wraps $425–3,150 per design and accent, rims $600 per set and calipers $350 per set. Each can be reused on the same car for free.

## What parts cost

These US examples set the scale of the economy. The game rounds prices and applies each category price across the fleet. The cited physical products are specific to their listed applications and sizes. They are examples for budgeting only.

| Category | Price basis |
|---|---|
| Wet nitrous kit | $1,099 for 50 hp or $1,499 for 100 hp, including the first 10 lb charge. Top up at $9 per lb with the total rounded up to whole dollars. See the [controller and kit guide](race12.md#wet-nitrous-injection). |
| Intake and exhaust | [K&N Challenger 3.6L intake](https://www.knfilters.com/cold-air-intakes/dodge/challenger/3.6l-v6-gas/2023) at $367.99 regular and [Borla 140650](https://www.borla.com/products/dodge-challenger-sxt-cat-back-exhaust-system-140650) at $1,699.99 |
| Summer and track tires | [Pilot Sport 4S in 275/40ZR20](https://www.tirerack.com/tires/tires.jsp?partnum=74YR0PS4SXL&tireMake=Michelin&tireModel=Pilot+Sport+4s) at $1,499.96 per set and [Cup 2 in 285/35ZR20](https://www.tirerack.com/tires/tires.jsp?partnum=835YR0PSC2C2XL&tireMake=Michelin&tireModel=Pilot+Sport+Cup+2+%28240%29) at $2,383.96 |
| Brakes and suspension | Prior-generation Mustang examples from Ford, [M-2300-V six-piston front brakes](https://performanceparts.ford.com/part/M-2300-BUL) at $2,020 in related products and [M-FR3A-M8A handling pack](https://performanceparts.ford.com/part/M-FR3A-M8A) at $2,055 |
| Cooling and driveline | [CSF 8215 BMW heat exchanger](https://csfrace.com/products/8215-bmw-g8x-m3-m4-high-performance-radiator-front-mount-heat-exchanger) at $729 and [Pure 8HP95 transmission upgrade](https://www.puredrivetrainsolutions.com/zf-8hp-transmission-upgrades/p/8hp95-stage-1-transmission-upgrade) from $5,999 |
| Boost and fuel | Illustrative $2,949 budget using a $2,099 [injector set](https://www.amsperformance.com/product/nostrum-s58-and-b58-gen-2-high-flow-injectors/) and $850 for calibration. The two cost references come from different platforms. |
| Engine references | [Mopar's 2020 crate list](https://www.mopar.com/content/dam/mopar/pdf/store/MOP143119_MOP_SEMA_HeroCard_F2.pdf) at $6,550 for a 345 and $10,060 for a 392. [Ford's Gen 4 Mustang engine](https://www.performanceparts.ford.com/part/M-6007-M50D) at $12,650 plus $10,500 for the optional supercharger kit. |
| Calibration | [Ford Raptor calibration](https://www.performanceparts.ford.com/part/M-9603-R35A) at $850. [HP Tuners MPVI4](https://www.hptuners.com/product/mpvi4/) from $399.99 plus $49.99 per credit. Two credits put the illustrative software and interface budget near $500. Actual licensing varies. |
| Workshop | [Dell laptop configurations](https://www.dell.com/en-us/shop/laptop-computers/spd/dell15d15261/d15261_so_11?view=configurations) include $749.99. Harbor Freight lists a [shop crane](https://www.harborfreight.com/material-handling/ropes-chains-hoists/hoists-cranes.html) at $369.99, a [jack](https://www.harborfreight.com/3-ton-low-profile-floor-jack-with-rapid-pump-slate-gray-70482.html) at $169.99 and a [stand pair](https://www.harborfreight.com/automotive/jacks-jack-stands/3-ton-heavy-duty-ratcheting-jack-stands-blue-58344.html) at $54.99. |

Shell prices, foundation systems, unlisted engines, gearboxes, supporting hardware and track calibration costs are estimates. Race winnings and the starting garage are fictional. No tuning files, real vehicle interfaces or payment methods are involved.

To verify the model from the project root, run `node --test tests/catalog.test.mjs`. The tests check stock ratings, drive each car through a simulated quarter mile and exercise compatible and blocked combinations.
