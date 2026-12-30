# Which BMW wins when you double the distance?

An X6 M Competition and an M4 Competition leave the line together. The X6 M has 114 more horsepower, all-wheel drive and a shorter first gear. The M4 weighs 714 kg less. **Which one would you pick for a quarter mile? Would you change your pick for a half mile?**

## Run the experiment for free

1. Open **Race → Drag race → Quarter mile**. Use automatic shifts for a repeatable baseline.
2. In **Dealership**, select **BMW** under **All makes**. Open the M4 Competition and choose **Free test drive**. Launch on green, hold full throttle and stay in the left lane. Write down the time. Test drives leave your money and personal records unchanged.
3. Repeat with the X6 M Competition. Keep the controls and launch technique the same.
4. Return to **Race**, select **Half mile**, then test the same two cars again. Restore **Quarter mile** after the comparison.

These are simulator runs from rest using full throttle, automatic shifts, stock tires and dry asphalt. The test harness removes driver reaction time. The speeds are measured at each finish line.

| Stock BMW | Power | Drive | Simulated ¼ mile | Simulated ½ mile |
| --- | ---: | --- | ---: | ---: |
| ![M4 Competition](../public/art/bay-m4.webp) 2021 M4 Competition | 503 hp | Rear | 12.22 s · 123 mph | **18.79 s** · 149 mph |
| ![X6 M Competition](../public/art/bay-x6m.webp) 2024 X6 M Competition | 617 hp | All wheels | **12.04 s** · 116 mph | 18.98 s · 141 mph |
| ![ALPINA B7](../public/art/bay-b7.webp) 2020 ALPINA B7 xDrive | 600 hp | All wheels | 11.60 s · 122 mph | 18.20 s · 149 mph |
| ![M5 Competition](../public/art/bay-m5.webp) 2021 M5 Competition | 617 hp | All wheels | 11.32 s · 126 mph | 17.75 s · 152 mph |

The X6 M wins the first comparison by about 0.18 seconds. Look at its finish speed. The M4 is already traveling 7 mph faster at that point. Over another quarter mile, its lower mass and smaller drag area help it pass the X6 M. The M5 has the same rated power as the X6 M and carries 503 kg less mass.

## Follow the torque

The first gear and final drive both multiply engine torque. Tire radius determines how much force that torque can apply at the road. This diagram assumes a locked drivetrain, no losses and enough grip.

```text
                         First gear    Final drive     Axle torque
B7     800 N·m at crank  × 5.00        × 2.81          11,240 N·m
X6 M   750 N·m at crank  × 5.50        × 3.15          12,994 N·m
```

The X6 M has more axle torque in first gear. Its taller tires and greater mass reduce the acceleration advantage. During a launch, the tires can run out of grip before they deliver that force.

In the **Workshop**, open the B7 engine and try 2,000, 3,500 and 5,000 rpm. Torque holds at 800 N·m in the simulation. The orange power curve in **Estimated curves** reaches 600 hp at 5,500 rpm and stays there to 6,500 rpm. Torque drops during this second interval because power is the product of torque and rotational speed.

## Where the numbers come from

- [BMW US 2020 ALPINA B7 xDrive launch and technical data, pages 1 and 14–15](https://www.press.bmwgroup.com/usa/article/attachment/T0291804EN_US/430107) give a $141,700 base price, 4,855 lb curb weight, 126.4-inch wheelbase, N63 4.4 L twin-turbo V8, ZF 8HP76 automatic and staggered 20-inch tires. Revline uses a 2.81 final drive.
- [BMW US 2024 X6 M Competition launch and technical data, pages 1 and 11–13](https://www.press.bmwgroup.com/usa/article/attachment/T0409477EN_US/574979) give a $127,200 base price, 5,454 lb curb weight, 117-inch wheelbase, S68 4.4 L twin-turbo V8, eight-speed M Steptronic and 21-inch front and 22-inch rear wheels. The game uses the specification table’s 1,800–5,500 rpm torque range and 3.15 final drive. The introductory text gives a different upper limit of 5,800 rpm.
- [Vehicle catalog](catalog.md#vehicle-references) lists sources for the M4 and M5 Competition. All prices here use historical US model-year dollars and exclude destination fees.

The X6 M uses a single power curve to represent its 48-volt mild-hybrid powertrain. Battery state, regeneration, active suspension, rear steering, axle-by-axle torque vectoring and factory speed governors are outside the model. Redlines, tire grip, drag area, component costs, transmission strength, shift behavior and the shared V8 audio layers are estimates. The bodies are original approximations. See [the physics guide](physics.md) and [audio notes](audio.md) for the rest of the assumptions.

## Reproduce the comparison

From the Revline repository on macOS or Linux, run the following command with Node.js and the project dependencies installed. Each row gives the vehicle, distance in meters, elapsed seconds and terminal speed in miles per hour.

```sh
node --input-type=module <<'JS'
import { carById } from './src/economy.js'
import { specFor } from './src/catalog.js'
import { straightRun } from './src/benchmark.js'
for (const id of ['m4', 'x6m', 'b7', 'm5']) {
  const spec = specFor(carById(id))
  for (const meters of [402.336, 804.672]) {
    const run = straightRun(spec, meters)
    console.log(spec.model, meters, run.elapsed.toFixed(2), Math.round(run.terminal * 2.23694))
  }
}
JS
```
