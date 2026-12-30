# From source to a playable game

[Engineering guide](README.md) · [Previous · Driver saves](saves.md) · [Main README](../../README.md)

**Goal.** Find the exact line that changes how fast the GT-R looks, predict what it will do, then verify that the car's measured speed stays the same. This chapter follows Revline 0.12.

## Create a working copy

The commands below use macOS zsh or a Linux shell. Use Git, Node.js 22.13 or newer, npm and desktop Chrome with WebGL 2. The first install needs an internet connection or a populated npm cache. On Windows, run the npm commands in a terminal in the repository folder. For the multi-line Node examples in this guide, use Git Bash or copy just the JavaScript between the delimiters into an `.mjs` file at the repository root and run it with Node.

```sh
git clone https://github.com/alexlux58/Revline.git
cd Revline
node --version
npm ci
npm run dev
```

If you already have a checkout, start in its root and skip the first two commands. [`package.json`](../../package.json) defines the commands. `npm ci` installs the versions in [the lockfile](../../package-lock.json) into a clean dependency directory. `npm run dev` starts Vite, the development server. Open [127.0.0.1 on port 5173](http://127.0.0.1:5173). Keep the terminal running and use a second terminal in the same directory for checks. Stop Vite with **Ctrl+C** when finished.

Expect a garage with the starter cars on a fresh guest profile. If you have already played at that address, you may see a saved garage. For experiments, use a separate Chrome profile. Never clear a real player's data to reproduce a test.

## What runs first?

1. [`index.html`](../../index.html) supplies the loading message, the application container, the dialog and the module entry. The browser imports [`src/main.js`](../../src/main.js) and its dependencies. The project uses JavaScript modules, HTML, CSS and Three.js for WebGL rendering.
2. [`bodyLibrary.js`](../../src/bodyLibrary.js) resolves the geometry library before the dependent modules finish initializing. Which path it takes depends on the build. A missing hosted library leaves a message on the loading screen.
3. [`startGame`](../../src/main.js#L1010) restores the driver and race selection. [`render`](../../src/main.js#L496-L537) runs the previous screen’s cleanup, replaces the interface and mounts the selected scene. A **mount** connects the scene, listeners and animation to the current page. The matching cleanup prevents a hidden garage from continuing to render during a race.
4. [`start`](../../src/main.js#L603-L680) selects the owned or borrowed build, creates the event plan, releases the old stages, prepares media and calls [`runRace`](../../src/race.js#L169). This is the boundary between menu state and the live race.
5. [`frame`](../../src/race.js#L383-L406) accumulates time, runs fixed simulation steps, draws the scene, updates sound and refreshes the dashboard. [The driving chapter](driving.md) explains how to step through the loop without losing short keypresses.

```mermaid
flowchart TD
  A["index.html and src/main.js"] --> Dev["Vite development server"]
  A --> B["vite build"]
  Art["public/art and vehicle geometry"] --> B
  B --> D["dist / static site files"]
  D --> P["package-game.mjs"]
  P --> N["dist/notices.txt"]
  P --> H["Revline.html with inline data"]
  S["server/accounts.mjs"] --> Bundle["tools/bundle-server.mjs"]
  Bundle --> Node["server/revline.mjs"]
  H --> Offline["Open directly / guest"]
  H --> Local["npm start / localhost"]
  Node --> Local
  D --> Web["Static hosting / guest"]
  N --> Web
```

### Why the Start button responds before the road appears

Click **Start race** and watch the location, selected car and route appear. [`staging`](../../src/grid.js#L7-L31) creates the status screen and makes the app underneath ignore input. The [animated lamps and route outline](../../src/grid.css) keep the scene recognizable while the text describes the current task. Reduced motion leaves the stage names visible with the animation disabled.

```mermaid
sequenceDiagram
  participant M as main.js
  participant G as grid.js
  participant B as Chrome
  participant R as race.js
  M->>G: Preparing the grid
  G->>B: Yield a frame to show the status
  M->>M: Release previous 3D scenes
  M->>G: Loading scenery and engine audio
  M->>M: Await artwork and engine recording
  M->>G: Building the course
  M->>R: Create the race
  R-->>M: Return race controls
  M->>G: Remove status and restore input
```

Changing text and building the whole world in one uninterrupted task can leave the old screen visible. Each phase uses `requestAnimationFrame` followed by a zero-delay timer, giving Chrome a chance to paint before more work starts. Those stages report actual operations. Their duration varies with the device and cache. The three-second race countdown belongs to the simulation and begins separately.

**Debug a stalled start.** If the status stays on scenery, inspect the requests in DevTools → Network and [the media loader](../../src/media.js). If it reaches course construction, break inside `runRace`. The startup handler removes the overlay in `finally` on success or failure. A renderer error returns the player to a menu with an explanation.

## Why there are several ways to launch

Run `npm run build` from the root. The build command chains three stages. A later stage runs only after the previous one succeeds.

| Step | Read the implementation | Inspect the output |
| --- | --- | --- |
| 1 · Compile | [`vite.config.js`](../../vite.config.js) sets a relative base path | `dist/index.html` points to bundled JavaScript, CSS and fonts. `dist/assets/bodyData-*.json` holds model data. `dist/art/` contains runtime media |
| 2 · Pack | [`package-game.mjs`](../../package-game.mjs) reads the generated entry and CSS, embeds fonts, artwork and model data, and includes credits | `Revline.html` can run as a file offline. `dist/notices.txt` carries project notes and credits for the hosted version |
| 3 · Bundle accounts | [`tools/bundle-server.mjs`](../../tools/bundle-server.mjs) builds the local server from [`server/accounts.mjs`](../../server/accounts.mjs) | `server/revline.mjs` is used by [the launcher](../../tools/start-game.mjs). It stays outside `dist/` |

**Three paths to the same body.** Development and Node tests import [the source data](../../src/bodyData.json). Vite converts that JSON into a JavaScript module in development, while Node reads JSON with an explicit type attribute. In a static production build the browser fetches a file named from its content, so an unchanged model library can keep its own cache identity. In the portable build the packer supplies `globalThis.revlineBodies` before the game starts. That branch needs no model request.

| Try | How | What to check in Chrome |
| --- | --- | --- |
| Static release | `npm run preview` → [port 4173](http://127.0.0.1:4173) | In DevTools → Network, reload with the filter `bodyData`. Expect a successful JSON load, possibly cached |
| Single file | Open the generated `Revline.html` | Select another vehicle offline. Expect the model with no HTTP request for the library |
| Local accounts | `npm start` → [port 43871](http://127.0.0.1:43871) | Expect the driver panel to offer a local account. The launcher can reuse an existing service on this port |

**What goes to the website?** A separate site release copies the contents of `dist/` together, preserving relative paths and notices. A copy of `index.html` alone would point at missing files. The portable file, tests, launcher, source tree, backups and database are outside that static release. Editing the generated bundle loses the edit at the next build. Change the source, then rebuild. A push to Revline alone does not refresh the portfolio’s copy.

## Make one visible change

A camera’s **vertical field of view** is the angle between the top and bottom of its view. A larger angle shows more of the road around the car. Here is a way to isolate that effect from engine power.

| Chase view | Cockpit view |
| --- | --- |
| ![The edges of Grand Avenue move past the GT-R](../previews/keyboard-fast.png) | ![The road seen from the cockpit](../previews/cockpit.png) |
| The default camera is behind the vehicle. | Cockpit mode uses its own formula. |

**Predict first.** If you cut the speed coefficient in half, what changes on the dashboard?

1. In a clean working copy, run `git status --short`. Keep any existing changes separate. Start `npm run dev` in one terminal. Use **Dynamic** camera motion with the default chase view.
2. In Chrome DevTools, open **Sources** and find [`src/chase.js`](../../src/chase.js). Find the last return in `fieldOfView`. In your editor, change only `22 * pace` to `11 * pace` in that return. Save and start a fresh run. Do this on the development page so it uses your edit.
3. For a repeatable comparison run this probe before and after the edit. It supplies the same motion values each time.

```sh
node --input-type=module <<'JS'
import {fieldOfView} from './src/chase.js'
const motion = {pace:0.8, surge:0}
console.log(fieldOfView(motion, 0).toFixed(1), fieldOfView(motion, 3).toFixed(1))
JS
```

The default chase angle falls from **68.6° to 59.8°**. Cockpit stays at **71.2°**. The probe isolates the formula with a chosen normalized pace. It does not claim that 0.8 equals a particular speed. [`view.js`](../../src/view.js) uses that angle for the camera. [`stepVehicle`](../../src/physics.js#L195) has no dependency on the camera, so the speedometer should agree for the same inputs and conditions.

4. Review `git diff -- src/chase.js`. Undo just that edit in your editor and rerun the probe. You should be back at `68.6 71.2`. Run `git diff -- src/chase.js` again to verify.
5. To test an edited portable file, **rebuild before testing**. `npm run check:keyboard` opens the generated game. It cannot see a change that exists only in a development tab.

## Debug by finding the first difference

| Observable symptom | Pause here | What to check |
| --- | --- | --- |
| Garage stays at “Loading vehicle models” | [`loadBodies`](../../src/bodyLibrary.js) | Check the model request and that the entry and assets came from one build |
| Key press appears late | [`controls.read`](../../src/controls.js#L254-L321) then [`frame`](../../src/race.js#L383-L406) | Compare the queued event timestamp with the next physics sample. Check for paused input or loss of focus |
| Gas stays active when braking | [`stepVehicle`](../../src/physics.js#L195-L220) | For keyboard W + S while moving, input has `digitalBrake` and the vehicle should report zero throttle |
| Car looks slow at the correct mph | [`chaseMotion`](../../src/chase.js), [`cameraPass`](../../src/lens.js) | Check Steady mode, Performance graphics and availability of the render target extension |
| Lever moved, gear stayed in N | [H-pattern logic](../../src/physics.js#L81-L119) | Look for the [clutch meter](driving.md#how-to-drive-manual). Depress the clutch fully, return to neutral and select the gear again. |
| Gear change sounds wrong | [`engineAudio.js`](../../src/engineAudio.js) | Compare engine rpm, gear and throttle with the mix. See [the audio experiment](graphics.md#hear-the-same-frame) |
| Part preview works but checkout fails | [`invoice` and `commit`](../../src/economy.js#L110-L197) | Inspect compatibility, required tools and total before checking the wallet |
| A race payout disappears | [`profiles.js`](../../src/profiles.js) | Confirm the origin, selected driver and most recent acknowledged save |

## Verify a change in layers

Start with a focused test while you work. Build before browser checks. The Chrome scripts use temporary browser contexts. The account test creates its own database. They do not exercise a physical wheel.

```sh
node --test tests/keyboard.test.mjs tests/drivingGuide.test.mjs tests/crew.test.mjs
npm test
npm run build
npm run check:keyboard
node tests/manual-browser.mjs
npm run check:lap
npm run check:accounts
npm run check:audio
npm run check:academy
```

- The [keyboard check](../../tests/keyboard-browser.mjs) measures a one-second stop attempt, holds at zero, deliberately selects reverse and drives the first right with keyboard events. The clock is controlled for repeatability.
- The [manual check](../../tests/manual-browser.mjs) supplies simulated G29 signals to the Corvette. It checks the clutch gauge, a rejected shift, a late clutch press, neutral and retry, reverse, a launch, second gear and recovery.
- The [lap check](../../tests/city-drive.mjs) replays simulated wheel axes through Chrome. A win, payout and saved result verify the end-to-end path.
- The [account check](../../tests/accounts-browser.mjs) includes competing saves, recovery and another browser profile. The [audio check](../../tests/audio-browser.mjs) renders samples into an offline audio buffer.
- The [crew tests](../../tests/crew.test.mjs) read both 3D models and exercise the skeletons in memory. The [Academy check](../../tests/academy-browser.mjs) opens the learning interface in Chrome.
- See [all browser commands](../../README.md#edit-or-verify-the-game) for the showroom, workshop, garage and artwork. Compare the [physical G29 check on macOS](driving.md#logitech-g29-calibration) with the simulated tests. Repeat the steering sweep, pedal travel and gear checks on each new layout.

### Keep the interactive guide honest

```sh
node docs/engineering/measure.mjs
node docs/engineering/check-lab.mjs
```

The first command recomputes braking, cornering, suspension and nitrous samples from the actual modules and checks them against the embedded data. The second opens all five experiments offline at desktop and phone widths. It tests normal input, a fault, recovery, both choices after a conflict, the nitrous timer, restarting the flow and the plotted label bounds.

After an intentional physics change, inspect the new results first. Run `node docs/engineering/measure.mjs --write` to refresh the sample block in `lab.html`. Review the diff, expected readings, text, screenshots and [lab checks](check-lab.mjs) together. Re-run both commands. No change to the game’s runtime is required to edit the guide.

[Back to the engineering map](README.md) · [Play the demo](https://www.alexflux.com/demos/garage/index.html)
