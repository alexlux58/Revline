# Alignment, suspension and tire wear

Open **Workshop → Alignment**, **Garage → Body & wheels → Alignment & tire wear** or the same studio on a dealership car. Choose **Front axle** or **Rear axle**. The angles apply to each wheel on the selected axle. The two axles can have different setups. Ride height moves the body over both axles.

[Steering sweep](previews/align-sweep.png) · [Phone controls](previews/align-phone.png)

## Try a corner with a bump

1. Use a stock Nissan GT-R. Select **Front axle**, set **Wheel offset** to −15 mm, **Spring stiffness** to 75% and **Ride height** to −25 mm. Leave camber and toe at zero.
2. Drag **Steering** all the way left. Leave **Bump height** at zero. Both front tires clear the body.
3. Raise **Bump height** to 32 mm, or use the city preset. The front left tire now overlaps the estimated fender lip by about 6.9 mm. Click **Front left** to focus the camera. Select **Cutaway** to see the spring, steering links and control arms. The red dot marks the estimated interference point.
4. Hold the turn and bump constant. Increase front stiffness to 175%. Travel drops from about 26 mm to 17 mm. The left front now has about 2.1 mm of clearance. Amber means a gap below 5 mm. The firmer springs leave less room for the tire to follow uneven pavement, so try raising the body instead and compare the effect.
5. **Run sweep** checks both steering directions on level ground and with the chosen bump. If the bump control is zero, the second pass uses 32 mm. It stops at the smallest estimated gap. **Level** centers the steering and removes the simulated bump. **Factory** resets the selected axle, **Reset alignment** restores both installed axle settings, and **All parts → Reset all** also restores installed ride height and body parts. Closing without saving cancels the current edits.

[Level ground](previews/align-clear.png) · [Contact](previews/align-rub.png) · [End view](previews/align-end.png) · [Cutaway](previews/align-cut.png) · [Overhead](previews/align-top.png) · [Firmer springs](previews/align-stiff.png)

## Understand the controls

| Setting | Meaning | Trade-off in this simulation |
| --- | --- | --- |
| Camber | −6° to +3° in 0.1° steps. Negative leans the tire top toward the car. | Moderate negative camber can improve cornering. Excess angle reduces straight-line contact, increases wear and may place the inside shoulder against the spring seat. |
| Toe per wheel | −1° to +1° in 0.05° steps. Positive points each tire’s forward edge inward. | Front toe changes turn-in. Rear toe changes yaw stability. Moving away from zero adds rolling scrub even on a straight. |
| Wheel offset | −45 to +35 mm in 1 mm steps, relative to the chosen wheel and arch package. | Negative moves the wheel outward and widens track. Positive tucks the tire toward the spring. Check both the outside fender and the inside seat. |
| Spring stiffness | 50% to 200% in 5% steps relative to the stock axle rate. | Firmer springs reduce compression and alter front-to-rear load transfer in a turn. Very firm springs cost grip on uneven roads. |
| Ride height | In 5 mm steps within the current kit’s limits. | Lowering reduces longitudinal weight transfer and also reduces room above the tire. |

**End view** looks along the selected axle to reveal camber. **Top** and **Cutaway** show the direction of each tire using the lines on the test pads. Steering is a central road-wheel angle. The inside front tire turns more than the outside tire. **Compare** keeps the same steering and bump inputs while showing the installed car, or a dealership car’s factory setup.

The four cards show the nearest obstacle, distance and wheel travel. Green indicates at least 5 mm of simulated clearance, amber indicates 0 to under 5 mm and red indicates overlap. The warning in Review checks a level sweep and the 32 mm city seam. A larger obstacle, uneven load or different steering position can cause contact elsewhere. The simulator allows driving a rubbing setup so you can measure what it costs.

Grip compares fresh tires in a dry 0.8 g turn. Wear compares steady driving. Both assume no rubbing or slip. The reference for 100% grip and 1.00× wear is neutral alignment. A green meter is an improvement over the installed setup, including a *lower* wear rate. Red shows the trade-off. The separate tire-life display tracks the actual condition of the selected set.

## Reproduce contact on the street

Select **Race → Downtown LA** with a clear solo course. On the standard GT-R, leave the front axle neutral, set ride height to −35 mm and rear offset to −35 mm. Set rear stiffness to 100%. Launch straight at full throttle. The first raised crossing is about 96 m from the start. Watch the rear tires and pause after the crossing to read the peak rub. Repeat at 200% rear stiffness. The second setup clears this crossing.

[Studio test](previews/align-crossing.png) · [Stock rear springs](previews/align-city100.png) · [Firmer rear springs](previews/align-city200.png)

The rig applies a bump to all four wheels together. Races sample each wheel separately, including raised city crossings, curbs and rough shoulders. Acceleration, braking and cornering change the compression at each corner. The peak reading after the launch can differ from the stationary test.

## Maintain a set of tires

Every race reports front left (FL), front right (FR), rear left (RL) and rear right (RR) tire life. Rub adds drag and reduces grip immediately. Load, distance, steering slip, braking slides, alignment, road roughness and tire contact all affect wear. The game accelerates wear so you can feel it over short events. The baseline is roughly 80 km of steady driving. Wear reduces grip progressively after the first 2% of life, up to a 35% loss at zero life. The model tracks one condition value per tire. It does not simulate a puncture or real replacement intervals.

- Pausing, leaving, restarting or finishing an owned race preserves wear. Recovery does not restore tire life. **Free test drive** shows the same effects and discards its wear on exit.
- Each car keeps separate factory, summer and track sets. Switching back restores the previous condition. Wheels, alignment and width changes keep the current compound’s wear. A saved draft cannot restore old tread.
- In Alignment, click **Tires** to inspect all four corners. **Replace set** adds a one-time replacement to the draft. Review the invoice before installation. Replacing tires leaves your alignment unchanged.
- Estimated prices in game dollars are $640 for adjustable alignment links, $1,280 for a custom-offset wheel set and $2,055 for the same suspension used by the height adjustment. The shared jack and stands cost $275. Hardware can be adjusted again at no charge. Each replacement set costs $1,080 for factory, $1,500 for summer or $2,384 for track tires.

[Race display](previews/align-hud.png) · [Contact report](previews/align-pause.png) · [Tire service](previews/align-service.png)

## Scope

These are game estimates. A per-car wheel-well model checks tire shoulders against the fender lip, spring seat, inner liner and upper liner. The model uses estimated dimensions for each chassis. The cutaway uses illustrative coilovers and links. The driving model combines tire forces by axle, estimates spring travel with bump height and load, and tracks wear at all four corners. It omits exact manufacturer suspension geometry, bushing flex, alignment changes through travel, tire deformation, heat and tread-depth measurements. The controls and clearance colors cannot establish safe real-world setup values.
