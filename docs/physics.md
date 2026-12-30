# How Revline simulates a car

Try two quarter-mile runs in the same car with the same transmission. On the second run, fit higher-grip tires and leave power unchanged. A rear-drive car that reaches its traction limit early can launch faster. A car already limited by engine power may gain little. Now shorten the final drive and compare the time again. More wheel torque can also bring the next shift forward, costing time.

## Racing other drivers

The player and the stock quarter-mile opponent run the vehicle model below. On circuits, computer racers and civilian cars follow the same centerline geometry used by the player, offset into individual lanes. They use a simpler model for turning and acceleration. Rival cars represent drivers in the player's performance class. Their external body styles are visual identifiers.

Higher difficulty gives rivals shorter reaction delays, more available acceleration, later braking and faster cornering. Each driver looks ahead at turn radii and uses the distance to a bend to decide when to slow down. A tighter inside lane needs a lower speed. Rivals check for gaps and may change lanes to pass. Their performance limits stay fixed throughout the lap.

Civilian cars move with the flow of the race at up to about 23–33 mph on straights. Their drivers leave following distance, slow for corners and stay in their lanes. They do not compete or count toward a win. Streets form a loop without cross traffic or oncoming vehicles. Animated spectators stay behind the barriers. The [contact model](crashes.md) resolves impacts with cars and the walls at each step. It changes longitudinal velocity, lateral velocity and yaw. A separate visual pass crushes the affected body panels.

On wet city roads, tire force limits, AI braking, launch and cornering limits use 76% of their dry values. AI straight-line speeds scale by the square root of that fraction. The reference time uses those same limits. Wet-road grip is independent of leaving the asphalt. The model applies a uniform reduction across the road. It omits standing-water depth, hydroplaning and tire temperature.

The race clock starts on green. The game adds recovery penalties to the player's time before deciding the final order. Solo targets use the course geometry, performance class, difficulty and traffic setting. The Alpine Normal target remains 75 seconds. Quarter-mile targets use the selected model's stock run plus a difficulty allowance.

## From the engine to the road

[The vehicle model](../src/physics.js) runs at 120 steps per simulated second. Internally it uses metres, seconds, kilograms, radians and newton-metres. Engine speed is in revolutions per minute (rpm). One output horsepower is approximately 745.70 watts.

1. **Engine.** A smooth estimated torque curve passes through rated peak torque and the torque implied by rated peak power. The curve falls beyond that speed. The published peak numbers alone cannot tell us the shape between them.
2. **Gearing.** Wheel force before tire limits equals engine torque × gear ratio × final drive × driveline efficiency ÷ tire radius. With 400 N·m, 3.0 first gear, 3.5 final drive, 89% efficiency and a 0.34 m radius, the result is about 11,000 N. An all-wheel-drive car uses an estimated 84% efficiency and shares torque according to axle loads. A rear-drive car applies the entire drive demand at the back. A front-drive car applies it at the front. In a Civic Type R, for example, the front tires must share their available grip between turning and acceleration. The CR-V uses an [equivalent hybrid curve](lineup12.md#what-the-models-represent) and virtual ratios.
3. **Weight transfer.** Acceleration moves load rearward by approximately mass × acceleration × center-of-gravity height ÷ wheelbase. Braking reverses that change. The model smooths the load response and places bounds on it. It keeps both axles on the ground.
4. **Tires.** The front tires turn together. The angle between a tire's heading and the velocity of its contact patch is its slip angle. Lateral force builds with slip and flattens near the estimated friction limit. Steering and acceleration or braking share that limit at each axle. The model uses up to 11% extra longitudinal grip on performance rear-drive tires under power. This is an empirical calibration. The underlying approach follows [Stanford's discussion of single-track vehicle models and combined tire forces](https://ddl.stanford.edu/sites/g/files/sbiybj25996/files/media/file/marty_avec2018_fullpaper_0.pdf).
5. **Motion.** The forces change forward and lateral velocity. Their moments about the center of gravity rotate the car. The code rotates velocity into the new vehicle frame each step. Air resistance uses [NASA's drag equation](https://www1.grc.nasa.gov/wp-content/uploads/drag-equation.slide_.pdf) with estimated drag area and air density of 1.225 kg/m³. Rough surfaces reduce grip and add rolling resistance.

## Driver aids

- Automatic mode changes shift points with pedal position. On the keyboard, a brake application begun while moving holds the car at rest. Release the key and hold it again for about 0.4 seconds to reverse. A brake pedal held at rest still selects reverse. Throttle stops reversing and returns to first gear.
- Paddle mode lets the driver request individual shifts. Downshifting through first selects neutral and then reverse. Unsafe shifts are rejected.
- [H-pattern practice](engineering/driving.md#how-to-drive-manual) requires at least 65% clutch input at the moment a different forward or reverse gear is requested. This applies to every transmission. A rejected request needs a fresh selection. Neutral is always available. The clutch pedal progressively reduces transmitted force to zero at full depression. Automatic and Paddles handle clutch operation.
- A calibrated wheel maps its full travel to about ±31° of front tire steering. Steering keys have a speed-dependent limit and faster turn-in, countersteering and return to center. Pressing the brake key cancels keyboard throttle. Braking and turning with keys preserves additional lateral grip for direction changes. See [Keyboard driving](keyboard.md).
- Traction control and anti-lock braking limit tire forces directly. A simplified stability aid trades front cornering force for braking when rear slip builds. Pulling the handbrake reduces rear lateral grip and disables that aid. Real electronic stability control can brake individual wheels, as [NHTSA explains in its stability control rule](https://www.nhtsa.gov/sites/nhtsa.gov/files/fmvss/ESC_FR_03_2007.pdf#page=37).

## Nitrous on the virtual bench

A wet kit meters both additional fuel and nitrous oxide. Revline assumes the fuel side is matched and models the extra power separately. The stock dyno curve remains visible with a kit installed. Use the [interactive engineering lab](engineering/README.md) to compare the two kits under the same conditions or follow the [in-game controls](race12.md).

```text
Driver requests power ──→ gear, throttle, rpm and damage checks
                                     │
                                 allowed?
                       no ↙                     ↘ yes
          status explains the cut       ramp flow over 0.55 s
                                                 │
                                   pressure and charge limit hp
                                                 │
                         subtract charge, add torque before gearing
```

At 5,000 rpm a nominal 50 hp contribution would add about 71 N·m before the transmission. The calculation is `7,121 × 50 ÷ 5,000`. The [controller](../src/nitrous.js) subtracts `delivered hp × elapsed seconds ÷ 1,000` pounds. At a constant 50 hp that would use 0.05 lb per second. The actual trace ramps, fades as pressure drops and can cut out early. Release the request after a 12-second burst to reset its timer. The [engine step](../src/physics.js) adds only delivered torque. Tire grip can still cap acceleration.

The workshop estimates gearbox demand conservatively. It adds the nominal shot's torque at the lowest permitted rpm to the configured peak engine torque. These peaks can occur at different speeds. Bottle pressure is a dimensionless game value that recovers toward one. The simulation omits individual cylinder conditions, measured bottle temperature, knock and fuel pressure. Treat the thresholds as game rules.

## What the tests establish

From the game folder run `node --test tests/physics.test.mjs tests/track.test.mjs`. The tests cover power, gearing, shifts, direction changes, brake balance, surface grip, handling and track geometry. Simulated analog and digital steering drivers each complete the 1,428 m circuit with every stock car. This checks software behavior independently of any physical wheel.

The independent test fixtures below approximate instrumented road tests. They deliberately use fixed inputs so future edits to the playable catalog cannot quietly move the benchmark. The game and the road tests use different equipment, launch methods, ambient conditions and timing. For example, the Mustang report subtracts a one-foot rollout of 0.3 seconds. The simulation starts at rest and records instantaneous speed at 402.336 m. Use these as rough comparisons.

| Reference vehicle | Simulated 0–60 mph | Reported 0–60 mph | Simulated quarter mile | Reported quarter mile |
| --- | ---: | ---: | ---: | ---: |
| [2015 Dodge Challenger V6, 305 hp](https://www.caranddriver.com/reviews/a15109479/2015-dodge-challenger-v-6-8-speed-test-review/) | 5.66 s | 6.2 s | 14.29 s | 14.7 s |
| [2024 Mustang GT manual, 486 hp](https://www.caranddriver.com/reviews/a44892132/2024-ford-mustang-gt-test/) | 4.35 s | 4.2 s | 12.44 s | 12.5 s |
| [2018 Nissan GT-R Track Edition, 565 hp](https://www.caranddriver.com/reviews/a23405694/2018-nissan-gt-r-by-the-numbers/) | 3.22 s | 2.9 s | 11.40 s | 11.1 s |

The Challenger reference runs about half a second quicker than the published 0–60 result. The GT-R reference runs about a third of a second slower. The tests tolerate these errors and guard against larger regressions. Matching a few acceleration times does not validate a car's handling.

## Exterior setup

The [Body & wheels studio](fitment.md) uses the same vehicle specification for its meters, free drives and paid installations. Added mass shifts the static weight distribution according to its location. Wheel inertia contributes an equivalent translating mass. The height control moves the center of gravity by the selected vertical offset. The game approximates a wider track and matched tires with a grip adjustment.

Dynamic pressure is half the air density times speed squared. Multiply that pressure by the drag area to get air resistance. Front and rear aero parts have separate effective areas. Their forces increase the corresponding axle’s available tire load. The displayed downforce represents the added parts relative to the base body. These values are estimates and cannot predict the behavior of real aero kits.

## Alignment and wheel travel

[Alignment and tire wear](alignment.md) gives a reproducible exercise for a turn and a city crossing. The [contact model](../src/clearance.js) samples tire position at all four corners. The [suspension and tire model](../src/tireDynamics.js) uses a compression estimate of 0.70 × bump height / √(spring rate relative to stock), plus travel from pitch and roll loads. Race road inputs arrive at each wheel independently. The stationary studio isolates steering and bump travel without acceleration loads.

The physics step evaluates clearance at 120 Hz. Tire-to-body overlap adds drag, increases wear and reduces available force at the affected axle. The visual body follows the wheel positions using damped pitch and roll. The studio uses the same steering and compression model to draw its test stands and suspension cutaway. Tire wear persists for each car and compound. Tire life is accelerated for gameplay.

## Limits

This is a two-axle learning simulator with four separate tire condition and travel estimates. Grip, inertia, aerodynamic area, center-of-gravity height, spring response, wear, losses and shift delays include estimates. The model omits independent wheel speeds, detailed wheel hop, thermal effects, component-level engine failures, boost transients, full clutch dynamics, stalling, torque-converter multiplication and factory road speed governors. Cooling and driveline upgrades act as compatibility checks. Brake bias, final-drive changes and power adjustments affect the simulated forces. The settings cannot establish real-world mechanical fitment, safe engine calibration or braking performance.
