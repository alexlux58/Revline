# How a keypress becomes a lap

[Engineering guide](README.md) · [Keyboard](../keyboard.md) · [Drive manual](#how-to-drive-manual) · [Logitech G29 calibration](#logitech-g29-calibration) · [Reproduce the run in Chrome](../../tests/keyboard-browser.mjs)

**What should happen if you press S at 90 mph while still holding W?** On a dry road, the stock GT-R sheds about 24 mph in the first second. The easiest way to understand the code is to follow that one event. Start in **Downtown LA → Solo → Easy**, with automatic shifting and a dry road.

| Before you brake | After you slow down and steer |
| --- | --- |
| ![GT-R on Grand Avenue at 90 mph with the accelerator active](../previews/keyboard-fast.png) | ![GT-R on 1st Street at 72 mph after the first bend with a 48 mph target for the next turn](../previews/keyboard-exit.png) |
| Read the speed and pedal bars at bottom right. | Compare the suggested speed above the road with your actual speed. |

These frames come from a cornering run. The controlled experiment below starts braking earlier to isolate one second of pedal response.

## 1. Follow the signal

The race begins in [`main.js` → `start`](../../src/main.js). A car's installed parts become a specification, the event settings become a plan, and [`runRace`](../../src/race.js) creates a **heat**, the live state of one race. Look for `heat.player` when you want the car's actual state.

```mermaid
flowchart TD
    K["Chrome keydown and keyup"] --> Q["controls.js · timestamped queue"]
    Q --> R["race.js · frame reads input for the next tick"]
    R --> H["heat.js · tick samples road and damage"]
    H --> V["physics.js · stepVehicle"]
    V --> T["tireDynamics.js · four clearances and wear values"]
    T --> F["physics.js · two axle forces and new pose"]
    F --> C["heat.js · progress, traffic, contacts and finish"]
    C -->|More time to simulate| R
    C -->|Ready to draw| G["drivingGuide.js · next bend"]
    G --> D["view.js, engineAudio.js and race.js · picture, sound and instruments"]
    C -->|Lap complete| P["main.js · apply event reward and save"]
```

**A tick is one update of the simulation.** [`heat.js`](../../src/heat.js) sets `STEP = 1 / 120` second, about 8.33 ms. The browser chooses when to draw. [`frame(now)`](../../src/race.js) accumulates elapsed time and spends it in whole ticks, keeping any remainder. A frame arriving after 33.33 ms typically advances four ticks. A stall contributes at most 220 ms, so very slow rendering can make simulated time fall behind wall time.

Suppose you tap S between two drawings. [`controls.js`](../../src/controls.js) queues the press and release with their timestamps. Each tick reads the events due by its own end time. A 12 ms minimum before processing a queued release preserves even a very short tap across two ticks.

```text
Elapsed time       0         8.33       16.67       25.00       33.33 ms
Browser frame      ●                                                ●
S key                 ↓ press at 5 ms     ↑ release at 18 ms
Brake sampled                  1           1           0           0
```

The two end frames alone would both show the key up. The queue preserves the braking in between. [The keyboard tests](../../tests/keyboard.test.mjs) deliver the same taps at different frame intervals.

## 2. Separate the request from the response

The input object answers “what did the driver request?” The vehicle answers “what did the simulation apply?” Set a breakpoint in [`stepVehicle`](../../src/physics.js) just after `v.brake = brake` to compare them.

| During the experiment | Before the physics step | After pedal arbitration |
| --- | --- | --- |
| W held | `input.throttle = 1` | `v.throttle = 0` |
| S pressed | `input.brake = 1`, `input.digitalBrake = true` | `v.brake = 1` |
| Automatic gearbox | Moving forward in third | `v.reverseBlocked = true` |

The digital brake takes priority. Once stopped, release W and keep S held to stay still. Release S, then hold it again for about 0.4 seconds to enter reverse. A mapped analog brake pedal can engage reverse by staying down at rest. [Wheel calibration and shift modes](../controls.md) explain the device side.

The same distinction matters to the picture and sound. [`race.js`](../../src/race.js) shows the applied pedal levels while moving, [`view.js`](../../src/view.js) drives the brake lamps and [`engineAudio.js`](../../src/engineAudio.js) uses the applied throttle. If the brake bar lights but the gas bar also stays full, inspect `digitalBrake` before changing tire grip.

### Try the same car on two surfaces

After `npm ci`, run this in macOS Terminal from the repository root. It uses the actual [event planner](../../src/events.js) and race simulation in memory. The loop feeds the same values that the keyboard adapter would produce. It opens no browser and writes no saved progress.

```sh
node --input-type=module <<'JS'
import { cars, specFor } from './src/catalog.js'
import { createHeat } from './src/heat.js'
import { setup, racePlan } from './src/events.js'

const spec = specFor(cars.find(c => c.id === 'gtr'))
const keys = { mode: 'auto', throttle: 1, digitalSteer: true }
const digitalBrake = true
for (const wet of [false, true]) {
  const event = setup({ id: 'la', mode: 'solo', level: 0, wet })
  const heat = createHeat(spec, racePlan(event, spec), false)
  const v = heat.player
  const mph = () => (v.speed * 2.23694).toFixed(1)
  while (v.speed < 90 * 0.44704 && heat.elapsed < 15) heat.tick(keys)
  const start = mph()
  for (let i = 0; i < 120; i++) heat.tick({ ...keys, brake: 1, digitalBrake })
  console.log({ wet, start, finish: mph(), gas: v.throttle, brake: v.brake, abs: v.abs })
}
JS
```

| Expected in 0.12 | Start | After 120 ticks | Gas | Brake | Anti-lock braking (ABS) at final tick |
| --- | ---: | ---: | ---: | ---: | --- |
| Dry | 90.1 mph | 66.0 mph | 0 | 1 | Active |
| Wet | 90.0 mph | 71.2 mph | 0 | 1 | Active |

The loop waits for the first tick at or above 90 mph. Starting both tests at the same elapsed time would mix launch performance into the comparison.

**Introduce a fault.** Predict the result if the simulation loses the information that S came from a key. Change only `const digitalBrake = true` to `false` and repeat. Both pedals now read 1 and the dry run finishes at **76.3 mph**. The numerical brake demand never changed. The engine is still driving the wheels. Restore `true` and confirm 66.0 mph. To include real Chrome key events, build once with `npm run build` and run [`npm run check:keyboard`](../../tests/keyboard-browser.mjs).

## 3. Work from engine torque to tire force

[`specFor`](../../src/catalog.js) supplies the GT-R's ratios, mass, tire radius and engine rating. [`physics.js`](../../src/physics.js) estimates torque between the rated peaks. The automatic gearbox varies its upshift threshold with throttle. A shift briefly cuts drive, and a downshift that would exceed redline is rejected. In [H-pattern practice](#how-to-drive-manual), every car needs at least 65% clutch travel before you select a new forward gear or reverse.

Consider a separate **first-gear** example at peak torque, full throttle, clutch engaged and no shift cut. A gear multiplies torque. The tire's radius turns torque into a force at the road.

```text
633 N·m × 4.056 first gear × 3.7 final drive × 0.84 efficiency
─────────────────────────────────────────────────────────────  ≈ 23,264 N requested
                     0.343 m tire radius

1.12 grip × 1,785 kg × 9.80665 m/s²                           ≈ 19,605 N available
```

The second line estimates straight-line grip on level dry asphalt with fresh stock tires, ignoring aerodynamic load. Even before turning, the engine can request more than the tires can transmit. The game caps forces at each axle. It then subtracts drag and rolling resistance, divides by effective mass, and integrates acceleration over the tick. This is why more power may barely change the first few metres of a launch.

**Why does braking affect steering?** The front tires point into the turn. Their **slip angle** measures the difference between where they point and the direction their contact patch travels. A larger slip angle requests more sideways force up to a limit. Braking spends part of the same grip. The `tire` function reduces the force available along one axis as demand on the other rises. The game flags ABS or traction control when it caps the demand. It does not simulate a hydraulic pump pulsing each caliper.

**Why do short taps work?** `steering` sets a speed-dependent keyboard angle limit of `0.035 + 0.5 / (1 + (speed / 10.6)²)` radians, with speed in metres per second. That is about 8.2° at 45 mph and 3.9° at 90 mph. The tires ease toward that limit. Releasing or reversing direction uses a faster response. A calibrated wheel has its own mapping.

**How do four tires feed two axles?** [`roadProfile`](../../src/heat.js) measures the road under each wheel. [`stepTires`](../../src/tireDynamics.js) combines those heights with estimated pitch and roll, checks [clearance](../../src/clearance.js) and updates wear separately at each corner. A negative gap means rubbing. It adds resistance and wear and reduces grip. The game combines left and right grip for each axle, then solves for forward motion, sideways motion and yaw, the rotation of the whole car about its vertical axis. Wear is accelerated for short races. The baseline distance scale is 80 km per set.

### Follow a nitrous request

Install a [compatible wet kit](garage.md#how-a-warning-becomes-a-button) and start a run. A wet kit represents extra fuel delivered with nitrous oxide. In the game, hold **X** at full throttle in second gear or higher, use the **NOS** touch control or bind **Nitrous** on a wheel. Check the dashboard before assuming a key failed.

```mermaid
flowchart TD
  Key["controls.js · nitrous input"] --> Gate{"Can the controller spray?"}
  Gate -->|No| Lock["Show the reason and set flow to zero"]
  Gate -->|Yes| Flow["Ramp flow and account for bottle pressure"]
  Flow --> Use["Consume charge and report added hp"]
  Use --> Engine["Convert hp to crankshaft torque"]
  Engine --> Wheels["Apply gearing, efficiency and tire limits"]
  Use --> Display["Show remaining charge and added power"]
  Lock --> Display
```

The [controller](../../src/nitrous.js#L33-L83) checks brake, handbrake, gear, clutch, shift state, applied throttle, damage, bottle condition and engine speed. The 50 hp kit starts at 3,200 rpm, the 100 hp kit at 3,600 rpm. Both cut off when the engine comes within 300 rpm of its redline. A continuous burst is limited to 12 seconds. Release X before requesting another.

In [the engine calculation](../../src/physics.js#L146-L165), added torque in N·m is `7,121 × added hp ÷ rpm`. At 5,000 rpm, an ideal 100 hp would give about 142.4 N·m. The game takes 0.55 seconds to reach full flow, then models a pressure drop as the bottle cools. Grip still limits wheel force. These thresholds and estimates describe game behavior only.

**Run the experiment.** Open [the offline lab](lab.html) and choose **Nitrous**. The virtual bench fixes engine speed at 5,000 rpm in third gear. [The sampler](measure.mjs) calls the game controller 120 times per second, recording every twelfth result. Compare the 100 hp kit at these times.

| Time | Hold X | Release X from 4 to 6 s | What changed? |
| ---: | ---: | ---: | --- |
| 0.1 s | +18.2 hp | +18.2 hp | Both valves are opening |
| 5.0 s | +97.0 hp | +0.0 hp | Only the second request stopped |
| 13.0 s | +0.0 hp | +94.4 hp | The first controller asks for a release |

At 13 seconds, the first bottle still has 8.87 lb. The second one has 8.99 lb. [The save chapter](saves.md#which-numbers-survive-a-race) explains what carries into another race.

## 4. Read the first right turn

![At 104 mph on Grand Avenue the guide recommends braking for a 53 mph right turn 354 feet ahead](../previews/keyboard-zone.png)

The large **53** above the road is a target. The **104** at lower right is current speed. The **354 ft** measures the remaining gap to the bend, which starts 398 m along [the LA route](../../src/cities.js). It is possible to be inside the braking zone already.

[`drivingGuide.js`](../../src/drivingGuide.js) looks for the next significant arc. For this stock GT-R on fresh tires with no damage, the first arc's radius is 72 m and the alignment factor is 1.

| Calculation at the same approach speed of 46 m/s (103 mph) | Dry | Wet |
| --- | ---: | ---: |
| Effective grip, stock grip × event adhesion | 1.12 | 0.8512 |
| Target speed, √(6.95 × grip × alignment factor × radius) | 23.67 m/s ≈ 53 mph | 20.64 m/s ≈ 46 mph |
| Estimated deceleration, 8.1 × smaller of grip and brake rating | 8.10 m/s² | 6.89 m/s² |
| Brake distance, (speed² − target²) ÷ (2 × deceleration) + 0.47 × speed | 117.6 m | 144.2 m |

The guide budgets 0.47 seconds for response and asks you to lift before braking. The constants are tuning choices. The actual tire solver still determines how far the car travels. Wear and damage reduce the estimate. The arrows cannot account for a car blocking the apex. Press **L** to toggle the arrows and watch the corner prompt continue working.

## 5. Resolve traffic, contacts and the finish

1. **Find the car.** `track.nearest(x, z)` converts world position to metres along the route and a sideways offset. [`progressDelta`](../../src/events.js) wraps signed travel at the lap seam. On a 2,000 m example loop, going from 1,998 m to 3 m adds 5 m. Backing across the same line subtracts 5 m.
2. **Move other drivers.** [`traffic.js`](../../src/traffic.js) projects allowable speed backward from upcoming turns. Rivals check gaps and reserve space while passing. Civilian drivers follow lanes and never count toward rank. City levels allow 0, 4, 10 or 18 civilian cars when traffic is enabled. A drag rival uses a separate stock vehicle simulation.
3. **Resolve contact.** [`impacts.js`](../../src/impacts.js) checks rotated vehicle rectangles for overlap. A push at the contact point changes velocity and can spin the car. Damage depends on the resulting change in velocity. The next tick reduces available throttle and grip. [Panel dents](../../src/crashVisuals.js) are a visual approximation. This planar model cannot predict real crash damage.
4. **Score the event.** [`finish`](../../src/heat.js) adds penalties, including two seconds per recovery. First place wins against rivals. Solo time must be strictly below the target. [`main.js`](../../src/main.js) calls [`reward`](../../src/economy.js) for an owned car and saves the result. Test drives leave your balance, tires and bottle unchanged.

To inspect a specific failure, start with the closest test. [Keyboard timing](../../tests/keyboard.test.mjs), [guide and camera](../../tests/drivingGuide.test.mjs), [tire wear](../../tests/heat-wear.test.mjs), [traffic](../../tests/traffic.test.mjs) and [impacts](../../tests/impacts.test.mjs) run without a physical wheel. For the equations and calibration limits, continue with [vehicle physics](../physics.md), [alignment](../alignment.md) and [crashes](../crashes.md).

## Read a drag time slip

Select **Race → Drag race → Half mile**. The [track builder](../../src/track.js) places the finish at 804.672 m. In [the race simulation](../../src/heat.js), the first physics step to reach each marker captures elapsed time since green and the car’s speed. The official time adds any recovery penalties.

![Half-mile finish with the four timing points](../previews/drag-slip.jpg)

Use **60 ft** to compare launch grip. Subtract the quarter-mile time from the half-mile time to isolate the second half of the run. A car can lose at the launch and gain the lead at speed. Predict which of the M4 and X6 M will do that, then [run both cars](../bmw.md).

## Logitech G29 calibration

**Start by watching the steering value change.** On our Mac, Chrome listed the G29 and the pedals worked while steering was stuck. Open the [AlexFlux garage](https://www.alexflux.com/demos/garage/index.html), click inside the game, press a wheel button and open **Driving controls → Input device → G29**. Expand **Raw signals**. Turn the rim a little each way. If the value stays fixed, check the connection before clicking **Map**.

We calibrated a G29 Driving Force Racing Wheel with its three pedals and Driving Force Shifter in Chrome on macOS. Revline 0.12 learned **15 distinct inputs**. We used **H-pattern**, **Full wheel travel** and a **2% dead zone**. The diagram shows the channels Chrome exposed on this setup. Use the ones that move on yours.

![G29 driver’s view. Steering A0. Left to right, clutch A1, brake A5 and throttle A2. First through sixth are B12 through B17. Push down for reverse B18.](g29.svg)

### How we mapped each control

For a fresh setup, connect the pedals and shifter to the unplugged base. Connect its power supply and USB. Keep the rim clear during startup. Once the wheel settles, press and release each pedal once. Before **each** mapping, center the rim, lift both feet and leave the lever in the loose middle strip. Click **Map** on one row and move only that control. The game samples its resting position when you click.

| Order | Physical action | Revline channel |
| --- | --- | --- |
| 1 · Steering | Gently turn fully **right first**, fully left, then center. Avoid forcing the stops. | A0 |
| 2 · Throttle | Press the far **right** pedal fully, hold for two seconds, then release. | A2 |
| 3 · Brake | Apply firm, comfortable pressure to the **middle** pedal, hold and release. | A5 |
| 4 · Clutch | Press the far **left** pedal through its travel, hold and release. | A1 |
| 5–6 · First and second | Move left, then away for 1st or toward you for 2nd. | 1st B12 · 2nd B13 |
| 7–8 · Third and fourth | Let the lever center. Push straight away for 3rd or pull straight back for 4th. | 3rd B14 · 4th B15 |
| 9–10 · Fifth and sixth | Move right with the knob at normal height. Push away for 5th or pull back for 6th. | 5th B16 · 6th B17 |
| 11 · Reverse | From neutral, press the knob **down**, keep it down, move right and pull back. Return to neutral and let it rise. | R B18 |
| 12–13 · Paddles | Pull and release the left paddle for downshift, then map the right for upshift. | Left B5 · Right B4 |
| 14 · Handbrake | Hold and release **○ Circle**. | B2 |
| 15 · Nitrous | Hold and release **✕ Cross**. This requests nitrous on an equipped build. | B0 |

Hold each gear or button for about two seconds. Return the lever to neutral between gears. Leave the clutch released during this setup. Neutral means **all seven gear meters read zero**. Make sure 6th and reverse light different rows. If you mapped the wrong input, use **×** on just that row and repeat it.

### What the readings meant

We compared Revline with a read-only macOS USB input check restricted to the G29 (vendor `046d`, product `c24f`). Chrome's **Raw signals** shows browser values. The Mac counts below came from the device itself. You can repeat the in-game procedure without a USB utility.

| Observation | Interpretation and next check |
| --- | --- |
| Initially the Mac steering count stayed at 0 and the wheel had skipped its startup sweep. | The signal was already flat before it reached Chrome. Check the power supply at both ends and the USB connection, then let the base initialize. The precise cause was never isolated. |
| On the successful sweep, the hardware reached both 0 and 65,535 and returned to 32,796. Revline showed **A0 · 0%** at center. | The small difference from the midpoint falls inside the dead zone. For a repeat check, look for **+100% right**, **−100% left** and **0%** at rest on the calibrated meter. |
| Each pedal independently went from 255 to 0 and back to 255. The other two stayed released. | A falling raw count can mean more pressure. Check for a rising calibrated meter on just the pedal being pressed, then 0% on release. |
| Race day showed **G29 connected**. Reopening Driving controls showed the same 15 bindings, all at 0% with the rig at rest. | The [badge](../../src/controls.js#L390-L397) checks for a steering binding. Inspect the individual rows to verify the rest. This session covered physical inputs and reopening the panel. A cold browser restart and a driving lap remain separate checks. |

### Follow a pedal into the simulation

1. Chrome's [Gamepad API](../../src/controls.js#L182-L195) exposes continuous **axes** (`A`) and **buttons** (`B`). Revline's [learning routine](../../src/controls.js#L46-L87) records rest and travel. It treats the first steering excursion as right, so starting left reverses the steering.
2. [`measure`](../../src/controls.js#L33-L44) divides the change from rest by the learned travel. For example, a pedal resting at +1, fully pressed at −1 and currently at 0 is halfway down. After the 2% dead zone and the end allowance, its meter reads about **49%**. These are example browser values.
3. [The controller reader](../../src/controls.js#L287-L319) sends the calibrated amounts to the simulation. In H-pattern, exactly one held gear selects a position. Two overlapping contacts during a shift give neutral. [Full wheel travel](../../src/physics.js#L187-L193) maps full lock to a target front tire angle of about 31° each way.
4. The [gearbox](../../src/physics.js#L84-L122) compares the requested position with the previous one. A new forward or reverse selection in H-pattern needs at least 65% clutch input. The game checks the direction and engine speed before accepting it. A rejected position stays rejected until the lever moves. [The engine](../../src/physics.js#L146-L165) scales transmitted force by `1 − clutch`, so pressing fully cuts drive.

### Recover the setup

**Chrome stores wheel calibration separately from your garage.** [Download backup](../../src/accountPanel.js#L55-L70) writes a garage snapshot. Rename it freely with the `.json` extension. Restoring it replaces garage data after confirmation. It leaves the current wheel settings unchanged.

Revline [saves controls](../../src/controls.js#L197-L223) in browser local storage under `drive.controls.v1`. It matches a [controller layout](../../src/controls.js#L21-L27) by device ID, mapping name and axis and button counts. After restarting Chrome, reopen the same profile and site address, press a wheel button and check the meters before remapping anything. The standalone file and local launcher use separate storage. If the mapping is gone after a change of computer, site or layout, use the diagram and repeat **Map**. See [driver recovery](../accounts.md) and [controller troubleshooting](../controls.md#hardware-limits-and-troubleshooting).

## How to drive manual

**Try a first-to-second shift on the quarter mile.** Choose the stock six-speed BMW M3, then **Race day → Driving controls → H-pattern**. Pick a solo run. Start in neutral with your feet off the pedals. The gear display should show **N**. If the clutch meter is missing, check the shift mode.

Your **left foot** works the clutch on the left. Your **right foot** switches between the middle brake and the right accelerator. The clutch connects the engine to the wheels through the gearbox. Pressing the pedal separates them. Lifting it gradually feeds power back in.

| 1 · Missed selection | 2 · Ready in first | 3 · Moving in second |
| --- | --- | --- |
| ![Neutral with the clutch at zero](../previews/clutch-missed.png) | ![First gear with the clutch at 100 percent](../previews/clutch-ready.png) | ![Second gear at 22 mph with clutch released](../previews/clutch-second.png) |
| The lever moved, but the car stayed in **N**. | The clutch is down. **1** is selected and the car is stationary. | The clutch is up. **2** is engaged and the car is accelerating. |

These gauges come from a Chrome test with simulated G29 inputs on the Corvette. Its production-style eight-speed dual-clutch gearbox normally handles clutch operation. Revline applies the same manual practice rule to **every car in H-pattern**. Choose **Paddles** to shift that Corvette through all eight gears with clutch assistance. **Automatic** chooses gears for you.

### Launch, shift and stop

1. **Find first.** During the countdown, press the left pedal fully. The clutch meter turns green at the white **65%** mark. Keep pressing to **100%**. Move the lever left and away from you. Confirm **1**.
2. **Pull away.** On green, give the car a little gas and slowly lift your left foot. Watch for the speed to rise. That is the clutch beginning to transmit power. Finish releasing the pedal. If the engine races while speed barely changes, ease off the gas and check whether the clutch is still down.
3. **Shift up.** For this drill, try the first shift around 20 mph. Lift off the gas, press the clutch fully and pull straight back along the left side, through neutral into **2**. Release the clutch smoothly and add gas again. For **3**, repeat the pedal sequence, guide the lever to neutral, let it center and push straight ahead.
4. **Shift down.** Lift off the gas and brake to slow the car first. Press the clutch, select one lower gear and ease the clutch out. The engine turns faster in a lower gear at the same road speed. If the game warns that the engine would over-rev, return to neutral, slow further and retry.
5. **Stop.** Release the gas, brake, press the clutch as you approach a stop and move into neutral. Keep the brake down while you release the clutch.
6. **Reverse.** Stop completely. Hold the clutch down. From neutral press the knob down, slide it right and pull back. Check for **R**. At normal knob height that same corner selects **6**.

### Why the lever can move while the car stays in neutral

The lever reports a request. The large gear indicator shows what the simulation accepted. With your foot off the clutch, try selecting first from neutral. The indicator should stay at **N**. Pressing the clutch after that missed shift will leave it in neutral. **Keep the clutch down, return to N and select first again.** If the clutch meter stays at 0% while the pedal is down, revisit [the A1 mapping](#logitech-g29-calibration).

On the keyboard, hold **Shift** before pressing **1**, then release **Shift** and press **W**. Release **W**, hold **Shift**, press **2**, release **Shift** and accelerate again. Use **N** for neutral, **S** to brake and **Z** for reverse with the clutch down. On touch, hold **Clutch** with one finger while tapping the gear with another.

The green threshold is a game rule. The pedal still transmits some torque until fully pressed. Neutral is always available. Starting or recovering in H-pattern puts the car in neutral. The simulation omits stalling, physical lever resistance and clutch wear.

[Continue to graphics and sound](graphics.md) · [Return to the map](README.md)
