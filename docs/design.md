# Revline design brief

## Optimized prompt

Build an offline, single-player racing and car-building game for desktop Google Chrome on Windows and macOS. A new driver should be able to finish a first race immediately. An enthusiast should be able to start with a bare shell, choose compatible systems, and measure what each change does. Use virtual US dollars only.

- Provide a live calibration screen for the Logitech G29 wheel, throttle, brake, clutch, paddles and six-speed Driving Force Shifter. Learn actual browser inputs, including inverted pedals and held gear positions. Offer keyboard and touch alternatives. Pause on disconnection and focus loss. Distinguish computer and browser input support from console support and steering force feedback.
- Start with specific year and trim combinations for BMW M, Mercedes-AMG, Toyota GR Supra, Nissan Skyline GT-R and GT-R, Dodge Challenger, Charger, Durango and Viper, Ram 1500 TRX, Ford F-150 Raptor and Mustang, Chevrolet Camaro and Corvette. Represent HEMI V8 packages, R/T, Scat Pack, widebody, SRT and Hellcat where appropriate. State which prices and ratings are sourced and which are estimates.
- Show where components belong and explain what they change. Support assembled vehicles and new projects. Require an engine, compatible transmission, brakes, suspension, tires, driveline, cooling, fuel, exhaust and control electronics. Check each package against the chosen chassis and torque capacity. Explain blocked combinations, including an SXT with a HEMI or Hellephant. Distinguish a supported package from a swap that would need custom engineering.
- Let players personalize their garage, own tools, purchase professionally prepared tunes or buy a laptop, interface and tuning software to adjust output. Distinguish mechanical gearing and brake balance changes from software changes. Preview costs, estimated curves and controlled before-and-after results. Save each car’s draft separately from the installed build.
- Use a fixed-time-step physics model for power delivery, grip, braking, aerodynamic drag, transmission ratios, load transfer and steering. Compare the model against published benchmarks and make uncertainty visible. Include a quarter-mile race against the stock vehicle and a timed road circuit with corner cues, telemetry, personal records, and results that pay for the next build.
- Build 13 distinct, offline [city circuits](cities.md) based on recognizable street layouts and landmarks. Show a preview of each route, distance, turn count, current street and minimap. Let the player select one to three AI opponents or race the clock alone. Increase opponent pace and civilian traffic with difficulty. Make empty time trials available at every difficulty. Keep civilians out of the standings and preserve the existing closed courses.
- Push visual and acoustic realism within the Chrome frame budget. Use original high-detail vehicle bodies, animated spectators, live gauges, licensed street photography, real engine recordings where available, and clear descriptions of substitutions. Make driver inputs, grip conditions, collisions and damage visible and audible. Support inspection of impacts with a free camera and provide a lower-cost rendering mode.
- Make the garage walkable in third person. Support orbit, underside and body-off inspection, plus assembling projects directly on a 3D chassis. Tie the parts picker to slow-motion mechanisms, four-stroke timing, ratio selection and calculators.
- Teach diagnosis with original A1–A9 practice cases. Ask players to gather evidence, diagnose a fault and verify a repair. Save progress, reward mastery and distinguish game badges from ASE certification.
- Deliver a portable playable file, editable source, input setup guide, price references and automated checks. Keep progress in the player's local Chrome profile. Avoid external services and purchases.

## What 0.12 adds

- Keep the active engine visible while the player selects a required gearbox. [Build requirements](race12.md) quotes the change including tools and updates the draft before checkout.
- Show a course outline, start lights and a phase label on the first frame after a race request. Reserve the actual clock for the green light.
- Connect a wet nitrous kit to [gearbox demand, a finite bottle and tire grip](physics.md#nitrous-on-the-virtual-bench). Make a blocked request explain itself in the dashboard.
- Compare the [seven new builds](lineup12.md) using rendered previews and historical prices. The CR-V and Civic show two different Honda powertrains. The GT3 RS shows where an existing shell is reused.
- Walk the garage with [animated crew](garage.md). Train on [45 original cases and nine signal labs](academy.md). Keep [music controls](audio.md#revline-radio) separate from vehicle sound.

## Suggestions and next priorities

1. **Test the physical rig before expanding the car list.** Record which axes Chrome exposes on each computer. Check for independent pedals, reversed brake travel, a steady center, neutral and all seven shifter positions. If Chrome cannot see a channel, the game cannot calibrate it. Try Windows first. Evaluate an optional native helper only if hardware testing establishes a need for more inputs or steering torque.
2. **Validate one configuration deeply.** Start with a six-speed Supra. Match the exact trim, tires and mass to a documented test, compare acceleration and stopping distance, and gather cornering data. Adjust the model against held-out runs before copying changes across the lineup.
3. **Expand the build lessons.** Add oil and coolant temperature, tire temperature, transient boost, clutch slip, fade and part wear. Make the consequences measurable in repeated laps. Add real component dimensions and approved donor packages before expanding fabrication options.
4. **Keep saves portable.** Guest drivers can already [export and restore backups](accounts.md) across browsers. Keep the public build guest-only and store local accounts outside the web root. A timed ghost replay could help isolate setup gains from steering differences. All purchases remain fictional.


## Next realism milestones

Record a stock GT-R under load and on overrun with synchronized RPM, intake, cabin and exhaust channels. Match one trim and year before extending the recording session to more cars. Compare the game with measurements using the same gear and RPM.

For geographic accuracy, select one district and acquire licensed surveyed road elevations, footprints, curb profiles and street-level reference sets. Verify intersections, gradients and sight lines side by side. Keep the existing compact routes available as separate events so old records retain their meaning.

Structural crash simulation would need deformable components, suspension and wheel contacts in three dimensions, energy calibration against measured data and a separate performance budget. Keep the visual damage model separate from any engineering claims.
