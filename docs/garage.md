# Garage and engineering lab

## See every model

Choose **Dealership → a car → View in photo studio** to inspect a stock build with no purchase. The information button shows its year, trim, wheelbase, front and rear tire sizes, and the parts of its body adapted from other years. Choose **Dealership** or press Escape to return to that listing. You can also open the guide beside the camera in your garage. See the [model and trim list](bodywork.md).

Choose **New arrivals**, **Supercars** or **In budget**. Combine the filter with a make, search term or price, power or year sort. **In budget** checks the complete car price. Click **Free test drive** for a solo run on the course last selected under **Race**. You can try cars even with an incomplete project or no money. Returning to the listing leaves your garage, prizes and times alone.

## Try a custom finish

1. In **Dealership**, open the Aventador, then **Paint & wraps**. Try Acid lime, Gloss, Rally sweep and an Obsidian accent. Drag to turn, scroll to zoom or choose a camera angle. Hold the eye button to compare. The camera saves a PNG locally.
2. Under **Wheels** select **Rims** or **Calipers**. These affect the wheel faces and stationary brake castings independently. **Wheel view** brings the front wheel closer. Select **Front** to see the whole car.
3. Start **Free test drive with this look**. The body, accent, rim and caliper colors appear on track. This preview ends when you return to the listing.
4. To keep a design, use **Garage → Paint & wraps** on a completed vehicle. **Apply** shows the virtual cost before purchase. Escape or the close button discards the preview. **My looks** remembers applied combinations on this vehicle. Select a saved look or **Factory look**, then **Apply** for free. Other cars of the same model have separate collections.
5. Each preview is cosmetic. Compare power and mass before and after making changes. The wrap follows the car’s panels rather than altering its grip or aerodynamic drag. Patterns are projected in vehicle coordinates, so their coverage varies with the body. Carbon hood is a vinyl effect.

See the [tool lab](tool-lab.md) for the dyno, pressure gauge, torque wrench, infrared thermometer, scan tablet and scales.

## Take the lift for a spin

Select **Turntable** for a continuous orbit or drag across the vehicle and scroll to zoom. The camera button opens a separate 3D photo studio. Use its Front, Side and Rear controls or drag, scroll and press the left and right arrow keys to frame the car. **Save PNG** exports the current rendering without the buttons. Press Escape to restore your garage view. Raise the lift and choose **Body off** to find the subframes, axle shafts, springs and exhaust. The lift is a viewing aid. The game omits real lifting points and shop safety procedures.

Choose **Walk garage** to step onto the floor. Use WASD or the arrow keys to move relative to your view. Hold Shift to run. Drag to turn. **V** cycles four crew looks, including two with a pit headset. Escape returns to the garage overview. You can also use the touch controls or choose a destination from **Walk to**. The character walks around cars and furniture. Press E or click the prompt when you arrive.

![Garage crew in the four selectable uniforms, with the two pit headsets on the right](previews/crew.jpg)

Try walking toward a car and holding the key when you reach it. The mechanic stops stepping once the car blocks movement. The [animation](../src/crew.js) uses the distance traveled after collision checks to decide where each boot belongs. It then solves the hip and knee angles to reach that spot, a technique called *inverse kinematics*. Shift into a run to see the longer stride, higher heels, bent elbows and forward lean. At rest, look for weight shifts, breathing and blinking.

| Destination | What to try |
|---|---|
| Main bay | Raise or lower the lift with L, toggle bodywork or inspect the car with E. |
| Side bays | Select a parked car to move it to the main bay. |
| Workshop | Preview parts and build a draft. Open **See build** to inspect the assembled project. |
| Tuning | Compare presets and custom adjustments. Review costs before applying a setup. |
| Technician academy | Investigate a fictional service case and inspect a related mechanism. |
| Tools | Inspect and buy equipment with virtual dollars. The garage reflects owned equipment. |
| Race | Choose a course, competition and difficulty. |

The collection stores every purchase. Up to three vehicles are staged at once. The active car is always on the lift. Garage names, lighting, tools, cars, drafts and academy scores persist locally. Walking position and camera state are temporary.

## Assemble a project

1. In **Dealership**, open the Challenger SXT. Rotate the complete car, then choose **Start with shell**. Buying a shell spends game funds.
2. In **Chassis**, drag the bare frame and click a plus marker. The fitted part appears on the frame. A matching button below the view helps when another part blocks your view. The **Assembly blueprint** gives a top-down diagram.
3. Add a suspension, brakes, wheels, differential and axles, cooling and fuel system, and harness with exhaust. Choose an engine and a compatible transmission. Selecting a numbered point opens a teaching model. The small 3D buttons preview alternatives without changing your draft.
4. Read the compatibility warnings before **Review build**. **Install build** charges the displayed cost and applies the changes. Until then, your existing car retains its installed configuration.

## Follow a four-stroke cycle

Open **Workshop → Engine**. Use the expand button, drag to rotate, scroll to zoom, right-drag to pan or use the reset arrow. Pressing an arrow key while the model has focus also rotates it. Choose **Separate**, slow playback or scrub the timeline. The gold ring identifies the reference cylinder.

| Crank angle in the animation | Follow the piston |
|---|---|
| 0–180° · Intake | The inlet valve opens and the piston travels down. |
| 180–360° · Compression | Both valves close while the rising piston reduces cylinder volume. |
| 360–540° · Power | Combustion raises pressure and drives the piston down. |
| 540–720° · Exhaust | The piston moves up and pushes gas through the exhaust valve. |

Try a GT-R, then inspect a 5.7 L HEMI from the Challenger engine list. On the first model, the cams sit above the valves. On the second, a cam in the block moves lifters, pushrods and rockers. For a diesel example, open any A9 case and choose **Explore diesel combustion**. See how fuel enters compressed, hot air. The animation compresses valve and injection events into a teaching sequence. The [U.S. Department of Energy overview](https://www.energy.gov/cmei/vehicles/articles/internal-combustion-engine-basics) describes both ignition methods. [Dodge's Challenger specifications](https://www.media.stellantis.com/uploads/me/ME/2018/Dodge/Technical-sheet/1806_Dodge_Challenger.pdf) and the [Chevrolet Performance catalog](https://www.chevrolet.com/content/dam/chevrolet/na/us/english/index/performance/powertrain/catalog/02-pdf/2024_CP_Catalog_WEB_6-10-24.pdf) describe examples of pushrod engines.

## Make a prediction

- **Firing frequency** · A six-cylinder, four-stroke engine at 2,400 revolutions per minute fires 6 × 2,400 ÷ 120 = 120 times per second. Cam speed is 1,200 rpm. Change the engine speed in the calculator to check. The motion follows the slider in slow motion. The separate speed menu lets you study the same example at a slower pace.
- **Transmission** · At the same engine speed, choose second gear instead of first. Output speed rises and the ideal torque multiplication falls. The calculator uses the selected catalog ratios. The visible gear teeth approximate them. A pair of gears illustrates the ratio even for planetary automatics and dual-clutch units.
- **Brakes** · With the example piston area of 1,200 square millimeters, 4 MPa of hydraulic pressure gives 4,800 N of force on one piston. Inspect the pad motion, then double pressure. The calculated force doubles. Orange-red calipers stay in place while cyan force arrows grow. Road grip still limits stopping.
- **Suspension** · Drag the deflection slider to 80 mm and watch the coil compress. At 35 N/mm, the force reaches 2,800 N. The stored energy reaches 112 J. Press Play to let the spring cycle.
- **Service view** · Choose **3D inspection → Underneath** to expose the running gear. A numbered marker opens that system. The pin icon hides markers. To compare front-engine and mid-engine layouts, inspect the GT-R and the Corvette.

All 16 views use interactive 3D geometry. Most exteriors are adapted from [attributed models](bodywork.md). The mechanisms are original teaching models. Packaging, bearings, fasteners, valve counts and timing are simplified. Components in a category may share a model. The mechanisms illustrate how systems work and do not establish that an actual conversion fits or that a repair is safe.

Read the [academy guide](academy.md) for scoring and the official certification resources.

