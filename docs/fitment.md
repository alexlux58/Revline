# Body & wheels

Open **Garage → Body & wheels** or **Workshop → Body & wheels**. In the Dealership, select a car and open the same studio to try a build before owning the car. The preview always uses a separate draft. Drag to orbit, scroll to zoom, use the magnifier to inspect a wheel or press the camera button to export a picture. **Compare** switches the model between the preview and the installed car at the same angle. A dealership car or unfinished shell uses the factory baseline.

See [Alignment and tire wear](alignment.md) to adjust both axles, inspect tire contact over a bump and replace a worn set.

## Try a GT-R build

1. Start with a factory Nissan GT-R. Choose **Forged Y**. Look for a lower mass reading and quicker acceleration. Add one inch to rim diameter. The tires now have shorter sidewalls, and some of the mass savings disappear.
2. Choose **Track aero kit**, **Bolt-on flares**, **GT wing** and **Carbon panel**. Switch to the rear camera to see the endplates, diffuser and tire width. Select **Sport** under Ride height to lower the body by 25 mm.
3. Compare stopping distance with quarter-mile time. In the dry automatic simulation this build stops in about 108.36 ft from 60 mph, down from 111.22 ft. The quarter mile takes 11.42 s, up from 11.39 s. The extra tire grip helps when braking. Extra mass and drag work against you as speed builds.
4. Try **Free test drive**. Pause and return to the preview. **Save draft** keeps the build in the Workshop. Closing without saving discards only your current edits. The existing installed car stays ready to race.
5. **Review** shows the full draft, including any engine or tuning changes, new items, required tools and the total. Only **Buy & install** or **Install for free** changes the car. Refit previously purchased parts on the same car for free. Tools are shared across the garage.

## Reading the meters

Green extends right for a benefit. Red extends left for a trade-off. The signed number is the change in that measurement, so a negative braking distance change is green. A dash means no change at the precision shown. Each bar has its own scale. The original and proposed values appear below the change on wider screens.

Launch, braking and quarter-mile projections run the same 120 Hz driving model as a race. The test uses dry pavement, automatic shifts and no reaction time. Braking starts at 60 mph or 100 km/h according to the unit setting. Air resistance and extra downforce are evaluated at that same speed. CG means center of gravity. The tire coefficient μ estimates grip on dry pavement. The Workshop also compares horsepower and torque.

## What actually changes

| Choice | 3D and simulation effects |
| --- | --- |
| Rims | Five spoke, Cross mesh, Forged Y, Deep dish and Rally use different spoke meshes. Rim and caliper colors come from Paint & wraps. Wheel mass and rotational inertia affect acceleration and braking. Plus sizes preserve rolling radius. |
| Body kits | The street kit adds a lip and skirts. The track kit adds a splitter and rear diffuser. Their mass, drag and front and rear aerodynamic loads differ. |
| Widebody | Molded and bolt-on arches increase track by 90 and 150 mm respectively. Their packages add 20 or 30 mm of tire width per corner. They affect grip, mass, drag and collision width. |
| Spoilers | The lip, sport wing and GT wing influence rear tire loading and drag as speed rises. More rear downforce alone can shift the balance toward understeer. |
| Hoods | The vented panel changes front lift. The carbon panel saves front mass. The front-engine scoop adds drag and uses a small speed-dependent inlet pressure term under load. The rated horsepower stays the same. |
| Ride height | Adjust in 5 mm steps. The body moves while the wheels stay on the ground. Lowering reduces longitudinal weight transfer and drag. Very low setups lose grip on rough ground. |

## Fit and pricing assumptions

Most cars allow −40 to +20 mm. Low sports cars allow −30 to +20 mm. Trucks and SUVs allow −55 to +65 mm. Bolt-on flares limit the drop to 30 mm. A conflict blocks driving and installation until corrected. The game checks minimum sidewall using the larger wheel and a 62 mm margin against the simulated tire radius. The first height change uses the same sport suspension as the Parts tab. Older saves with that part start at −25 mm.

Prices are estimates in simulated US dollars for a full set or kit. The $3,636 forged set uses four $909 wheels as a reference from [APEX VS-5RS](https://apexwheels.com/wheels/apex-vs5rs-19x10-et40-wheels-5x114-3mm-70-5mm). The tire package for a diameter change is priced separately. Reinstalling factory equipment costs nothing and gives no refund.

The parts are original game designs adapted to the vehicle bodies. Mounts, vents and panels may retain details of factory trim. Aero coefficients, tire response, masses and clearances are estimates. The simulator samples tire clearance through steering and suspension travel with estimated dimensions. It cannot certify compatibility with real parts. See [driving physics](physics.md) for the model's limits.

[Original](previews/fit-before.png) · [Complete build](previews/fit-hero.png) · [Rims](previews/rims.png) · [Ride height](previews/fit-side.png) · [Review](previews/fit-review.png) · [Test drive](previews/fit-drive.png)
