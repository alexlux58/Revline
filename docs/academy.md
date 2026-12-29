# Revline Technician Academy

Choose a subject, open a case and compare its two simulated reports. Select **Inspect in 3D** to look at a related system without leaving the case. Choose the diagnosis that best explains the measurements, then choose a result that would verify the repair. A wrong decision gives feedback and another attempt.

The 45 cases are original, fictional practice exercises. All readings and thresholds belong to the individual case. A 3D model illustrates general principles and may differ from the simulated service vehicle. For real work, use vehicle-specific service information, proper shop equipment and qualified supervision. Do not perform tests on a vehicle based on a game exercise.

## How the game tracks progress

- A solved case earns 80 experience points (XP). Getting both decisions right on the first attempt in a run raises the score to 100 XP. Open **Review** to find 80 XP cases. A later clean run can add the missing 20. Exploring readings before choosing a diagnosis costs no points. Scores never decrease.
- Each subject has five cases. Finish cases 01–03 to earn its Revline badge. Existing badges still count. Cases 04 and 05 add a signal lab and another diagnosis. The maximum is nine badges and 4,500 XP. XP has no cash or garage value.
- Solve any three cases to unlock the mixed challenge. Each run samples five different subjects and favors cases with the lowest saved scores. A clean score counts cases solved without a retry in that run.
- The garage save keeps the best score for each case, the best mixed score and one current session. **Resume** returns to that session, including any reports already viewed. Starting another case or challenge replaces the current session and preserves completed scores.

## Try a signal lab

Open **Academy → Signal labs → A6 · Lights fade under load**. A driver reports dim lights. The graph shows how much voltage a connection loses as current rises.

1. Open the shop report. Drag the slider or use the arrow keys to move the probe to 6 amperes (A). The connection drops 1.80 volts (V) against a 0.12 V reference. The gap is 1.68 V.
2. Press **Record sample**. The lab asks for a larger difference. At 8 A the drop is 2.40 V against 0.16 V. Record the 2.24 V gap to unlock the diagnosis.
3. Divide voltage drop by current to estimate resistance. The measured connection gives 2.40 ÷ 8 = 0.30 ohms. The reference gives 0.16 ÷ 8 = 0.02 ohms. That extra resistance leaves less voltage for the lights as demand increases.
4. Choose the cause that fits both reports. Pick the result that verifies a repair under the same load. Use **Simulate repaired trace** to compare the original fault with the expected result.

Each chart uses fictional data. The examples illustrate reasoning under the stated conditions. The table gives away the peak readings if you want to check your work.

| Subject | Signal lab | Largest gap | Additional case |
| --- | --- | --- | --- |
| A1 | Slow warm-up | 28 °C at 9 min | Two banks out of step |
| A2 | Pressure under load | 180 kPa at 100% | Too hot before startup |
| A3 | The wrong final drive | 300 rpm at 500 rpm | Clunk on torque reversal |
| A4 | One corner settles low | 12 mm at 800 N | Fits until the bump |
| A5 | Uneven braking | 1,000 N at 4 MPa | Heavy pedal |
| A6 | Lights fade under load | 2.24 V at 8 A | Two sensors go quiet |
| A7 | A missing blower speed | 8 A at setting 3 | Cold air fades away |
| A8 | Pressure fades at full load | 120 kPa at 100% | Different readings at rest |
| A9 | Fuel returning too quickly | 18 mL at injector 3 | Heavy breathing |

## Where ASE fits

The [National Institute for Automotive Service Excellence (ASE) A-series overview](https://ase.com/tests/a1-a9/) lists nine automobile and light truck specialties. Current certification in A1 through A8 qualifies a technician for ASE Master Automobile Technician status. A9 is an additional diesel specialty. ASE uses a five-year certification cycle.

Certification also requires relevant experience. [ASE’s experience instructions](https://workexp.ase.com/FormInstr.aspx) list two years of full-time repair technician experience or the part-time equivalent for the A series. Some formal training and other approved qualifications can count under [ASE’s experience rules](https://ase.com/tests/work-experience/). Revline awards game progress only. It provides no ASE test questions, certification, credit, proof of experience or endorsement.

The [official 2026 study guide](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf) provides the full task lists and test specifications. The activities below sample topics from each subject.

| Subject | Practice decisions |
| --- | --- |
| A1 · Engine repair | Trace cylinder leakage, compare oil pressure with an electrical warning and isolate a fan fault. |
| A2 · Automatic transmission and transaxle | Calculate converter slip, interpret engagement pressure and determine the achieved ratio from shaft speeds. |
| A3 · Manual drive train and axles | Distinguish clutch slip from incomplete release and interpret outer axle joint wear. |
| A4 · Suspension and steering | Add toe angles, distinguish damping from spring support and localize steering play. |
| A5 · Brakes | Compare disc thickness variation with runout, diagnose brake drag and identify a wheel-speed dropout. |
| A6 · Electrical and electronic systems | Compare loaded circuit drops and account for key-off current by branch. |
| A7 · Heating and air conditioning | Trace air temperature through a blend door, identify a restriction and evaluate heater flow. |
| A8 · Engine performance | Interpret fuel correction, track a moving misfire and identify a charge-air leak. |
| A9 · Light vehicle diesel engines | Compare glow-plug currents, evaluate start authorization and validate differential pressure. |

For further reading, [Fluke’s automotive electrical troubleshooting guide](https://www.fluke.com/en-us/learn/blog/automotive/electrical-automotive-troubleshooting) discusses circuit voltage drop, [Monroe’s tire wear guide](https://www.monroe.com/technical-resources/shocks-101/why-do-tires-wear-unevenly.html) explains how suspension and alignment affect tread wear, and [Delphi’s diesel particulate filter sensor guide](https://www.delphiautoparts.com/resource-center/article/making-sense-of-your-sensors-dpf-differential-pressure-sensor) covers differential pressure sensing.

## Integration and verification

Import `mountAcademy` from `src/academy.js`. It includes the page styles. Call `mountAcademy(root, state, save, inspect)` with an empty element below the header, the current garage state, a persistence callback and a function that opens the indicated mechanism. The returned function removes the scoped listeners. The only state field the module changes is `state.academy`.

`src/diagnosticLabs.js` defines the new cases and computes the absolute difference at each sample. `src/signalScope.js` draws the SVG chart and labels the slider with numeric readings. `src/lessons.js` preserves the original case IDs. For a signal lab, `stepCase(data, 'check', 1, sampleIndex)` accepts the second report only at the largest gap. Recording it sets the existing report flag. A resumed case can reconstruct the recorded sample from that flag without storing the player's temporary slider position.

Run `node --test tests/academy.test.mjs tests/saveFormat.test.mjs` to check all subjects, the report gate, answer permutations, save restoration, retries, XP ceilings, badges and mixed scoring.

After building Revline, run `node tests/academy-browser.mjs` with Chrome installed. It checks all nine charts, retry feedback, resume, repair comparisons, review and a narrow mobile screen. To check the core lessons manually, follow these steps.

1. Select `[data-study="topic:A1"]`, then `[data-study="case:A1-1"]`.
2. Verify that the answer buttons are disabled before both reports are open. Click `[data-study="check:0"]` and `[data-study="check:1"]`.
3. Open `[data-study="inspect"]` and return. Select **Exhaust valve sealing**, press `[data-study="next"]`, and choose the result about cylinder 3 holding 177 psi. Answer order varies.
4. Expect **Clean run** and 100 XP on a first clean attempt. Use **Back to cases** and **All subjects**. Reload, re-enter the academy and verify the score survived.
5. A wrong answer enables `[data-study="retry"]`. The five-case `[data-study="mix"]` challenge unlocks after any three solved cases.
