# Crashes and damage

A wall impact in a city or on the Alpine circuit leaves you at the point of contact. A straight hit usually brings the car almost to rest. A glancing blow scrubs speed and can swing the rear around. Brake, straighten the car and check traffic before pulling out. Manual recovery still costs two seconds and keeps the damage from that run. On the drag strip, crossing into the other lane still triggers the lane rule.

## What changes after a hit

- The game records the closing speed at the contact point. Two cars traveling at almost the same speed can touch with very little damage.
- Each car's change in velocity determines its damage. A heavier vehicle generally experiences less change than a lighter one in the same collision.
- Repeated hits accumulate damage for the current heat. A small tap may leave no measurable loss. At maximum damage, forward throttle authority falls by 48% and available tire grip by 14%. The loss of grip also adds rolling resistance.
- Rivals and civilians can be knocked off line. They slow, regain control and steer back toward their lane. Damage reduces their acceleration and target speed.
- Starting a new heat clears the damage. There is no repair bill or permanent change to your garage.

## Inspect an impact

Press **F** to freeze the scene. The displayed **Δv** is the estimated magnitude of the change in your velocity from the strongest impact. It can be large even when the speedometer changes little, because the car can change direction. Compare a glancing scrape and a straight hit at similar approach speeds. Drag to see the contact area and zoom in to inspect the deformation. **Save PNG** exports the camera view without the controls.

A visual pass displaces vertices near the contact, adds scuffs, darkens damaged lamps and emits fragments, dust and sparks. Visual deformation does not alter the collision dimensions. The physics uses the original footprint throughout the run.

## How the simulation works

At 120 steps per second, a rectangle aligned with each car represents its body in the road plane. The game checks the rectangle's corners against the inside of the course barrier. It checks pairs of cars for overlap along both cars' forward and sideways axes. A nearby car can be hit on either side of the lap seam.

A collision impulse changes forward speed, sideways speed and rotation. The solver accounts for the velocity of the rotating body at the contact point. It also applies friction along the contact surface and reduces rebound at high speeds. The solver separates overlapping bodies and repeats contact checks for pileups. The starting grid approximates drivers holding the brakes with extra resistance to a shove.

These are gameplay approximations. The model uses estimated dimensions, inertia, friction and rebound. It does not simulate vertical motion, rollovers, structural deformation, individual suspension failures or measured crash-test behavior. Traffic normally follows a planned path and uses a simplified recovery model after an impact. The simulation cannot predict real crash damage or injury.

## Checking the model

Run `node --test tests/impacts.test.mjs tests/traffic.test.mjs tests/events.test.mjs` in the project directory. The checks cover wall containment, mirrored corner strikes, momentum transfer, energy loss, recovery, traffic behavior and race scoring.
