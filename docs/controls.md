# Driving controls

**First check** — After [building the game](../README.md#edit-or-verify-the-game), open `Revline.html` directly in desktop Chrome, focus the tab, press a button on the G29, then open **Driving controls → Input device**. Select the wheel and expand **Raw signals**. Turn the wheel, press each pedal, then try each gear. A changing number confirms that Chrome receives that input. The device name alone cannot confirm which controls work.

## Connect and calibrate

1. With the base disconnected, attach the pedals and Driving Force Shifter to the wheel base. On Windows PCs with the original PS3/PS4 selector, [Logitech advises setting PS4 before connecting](https://support.logi.com/hc/en-sg/articles/360023181054-Set-the-G29-racing-wheel-for-PlayStation-4-PlayStation-3-or-PC-platforms). Connect power and USB. Let startup calibration finish.
2. Press and release each pedal once. Before each **Map**, center the wheel, release every pedal and leave the shifter in neutral. Move only the input being mapped.
3. Map steering by turning fully right, then fully left, then returning to center. The meter should read **+100% right**, **−100% left**, and **0% at center**. Enable **Full wheel travel** for the G29. Turning it off applies speed-sensitive steering assistance for a thumbstick.
4. Map throttle, brake and clutch separately by pressing each through its useful travel and releasing. The game learns the resting value and direction, including reversed axes. The meters should go from **0% to 100%** independently. If a meter jitters near zero, increase **Dead zone** just enough to stop the jitter.
5. Map the paddles, handbrake button and gear positions by engaging each until its meter responds. Return to neutral between gears. The [Driving Force Shifter](https://www.logitechg.com/en-us/shop/p/driving-force-shifter) has six forward positions and push-down reverse. A selected gear should light one meter. All gear meters should read zero in neutral.
6. To use [nitrous](race12.md), map **Nitrous** to a spare button and hold it to check the meter. Release the button and verify that the meter returns to zero. A mapped button can request power only on a car with a kit installed.
7. Choose a shift mode. Start with **Automatic** to check steering and pedals independently. Use **Paddles** for more than six gears. For a manual gearbox in **H-pattern**, depress the clutch, select first and ease off the clutch as you apply the throttle. Selecting a gear above the installed gearbox's range is blocked.

Settings stay in local storage for this browser and origin, grouped by controller identity and layout. **×** clears an individual binding. Choosing **Keyboard** disables wheel input while preserving calibration. Keyboard and touch can supplement the selected controller.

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
- **Missing pedal or gear.** A denotes an axis, B a button. The game reads one browser-reported device at a time. It can learn opposing pedals on one shared axis, but that axis cannot communicate independent simultaneous pedal positions. Each shifter position needs a distinct held signal. If a gear produces no signal or shares another gear's signal, try paddles or the keyboard.
- **Mac and console.** [Logitech lists the G29 for Windows, macOS and PlayStation](https://support.logi.com/hc/en-001/articles/360023463753-G29-Driving-Force-Racing-Wheel-Technical-Specifications) and limits G HUB's Mac role for this model to firmware updates. Its [clutch support article](https://support.logi.com/hc/en-my/articles/360023180614-Clutch-pedal-on-the-G29-racing-wheel-does-not-function-properly) lists PC, PS4 and PS5. Windows Chrome is the recommended first test for all accessories. Verify each control on Mac. The game targets desktop Chrome and has no PS5 build.
- **No steering torque.** The [Gamepad working draft](https://www.w3.org/TR/gamepad/#gamepadhapticeffecttype-enum) describes rumble effects. This game reads controls only. It sends no torque, vibration, LED or firmware commands to the wheel.
- **Disconnected during a race.** The input layer immediately clears controls and signals the race to pause. Reconnect before resuming, or continue on the keyboard.

## Validation

Run `node --test tests/controls.test.mjs` for deterministic calibration and input tests. On macOS with Chrome installed, `TEST_CONTROLS_CHROME=1 node --test tests/controls.test.mjs` also checks the setup screen, mapping, persistence, touch and disconnection with simulated Gamepad readings. Both test paths use simulated controls. Physical G29 testing remains necessary on each target OS.
