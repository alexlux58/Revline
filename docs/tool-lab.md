# Revline tool lab

How much power reaches the hubs after you fit a different intake? The six instruments here let you change one input and compare what happens in a simplified model.

Open **Workshop → Garage tools**, **Customize garage** or walk to **Tools** at station 04. **Try demo** runs a stock Nissan GT-R at no cost. Use **Buy** once to unlock a tool for every car in this garage. The instrument or its controller appears on the workbench. The hoist, jack, laptop and interface are under **Assembly & tuning**. None of the new instruments are required to complete a build.

Choose **Use tool** from the garage for the installed build. Open a tool in the Workshop for a preview of your draft. The label above the instrument tells you which build you’re testing. An incomplete or incompatible project shows its stock configuration as a labeled example. The other instruments have their own demo or ownership status when switching tabs.

Drag the model to turn it, scroll to zoom and use the slider to control the reading. **Run sweep** moves the slider from minimum to maximum over six seconds. Stop it or drag to hold a reading. **Reset reading** restores the starting input and first gear. The reset arrow above the model restores the camera.

## A comparison to try

1. Select a stock 2023 GR Supra 3.0. Start in **Workshop → Garage tools** and buy the hub dyno kit with the game balance. Open **Use tool**. The factory example starts near 340 hub hp at 5,800 rpm.
2. Close the lab and tool list. In **Parts**, add the high-flow intake to the draft. You can test it before installing it.
3. Reopen the dyno and compare the draft output to **Factory reference** at the same engine speed. The modeled intake adds about 1% engine power, increasing the estimated power reaching the hubs. The calculation uses the same torque curve and drivetrain efficiency assumptions as the driving simulation.
4. Move the slider past peak power and observe the decline. Close the lab and remove the intake from the draft to recover the baseline. The test itself leaves the installed build unchanged.

## Equipment and price references

All purchases use virtual USD. The prices are rounded examples from the linked listings, excluding extras, labor, delivery and taxes. They can change. The models are original teaching illustrations, with no manufacturer sponsorship.

| Instrument | Game price | Experiment |
| --- | ---: | --- |
| [Tire pressure gauge](https://longacreracing.com/products/semi-pro-digital-tire-pressure-gauge-0-60-psi) | $100 | Double pressure at the same static load. The ideal area halves. Real tire sidewalls complicate this estimate. |
| [Click torque wrench](https://www.tekton.com/1-2-inch-drive-dual-direction-micrometer-torque-wrench-trq52402) | $125 | A 250 N force at a right angle to the fictional 0.4 m lever gives 100 N·m. The model clicks at the example target. |
| [Infrared thermometer](https://www.fluke.com/en-us/product/temperature-measurement/ir-thermometers/fluke-62-max) | $153 | Double initial road speed. The predicted temperature **rise** quadruples. The calculation allocates a share of kinetic energy to each example front disc using the build's brake bias. |
| [OBD-II scan tablet](https://www.innova.com/products/smart-diagnostic-system-obd2-tablet-7111) | $899 | Switch gears at a constant rpm. On-board diagnostics on a real car report sensor data. This lab infers road speed from the gearing and rolling radius, ignoring slip and drag. |
| [Four-corner scales](https://longacreracing.com/products/elite-wired-scales-from-longacre-1500-lbs-pad-15-pads) | $1,734 | Move 60 kg of test ballast from axle to axle. Front and rear axle loads change while their sum stays constant. Each side carries half of its axle load in this example. |
| [Hub dynamometer kit](https://yourdyno.com/product/4wd-hub-dyno-kit/) | $6,435 | Multiply crank torque by angular speed, then apply the game’s driveline efficiency. Two hub units illustrate one axle. The price represents the base kit. Full installations require additional equipment. |

Treat all readings, pressures and torque targets as educational examples. Use vehicle and tool manufacturer documentation for real service.

## Verification

Run `node --test tests/instruments.test.mjs` for model, exercise, vehicle and purchase checks. Run `node tests/instruments-browser.mjs` after packaging the game to exercise the Chrome interface in an isolated profile. Set `REVLINE_SHOTS` to an existing directory to retain screenshots.
