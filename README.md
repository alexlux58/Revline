# Revline

[Play Revline on AlexFlux](https://www.alexflux.com/demos/garage/index.html) · [Browse all 40 vehicles](docs/catalog.md)

Build a car, inspect its moving parts and race across 13 city circuits, an alpine loop or a drag strip. Revline runs on desktop Chrome with WebGL 2. All purchases use play money.

## Revline 0.13

**Which BMW is quicker?** Choose **Dealership → All makes → BMW**. Test the new ALPINA B7 xDrive and X6 M Competition alongside the M4 and M5 Competition. [Compare the four cars](docs/bmw.md) for free.

**Choose a distance.** In **Race**, switch between **Original** and **Long** for every city and Alpine. The [course guide](docs/cities.md) shows both distances. Choose **Drag race** for a straight quarter or half mile. Try a solo run, then race a stock opponent. Each layout keeps its own best.

| [2020 ALPINA B7 xDrive](docs/bmw.md) | [2024 X6 M Competition](docs/bmw.md) |
| --- | --- |
| ![ALPINA B7 sedan](public/art/bay-b7.webp) | ![X6 M SUV](public/art/bay-x6m.webp) |

![Race setup with the straight quarter- and half-mile options](docs/previews/drag-strip.jpg)

**Try a gearbox change.** Pick a BMW M3 in the garage and open **Build & tune → Engine**. Select the Competition package. In **Build requirements**, choose the matching automatic and check how the total changes. The button updates the draft. Review the tool costs and install only when you’re ready to pay.

| Where to go | What to try |
| --- | --- |
| [Dealership](docs/lineup12.md) | Compare both Hondas, the CR-V Sport Hybrid and Civic Type R, with the VW Golf GTI. Test the Porsche 911 GT3 RS, Lexus LFA, Cadillac CT5-V Blackwing and Jeep Grand Cherokee Trackhawk for free. |
| [Workshop](docs/race12.md) | Select required parts directly from a warning. Preview a 50 or 100 hp nitrous kit and see which supporting upgrades and gearbox capacity your car needs. |
| [Race](docs/race12.md) | Watch the route outline and starting lights as the course loads. With a kit installed, hold **X** under full throttle from second gear. See how remaining charge and rpm change the power. |
| [Revline Radio](docs/audio.md#revline-radio) | Pick a station and set the music volume. While racing, **M** toggles music and **]** skips a track. |
| [Walk garage](docs/garage.md) | Press **V** to cycle through four animated crew looks. Walk up to the workbench and press **E**. |
| [Academy](docs/academy.md) | Solve 45 cases across A1–A9, including nine signal labs. Move the probe on a diagnostic trace and explain which reading points to the fault. |

| [Civic Type R](docs/lineup12.md) | [911 GT3 RS](docs/lineup12.md) | [Grand Cherokee Trackhawk](docs/lineup12.md) |
| --- | --- | --- |
| ![White Civic Type R with a vented hood](public/art/bay-civicR.webp) | ![Lime 911 with a high rear wing](public/art/bay-gt3rs.webp) | ![Silver Trackhawk with a seven-slot grille](public/art/bay-trackhawk.webp) |

## Learn how it was built

**[Start the illustrated engineering guide](docs/engineering/README.md)** · [Download the interactive lab](https://raw.githubusercontent.com/alexlux58/Revline/main/docs/engineering/lab.html) · [Read the lab source](docs/engineering/lab.html)

What should happen if you press the brake at 90 mph while still holding the accelerator? Open the saved HTML lab in Chrome. Switch **Normal → Fault**, watch both speed curves and follow the file links into the actual physics code. The lab works offline and leaves your garage alone.

The five experiments cover **Braking**, **Turn-in**, **Suspension**, **Save conflict** and **Nitrous**. Try the last one at 5,000 rpm in third gear. Compare one long request with two short bursts and watch the controller status when power drops. [Follow the inputs through the model](docs/physics.md#nitrous-on-the-virtual-bench).

| Follow a feature | What you can try |
| --- | --- |
| [Garage and workshop](docs/engineering/garage.md) | Fit lighter wheels, inspect a rejected purchase and reproduce tire rub |
| [Keyboard and race physics](docs/engineering/driving.md) | Follow a keypress through tire forces, steering and a timed finish |
| [Graphics and sound](docs/engineering/graphics.md) | Trace the 3D body, road, camera and engine sound through one frame |
| [Money and saves](docs/engineering/saves.md) | Calculate a reward and resolve two competing garage edits |
| [Build and debug](docs/engineering/build.md) | Change the camera, verify the result and trace the three distribution formats |

This repository holds the editable game. The [AlexFlux demo](https://www.alexflux.com/demos/garage/index.html) serves a static build. The website and standalone file support guest play. The local launcher also supports accounts on your computer.

## Quick start

Use Node.js 22.13+ and npm. In a terminal at the repository root, run

```sh
npm ci
npm run build
```

Open the generated `Revline.html` in Chrome. Copy that file to another computer to play offline. To host the game, serve all of `dist/` together, including `notices.txt`, and link to `index.html`. The build uses relative asset paths. It loads 3D vehicle data from a separate hashed JSON file so the browser can cache it across code updates. The standalone HTML file contains that data inline.

This independent educational project has no affiliation with vehicle manufacturers. Vehicle names identify the simulated builds. The [media](docs/media.md), [bodywork](docs/bodywork.md), [surface](docs/surfaces.md) and [engine sound](docs/audio.md) credits explain how each asset was adapted. The portfolio edition uses synthesized combustion in place of recordings with pending license reviews. The original project code has no open-source license. Third-party assets keep their own licenses.

![McLaren 570S, Lamborghini Aventador SVJ and Porsche 911 Turbo S with custom paint](docs/previews/super-lineup.jpg)

## Your first lap

![GT-R approaching the first corner in Downtown LA](docs/previews/keyboard-zone.png)

Choose a GT-R and start a solo lap in Downtown LA. Hold **W** to accelerate. Lift when the arrows turn amber, brake with **S** when they turn red, then steer right with **D**. The brake takes priority even if you keep the gas key held. The dashboard shows pedal input, turn direction, distance and suggested speed. Press **L** to toggle the line. Pause and select **Camera · Steady** to reduce motion.

[Try the first turn](docs/keyboard.md) · [Corner exit](docs/previews/keyboard-exit.png) · [Updated chase camera](docs/previews/keyboard-fast.png)

### Garage and driver profiles

- **Driver profiles (0.10)**. [AlexFlux](https://www.alexflux.com/demos/garage/index.html) saves your guest garage in the current browser. Use **Guest → Download backup** before switching devices. Select **Restore backup** to preview the saved garage before replacing the current one. For accounts on your own computer, build the game and run `npm start` or use the [Mac](Start%20Revline.command) or [Windows](Start%20Revline.cmd) launcher. See [driver profiles and recovery](docs/accounts.md).
- **Alignment and tire wear (0.9)**. Adjust each axle, simulate a bump and inspect wheel clearance. A test drive lets you try a setup without wearing the tires on your saved car. See the [alignment experiment](docs/alignment.md).
- **Body and wheels (0.8)**. All 40 cars support rims, ride height, body kits and aero changes. Test your draft, compare it with the installed setup and review the full cost before paying. See [Body & wheels](docs/fitment.md).

![GT-R with a widebody kit and forged wheels](docs/previews/fit-hero.png)

## Dealership, paint and tools

[All 40 cars and prices](docs/catalog.md) · [Model credits and differences](docs/bodywork.md)

- **Dealership → New arrivals** includes the [two BMWs](docs/bmw.md) and [seven vehicles from 0.12](docs/lineup12.md). Sort by power, price or year. Try **Free test drive** on the last course selected under **Race**. Test drives have no entry fee, traffic, rewards or records.
- **Garage → Paint & wraps** offers 36 swatches, custom colors, five finishes, eleven vinyl designs and separate rim and brake-caliper colors. Hold the eye button to compare. Save a picture or apply the design to the active car. Reusing purchased finishes on that car is free. **My looks** stores applied combinations.
- **Dealership → a car → Paint & wraps** previews any design without a purchase. Choose **Free test drive with this look** to take the preview onto the track.
- **Workshop → Garage tools** offers six interactive instruments with free demos. See the [tool lab](docs/tool-lab.md) for an experiment comparing a stock Supra with a modified intake.

[New arrivals](docs/previews/paint-dealer.png) · [Paint](docs/previews/paint-color.png) · [Wraps](docs/previews/paint-svj.png) · [Wheels](docs/previews/paint-wheel.png) · [On track](docs/previews/paint-drive.png) · [Dyno](docs/previews/tool-tuned.png) · [Garage guide](docs/garage.md)

[Mobile controls](docs/previews/garage-mobile.png) · [Saved GT-R](docs/previews/paint-garage.png) · [Durango stripes](docs/previews/durango-wrap.png) · [TRX camouflage](docs/previews/trx-wrap.png) · [Raptor rally wrap](docs/previews/raptor-wrap.png)

## Vehicle inspection

![Ram TRX, Dodge Durango SRT Hellcat and Ford F-150 Raptor in the 3D studio](docs/previews/truck-lineup.jpg)

[Durango SRT Hellcat](docs/previews/durango.png) · [Ram 1500 TRX](docs/previews/trx.png) · [F-150 Raptor](docs/previews/raptor.png) · [Body credits and model accuracy](docs/bodywork.md)

**See a car before you buy it.** Open **Dealership**, select the car and choose **View in photo studio**. The preview works at any balance. Select the information icon for the model year, trim, front and rear wheels, and details carried over from other years. Choose **Dealership** or press Escape to return to the listing. Your garage selection and balance stay the same.

[Dealership lineup](docs/previews/dealership.png) · [Photo studio](docs/previews/dealer-studio.png) · [Durango on Grand Avenue](docs/previews/durango-race.png) · [Durango dimensions](docs/durango-notes.md) · [TRX dimensions](docs/trx-notes.md) · [Raptor dimensions](docs/raptor-notes.md)

Use **Turntable** to orbit the active car. Drag to take over or click the reset arrow. The camera icon opens the **Photo studio**. Pick an angle, turn the car, scroll to frame it and choose **Save PNG**. Escape restores your garage view.

[Downtown LA](docs/previews/los-angeles.png) · [Cockpit](docs/previews/cockpit.png)

## Walk the garage

Select **Walk garage**. Use WASD to move, hold Shift to run, drag to look and press E at a car or station. **V** changes your character. Choose **Walk to** for automatic navigation. Escape returns to car view. Select **Lift**, **Body off** or **3D inspection → Underneath** to see the chassis. Numbers on the exposed chassis open individual systems.

In **Workshop → Engine**, choose a stroke, separate the head or scrub the timeline. Expand the model to experiment with engine speed. The 3D icon beside any part previews it without changing your draft. See the [garage controls and engineering examples](docs/garage.md).

![Crew member in the 3D garage](docs/previews/crew.jpg)

In **Academy**, solve 45 fictional cases across A1 to A9. Begin with **One weak cylinder**. Read two reports, decide what failed and choose how to verify the repair. Three solved cases unlock a mixed challenge. Complete the first three cases of any subject for its badge. Cases 04 and 05 add a signal lab and another diagnosis. The [academy guide](docs/academy.md) explains XP, badges and ASE requirements. This is independent practice and awards no ASE credit.

[Garage](docs/previews/garage.png) · [Walk view](docs/previews/crew.jpg) · [Engine cutaway](docs/previews/pistons.png) · [Assembly](docs/previews/assembly.png) · [Technician academy](docs/previews/school.png)

## Driving views and sound

1. From the garage, select the Nissan GT-R and click the waveform beside **Build & tune**. Choose **Play engine** and drag the RPM slider. This engine uses synthesized combustion and intake sounds. At 4,800 revolutions per minute a four-stroke six-cylinder engine has 240 firing events each second. Each cylinder fires once every two revolutions.
2. In **Settings**, select **Starting view · Cockpit**. Choose **Race → Santa Monica**. Use **Location photo** to see a photograph of the pier and **Dry road** to switch to wet pavement. Start the race and drive along Ocean Avenue. Check the rearview mirror for traffic. Try **New York** to see the wet road reflect the theater lights at night.
3. Press **F** while driving. Drag to orbit, scroll to zoom and choose **Save PNG** to capture a photo without the dashboard overlay. **Back** or **Esc** opens the pause menu. Choose **Resume** to continue. Try this just after a collision to inspect the affected panels and the estimated change in speed.
4. If your frame rate drops, go back to the menu and change **Settings → Graphics** from **Quality** to **Performance**. This reduces resolution, animated crowds and tire effects. It skips live mirrors, dynamic shadows, camera effects and local paint and pavement reflections. Driving physics and collision detection use the same time step in both modes. Hold **B** to check behind you in either mode.

[Engine recording credits](docs/audio.md) list the sources and substitutions. To try a recording of your own, open **Settings → Engine recording** with the right car and engine selected. Pick a steady clip of 1–30 seconds, up to 16 MB, that you have permission to use. Enter its recorded RPM and click **Save recording**. It replaces the built-in sample layers for that car and engine while keeping the modeled sounds. A short WAV file works well. It stays in local browser storage. Choose **Remove recording** to go back to the original mix.

## Race in a city

Choose **Race → Downtown LA → Solo time trial → Easy → Start race** to learn the course on an empty road. Follow Grand Avenue and brake for the first right onto 1st Street. Back on **Race day**, choose **AI race → Normal** for the same turns with opponents and traffic. Use **−** and **+** to choose one to three AI rivals. First place wins the larger prize. In a time trial, beat the displayed target to earn it.

| Difficulty | Civilian cars on a city lap | Rival pace |
|---|---:|---|
| Easy | 0 | Early braking |
| Normal | 4 | Moderate |
| Hard | 10 | Late braking |
| Expert | 18 | Fastest |

Solo time trials start with traffic off. Turn on **City traffic** to use the same density as an AI race without any opponents. Easy always leaves the road clear of civilians. Your last course, settings and traffic preference are saved locally. Personal bests are separate for each car, course, length, difficulty, opponent count, traffic count and road condition. Wet city roads lower the modeled tire grip by 24%. Rivals and traffic brake and corner more cautiously. A wet time trial sets a longer target. The drag strip and Alpine circuit stay dry.

On the map, orange marks your car, cyan marks AI racers and gray marks civilians. Only racers have floating AI labels and count toward your position. Civilian drivers follow their lanes and slow for corners and traffic. Contact can cost speed or push a car sideways. Brake before turns and leave room to pass. The pause screen shows the number of each type of car.

The [city guide and sources](docs/cities.md) cover Downtown Los Angeles, Santa Monica, Santa Barbara, San Francisco, San Diego, Calabasas, Malibu, Orlando, Miami, Houston, Austin, New York and Boston. These are one-lap adaptations of real districts with compressed blocks, flat roads and original 3D scenery. The Miami course uses South Beach in Miami Beach. Find the drag strip above the city list and the closed Alpine circuit at the end. Both are free of civilian traffic.

![Race day with a map of Downtown LA](docs/previews/race-day.png)

## First drive

1. The starting garage has a GT-R Premium, BMW M3, GR Supra 3.0 and Challenger SXT, plus $38,500 in play money. Select the GT-R, then **Race now → Drag race → Quarter mile → AI race → Normal → Start race**. Hold **W** through the countdown. You should see about 11.4 seconds with the stock GT-R in automatic mode. Your clock starts on green. The single computer opponent drives the stock trim with a 0.34 s reaction delay on Normal.
2. In **Build & tune → Tuning**, try **Custom** at +8% output. The preview requires more cooling. Choose **Fit Cooling package** under **Build requirements**, then **Test setup before installing**. Compare the time spent at the grip limit, speed and stopping distance. The test uses a full-throttle launch and an independent braking run.
3. Check **Review build** for added costs, including the laptop and software. **Install build** spends the displayed amount. **Reset** returns the draft to the installed setup. Tools are shared. Previously purchased parts stay with their car.
4. Try **Alpine circuit → Original → Solo time trial → Normal**. Brake before the first right, roughly 140 m down the straight. Aim for about 56 mph through it and use short steering inputs with a keyboard. Watch the map and corner cues. Finish the 1.43 km lap under 75 seconds to win.

| Event on Normal | Finish | Win |
|---|---:|---:|
| Downtown LA | $9,100 | $14,550 |
| Quarter mile | $1,450 | $3,300 |
| Half mile | $2,300 | $5,300 |
| Alpine circuit | $7,500 | $12,000 |

Payouts increase with difficulty and course length. A win pays the larger amount. Leaving or restarting before the finish pays nothing. A crash can dent your car, change its direction and reduce power and grip until the next race. A wall strike leaves you at the point of contact. Crossing the drag lane divider or choosing **Recover** returns the car to the course with a two-second penalty and keeps the damage. The top-right balance opens career statistics.

## Wheel and keyboard

**[Learn to drive manual](docs/engineering/driving.md#how-to-drive-manual)** with a launch, upshift, downshift and stop. H-pattern requires the clutch on every car. Watch the clutch meter turn green, then select a gear. After a missed shift, return to neutral and retry with the clutch down. Automatic and Paddles provide clutch assistance.

With the game tab focused, press a wheel button, then click the steering wheel icon at the top right. Choose the G29 and open **Raw signals**. Check for a response from every pedal and gear before mapping. For a six-speed H-pattern setup try the stock BMW M3 or GR Supra and select **H-pattern**. Check the clutch, enter first with the clutch depressed and ease it out on green. See [all driving controls](docs/controls.md).

**[Logitech G29 setup on Mac](docs/engineering/driving.md#logitech-g29-calibration)** includes a pedal and shifter diagram, all 15 tested inputs and the steering checks we used in Chrome. Downloading a driver profile backs up the garage. Wheel calibration stays in that browser profile on that site.

- **W / S** or **↑ / ↓** control throttle and brake. **A / D** or **← / →** steer. The brake key takes priority. In automatic, release the brake after stopping and hold it again for reverse.
- **Space** applies the handbrake. **Q / E** shift down and up in paddle mode. **Shift** is the clutch and **1–6** select gears in a six-speed manual. **N** selects neutral and **Z** selects reverse in H-pattern mode.
- Hold **X** to request nitrous with a kit installed. Check the bottle status when it does not engage. **L** toggles the racing line. **M** toggles the radio and **]** skips to the next track.
- **C** cycles between chase, forward, raised chase and cockpit. Hold **B** to look back. Press **G** in the cockpit to show or hide the driver’s hands. **F** opens photo mode. **R** recovers. **Esc** or **P** pauses. The game pauses on loss of focus or an active controller disconnect.

Chrome can only map axes and buttons exposed by the operating system. Wheel support remains hardware-dependent, especially on macOS. There is no steering force feedback or PS5 version.

## Build from a shell

Open **Dealership**, select a model and choose **Start with shell**. The projected total includes tools still needed for a stock build. A stock Supra project including tools costs $37,870 from a fresh garage. Start with a less expensive Challenger SXT for more room to experiment.

Select six chassis systems on the 3D frame, the blueprint or the parts list, then choose the engine and transmission. Each choice explains its role. The layout is illustrative. An unsupported conversion will stop installation and explain why. Select **Garage** and switch to a completed car to race while your project is unfinished. To personalize the space choose **Customize garage** to name it, select lighting or buy tools.

## Storage and scope

On the website, guest progress belongs to your browser profile on that site. The standalone file and local launcher each have separate guest saves. Backups transfer cars, setups, designs, tools, balance, records, preferences and Academy progress. Wheel calibration and personal engine recordings stay in the original browser. The optional launcher saves accounts on your computer in `.revline-data/`. Keep that directory private and outside the web root.

Racing uses [adapted vehicle bodies and original geometry](docs/bodywork.md) with a shared racing cockpit. The garage, dealership and racing views share the same vehicle models. Mechanical assemblies use simplified teaching geometry. City geometry is approximate. Real photographs serve as location references and street displays. The rigged spectators stay behind barriers. Engine samples include other years, aftermarket exhausts and related engines. The CR-V uses a simplified hybrid power curve and virtual shifts. The GT3 RS uses the existing Turbo S body with new aero. See the [model notes](docs/lineup12.md) before comparing trims. The simulation estimates forces at each axle, with simplified grip, engine output, driver aids and transmissions. Damage is a per-race estimate. The simulation tracks tire wear. It omits component-level mechanical failure, heat and wear on other parts. Treat fitment and performance as learning exercises. No calibration files are written to real vehicles.

- [Crashes, damage and recovery](docs/crashes.md)
- [Photographs, 3D people and panoramic lighting](docs/media.md)
- [Road and building materials](docs/surfaces.md)
- [Design brief, optimized prompt and priorities](docs/design.md)
- [Vehicle list, prices, references and suggested experiments](docs/catalog.md)
- [Physics equations, measured comparisons and limits](docs/physics.md)
- [3D car thumbnails](docs/art.md)

## Edit or verify the game

After the quick start above, run the checks below in the repository root. The browser checks need desktop Chrome with WebGL 2.

```sh
npm test
npm run build
npm run check:accounts
npm run check:release
npm run check:academy
npm run check
npm run check:garage
npm run check:studio
npm run check:paint
npm run check:fit
npm run check:alignment
npm run check:tools
npm run check:drive
npm run check:trucks
WRAPPED=1 npm run check:trucks
npm run check:keyboard
node tests/manual-browser.mjs
npm run check:lap
npm run check:realism
npm run check:audio
```

The build writes `Revline.html`, a static web version under `dist/` and the local account server in `server/revline.mjs`. Run `npm start` to play with accounts. The Vite development server and static preview support guest mode. The account browser test uses a disposable local database and clean Chrome profiles. The rendering library is included in the single JavaScript entry, so Vite may warn about its size. The browser check starts a fresh headless Google Chrome profile and exercises the standalone file. It expects desktop Chrome to be installed. Screenshots go to the OS temporary directory. The optional simulated hardware check is `TEST_CONTROLS_CHROME=1 npm test` on macOS. For the hardware results and remaining checks, see the [physical G29 test](docs/engineering/driving.md#logitech-g29-calibration).

Use `npm run check:routes` for all 30 layouts, drag timing, rewards and BMW test drives. Use `npm run check:release` to exercise the new game flows in Chrome and `npm run check:academy` to verify the diagnostic activities. Run `node --test tests/lineup12.test.mjs` to check the new trim ratings, preview files, paint and brake lamps. Run `node docs/engineering/check-lab.mjs` to check the standalone engineering lab.

Run `npm run check:alignment` for the dedicated clearance, per-axle setup, test drive, wear, service and LA crossing checks. Run `npm run check:fit` to check the offline studio, clearance errors, free test drive, checkout, saved draft and free refits in a fresh Chrome profile. The geometry tests sample 23 steering positions at the lowest permitted ride height for both flare styles on each car. They check added mesh vertices against the tire envelope at rest. Suspension compression and factory body tolerances remain outside that test. Run `node tools/fit-tour.mjs` to reproduce the four examples in a temporary directory.

The city drive test replays a stock GT-R through the standalone game with simulated wheel and pedal input, then verifies placement, earnings and the saved time after reloading. It accelerates frame delivery while retaining every physics step.

Run `npm run dev` for editing on [localhost](http://127.0.0.1:5173/), or `npm run preview` after building to test the static version at [the preview address](http://127.0.0.1:4173/). Stop with **Control+C**. Both servers bind to the local computer. To update the course preview images after changing city scenery, run `npm run course-previews` from a second terminal with the dev server running. Rebuild to update the standalone file after editing.


## Screenshots

[Cockpit and mirror](docs/previews/cockpit.png) · [Engine preview](docs/previews/engine.png) · [Photo mode](docs/previews/photo.png) · [Wet road in Midtown](docs/previews/wet.png)

[Garage](docs/previews/garage.png) · [Race day](docs/previews/race-day.png) · [New York](docs/previews/city-race.png) · [Solo settings](docs/previews/solo.png) · [City finish](docs/previews/city-result.png) · [Quarter mile](docs/previews/race.png) · [Circuit](docs/previews/circuit.png)

## Regenerate previews

Use `EXPANSION=1 node tools/garage-tour.mjs` for the ten 0.7 models, `node tools/garage-tour.mjs` for a garage tour or `SHOWCASE=1 node tools/garage-tour.mjs` for a vehicle showcase. These commands use the offline build and require Chrome and FFmpeg. To record a driving clip or refresh the showroom thumbnails, start `npm run dev` and then run `node tools/gameplay.mjs` or `node tools/car-previews.mjs` in a second terminal. Keep the asset credits with any shared recordings.
