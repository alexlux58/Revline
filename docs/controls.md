# Driving controls

**First check** — Open the [AlexFlux garage](https://www.alexflux.com/demos/garage/index.html) or the [standalone build](../README.md#edit-or-verify-the-game) in desktop Chrome. Focus the tab, press a wheel button, then open **Driving controls → Input device**. Select the G29 and expand **Raw signals**. Turn the rim, press each pedal and try each gear. Check which numbers move. Each copy of the game has separate control settings.

## G29 on macOS

We mapped all 15 inputs on a physical G29 in Chrome with **Full wheel travel**, **2% dead zone** and **H-pattern**. [Follow the calibration session](engineering/driving.md#logitech-g29-calibration) to compare the Mac readings with the in-game meters. Chrome can assign different channels on another setup.

![G29 controls with left clutch, center brake, right throttle and six-speed gate positions](engineering/g29.svg)

## Connect and calibrate

1. With the base disconnected, attach the pedals and Driving Force Shifter to the wheel base. On Windows PCs with the original PS3/PS4 selector, [Logitech advises setting PS4 before connecting](https://support.logi.com/hc/en-sg/articles/360023181054-Set-the-G29-racing-wheel-for-PlayStation-4-PlayStation-3-or-PC-platforms). Connect power and USB. Let startup calibration finish.
2. Press and release each pedal once. Before each **Map**, center the wheel, release every pedal and leave the shifter in neutral. Move only the input being mapped.
3. Map steering by turning fully right, then fully left, then returning to center. The meter should read **+100% right**, **−100% left**, and **0% at center**. Enable **Full wheel travel** for the G29. Turning it off applies speed-sensitive steering assistance for a thumbstick.
4. Map throttle, brake and clutch separately by pressing each through its useful travel and releasing. The game learns the resting value and direction, including reversed axes. The meters should go from **0% to 100%** independently. If a meter jitters near zero, increase **Dead zone** just enough to stop the jitter.
5. Map the paddles, handbrake button and gear positions by engaging each until its meter responds. Return to neutral between gears. The [Driving Force Shifter](https://www.logitechg.com/en-us/shop/p/driving-force-shifter) has six forward positions and push-down reverse. A selected gear should light one meter. All gear meters should read zero in neutral.
6. To use [nitrous](race12.md), map **Nitrous** to a spare button and hold it to check the meter. Release the button and verify that the meter returns to zero. A mapped button can request power only on a car with a kit installed.
7. Choose a shift mode. Start with **Automatic** to check steering and pedals independently. Use **Paddles** for more than six gears. In **H-pattern** on any car, depress the clutch before selecting first and ease off the clutch as you apply the throttle. Selecting a gear above the installed gearbox's range is blocked.

Settings stay in local storage for this browser and origin, grouped by controller identity and layout. **×** clears an individual binding. Choosing **Keyboard** disables wheel input while preserving calibration. Keyboard and touch can supplement the selected controller.

## Drive a manual in Revline

In **H-pattern** the left pedal is the clutch, the middle is the brake and the right is the accelerator. Start in neutral. Watch the clutch meter turn green at 65% and press all the way down before selecting first. Move left and forward for first, then gently ease the clutch up as you add a little gas. To shift to second, lift off the gas, clutch in, pull straight back through neutral, clutch out and add gas again.

**Missed a shift?** Hold the clutch down, move to neutral and reselect. Revline checks each new gear request once. Neutral is always available. **Paddles** and **Automatic** handle the clutch for you. Follow the [illustrated manual lesson](engineering/driving.md#how-to-drive-manual) for downshifts, stopping, reverse and a practice run.

## Keyboard and touch

| Function | Keys |
| --- | --- |
| Steer | A / D or ← / → |
| Throttle | W or ↑ |
| Brake | S or ↓ |
| Handbrake | Space |
| Nitrous request | Hold X when equipped |
| Racing line | L |
| Race music | M toggles music. ] skips to the next track. |
| Chase, forward, raised chase, cockpit | C cycles through views |
| Look behind | Hold B |
| Toggle cockpit hands | G |
| Pause and resume | Esc or P |
| Photo mode | F, then drag or use arrow keys to rotate and scroll to zoom. Esc returns to pause |
| Recover with a two-second penalty | R |
| Paddles | Q down, E up |
| H-pattern | Shift for clutch, 1–9 for forward gears, 0 for tenth, N neutral, Z reverse |

In automatic mode, brake to a stop, release the brake and press it again for about 0.4 seconds to reverse. Apply throttle to stop reversing and drive forward again. In paddle mode, downshift twice from first to reach reverse.

Touch controls appear on devices with a coarse pointer. Choose **Always** to display them on desktop or **Off** to hide them. Hold steering and throttle together with separate fingers. An equipped car adds an **NOS** touch button. Try the [keyboard walkthrough](keyboard.md#watch-a-nitrous-request) using that button in place of **X**. The on-screen H-pattern covers the six forward gates and reverse. Touch buttons and keys are digital, so use the physical pedals for progressive clutch and brake input.

## Hardware limits and troubleshooting

- **No wheel appears.** Open the page directly and press a wheel button with the tab in focus. A browser or embedded page can block the [Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/getGamepads). Check that the operating system sees the device, then reconnect and retry. If the browser blocks the local file, try the [localhost preview](../README.md#edit-or-verify-the-game). That address has its own save and calibration. Use keyboard or touch if the wheel remains unavailable.
- **Pedals work but the wheel stays fixed.** Watch the steering axis in **Raw signals** while turning the rim. If it stays flat and the base skipped its startup sweep, check external power and USB. Wait for initialization before mapping. If the raw value moves but the meter is reversed, center the rim and remap steering right first.
- **Missing pedal or gear.** A denotes an axis, B a button. The game reads one browser-reported device at a time. It can learn opposing pedals on one shared axis, but that axis cannot communicate independent simultaneous pedal positions. Each shifter position needs a distinct held signal. If a gear produces no signal or shares another gear's signal, try paddles or the keyboard.
- **Mac and console.** [Logitech lists the G29 for Windows, macOS and PlayStation](https://support.logi.com/hc/en-001/articles/360023463753-G29-Driving-Force-Racing-Wheel-Technical-Specifications) and limits G HUB's Mac role for this model to firmware updates. Its [clutch support article](https://support.logi.com/hc/en-my/articles/360023180614-Clutch-pedal-on-the-G29-racing-wheel-does-not-function-properly) lists PC, PS4 and PS5. The Mac test above covered one device layout. Verify each control on your own system. The game targets desktop Chrome and has no PS5 build.
- **No steering torque.** The [Gamepad working draft](https://www.w3.org/TR/gamepad/#gamepadhapticeffecttype-enum) describes rumble effects. This game reads controls only. It sends no torque, vibration, LED or firmware commands to the wheel.
- **Disconnected during a race.** The input layer immediately clears controls and signals the race to pause. Reconnect before resuming, or continue on the keyboard.

## Validation

Run `node --test tests/controls.test.mjs` for deterministic calibration and input tests. On macOS with Chrome installed, `TEST_CONTROLS_CHROME=1 node --test tests/controls.test.mjs` also checks the setup screen, mapping, persistence, touch and disconnection with simulated Gamepad readings. Both tests simulate input. Our physical test checked each binding and the resting meters after reopening the panel. Browser restart and on-track handling still need separate checks.
