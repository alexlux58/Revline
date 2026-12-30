# How Revline works

[Play the AlexFlux demo](https://www.alexflux.com/demos/garage/index.html) · [Game repository](../../README.md) · [Interactive lab file](lab.html) · [Jump to the build instructions](build.md)

**You’re doing 90 mph on Grand Avenue. You hold W and press S. How does Chrome decide what happens next?**

Use that question to explore a working browser game. Start at the keyboard, follow one car through the simulation, then find the code that draws its brake lights, pays for a win and remembers the garage. Each chapter pairs an observable change with the source and a test you can repeat.

| 1 · Press a key | 2 · Read the road | 3 · Finish the lap |
| --- | --- | --- |
| ![An orange GT-R at 90 mph](../previews/keyboard-fast.png) | ![Red guide arrows leading into the right turn](../previews/keyboard-zone.png) | ![Result screen showing time and earnings](../previews/city-result.png) |
| [Input and physics](driving.md) decide the speed. | [Rendering](graphics.md) makes speed and grip visible. | [Profiles](saves.md) remember rewards and records. |

**[Learn to drive manual](driving.md#how-to-drive-manual)** with three gauge readings, a first-to-second shift and a missed-shift exercise.

**Using a wheel?** The [Logitech G29 walkthrough](driving.md#logitech-g29-calibration) shows the pedals, the six-speed gate pattern and all 15 mappings from a physical test in Chrome on macOS. Follow the steering signal from the wheel base to the calibrated meter.

## Try it first

Open **[lab.html](lab.html)** in the repository and choose **Download raw file**. Open the saved HTML file in Chrome. If you have the checkout, double-click `docs/engineering/lab.html`. GitHub shows the source when you browse an HTML file. The downloaded lab runs entirely offline. Its code links open GitHub when you have a connection.

![An interactive GT-R speed graph with dry and wet controls, brake priority switch, time slider and links to the modules that produced the readings](lab-preview.jpg)

1. **Braking** starts one second after pressing S with W held. Predict how far the car will travel. Switch **Normal → Fault**, then back. The fault deliberately leaves the engine pulling against the brakes. Scrub to five seconds and compare the dry and wet stopping distances.
2. **Turn-in** places the car 100 m before LA’s first right. Keep the approach at 96 mph. Switch from dry to wet and watch the cue change from **Lift** to **Brake**.
3. **Suspension** fixes the steering at full left. Compare the same 32 mm bump on soft and stiff springs. The sign of the gap tells you when the tire intersects the fender.
4. **Save conflict** uses two fictional browser tabs. Try both endings and explain why one increments the revision and the other keeps it unchanged.
5. **Nitrous** holds a GT-R at 5,000 rpm. Move the slider to 13 seconds and compare **Hold** with **Release 4–6 s**. Why does the first trial show zero added power with almost nine pounds still in the bottle?

[measure.mjs](measure.mjs) samples four game simulations for the lab. The save conflict panel illustrates the local account protocol. All five panels are isolated from personal saves. **Reset** restores the current panel’s starting conditions.

## Choose a path through the code

| Chapter | Question to answer | Follow the change |
| --- | --- | --- |
| [01 · Garage and workshop](garage.md) | Why can lighter wheels improve a quarter mile at the same horsepower? | Draft → invoice → installation → alignment → tire wear |
| [02 · Driving](driving.md) | How does a tap between frames still steer the car? | Key edges → physics steps → tire forces → contacts → result |
| [03 · Graphics and sound](graphics.md) | How can the same speed look faster? | Mesh → world coordinates → lens → engine voice |
| [04 · Saves](saves.md) | What happens if another tab buys a part? | Reward → snapshot → revision check → recovery |
| [05 · Build and debug](build.md) | How does the editable source become the demo? | Startup → production files → portable build → tests |

**New in 0.13.** Try the [four-BMW experiment](../bmw.md) and read a [half-mile time slip](driving.md#read-a-drag-time-slip). Compare [original and long layouts](../cities.md) and see how the game [keeps records separate](saves.md#1-follow-the-money).

**From 0.12.** Start with the [BMW transmission choice](garage.md#how-a-warning-becomes-a-button) or [the 40-car lineup](garage.md#2-where-the-3d-model-comes-from). Then follow a [nitrous request](driving.md#follow-a-nitrous-request) into the engine and [remaining charge](saves.md#which-numbers-survive-a-race) back into the garage. For the visual systems, inspect the [mechanic’s stride](graphics.md#how-a-mechanic-takes-a-step) and the [animated grid](build.md#why-the-start-button-responds-before-the-road-appears). The [radio](graphics.md#follow-a-song-through-the-radio) has its own playback controls. The [Academy](garage.md#read-a-signal-in-the-academy) now includes 45 cases.

For a quick review, run the lab and read chapter 02. To understand the whole implementation, start with the diagram below and follow chapters 01–05. For an editing exercise, try [changing only the camera](build.md#make-one-visible-change).

## One game, three kinds of data

```mermaid
flowchart TD
  Catalog["Catalog · cars, parts and limits"] --> Spec["specFor · computed vehicle"]
  Driver["Driver · owned builds and money"] --> Spec
  Driver --> Draft["Workshop draft"]
  Draft --> Quote["invoice · price and compatibility"]
  Quote -->|Select a missing part| Draft
  Quote -->|Commit an affordable build| Driver
  Spec --> Race["createHeat · one race in memory"]
  Course["Route and race settings"] --> Race
  Keys["Keys or wheel"] --> Tick["tick · advance by 1/120 s"]
  Race --> Tick
  Tick --> Frame["Render the frame and update sound"]
  Tick -->|Owned car| Result["Record tire wear, charge and rewards"]
  Result --> Driver
  Driver --> Save["Browser guest or local account"]
```

- **The driver owns choices.** [`initial()`](../../src/economy.js#L50) supplies a new garage. `state.fleet[state.selected]` identifies the selected car. Its build stores IDs for parts, gearing and tuning. A workshop preview can differ from the installed build.
- **The specification describes a possible car.** [`specFor`](../../src/catalog.js) resolves those choices into mass, power, gearing, grip and other parameters. Compare a proposed build with the installed version before committing. Returning to factory wheels should restore their physical values.
- **The race owns motion.** [`createHeat`](../../src/heat.js#L55-L85) creates `heat.player` and the field. The player’s speed, position, gear and collision damage change during a run. Tire wear, remaining charge and completed results cross back through [callbacks](../../src/main.js#L636-L669). Closing a race does not serialize a live 3D scene.

### Find one car in all three forms

From the [repository root after installing dependencies](build.md), run this in macOS zsh or a Linux shell.

```sh
node --input-type=module <<'JS'
import {initial, carById} from './src/economy.js'
import {specFor} from './src/catalog.js'
import {racePlan, setup} from './src/events.js'
import {createHeat} from './src/heat.js'
const state = initial()
const owned = state.fleet[state.selected]
const spec = specFor(carById(owned.id), owned.build, owned)
const plan = racePlan(setup({id:'la', mode:'solo', level:0}), spec)
const race = createHeat(spec, plan, false)
console.log(owned.id, spec.hp, spec.mass, race.player.speed, race.elapsed)
for (let n = 0; n < 480; n++) race.tick({mode:'auto', throttle:1, digitalSteer:true})
console.log(race.elapsed, Math.round(race.player.speed / 0.44704), state.balance)
JS
```

Expect `gtr 565 1785 0 -3`, then `1 23 38500`. Of 480 ticks, 360 consume the countdown and 120 advance the car. The first line shows horsepower, kilograms, metres per second and seconds. The second shows race time, rounded mph and the untouched balance. No finish callback has paid a reward.

## Which repository should I edit?

| If you want to change… | Open… |
| --- | --- |
| How a vehicle behaves, looks or saves | [Revline source](../../src) and [tests](../../tests) |
| What files ship in the game | [Vite settings](../../vite.config.js), [portable packer](../../package-game.mjs) and [server bundler](../../tools/bundle-server.mjs) |
| The portfolio’s demo listing or the copy served by the website | The site’s own repository and release workflow. [Open the hosted game](https://www.alexflux.com/demos/garage/index.html) |

The portfolio carries the compiled files at `/demos/garage/`. Revline holds the editable implementation and its history. Updating this guide or merging a gameplay change here leaves the website’s snapshot in place until a separate website release.

## How the project evolved

Use the diffs to examine how one feature grew without reviewing a generated vehicle library line by line.

| Checkpoint | What to inspect |
| --- | --- |
| [First published version](https://github.com/alexlux58/Revline/tree/ab179f5c96072c56ae27ba869141712836eccd0c) | Early garage, race loop and media notes |
| [0.7 changes](https://github.com/alexlux58/Revline/compare/ab179f5c96072c56ae27ba869141712836eccd0c...122dd14d496e8f82a56878080daea69c47c2e392) | The vehicle lineup, test drives, finishes and garage instruments |
| [0.11 changes](https://github.com/alexlux58/Revline/compare/122dd14d496e8f82a56878080daea69c47c2e392...cb5c2b18470a1df1458ff376f266765a4d192281) | Fitment, driver profiles, tire clearance, steering and the racing line |
| [Changes since 0.11](https://github.com/alexlux58/Revline/compare/cb5c2b18470a1df1458ff376f266765a4d192281...main) | Start with `requirements.js`, `nitrous.js` and `crew.js` to see how Revline 0.12 connects workshop choices, racing and the garage |

The [design brief](../design.md) records goals. [Model differences](../bodywork.md), [physics calibration](../physics.md), [city design](../cities.md) and [audio sources](../audio.md) explain what was implemented and where the simulation takes shortcuts. For the learning system itself, read [the Academy guide](../academy.md) alongside [the lesson state transitions](../../src/lessons.js).

[Start chapter 01 · Garage and workshop →](garage.md)
