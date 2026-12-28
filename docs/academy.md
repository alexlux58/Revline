# Revline Technician Academy

Choose a subject, open a case and compare its two simulated reports. Select **Inspect in 3D** to look at a related system without leaving the case. Choose the diagnosis that best explains the measurements, then choose a result that would verify the repair. A wrong decision gives feedback and another attempt.

The 27 cases are original, fictional practice exercises. All readings and thresholds belong to the individual case. A 3D model illustrates general principles and may differ from the simulated service vehicle. For real work, use vehicle-specific service information, proper shop equipment and qualified supervision. Do not perform tests on a vehicle based on a game exercise.

## How the game tracks progress

- A solved case earns 80 experience points (XP). Getting both decisions right on the first attempt in a run raises the score to 100 XP. A later clean run can add the missing 20. Scores never decrease.
- Each subject has three cases. Finish all three to earn its Revline badge. The maximum is nine badges and 2,700 XP. XP has no cash or garage value.
- Solve any three cases to unlock the mixed challenge. Each run samples five different subjects and favors cases with the lowest saved scores. A clean score counts cases solved without a retry in that run.
- The garage save keeps the best score for each case, the best mixed score and one current session. **Resume** returns to that session, including any reports already viewed. Starting another case or challenge replaces the current session and preserves completed scores.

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

Import `mountAcademy` from `src/academy.js`. It includes the page styles. Call `mountAcademy(root, state, save, inspect)` with an empty element below the header, the current garage state, a persistence callback and a function that opens the indicated mechanism. The returned function removes the scoped click listener. The only state field the module changes is `state.academy`.

Run `node --test tests/academy.test.mjs` to check all subjects, the report gate, answer permutations, save restoration, retries, XP ceilings, badges and mixed scoring.

For a browser check, follow these steps.

1. Select `[data-study="topic:A1"]`, then `[data-study="case:A1-1"]`.
2. Verify that the answer buttons are disabled before both reports are open. Click `[data-study="check:0"]` and `[data-study="check:1"]`.
3. Open `[data-study="inspect"]` and return. Select **Exhaust valve sealing**, press `[data-study="next"]`, and choose the result about cylinder 3 holding 177 psi. Answer order varies.
4. Expect **Clean run** and 100 XP on a first clean attempt. Use **Back to cases** and **All subjects**. Reload, re-enter the academy and verify the score survived.
5. A wrong answer enables `[data-study="retry"]`. The five-case `[data-study="mix"]` challenge unlocks after any three solved cases.
