# How a wheel changes a car

[Engineering guide](README.md) · [Workshop controls](../fitment.md) · [Run the clearance experiment in Chrome](lab.html)

**Why can a 565 hp GT-R get quicker without gaining a single horsepower?** In Revline, the wheel you choose changes what you see, what you pay and how much work the engine has to do. Follow one click through all three systems.

Start in **Garage → Nissan GT-R → Body & wheels → Rims**. Use a factory car on fresh tires with no pending upgrades. Choose **Forged Y** and leave diameter unchanged. Press **Compare** to switch views at the same camera angle. Leave the purchase for the in-memory exercise below so your own garage stays intact.

| Factory exterior | Complete exterior package |
| --- | --- |
| ![Factory GT-R from the comparison camera](../previews/fit-before.png) | ![Same GT-R with rim, flare, aero, hood and suspension changes](../previews/fit-hero.png) |

These captures show the larger experiment in [section 4](#4-why-more-parts-can-mean-a-slower-car). Start with just the wheels so you can isolate their effect.

## 1. Follow the click

A **build** stores your choices. A **specification** is the set of physical values the game calculates from them. A **mesh** is the collection of triangles you see on screen. Changing one build can produce a new specification and a new mesh before you spend anything.

```mermaid
flowchart TD
    A["Installed GT-R"] -->|Copy| B["Draft · Forged Y"]
    B --> C["invoice checks the draft"]
    D["Catalog · vehicle and parts"] --> E["specFor calculates the car"]
    C --> E
    E --> F["3D view · replace wheels"]
    E --> G["Benchmark · drive and brake"]
    C --> H["Review · parts, tools, total"]
    H --> I{"Compatible and affordable?"}
    I -->|Missing hardware| M["Offer compatible choices with price changes"]
    M -->|Driver selects a fix| B
    I -->|Over budget| B
    I -->|Yes, driver confirms| J["commit installs the build"]
    J --> K["Save garage and balance"]
    B -->|Close without saving| L["Keep the installed car"]
```

| Point to inspect | What you should find |
| --- | --- |
| [Catalog entry](../../src/catalog.js#L213-L260) | The 2024 GT-R Premium has the ID `gtr`. Its first engine is `vr38`, a 565 hp V6. Its first gearbox is `gr6`, a six-speed dual-clutch unit. |
| [New garage](../../src/economy.js#L37-L62) | `initial()` creates four cars and $38,500 in game money. Each car has a separate installed `build`, list of `paid` part IDs and `best` times. The garage shares tools. |
| [Open the studio](../../src/fitStudio.js#L89-L98) | `structuredClone` makes an independent copy. The installed build supplies the comparison values. A dealership preview or unfinished shell uses factory values. |
| [Choose a rim](../../src/fitStudio.js#L321-L369) | `setFit(draft, 'rim', 'split')` writes the internal ID for Forged Y. [Refresh](../../src/fitStudio.js#L245-L314) recalculates the bill, updates the model and redraws the meters. |
| [Price and check the build](../../src/economy.js#L110-L176) | `invoice` calls [`specFor`](../../src/catalog.js#L1005) to check combinations, then prices new items and missing tools. For example, a boost upgrade on a factory turbo requires cooling and driveline upgrades. |
| [Choose what to keep](../../src/main.js#L565-L605) | **Save draft** retains a proposal for later. **Buy & install** calls [`commit`](../../src/economy.js#L177-L197), which rechecks the bill, deducts money, records ownership and installs a copy. A failed check returns before the charge. |

**What if you start with a shell?** [`emptyShell`](../../src/economy.js#L64-L109) leaves the engine and gearbox empty and tracks six chassis systems in `base`. You can model a draft while incomplete. Installation requires the systems, engine and transmission. [The shell tests](../../tests/economy.test.mjs#L43-L73) try every stock combination.

### How a warning becomes a button

Try **BMW M3 → Workshop → Engine → S58 Competition 3.0L I6** on a fresh garage. The six-speed manual still appears in the draft. Under **Build requirements**, choose **Select M Steptronic · 8AT**. You can stay on the engine tab.

| Fresh M3 | Draft gearbox | Quote including tools | Balance |
| --- | --- | ---: | ---: |
| Select Competition engine | LS58 · 6MT | $15,880, blocked | $38,500 |
| Select the suggested gearbox | M Steptronic · 8AT | $21,680, ready to review | $38,500 |
| Confirm **Install build** | M Steptronic · 8AT | $21,680 charged | $16,820 |

The [engine entry](../../src/catalog.js#L107-L119) pairs `s58c` with the gearbox ID `m8hp`. When the IDs disagree, `specFor` includes a proposed gearbox action alongside the issue. [`suggestions`](../../src/requirements.js#L28-L37) applies that action to a copy, runs the invoice again and shows the difference, **+$5,800** here. [`resolve`](../../src/requirements.js#L22-L27) checks the current invoice before editing the draft. The workshop saves this draft. **Review build → Install build** checks compatibility and funds again before changing the car.

**Try a second dependency.** Choose the starter GT-R and the **100 hp wet kit** under **Parts**. Two required upgrades appear. Selecting both in one click adds cooling ($729), a reinforced driveline ($5,999) and the missing jack ($275) to the $1,499 kit. The total becomes **$8,502**. An already owned jack removes $275 from that total. After installation the [driving model](driving.md#follow-a-nitrous-request) determines how much extra power actually reaches the engine.

## 2. Where the 3D model comes from

The GT-R uses an adapted [Nissan GTR Nismo by JandroS](../bodywork.md). The game represents a 2024 Premium with revised detailing. Some Nismo-style skirts and diffuser details remain. The [source manifest](../../tools/body-sources.json#L98) identifies the donor file.

1. **Prepare geometry.** The [GT-R recipe](../../tools/body-recipes.mjs#L28-L42) identifies source 1500, sets orientation and scale, and maps donor surfaces to finishes. [The packer](../../tools/pack-bodies.mjs) groups and simplifies triangles and stores compressed geometry in `src/bodyData.json`. The normal build uses the packed data already in the repo. Repacking requires the original binary 3D files.
2. **Build one instance.** [`fitBody`](../../src/bodywork.js#L130-L187) builds separate position and color values per car so a dent on one GT-R stays on that car. [Follow the graphics pipeline](graphics.md#from-a-packed-file-to-a-painted-car) to see how the browser loads and lights each panel.
3. **Attach moving parts.** [`makeCar`](../../src/car.js#L254-L290) creates a parent group with distinct body and wheel assemblies. [The split-spoke branch](../../src/wheels.js#L357) creates the Forged Y geometry. This separation lets the wheels spin and steer and lets the body settle lower while the tires stay on the road.

The catalog contains **40 cars**. The [Durango](../../src/durango.js), [TRX](../../src/trx.js) and [Raptor](../../src/raptor.js) use original shapes built in code. Six more bodies use a [shared geometry builder](../../src/lineupBodies.js) with [individual dimensions](../../src/lineupDetails.js). These are the Honda CR-V Sport Hybrid, Civic Type R, Volkswagen Golf GTI, Lexus LFA, Cadillac CT5-V Blackwing and Jeep Grand Cherokee Trackhawk. The Porsche 911 GT3 RS uses an adapted shell with additional aerodynamic parts. Compare [the seven new vehicle specifications](../../src/lineupCars.js) with their visuals. For example, the hybrid uses an equivalent torque curve and simulated gear steps. It has no battery charge simulation.

**Trace a BMW from spec to body.** Look up the B7 and X6 M in [bavarianCars.js](../../src/bavarianCars.js) for mass, engine and gear ratios. Compare their [dimensions](../../src/bavarianDetails.js) with the [panels and lighting](../../src/bavarianBodies.js). The X6 M’s electric assistance is folded into a single torque curve. The [BMW experiment](../bmw.md) uses the same stock powertrains in a repeatable launch.

## 3. Run the purchase without touching a save

**Predict first.** A new set costs $3,636. A fresh garage also needs a $275 jack and stands. What should happen if the driver has $3,910? What should it cost to refit the set after switching back to stock?

Run this from the repository root after `npm ci` in macOS zsh or a Bash shell. It uses the game's actual functions, creates a temporary garage in memory and never opens your browser or database.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { initial, invoice, commit } from './src/economy.js'
import { setFit } from './src/fitment.js'
import { predictions } from './src/performance.js'
import { validateSave } from './src/saveFormat.js'

const garage = initial()
const car = garage.fleet[0]
const original = structuredClone(car.build)
const draft = structuredClone(original)
setFit(draft, 'rim', 'split')

for (const build of [original, draft]) {
  const { total, spec } = invoice(garage, car, build)
  const p = predictions(spec)
  console.log(spec.fitment.rim, total, spec.mass, p.quarter.toFixed(2))
}
assert.equal(garage.balance, 38500)
const short = structuredClone(garage)
short.balance = 3910
const before = structuredClone(short)
assert.equal(commit(short, short.fleet[0], draft), false)
assert.deepEqual(short, before)

assert.equal(commit(garage, car, draft), true)
const saved = JSON.stringify(garage)
const restored = JSON.parse(saved)
assert.ok(validateSave(restored))
const owned = restored.fleet[0]
assert.equal(owned.build.fitment.rim, 'split')
assert.ok(commit(restored, owned, original))
assert.equal(invoice(restored, owned, draft).total, 0)
const refit = invoice(restored, owned, owned.build)
console.log(restored.balance, refit.spec.fitment.rim)
JS
```

The first two lines give the rim ID, invoice in game dollars, car mass in kilograms and quarter-mile time in seconds. The last line gives the balance and installed rim after reloading the saved data and refitting the factory parts.

```text
stock 0 1785 11.39
split 3911 1774 11.37
34589 stock
```

The failed purchase leaves the entire short-funded garage unchanged. The successful one spends $3,911. Refitting stock returns no money. The car still owns `fit-rim-split`, so fitting it again costs $0. A second GT-R would need its own wheel set but could use the garage's jack. The [save validator](../../src/saveFormat.js#L137-L185) checks the structure of the restored data. The exercise uses a JSON round trip to isolate this step from browser and account storage.

## 4. Why more parts can mean a slower car

A wheel takes energy to move forward and to spin. Revline approximates the effort of spinning it with an **equivalent mass** in the forward acceleration calculation. The [rim definition](../../src/fitment.js#L48-L56) removes 11 kg across the set. [`configure`](../../src/fitment.js#L222-L278) adds a rotational correction of −11 × 0.58 = −6.38 kg. These coefficients are game estimates.

In [the forward acceleration calculation](../../src/physics.js#L296), the divisor changes from `1785 × 1.035 = 1847.475` to `1774 × 1.035 − 6.38 = 1829.71`. At equal net forward force, a smaller divisor gives more acceleration. The **actual car mass** in the model still reads 1,774 kg. The correction applies only to that calculation.

Now add one inch of diameter, Track aero kit, Bolt-on flares, GT wing, Carbon panel and Sport ride height (−25 mm) to the forged set. Compare the results from [`predictions`](../../src/performance.js#L7-L30) in US units with fresh tires.

| Measurement | Factory | Forged Y only | Complete package |
| --- | ---: | ---: | ---: |
| New garage cost | $0 | $3,911 | $19,091 |
| Engine output | 565 hp | 565 hp | 565 hp |
| 0–60 mph | 3.20 s | 3.18 s | 3.16 s |
| Stop from 60 mph | 111.22 ft | 110.89 ft | 108.36 ft |
| Air resistance at 60 mph | 58.4 lbf | 58.4 lbf | 71.6 lbf |
| Quarter mile | 11.39 s | 11.37 s | 11.42 s |

The bigger package helps launch and braking with extra grip. More mass and air resistance cost time later in the run. [The benchmark](../../src/benchmark.js#L8-L38) simulates full throttle on dry pavement at 120 physics updates per second with automatic shifts, then starts a separate stopping test. These numbers are simulated. A human driver, a wet road or worn tires can change the result.

[The meters](../../src/performance.js#L59-L79) compare rounded values and reverse the color rule for lower-is-better readings. A shorter stop is green. A longer quarter mile is red. Each row has its own scale. Switching to metric also changes the speed target to 100 km/h, so the stop is a different experiment.

## 5. Find the first point of contact

**Start again from the factory GT-R.** In **Alignment & tire wear**, select the front axle. Set ride height to −25 mm and wheel offset to −15 mm. Negative offset pushes each wheel outward. Keep camber (inward or outward tilt) and toe (direction viewed from above) at zero. Turn fully left. Change one setting per row.

| Front spring stiffness | Bump | Front-left travel | Fender lip gap | What to look for |
| ---: | ---: | ---: | ---: | --- |
| 75% | 0 mm | 0.0 mm | +19.0 mm | [Clear on level ground](../previews/align-clear.png) |
| 75% | 32 mm | 25.9 mm | −6.9 mm | [The tire overlaps the lip](../previews/align-rub.png) |
| 175% | 32 mm | 16.9 mm | +2.1 mm | [Clear with little room left](../previews/align-stiff.png) |

![Front-left contact over the simulated bump](../previews/align-rub.png)

[`poseAt`](../../src/alignmentChecks.js#L12-L30) converts steering lock to an angle and calculates suspension travel. In this stationary test the bump alone compresses the spring by `32 × 0.7 ÷ √0.75 ≈ 25.9 mm`. [`inspectClearance`](../../src/clearance.js#L70) checks the fender lip, spring seat and liners for each tire. The smallest gap determines the warning. The rig estimates those surfaces from dimensions, so a positive gap in the game cannot certify a real installation.

A rub warning lets you test the trade-off. A hard limit, such as an excessive drop with bolt-on flares, blocks installation. During a drive, [`stepTires`](../../src/tireDynamics.js#L102) repeats the contact check with load transfer and road bumps. Overlap reduces grip and accelerates wear with distance. The stationary rig consumes no tread. Firmer springs help clearance here, but sharp bumps can then cost grip.

## 6. What survives the next session?

- **Your own race.** [The race callbacks](../../src/main.js#L607-L669) record tire condition and call [`reward`](../../src/economy.js#L206) on a finish. The event supplies win and finish payouts. Personal bests belong to that car and event. A free test drive uses a temporary car, pays nothing and leaves the owned tires alone.
- **Your tires.** [Wear belongs to the tire compound](../../src/alignment.js#L95-L113) on that individual car. An old draft cannot restore lost tread. Replacing tires is a repeatable service, unlike refitting an owned wheel.
- **Your training.** Open **Academy → A4 → Feathered tread**. The [case](../../src/lessons.js#L297-L316) gives separate left and right toe readings. Add them before comparing with the specified total. [`stepCase`](../../src/lessons.js#L856) requires both reports, then a diagnosis and a verification. It keeps the best score, with 80 points after a mistake or 100 for a clean attempt. [The Academy](../../src/academy.js#L221-L295) saves the active case and scores alongside the garage. These are practice scenarios, separate from your car's live measurements and from formal certification.
- **Your profile.** [`save()`](../../src/main.js#L89-L91) sends the updated state to [the profile layer](../../src/profiles.js#L151-L157). Guests use local browser storage. Signed-in players use the local account server. [Driver profiles and recovery](../accounts.md) explains the two locations and how to back up progress.

### Read a signal in the Academy

The [nine subjects](../../src/lessons.js) have five cases each. Solving the first three earns a subject badge, including on an older save. A fourth case adds a signal lab and a fifth asks for an applied diagnosis. Solving all five marks the subject complete. The cases use fictional service records.

In **A4 → One corner settles low**, compare both springs at the same added force. [The chart data](../../src/diagnosticLabs.js#L235-L257) gives a reference compression of 20 mm and a measured compression of 32 mm at 800 N. Divide force by compression to estimate spring rate.

| Added force | Reference spring | Right rear spring |
| ---: | ---: | ---: |
| 400 N | 10 mm | 16 mm |
| 800 N | 20 mm | 32 mm |
| Calculated rate | 40 N/mm | 25 N/mm |

With equal geometry and preload, the lower rate explains why that corner settles farther. The readings come from stationary springs, so a different settling speed alone would miss the fault. In a signal lab, `stepCase` checks the selected sample before accepting the second report. The player must still diagnose the fault and choose a verification.

### Verify the connections

Run `node --test tests/fitment.test.mjs tests/economy.test.mjs tests/tireDynamics.test.mjs tests/saveFormat.test.mjs tests/academy.test.mjs` from the repository root. Look for zero failures. Start with [failed checkout and refitting](../../tests/fitment.test.mjs#L92-L136), [clearance and wear](../../tests/tireDynamics.test.mjs) or [saved training progress](../../tests/academy.test.mjs#L69-L115) to see the exact assertions.

For a visual check after `npm run build`, run `npm run check:fit` and `npm run check:alignment` with Chrome installed. The [first script](../../tests/fit-browser.mjs#L44-L110) switches between the installed and proposed car. The [second](../../tests/alignment-browser.mjs#L65-L87) turns the wheel and raises the simulated road.

[Continue to the driving model](driving.md) · [Workshop guide](../fitment.md) · [Alignment guide](../alignment.md) · [Academy guide](../academy.md)
