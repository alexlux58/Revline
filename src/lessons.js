import { extensions } from './diagnosticLabs.js'

// Original fictional service records. All values and limits belong to the described simulator case.
// Each case contains two test reports, three diagnostic interpretations and two verification checks.
// Keep verification specific to the failure mode, including when the player chooses a shortcut.
const verificationNotes = {
  'A1-1':
    'Compression and leakage retest the valve seal. Coil power only tells us about the ignition supply.',
  'A1-2':
    'A warning light must both illuminate on request and clear when pressure is present. Oil level alone cannot prove either function.',
  'A1-3': 'The symptom appeared at a stop. At highway speed, natural airflow could hide a failed fan.',
  'A2-1':
    'Lockup slip matters while the clutch is commanded on. Reverse engagement tests a different operating condition.',
  'A2-2':
    'The display shows the range request. Fluid level, pressure rise and engagement together show whether the hydraulic supply recovered.',
  'A2-3':
    'The actual input-to-output ratio confirms the gear. A command alone cannot establish what happened inside the gearbox.',
  'A3-1': 'The clutch must carry torque under load. Free revving places very little demand on it.',
  'A3-2': 'The original click required torque and steering angle. A stationary idle checks neither.',
  'A3-3':
    'A clutch that transmits torque can still fail to release. Actuator travel and a stopped input shaft test release directly.',
  'A4-1':
    'Pressure has no direct measurement of wheel direction. The alignment report must show toe inside this vehicle’s range.',
  'A4-2':
    'Ride height checks static support. Rebound resistance and settling reveal whether the damper dissipates movement.',
  'A4-3':
    'Assistance can feel normal even with a loose joint. Joint play and alignment measure the mechanical connection.',
  'A5-1':
    'A spot reading cannot tell you the difference between thick and thin areas. Compare the full map and brake trace.',
  'A5-2':
    'A sticking guide can leave fluid level unchanged. Free movement and low release drag show that the brake lets go.',
  'A5-3':
    'An intermittent dropout can leave the warning lamp off. Compare all wheel signals through the original low-speed range.',
  'A6-1':
    'A battery at rest draws little current. The two cable paths must pass their limits under cranking load.',
  'A6-2':
    'The original open socket reading already looked normal. Voltage at a working lamp tests the connector under current.',
  'A6-3': 'The drain happens while parked. A repeat measurement after sleep is the relevant comparison.',
  'A7-1': 'One side already cooled properly. Both zones must now respond to the temperature request.',
  'A7-2':
    'Compressor operation tells us little about airflow. Pressure drop directly measures the original restriction.',
  'A7-3': 'The inlet was already hot. Restored flow and cabin heat confirm that energy reaches the interior.',
  'A8-1':
    'A reset temporarily removes learned corrections. Repeating the two operating conditions shows whether excess air still enters.',
  'A8-2':
    'An ignition fault can appear only under load. Recreate the original condition and compare misfire counts.',
  'A8-3':
    'Raising the request can hide the gap on a single display. Pressure retention and target tracking test the actual repair.',
  'A9-1':
    'A warm cylinder needs less help to ignite fuel. A cold-start comparison and four matching current traces test the original fault.',
  'A9-2':
    'Cranking speed was already sufficient. Rail pressure and injection permission must recover before the engine can start.',
  'A9-3':
    'Clearing a warning does not calibrate a sensor. Check its zero point and its response to a known pressure difference.'
}

function ticket(title, mechanism, complaint, first, second, cause, alternative, other, proof, shortcut) {
  return {
    title,
    mechanism,
    complaint,
    checks: [first, second],
    diagnoses: [cause, alternative, other],
    verification: [proof, shortcut]
  }
}
function subject(id, title, icon, summary, cases) {
  return {
    id,
    title,
    icon,
    summary,
    cases: [...cases, ...extensions[id]].map((item, index) => ({
      ...item,
      id: id + '-' + (index + 1),
      subject: id
    }))
  }
}
export const subjects = [
  subject('A1', 'Engine repair', 'Engine', 'Trace compression, lubrication and cooling faults.', [
    ticket(
      'One weak cylinder',
      'engine',
      'The engine shakes at idle after warming up. Which part is allowing cylinder pressure to escape?',
      ['Compression report', 'Cylinder 3 reaches 82 psi. The other three reach 175–181 psi.'],
      [
        'Leak-down report',
        'With both valves meant to be closed, air from cylinder 3 is loudest at the tailpipe. The intake and crankcase are quiet.'
      ],
      [
        'Exhaust valve sealing',
        'Air at the tailpipe connects the weak cylinder to its exhaust port. A valve or seat that fails to seal can cause this leak.'
      ],
      [
        'Piston ring sealing',
        'A ring leak sends air past the piston into the crankcase. Where was the strongest airflow?'
      ],
      [
        'Intake valve sealing',
        'The intake port would carry the escaping air if its valve were the main leak.'
      ],
      'Cylinder 3 now holds 177 psi with minimal leakage.',
      'The ignition coil now has power.'
    ),
    ticket(
      'Pressure warning',
      'engine',
      'The oil warning light stays on at hot idle. Which circuit needs further diagnosis?',
      [
        'Independent gauge',
        'A shop gauge shows 32 psi at hot idle. This engine requires at least 20 psi under those conditions.'
      ],
      [
        'Switch circuit',
        'The signal wire is shorted to ground even with the switch disconnected. On this vehicle, ground turns the warning on.'
      ],
      [
        'Warning circuit wiring',
        'A false ground mimics a closed pressure switch. The separate gauge confirms sufficient pressure at the reported condition.'
      ],
      ['Oil pump output', 'The independent pressure reading is above this case’s minimum.'],
      ['Pressure switch contacts', 'The signal stays grounded even with the switch out of the circuit.'],
      'The warning works on its self-test and clears with verified pressure.',
      'The oil level is at the top mark.'
    ),
    ticket(
      'Heat in traffic',
      'cooling',
      'Temperature climbs in slow traffic and recovers at cruising speed. Where is the airflow fault?',
      [
        'Cooling log',
        'The thermostat opens normally. Both radiator tanks warm up. The controller requests full fan speed.'
      ],
      [
        'Fan circuit',
        'The fan remains stationary. A shop load test confirms power and ground at its connector. This unit has an internal controller.'
      ],
      [
        'Electric fan assembly',
        'Road speed provides airflow that the fan must supply at a stop. Correct power, ground and command narrow the fault to the fan unit.'
      ],
      ['Thermostat stuck closed', 'The report confirms thermostat opening and heat reaching the radiator.'],
      ['Missing fan command', 'The controller is already requesting full fan speed.'],
      'Fan speed follows demand and temperature stabilizes at idle.',
      'The engine stays cool on the highway.'
    )
  ]),
  subject(
    'A2',
    'Automatic transmission & transaxle',
    'SlidersVertical',
    'Compare speed signals, gear ratios and hydraulic pressure.',
    [
      ticket(
        'Cruise shudder',
        'gearbox',
        'At a steady cruise, a vibration starts as the torque converter clutch locks. Which data best explains it?',
        [
          'Speed trace',
          'With lockup commanded, engine speed swings between 1,940 and 2,180 rpm. Turbine speed holds at 1,920 rpm. Allowed slip is 40 rpm.'
        ],
        [
          'Control log',
          'The selected gear and turbine-to-output ratio remain steady. Releasing lockup ends the vibration. Misfire counters stay at zero.'
        ],
        [
          'Unstable converter clutch slip',
          'Slip is the difference between engine and turbine speed. It reaches 260 rpm while lockup is requested. Both the clutch and its controls need evaluation.'
        ],
        ['Repeated gear changes', 'A shift would change the turbine-to-output speed ratio.'],
        ['Combustion misfire', 'The misfire counters stay clear and the symptom tracks lockup command.'],
        'Locked slip remains within 40 rpm through the same cruise range.',
        'The transmission engages reverse promptly.'
      ),
      ticket(
        'Delayed engagement',
        'gearbox',
        'Drive and reverse both take several seconds to engage after a fluid service. What should the shop address first?',
        ['Hydraulic report', 'Main pressure builds slowly in both directions. The sample contains bubbles.'],
        [
          'Fluid service record',
          'The fluid type is correct. At the specified check temperature the level is below the marked range.'
        ],
        [
          'Low fluid and aeration',
          'Air entering the hydraulic supply makes pressure build erratic. The low level is the first documented defect affecting both directions.'
        ],
        [
          'Failure of the reverse clutch only',
          'A reverse-only fault does not account for the delayed forward engagement.'
        ],
        [
          'Unwanted converter lockup',
          'Lockup is off at engagement. The report points to the shared pressure supply.'
        ],
        'The level holds, pressure rises promptly and both ranges engage normally.',
        'The shift display shows D and R correctly.'
      ),
      ticket(
        'A missing ratio',
        'gearbox',
        'The controller commands third gear. The technician suspects the unit is still in second. Which ratio is actually present?',
        [
          'Sensor readings',
          'Steady input shaft speed is 2,400 rpm. Output shaft speed is 1,200 rpm. Both sensors passed a signal check.'
        ],
        [
          'Gear chart',
          'For this unit, first is 3.50 to 1, second is 2.00 to 1 and third is 1.40 to 1. Divide input speed by output speed.'
        ],
        [
          'Second gear',
          '2,400 divided by 1,200 is 2.00. A command tells us what the controller requested. The speed sensors reveal the achieved ratio.'
        ],
        ['Third gear', 'At 1,200 output rpm, third would need 1,680 input rpm.'],
        ['First gear', 'A 3.50 ratio would require much higher input speed at the measured output speed.'],
        'The measured ratio settles at 1.40 when third is commanded.',
        'The scan tool reports a third-gear request.'
      )
    ]
  ),
  subject(
    'A3',
    'Manual drive train & axles',
    'Gear',
    'Follow torque through clutches, gears and axle joints.',
    [
      ticket(
        'Revs without speed',
        'driveline',
        'The engine races ahead of road speed in a manual car under load. Which connection is slipping?',
        [
          'Shaft speeds',
          'With fourth engaged and the clutch pedal released, the engine reaches 3,800 rpm. The gearbox input remains at 2,600 rpm.'
        ],
        [
          'Traction report',
          'Wheel speeds match vehicle speed. The input-to-output gear ratio stays correct.'
        ],
        [
          'Clutch friction interface',
          'A fully coupled manual clutch keeps engine and gearbox input speeds together. The mismatch occurs before the gearset.'
        ],
        ['Drive tires on the road', 'The recorded wheel speeds show no wheelspin.'],
        ['Fourth-gear teeth', 'The gearbox still maintains the correct input-to-output ratio.'],
        'Engine and gearbox input speeds agree under the original load.',
        'The engine revs freely in neutral.'
      ),
      ticket(
        'Click on turns',
        'driveline',
        'A front-drive hatch clicks rhythmically during tight turns under power. Which part deserves attention?',
        [
          'Joint inspection',
          'The left outer constant-velocity joint has a split boot and has thrown grease. Its tracks show pitting.'
        ],
        [
          'Noise comparison',
          'The noise follows wheel speed, grows with steering angle and disappears when power is removed.'
        ],
        [
          'Outer axle joint',
          'The outer joint transmits power through changing steering angles. Lost grease and pitted tracks fit a loaded click.'
        ],
        [
          'Clutch release bearing',
          'That bearing responds to clutch operation. It does not turn with the wheel at a fixed rate.'
        ],
        ['Engine accessory pulley', 'Pulley speed follows engine rpm regardless of steering angle.'],
        'No loaded turn produces the click and the boot retains grease.',
        'The engine idles quietly while stationary.'
      ),
      ticket(
        'Hard to select reverse',
        'gearbox',
        'A manual car shifts easily with the engine off. With it running, reverse grinds despite the clutch pedal being fully down. What fits?',
        ['Release travel', 'The hydraulic actuator moves 7 mm. This clutch requires 12–15 mm to release.'],
        [
          'Input speed',
          'With the pedal down, the stationary vehicle’s gearbox input keeps spinning. Reverse has no synchronizer on this model.'
        ],
        [
          'Incomplete clutch release',
          'Insufficient release travel leaves torque on the input shaft. The stationary reverse gears then meet a spinning member.'
        ],
        ['Worn reverse synchronizer', 'The gear chart shows this box uses unsynchronized reverse.'],
        [
          'Clutch slip with pedal up',
          'The complaint occurs while trying to disconnect the engine. The measured travel is too short.'
        ],
        'Release travel reaches 13 mm and the input stops with the pedal down.',
        'Forward acceleration remains strong.'
      )
    ]
  ),
  subject('A4', 'Suspension & steering', 'Wheel', 'Connect alignment angles and damping to tire behavior.', [
    ticket(
      'Feathered tread',
      'tires',
      'A coupe has a sawtooth feel across both front tires. Which alignment measurement is outside its case limit?',
      ['Alignment rack', 'Left toe is +0.18° and right toe is +0.16°. Total toe target is +0.02° to +0.12°.'],
      [
        'Other angles',
        'Both front camber readings are −0.7° within a −1.0° to −0.3° range. Caster is within specification.'
      ],
      [
        'Excessive total toe-in',
        'Add left and right toe to get +0.34°. On this rack a positive value means toe-in. Lateral scrub can feather the tread.'
      ],
      ['Excessive negative camber', 'Both camber readings lie within the listed limits.'],
      ['Unequal caster', 'Both caster readings match. Check the combined toe measurement.'],
      'A new alignment report shows +0.08° total toe and a centered wheel.',
      'Tire pressures match each other.'
    ),
    ticket(
      'After the bump',
      'suspension',
      'The rear keeps bouncing after a single bump. Which component normally dissipates that motion?',
      ['Ride height', 'Both rear corners sit at the specified static height with the standard load.'],
      [
        'Damper test',
        'A simulated bench trace shows almost no rebound resistance at the right rear. Spring rates match.'
      ],
      [
        'Right rear damper',
        'The spring stores energy. The damper converts motion into heat and limits repeated oscillation. Measured rebound resistance is missing.'
      ],
      [
        'Right rear spring',
        'The spring rate and static height both match the specification. Which part dissipates energy?'
      ],
      [
        'Steering tie rod',
        'A steering link sets wheel direction. It cannot explain missing rear rebound force.'
      ],
      'Rebound resistance returns to range and motion settles after the bump.',
      'The static ride height stays the same.'
    ),
    ticket(
      'Steering dead zone',
      'suspension',
      'There is steering play near center. Where does the measured movement stop reaching the wheel?',
      [
        'Linkage report',
        'The rack and right tie rod move immediately. The right knuckle stays still until the outer joint takes up measurable play.'
      ],
      [
        'Isolation report',
        'The outer joint exceeds its play limit. Wheel bearing and steering shaft checks pass.'
      ],
      [
        'Right outer tie-rod end',
        'The lost motion occurs between the moving rod and the knuckle. Joint wear here can also let toe vary.'
      ],
      ['Steering shaft coupling', 'The rack responds immediately, downstream of the shaft.'],
      [
        'Right wheel bearing',
        'The wheel bearing passes its check. Compare movement on each side of the outer joint.'
      ],
      'Joint play is within specification and alignment is verified.',
      'Power steering assistance feels light.'
    )
  ]),
  subject('A5', 'Brakes', 'Disc3', 'Separate mechanical, hydraulic and wheel-speed faults.', [
    ticket(
      'Pedal pulse',
      'brakes',
      'The pedal pulses during steady braking. Which measured front disc characteristic is outside its limit?',
      [
        'Thickness map',
        'Left disc thickness ranges from 27.96 to 28.02 mm. Maximum permitted variation is 0.02 mm. Minimum thickness is 26 mm.'
      ],
      [
        'Runout and control',
        'Lateral runout is 0.03 mm against a 0.05 mm limit. Anti-lock braking is inactive.'
      ],
      [
        'Disc thickness variation',
        'The spread is 0.06 mm, three times the case limit. Thickness changes move the pads as the disc rotates.'
      ],
      ['Excessive lateral runout', 'Measured sideways movement is below the specified limit.'],
      [
        'Disc worn below minimum',
        'Even the thinnest measured point is above 26 mm. Compare the spread instead.'
      ],
      'Thickness variation is within limit and the simulated brake trace is smooth.',
      'One thickness reading exceeds 26 mm.'
    ),
    ticket(
      'Dragging corner',
      'brakes',
      'The right front brake stays applied after the pedal is released. What is the likely cause?',
      [
        'Pressure report',
        'Hydraulic pressure at both front calipers returns to zero. The right wheel still resists rotation.'
      ],
      [
        'Caliper inspection',
        'The piston retracts normally. The sliding bracket will not move on one corroded guide pin.'
      ],
      [
        'Binding caliper slide',
        'A floating caliper must move on its guides to release evenly. A seized guide explains drag even after hydraulic pressure falls.'
      ],
      ['Pressure trapped by a hose', 'The caliper pressure reading has already returned to zero.'],
      [
        'Pedal keeping pressure applied',
        'Both front pressure readings return to zero. The drag remains at just one corner.'
      ],
      'Guide travel and release drag both meet their limits.',
      'The reservoir level remains unchanged.'
    ),
    ticket(
      'False stop signal',
      'wiring',
      'Anti-lock braking activates just before a smooth stop on dry pavement. Which signal is inconsistent?',
      [
        'Wheel-speed log',
        'Three wheels report 7 km/h. The left rear alone drops instantly from 7 to 0 and back again.'
      ],
      [
        'Reference speed',
        'The simulated roller under the left rear maintains 7 km/h throughout. Its tire stays in contact.'
      ],
      [
        'Left rear wheel-speed signal',
        'The controller sees a wheel that appears to lock. The reference roller contradicts that signal. Sensor, encoder and wiring checks can separate the causes.'
      ],
      ['All four wheels locking', 'Three wheel signals and the reference roller remain steady.'],
      [
        'Low brake fluid level',
        'A fluid level reading cannot explain one electrical speed reading dropping out.'
      ],
      'All four signals follow the rollers to zero without a false intervention.',
      'The warning lamp turns off once at startup.'
    )
  ]),
  subject(
    'A6',
    'Electrical & electronic systems',
    'Zap',
    'Use voltage, current and circuit paths to locate losses.',
    [
      ticket(
        'Slow crank',
        'wiring',
        'A starter turns slowly despite a charged battery. Which side of the circuit loses too much voltage?',
        [
          'Loaded battery',
          'Battery posts measure 10.8 V during this simulated crank. The case minimum is 9.8 V.'
        ],
        [
          'Voltage drops',
          'Positive path loses 0.18 V. The return path from starter housing to battery negative loses 1.42 V. Limit per path is 0.30 V.'
        ],
        [
          'Ground return path',
          'An unwanted resistance consumes voltage under load. The return path loses 1.42 V, leaving less voltage for the starter.'
        ],
        ['Positive supply cable', 'Its 0.18 V drop is within the listed limit.'],
        ['Battery voltage below minimum', 'The loaded battery remains a full volt above the case minimum.'],
        'Both path drops are below 0.30 V under the same load.',
        'The battery reads 12.6 V at rest.'
      ),
      ticket(
        'Dim lamp',
        'wiring',
        'One headlamp is dim. The technician finds normal supply voltage with the lamp disconnected. Where is the loss?',
        [
          'Connected lamp',
          'With the bulb drawing current, battery voltage is 13.8 V and the bulb receives 10.7 V. Ground drop is 0.1 V.'
        ],
        [
          'Segment report',
          'The supply connector alone loses 3.0 V under load. Other connections each lose less than 0.1 V.'
        ],
        [
          'High resistance at the supply connector',
          'A meter draws very little current with the lamp unplugged. The defect appears under load, where the connector consumes nearly all the missing voltage.'
        ],
        ['Open bulb filament', 'An open filament would interrupt current. This lamp still lights.'],
        [
          'Excessive ground resistance',
          'Only 0.1 V is lost on the ground side. Look for the remaining 3.0 V.'
        ],
        'Loaded lamp voltage is close to battery voltage and brightness matches.',
        'The disconnected socket reads battery voltage.'
      ),
      ticket(
        'Flat by Monday',
        'wiring',
        'A car drains its battery while parked. Which branch explains the excess draw?',
        [
          'Sleep log',
          'After the specified sleep interval the vehicle draws 240 mA. The case permits up to 40 mA.'
        ],
        [
          'Branch log',
          'The cargo lamp branch draws 210 mA with the hatch shut. All other branches together draw 30 mA.'
        ],
        [
          'Cargo lamp branch',
          'The cargo branch alone exceeds the vehicle limit. A trapped light or a switch fault could keep it energized.'
        ],
        ['Normal module sleep current', 'The total is six times the case limit after sleep.'],
        ['The remaining branches', 'Their combined draw of 30 mA is below the total allowed.'],
        'After another full sleep interval total draw is 30 mA.',
        'Charging voltage is normal while driving.'
      )
    ]
  ),
  subject(
    'A7',
    'Heating & air conditioning',
    'Thermometer',
    'Trace heat transfer and air distribution through the cabin.',
    [
      ticket(
        'Cold on one side',
        'cooling',
        'A dual-zone system cools the passenger side but blows warm air at the driver. Both sides request full cold.',
        [
          'Temperature log',
          'Air leaving the shared evaporator measures 6 °C. The passenger outlet reads 8 °C and the driver outlet reads 29 °C.'
        ],
        [
          'Door feedback',
          'The driver blend door stays at 75% heat while commanded to full cold. The passenger door tracks normally.'
        ],
        [
          'Driver temperature blend mechanism',
          'The shared evaporator is delivering cold air. The driver-side door is still routing air through the heater path.'
        ],
        ['Shared evaporator unable to cool', 'The evaporator outlet and passenger vent are already cold.'],
        [
          'Cabin filter restriction',
          'A clogged common filter would primarily restrict airflow. It does not explain the driver door position.'
        ],
        'Both blend positions track demand and outlet temperatures agree on full cold.',
        'One vent reaches 8 °C again.'
      ),
      ticket(
        'Weak airflow',
        'intake',
        'All outlets deliver very little air even on the highest blower setting. Which restriction fits the report?',
        [
          'Blower report',
          'The blower reaches specified speed. All outlet mode doors change position correctly.'
        ],
        [
          'Air path',
          'Pressure drop across the cabin filter is 290 Pa. This system allows 80 Pa at the same airflow test point. The filter is packed with debris.'
        ],
        [
          'Cabin air filter',
          'A high pressure difference across the filter means the blower is working against a restriction.'
        ],
        [
          'Refrigerant charge',
          'Refrigerant affects cooling capacity. It does not account for the measured filter restriction.'
        ],
        ['Blower speed control', 'The blower already meets its speed target.'],
        'Filter pressure drop falls to 42 Pa and airflow recovers.',
        'The compressor engages.'
      ),
      ticket(
        'No cabin heat',
        'cooling',
        'The engine reaches normal operating temperature but the cabin stays cold. Which path should the shop investigate?',
        [
          'Heater data',
          'Coolant level is normal. Heater inlet temperature is 89 °C and outlet temperature is 31 °C while the blower is on low.'
        ],
        [
          'Flow report',
          'The heater valve is fully open. A simulated flow test confirms very low flow through the heater core. The blend door reaches full heat.'
        ],
        [
          'Restricted heater core',
          'A hot inlet with confirmed low flow limits how much energy the core can deliver to cabin air.'
        ],
        [
          'Thermostat stuck open',
          'The engine reaches its normal temperature and supplies hot coolant to the heater.'
        ],
        ['Blend door stuck on cold', 'The position report confirms the door reaches full heat.'],
        'Heater flow and cabin heat return under the same conditions.',
        'The coolant inlet remains hot.'
      )
    ]
  ),
  subject(
    'A8',
    'Engine performance',
    'Activity',
    'Use live data to distinguish air, fuel and ignition problems.',
    [
      ticket(
        'Lean at idle',
        'intake',
        'The controller adds fuel at idle but little correction is needed when engine speed rises. What explains the pattern?',
        [
          'Fuel correction',
          'At warm idle the controller adds 24% fuel. At 2,500 rpm it adds only 3%. Fuel pressure meets target.'
        ],
        [
          'Intake report',
          'A simulated leak check shows an opening after the airflow meter at the intake manifold gasket.'
        ],
        [
          'Unmetered intake air',
          'A fixed leak is a larger share of airflow at idle. The controller compensates for air that bypassed the meter.'
        ],
        [
          'Low fuel supply pressure',
          'Pressure meets target and the intake test identifies a separate air path.'
        ],
        [
          'Injector stuck open',
          'Extra fuel would usually make the controller subtract fuel rather than add it.'
        ],
        'The leak is absent and correction stays near zero at both speeds.',
        'Resetting adaptation briefly shows zero correction.'
      ),
      ticket(
        'The moving misfire',
        'engine',
        'Cylinder 2 repeatedly misses under load. Which component follows the failure?',
        [
          'Baseline report',
          'Compression is even. Injector balance is within limits. The misfire counter rises on cylinder 2 only.'
        ],
        [
          'Comparison run',
          'The simulated shop exchanged ignition coils 2 and 4. The plugs stayed in place. Now only cylinder 4 counts misfires.'
        ],
        [
          'The coil originally on cylinder 2',
          'The fault moved with the coil assembly. Keeping other parts in their original places makes the comparison meaningful.'
        ],
        ['Spark plug on cylinder 2', 'The plug stayed on cylinder 2, where the fault disappeared.'],
        [
          'Cylinder 4 compression',
          'Compression was even. A mechanical defect would not migrate when the coils changed places.'
        ],
        'No misfires accumulate under the original load conditions.',
        'Idle is smooth with no load.'
      ),
      ticket(
        'Boost below target',
        'boost',
        'A turbo engine loses power under load. Which part of the air path has a confirmed leak?',
        [
          'Pressure log',
          'Target manifold pressure is 180 kPa absolute. Actual pressure reaches only 132 kPa. Both reference sensors agree before start.'
        ],
        [
          'Charge-air report',
          'The simulated pressure test finds escaping air at the intercooler outlet coupling. The wastegate actuator follows commands.'
        ],
        [
          'Intercooler outlet connection',
          'Compressed air is escaping before it reaches the intake manifold. Fixing the documented leak comes before judging turbo output.'
        ],
        [
          'Wastegate actuator stuck open',
          'The actuator follows its command. The air-path test locates a leak elsewhere.'
        ],
        [
          'Low boost target in software',
          'The controller is asking for substantially more pressure than it receives.'
        ],
        'The system holds pressure and actual boost follows target.',
        'The requested pressure increases further.'
      )
    ]
  ),
  subject(
    'A9',
    'Light vehicle diesel engines',
    'Gauge',
    'Read cold-start, fuel-pressure and exhaust sensor data.',
    [
      ticket(
        'Cold start trouble',
        'wiring',
        'A diesel starts poorly after a cold night but restarts normally when warm. Which circuit stands out?',
        [
          'Preheat log',
          'The controller requests preheat. Glow plugs 1, 2 and 4 each draw 11 A. Number 3 draws zero.'
        ],
        [
          'Circuit report',
          'The harness passes its loaded test. A technician’s isolated report shows an open circuit inside glow plug 3.'
        ],
        [
          'Glow plug 3',
          'A glow plug supplies heat during cold starts. An open element cannot carry current or contribute heat.'
        ],
        ['All-cylinder preheat command', 'Three other plugs respond normally to the same command.'],
        ['Starter speed', 'Cranking speed cannot explain one isolated open element.'],
        'All four current traces agree and the next cold start is normal.',
        'The warm engine restarts promptly.'
      ),
      ticket(
        'Cranks without firing',
        'laptop',
        'A common-rail diesel cranks but injection stays disabled. Which start condition has failed?',
        [
          'Starting conditions',
          'The controller reports valid crank and cam synchronization. Cranking speed is 245 rpm with a 200 rpm minimum.'
        ],
        [
          'Scan report',
          'The rail is at 14 MPa. This simulation requires 25 MPa before enabling injection. No fuel circuit is opened.'
        ],
        [
          'Rail pressure below the enable threshold',
          'The controller is waiting for pressure. This comparison alone cannot distinguish supply, regulation, leakage or a sensor error.'
        ],
        ['Missing cam synchronization', 'The synchronization flag is valid.'],
        ['Insufficient cranking speed', 'The starter exceeds this case’s minimum by 45 rpm.'],
        'The threshold is met, injection is enabled and starting returns.',
        'The starter reaches 250 rpm with injection still disabled.'
      ),
      ticket(
        'Filter warning',
        'exhaust',
        'A diesel particulate filter warning appears. Is the reported pressure difference credible?',
        [
          'Engine-off log',
          'With exhaust flow stopped, the sensor reports 9 kPa across the filter. The case allows ±0.5 kPa at equal pressure.'
        ],
        [
          'Reference report',
          'A calibrated simulator applies equal pressure to both ports. The sensor still reports 9 kPa with correct power and ground.'
        ],
        [
          'Pressure sensor offset',
          'Equal pressures should produce a near-zero difference. The offset makes the apparent restriction unreliable. A valid measurement is needed before judging the filter.'
        ],
        [
          'Confirmed blocked particulate filter',
          'A blocked filter cannot produce a pressure difference across a sensor with equal inputs.'
        ],
        [
          'Confirmed normal filter loading',
          'The biased reading cannot establish filter condition in either direction.'
        ],
        'Equal inputs read near zero and the signal follows a known difference.',
        'The warning is cleared without checking the signal.'
      )
    ]
  )
]
export const tickets = subjects.flatMap(subject => subject.cases)
for (const item of tickets) item.verifyNote ??= verificationNotes[item.id]

// The original three cases still award the original badge on an older save.
// The trace and transfer cases add a separate distinction without taking anything away.
export const coreCount = (subject, data) => subject.cases.slice(0, 3).filter(c => data.scores[c.id]).length
export const complete = (subject, data) => subject.cases.every(c => data.scores[c.id])

// The saved state contains only IDs, scores and the current step. Explanations always come from the case bank.
export const byId = new Map(tickets.map(item => [item.id, item]))
const clampInt = (x, max) => (Number.isInteger(x) && x >= 0 && x <= max ? x : 0)
export function restoreAcademy(raw) {
  const scores = {}
  for (const { id } of tickets) {
    const xp = raw?.scores?.[id]
    if (xp === 80 || xp === 100) scores[id] = xp
  }
  const data = { scores, best: clampInt(raw?.best, 5), run: null }
  const run = raw?.run
  if (
    !Array.isArray(run?.ids) ||
    ![1, 5].includes(run.ids.length) ||
    !run.ids.every(id => byId.has(id)) ||
    new Set(run.ids).size !== run.ids.length
  )
    return data
  const index = clampInt(run.index, run.ids.length - 1)
  const seen = clampInt(run.seen, 3)
  const phase = seen === 3 ? clampInt(run.phase, 1) : 0
  const pick =
    seen === 3 && Number.isInteger(run.pick) && run.pick >= 0 && run.pick < 3 - phase ? run.pick : null
  data.run = {
    ids: run.ids.slice(),
    index,
    seed: clampInt(run.seed, 5),
    seen,
    phase,
    pick,
    miss: Boolean(run.miss),
    clean: clampInt(run.clean, index + 1),
    gain: clampInt(run.gain, 100)
  }
  return data
}
export function progress(data) {
  const scores = Object.values(data.scores)
  return {
    count: scores.length,
    xp: scores.reduce((x, y) => x + y, 0),
    clean: scores.filter(x => x === 100).length,
    badges: subjects.filter(s => coreCount(s, data) === 3).length
  }
}
function shuffle(items) {
  const deck = items.slice()
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}
// The mixed challenge uses five distinct systems. Give unresolved cases preference in each.
export function begin(data, id) {
  const ids = byId.has(id)
    ? [id]
    : shuffle(subjects)
        .slice(0, 5)
        .map(
          subject =>
            shuffle(subject.cases).sort((a, b) => (data.scores[a.id] || 0) - (data.scores[b.id] || 0))[0].id
        )
  data.run = {
    ids,
    index: 0,
    seed: Math.floor(Math.random() * 6),
    seen: 0,
    phase: 0,
    pick: null,
    miss: false,
    clean: 0,
    gain: 0
  }
}
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0]
]
export function choices(run) {
  const ticket = byId.get(run.ids[run.index])
  const order = (run.seed + run.index) % 6
  if (run.phase)
    return (order % 2 ? [1, 0] : [0, 1]).map(index => ({ text: ticket.verification[index], index }))
  return orders[order].map(index => ({ text: ticket.diagnoses[index][0], index }))
}
// A missed check stays missed for this attempt. Replaying can improve an 80 to 100, never farm XP.
export function stepCase(data, action, value, sampleIndex) {
  const r = data.run
  if (!r) return
  if (action === 'check' && (value === 0 || value === 1)) {
    const trace = byId.get(r.ids[r.index]).trace
    if (trace && value === 1 && sampleIndex !== trace.target) return
    r.seen |= 1 << value
  }
  if (r.seen !== 3) return
  const id = r.ids[r.index]
  if (action === 'answer' && r.pick === null && choices(r)[value]) {
    r.pick = choices(r)[value].index
    if (r.pick !== 0) r.miss = true
    else if (r.phase === 1) {
      const prev = data.scores[id] || 0
      const best = Math.max(prev, r.miss ? 80 : 100)
      r.gain = best - prev
      data.scores[id] = best
      if (!r.miss) r.clean++
      if (r.ids.length === 5 && r.index === 4) data.best = Math.max(data.best, r.clean)
    }
  }
  if (action === 'retry' && r.pick > 0) r.pick = null
  if (action === 'next' && r.pick === 0) {
    if (!r.phase) {
      r.phase = 1
      r.pick = null
    } else if (r.index < r.ids.length - 1) {
      Object.assign(r, { index: r.index + 1, seen: 0, phase: 0, pick: null, gain: 0, miss: false })
    } else {
      data.run = null
      return 'done'
    }
  }
}
