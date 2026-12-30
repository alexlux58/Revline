# How one frame looks and sounds fast

[Engineering guide](README.md) · [Driving physics](driving.md) / [Garage engineering](garage.md)

**Why does an upshift lower the engine note while the street keeps rushing past?** The engine turns more slowly in the higher gear. The car has hardly changed road speed. Revline lets different parts of the same frame respond to those two measurements.

![The orange GT-R on Grand Avenue at 90 mph. The car and instruments stay clear while the edges of the road streak past.](../previews/keyboard-fast.png)

Read this image from the outside in. Look at the storefronts at the edges, the sharp silhouette of the GT-R, then the RPM and speed displays. Each has a different job in convincing you that the car is moving.

## Follow the clocks

A **tick** advances the simulation by one fixed time step. A **frame** is a picture drawn when Chrome gives the app a chance to update the display. In a typical 60 frames per second interval, two 120 Hz physics ticks fit inside one frame. Sound plays continuously between those frames.

```mermaid
sequenceDiagram
    participant B as Chrome
    participant R as race.js
    participant H as heat.js
    participant V as view.js
    participant A as Web Audio
    B->>R: Animation frame with timestamp
    loop While at least 8.33 ms remains
        R->>H: Advance one tick using current inputs
        H-->>R: Updated player and traffic
    end
    R->>R: Read position along route and corner advice
    R->>V: Draw vehicles, camera and scenery
    V-->>R: Current cockpit state
    R->>A: Set new pitch, filter and volume targets
    R->>B: Update instruments and request next frame
```

[The race loop](../../src/race.js#L412-L438) adds up elapsed time and carries the unused fraction forward. It caps any one frame's contribution at 220 ms to bound the amount of catch-up work. A long stall can therefore cost simulated time. [The physics step](../../src/heat.js#L12) stays at 1/120 s. The renderer reads the most recent state. The audio mixer smooths parameter changes against its own clock. The speedometer and map are [HTML and SVG overlays](../../src/race.js#L392-L411), which keeps the text out of the camera blur.

## Build the scene once, move its parts every frame

[Race setup](../../src/race.js#L183-L206) creates a Three.js **scene**, a tree of visible objects and lights, plus a perspective camera and a WebGL renderer. [The view constructor](../../src/view.js#L27-L65) builds the street and cars up front. During the race it changes their pose, lights and material settings.

### From a packed file to a painted car

A **mesh** is a shape made of triangles with a **material** describing how light interacts with it. Trace the GT-R through these files.

| Stage | What the code does | What you can see |
| --- | --- | --- |
| [Load the library](../../src/bodyLibrary.js) | The portable file includes the body data. Development and Node tests import the JSON. The hosted build fetches the data relative to the JavaScript module. | A missing hosted library produces a vehicle load message before a race can start. |
| [Unpack once](../../src/bodywork.js#L38-L64) | Decode the text into bytes, decompress it and accumulate differences to recover coordinates, surface directions and triangle indices. Cache those arrays per body. | Several cars can start from the same shape. The reverse process is in [the packing tool](../../tools/pack-bodies.mjs#L115-L127). |
| [Construct each instance](../../src/bodywork.js#L130-L180) | Divide coordinates by 9,000 to get metres, add tire radius to height and restore surface directions, called normals. Each body gets its own position and color buffers. | A dent in one car can leave an identical car untouched. |
| [Assign finishes](../../src/bodywork.js#L66-L128) | The paint material uses a clear coat and a roughness of 0.182. Trim, lenses and glass get other finishes. | A storefront reflection can look sharp on glass and diffuse on plastic. |
| [Attach moving parts](../../src/car.js#L254-L286) | The body and suspension have separate places in the vehicle's object tree. Lowering the body leaves the wheels grounded. | Steering, body roll, ride height and wheel rotation can change independently. |

There are other construction paths. The [Durango](../../src/durango.js), [TRX](../../src/trx.js) and [Raptor](../../src/raptor.js) use dedicated geometry builders. [`fitLineup`](../../src/lineupBodies.js) builds the CR-V, Civic, GTI, LFA, Blackwing and Trackhawk from sections running from nose to tail. Each car’s wheelbase locates its wheel arches. For the GT3 RS, the builder takes a different branch and adds a wing, vents and trim to a donor body. [Model notes and credits](../bodywork.md) explain the donor shapes and which trim details are approximations.

### How a mechanic takes a step

Choose **Walk garage**, press **V** to switch uniforms, then walk toward a parked car. Keep holding the key against the obstacle. The boots settle as the mechanic stops. Hold Shift on a clear path to compare a run.

![Four Revline garage crew looks with fitted work clothes, individual fingers and optional headsets](../previews/crew.jpg)

1. [The garage](../../src/garage.js) loads two [credited 3D models](../media.md) with a 55-joint skeleton each. A skeleton is a tree of movable joints. Each point on the visible surface follows a weighted combination of joints. Rotating a knee therefore bends the trouser leg.
2. [`createCrew`](../../src/crew.js#L304-L325) clones the chosen skeleton, gives it its own materials and fits a headset to the head on two looks. The sleeve stripes use coordinates from the unposed uniform, so they bend with the cloth.
3. [Movement](../../src/garage.js#L505-L532) resolves collisions before the animation measures travel. [`gaitSample`](../../src/crew.js#L14-L39) moves the planted foot backward relative to the hips as the body travels forward. The two feet run half a cycle apart.
4. The leg solver uses the hip position, ankle target and lengths of both leg segments to calculate where the knee belongs. This is **inverse kinematics**. At rest the rib cage, head and eyelids keep moving independently. The [crew tests](../../tests/crew.test.mjs) check foot placement, higher heel lift while running, blinking and the return to idle.

### Put the car in the right place

The simulation calls forward **+z** on the opening straight. The scene uses **−z** for that direction, **+x** to the right and **+y** upward. [The placement function](../../src/view.js#L144-L149) maps the car to `(x, 0, −z)` and rotates it by `−yaw` around the vertical axis. Yaw is the heading in the plane of the road.

For example, [Downtown LA](../../src/cities.js#L17-L25) has a 72 m radius on the first right. The nominal intersection is at 470 m. The rounded 90° bend starts at **470 − 72 = 398 m**. The following example uses a point on the straight before that bend.

```text
Top view of the simulation                 Corresponding scene positions

 +z   398 m     ╭───→ 1st Street           bend starts at (0, 0, −398)
  ↑             │
      300 m     │ ● car                    car is at      (2, 0, −300)
                │ ↑
                │ Grand Avenue
        0 m     ┼──────────→ +x             start is at    (0, 0,    0)
```

[The road builder](../../src/cityscape.js#L173-L185) applies the same sign change to the asphalt. If the course looks mirrored, compare those two transformations first.

At a constant 90 mph, the car covers about **0.671 m** in 1/60 s. With the [stock GT-R radius](../../src/catalog.js#L214-L231) of 0.343 m and straight rolling wheels, the visible tire turns through about **0.671 / 0.343 = 1.95 radians**, or 112°. In a turn, [the wheel animator](../../src/car.js#L1589-L1603) projects each hub's velocity onto its own rolling direction. The inner wheels travel a shorter path. This is a visual rotation estimate. The same file [fits the body to four suspension samples](../../src/car.js#L1604-L1645), damps pitch and roll, then updates the brake lights.

## Turn a street plan into a city

| [Grand Avenue, Los Angeles](../../src/cityLandmarks.js#L303-L320) | [Ocean Avenue, Santa Monica](../../src/cityLandmarks.js#L120-L131) |
| --- | --- |
| ![LA course preview with towers and a silver concert pavilion](../../public/art/la.webp) | ![Santa Monica course preview with a Ferris wheel on the pier](../../public/art/santamonica.webp) |
| Look for the folded metal panels of the [concert pavilion](../../src/concertPavilion.js). | [The wheel](../../src/pierWheel.js#L119-L140) turns once every 91 simulated seconds. Its baskets move around a circle while staying upright. |

[The city path](../../src/cities.js#L300-L354) turns an authored list of corners into straight lines and arcs. A **station** is distance along that path. Asking for two sideways offsets at each station gives the edges of a strip. [The ribbon builder](../../src/cityscape.js#L156-L191) joins successive pairs with two triangles, roughly every 2.1 m, with extra samples around raised seams. Texture coordinates follow distance so lane marks stay evenly spaced.

[Street decoration](../../src/track.js#L95-L103) follows the same path. City-specific parameters and a repeatable random sequence vary the buildings. [Instancing](../../src/cityArt.js#L693-L711) draws many copies of a shape with different positions and colors in one batch. [Shop signs](../../src/frontages.js) share one texture sheet. [Road details](../../src/roadDetails.js#L164-L187) group paint and solid objects separately. A reflector passing your door is a useful speed cue even when it occupies only a few pixels.

These are compressed, hand-authored routes. Selected [location photos](../media.md) appear on signs, while streets, façades and landmarks are 3D constructions. See [the route sketches and references](../cities.md) for the places that inspired them.

## Make the speed visible

[The chase camera](../../src/chase.js) tracks heading, speed, acceleration, lateral load and bumps. It eases toward each target using a fraction of the remaining difference, `1 − exp(−rate × dt)`. A longer frame closes more of the gap. This reduces the dependence of camera feel on frame rate.

The **field of view** is the vertical angle visible in the picture. The default chase camera uses `51° + 22° × pace + 4° × surge`. Pace is a smoothed, curved speed fraction. Surge follows longitudinal acceleration divided by 9.8, limited to ±1. [The camera placement code](../../src/view.js#L181-L235) also moves the viewpoint backward under acceleration, leans into turns and raises it slightly under lateral load. A wider angle brings more passing objects into the edges of the picture.

![Braking prompt and approaching turn on Grand Avenue](../previews/keyboard-zone.png)

**Trace the red arrows.** The guide reads the bend and tire state. The renderer hides those arrows while updating reflections and the mirror, then restores them for the driver's view. The number beside the turn symbol is a suggested corner speed. The speedometer reads the car's current speed.

```mermaid
flowchart TD
    Pose["Cars and camera in place"] --> L["Update lighting and animation"]
    L --> Hide["Hide racing arrows"]
    Hide --> R["Refresh eligible reflections and mirror"]
    R --> Show["Show guide if enabled and facing forward"]
    Show --> Q{"Quality and floating point color support?"}
    Q -->|Yes| Depth["Render color and depth to textures"]
    Depth --> Shader["Apply lens effects to screen pixels"]
    Q -->|No| Direct["Render scene directly"]
    Shader --> Screen["Chrome canvas"]
    Direct --> Screen
```

[The order matters](../../src/view.js#L236-L243). A reflection is another view of the world. Anything left visible during that pass can show up twice.

- **Light.** [Lighting setup](../../src/lighting.js#L57-L129) gives the visible sky and reflective surfaces separate panorama textures. The sun casts shadows in Quality mode. A 2,048 × 2,048 shadow map follows a region centered roughly 19 m ahead of the car. Fog softens the distant skyline.
- **Paint.** [The reflection probe](../../src/view.js#L86-L122) is a camera looking in six directions from near the car. The car hides during capture so it cannot reflect itself. When available, the resulting cube texture supplies nearby scenery to glossy materials. The next capture needs both time and distance to pass.
- **Wet pavement.** [The wet-road pass](../../src/wet.js) mirrors a camera below the road and renders into a 640 × 360 texture. Small surface variations distort the reflection. If that pass is unavailable, the road material still darkens. [Wet grip](../../src/events.js#L50-L60) is a separate physics setting.
- **Peripheral motion.** [The lens shader](../../src/lens.js#L41-L98) is a small program acting on screen pixels. It reads depth to estimate distance, samples neighboring colors farther apart for nearby scenery, and protects the central car, dashboard and vanishing point. This approximates motion using depth, speed and turning. It does not compute the individual motion of every object.

### Three settings that are easy to confuse

| Control or condition | Visible change | What stays the same |
| --- | --- | --- |
| **Esc → Camera · Steady** | Fixes the field of view for the current camera. Suppresses acceleration shifts, roll, bump motion, impact shake and speed blur. | The viewpoint still follows the car and turns with it. |
| **Settings → Graphics · Performance** | Caps the initial pixel budget at 1.12 million instead of 3.05 million and skips the lens pass, moving shadow map, reflection probe and live rearview mirror. | The camera can still widen in Dynamic mode. Tire grip and acceleration use the same equations. |
| **Automatic scaling** | On eligible larger canvases, [the renderer](../../src/view.js#L128-L168) reduces resolution when smoothed frame time exceeds 25 ms and can restore it below 18 ms. | This adjustment leaves the selected graphics mode and physics step intact. |

Even in Quality mode, [the lens](../../src/lens.js#L5-L14), reflection probe and wet mirror require floating-point color support. A missing effect alone does not establish that a performance setting changed.

## Hear the same frame

The [engine mixer](../../src/engineAudio.js#L98-L159) connects audio sources to processing steps. The arrows below show the direction sound travels. A filter changes the frequency balance. A compressor tames loud peaks.

```mermaid
flowchart LR
    Banks["Synthesized cylinder pulses"] --> Pipes["Exhaust filter"]
    Clips["Optional loops"] --> Pipes
    Pipes --> Motor["Engine level"]
    Boost["Intake and boost"] --> Motor
    Motor --> Mix["Combined mix"]
    Motor --> Echo["Delayed street reflections"]
    Echo --> Mix
    Road["Road, wind, tires, impacts"] --> Mix
    Cars["Nearby vehicles"] --> Mix
    Mix --> Filters["Bass cut and cabin filter"]
    Filters --> Peaks["Compressor"]
    Peaks --> Master["Driving audio level"]
    Master --> Output["Browser output"]
    Station["Radio station"] --> Track["Audio element"]
    Track --> Volume["Music level"]
    Volume --> Output
```

**RPM explains the engine rhythm.** A four-stroke cylinder fires once every two revolutions. At 4,800 revolutions per minute, a V6 averages `4,800 × 6 / 120 = 240` firing events per second across both banks. The [pulse generator](../../src/engineAudio.js#L44-L74) starts from 24 cycles at 2,400 RPM and varies playback rate. The cadence is only one ingredient in the sound. The exhaust filter and throttle change its tone and loudness.

**Road speed explains the rush.** [Road and wind levels](../../src/engineAudio.js#L332-L348) use speed. Tire slip and brake or traction intervention add rubber noise. [Passing traffic](../../src/engineAudio.js#L255-L290) uses the nearest two audible vehicles within 48 m. Sideways position moves the sound between speakers, while approach or recession shifts pitch. [The mixer](../../src/engineAudio.js#L296-L319) changes the cabin filter cutoff from 14,800 Hz outside to 2,780 Hz in the cockpit, reducing high frequencies.

**Which sounds are recordings?** In this repository's portfolio edition, the [GT-R and Skyline engine profiles](../../src/engineAudio.js#L15-L42) have zero built-in sample bands. Their engine voices are synthesized unless a player supplies a loop. Other engines can blend [credited recordings](../audio.md) with synthesis. Pulse spacing and resonance are artistic approximations. The output is unsuitable for diagnosing a real engine.

### Follow a song through the radio

Open **Radio** from the header, race menu or pause screen. Synthwave, Drum & bass, Rock and Classical each have two selections. **Mix** rotates through all eight, taking one from each station before returning for the second. [`radio.js`](../../src/radio.js#L90-L123) uses a single browser audio element. Its `ended` event chooses the next track, and `timeupdate` moves the progress bar.

Try **M** during a race. The music pauses or resumes while the engine keeps responding to throttle. Press **]** to skip. Engine filters and pitch respond to the car, while the radio uses its own volume slider. Hiding the page pauses playback. The selected channel and volume live in [browser preferences](saves.md#guest-path).

## Try two controlled experiments

### 1. Change the camera while speed stays fixed

Predict which view changes most when switching to Steady. Run this from the repository root in macOS zsh with Node installed. It calls the same functions used by the game. No game save is involved.

```sh
node --input-type=module <<'JS'
import { chaseMotion, fieldOfView } from './src/chase.js'
const v = { yaw: 0, speed: 90 * 0.44704, ax: 0, ay: 0, yawRate: 0 }
const follow = chaseMotion(0)
for (let i = 0; i < 180; i++) follow(v, 1 / 60)
for (const steady of [false, true]) {
  const frame = follow(v, 1 / 60, steady)
  console.log(steady ? 'Steady' : 'Dynamic',
    fieldOfView(frame, 0).toFixed(2), fieldOfView(frame, 3).toFixed(2))
}
JS
```

| Expected output | Chase | Cockpit |
| --- | ---: | ---: |
| Dynamic | 69.25° | 71.32° |
| Steady | 59.58° | 69.56° |

The three-second warm-up lets the camera settle at 90 mph with zero acceleration. The chase view changes by 9.67°, the cockpit by 1.76°. Set the speed to zero and rerun. Dynamic chase should settle at **51°**. Steady chase should still read **59.58°**. An accelerating car passing 90 mph can produce a different angle because surge and recent speed matter.

### 2. Change the engine speed while the car is parked

1. Select a stock GT-R in the garage. Open **Settings → Engine recording**. Use **Play engine** or move the slider silently.
2. Set the slider to 2,400 RPM and then 4,800 RPM. Wait for the value to settle. The [preview counter](../../src/recordings.js#L91-L111) goes from **120.0** to **240.0 firings / second**. Road speed stays at zero.
3. If you get a different count, check the installed engine and the actual RPM. Return the slider to idle and close the panel. No audio upload or purchase is needed.

For repeatable checks after [installing dependencies](../../README.md#quick-start), run the following from the repository root.

```sh
node --test tests/drivingGuide.test.mjs tests/audio.test.mjs tests/roadDetails.test.mjs tests/frontages.test.mjs
npm run check:audio
```

The first command checks the [camera response](../../tests/drivingGuide.test.mjs#L64-L80), [voice selection](../../tests/audio.test.mjs), [road details](../../tests/roadDetails.test.mjs) and [shopfronts](../../tests/frontages.test.mjs). The second uses [Chrome's offline audio buffer](../../tests/audio-browser.mjs#L83-L109) to check decoding, active sound, mute and peak level without playing sound through the speakers. These checks cover behavior. Perceived realism still calls for watching and listening to the game.

[Continue to driver saves](saves.md) · [Return to the map](README.md)
