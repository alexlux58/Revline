// Entirely fictional test fixtures. Report text and the scope use one set of samples.
// The marked point is the largest absolute residual, not necessarily the highest reading.
export function sample(trace, index) {
  if (!Number.isInteger(index) || index < 0 || index >= trace.actual.length) return null
  const actual = trace.actual[index],
    reference = trace.reference[index]
  return {
    actual,
    reference,
    gap: Number(Math.abs(actual - reference).toFixed(3)),
    label: trace.inputs[index] + trace.inputUnit
  }
}

function lab(
  title,
  mechanism,
  complaint,
  intro,
  prompt,
  input,
  unit,
  inputs,
  inputUnit,
  reference,
  actual,
  diagnosis,
  alternate,
  other,
  proof,
  shortcut,
  note
) {
  const trace = { input, unit, inputs, inputUnit, reference, actual }
  const readings = actual.map((_, i) => sample(trace, i))
  trace.target = readings.reduce((best, reading, i) => (reading.gap > readings[best].gap ? i : best), 0)
  const peak = readings[trace.target]
  return {
    ...exam(
      title,
      mechanism,
      complaint,
      ['Shop report', prompt],
      [
        'Recorded sample',
        `At ${peak.label} the measured value is ${peak.actual} ${unit}. The reference is ${peak.reference} ${unit}, a difference of ${peak.gap} ${unit}.`
      ],
      diagnosis,
      alternate,
      other,
      proof,
      shortcut,
      note
    ),
    intro,
    trace
  }
}

function exam(
  title,
  mechanism,
  complaint,
  first,
  second,
  cause,
  alternate,
  other,
  proof,
  shortcut,
  verifyNote
) {
  return {
    title,
    mechanism,
    complaint,
    checks: [first, second],
    diagnoses: [cause, alternate, other],
    verification: [proof, shortcut],
    verifyNote
  }
}

export const extensions = {
  A1: [
    lab(
      'Slow warm-up',
      'cooling',
      'Cabin heat stays weak on a long drive. Compare coolant temperatures from two identical engines.',
      'A thermostat restricts flow to the radiator during warm-up. If too much heat leaves early, the engine takes longer to reach operating temperature.',
      'Both engines start at 20 °C and follow the same load cycle. An independent probe confirms the low reading. The suspect radiator starts heating almost immediately.',
      'Elapsed time',
      '°C',
      [0, 3, 6, 9, 12],
      ' min',
      [20, 46, 73, 90, 91],
      [20, 37, 51, 62, 68],
      [
        'Premature flow through the radiator',
        'The radiator warms early while the engine warms slowly. A thermostat held open would explain both observations.'
      ],
      ['Temperature display under-reads', 'The independent probe agrees with the display.'],
      ['Thermostat stays closed', 'A closed passage cannot explain early radiator heating.'],
      'Warm-up tracks the reference and radiator flow begins at the expected temperature.',
      'The cabin blower runs at maximum speed.',
      'Repeat the same load cycle. Air movement through the cabin says little about when coolant reaches the radiator.'
    ),
    exam(
      'Two banks out of step',
      'engine',
      'A V6 runs roughly after timing work. Is the problem fuel delivery, spark or mechanical timing?',
      [
        'Phase log',
        'Both intake cams are commanded to their parked position. The left cam agrees within 1°. The right cam stays 14° behind.'
      ],
      [
        'Mechanical report',
        'The right timing marks are displaced by one tooth with the crank at the specified reference. The left marks line up.'
      ],
      [
        'Right cam indexed incorrectly',
        'The physical offset confirms a timing error on the same bank as the phase error. Valve events occur at the wrong crank angle.'
      ],
      [
        'Common fuel pressure is low',
        'Fuel supply cannot physically displace one cam relative to the crank.'
      ],
      ['Right cam sensor alone', 'Sensor error alone cannot move the mechanical timing marks.'],
      'The marks line up and both parked cams agree with the reference after restart.',
      'The dashboard warning stays off for ten seconds.',
      'A corrected mechanical reference and a repeat phase log check both the installation and the running result.'
    )
  ],
  A2: [
    lab(
      'Pressure under load',
      'gearbox',
      'An automatic transmission flares during high-load shifts. Which part of the control chain loses authority?',
      'An electronic command is only a request. Compare it with the physical response to see whether the hydraulic system delivers the requested pressure.',
      'The controller requests the reference pressures. Current through the pressure solenoid follows the command. A separate gauge confirms the recorded pressures.',
      'Load request',
      'kPa',
      [0, 25, 50, 75, 100],
      '%',
      [350, 460, 570, 680, 790],
      [350, 458, 560, 582, 610],
      [
        'Hydraulic pressure falls short at high load',
        'The electrical command arrives, but measured pressure flattens. Check the hydraulic supply and regulation before naming a particular failed part.'
      ],
      ['Controller requests too little pressure', 'The requested profile climbs all the way to 790 kPa.'],
      [
        'Pressure sensor reads low by itself',
        'The independent mechanical reading supports the low pressure.'
      ],
      'The gauge tracks the pressure request across the load range and shifts no longer flare.',
      'Pressure at idle reaches 350 kPa.',
      'Idle already matched. Only a repeat at higher load tests the condition where the gap appeared.'
    ),
    exam(
      'Too hot before startup',
      'wiring',
      'The transmission enters temperature protection before the first trip of the day.',
      ['Cold soak', 'After 12 hours in a 16 °C room the oil pan reads 16 °C. The scan tool shows 138 °C.'],
      [
        'Substitution log',
        'A simulated 16 °C reference at the sensor connector gives 16 °C on the scan tool. The isolated sensor measures outside its specified cold range.'
      ],
      [
        'Biased fluid temperature sensor',
        'The substitute reference works through the same wiring and controller. The original sensor fails its independent check.'
      ],
      [
        'Cooler cannot reject heat',
        'Poor heat rejection during operation cannot explain a cold pan and a hot signal before startup.'
      ],
      ['Scan tool uses the wrong units', 'The reference displays correctly on the same tool.'],
      'Cold readings agree with the pan and rise smoothly as the fluid warms.',
      'Protection clears briefly when the controller resets.',
      'Compare both cold and warm readings. Resetting a warning does not test the temperature signal.'
    )
  ],
  A3: [
    lab(
      'The wrong final drive',
      'driveline',
      'After an axle replacement, the engine turns faster at the same road speed. Compare propeller shaft speeds.',
      'Final drive ratio equals propeller shaft speed divided by average driven wheel speed. A higher numerical ratio needs more shaft turns per wheel revolution.',
      'The straight-line rig has matching tires and identical left and right speeds. The build sheet calls for a 3.50 final drive. All speeds are independently measured.',
      'Wheel speed',
      'rpm',
      [100, 200, 300, 400, 500],
      ' rpm',
      [350, 700, 1050, 1400, 1750],
      [410, 820, 1230, 1640, 2050],
      [
        'A 4.10 axle ratio is installed',
        '2,050 divided by 500 is 4.10. The same ratio holds at every point. With the same tires this raises shaft speed for a given road speed.'
      ],
      [
        'Clutch slip changes the axle ratio',
        'The clutch is upstream of both measured shafts. Slip there cannot change the fixed axle ratio.'
      ],
      ['A 3.50 ratio is installed', 'That ratio would give 1,750 shaft rpm at 500 wheel rpm.'],
      'The shaft-to-wheel ratio stays at 3.50 across the sweep and cruise rpm returns to target.',
      'The engine idles at the usual speed in neutral.',
      'A repeat shaft comparison tests the axle directly. Neutral idle does not depend on the axle ratio.'
    ),
    exam(
      'Clunk on torque reversal',
      'driveline',
      'A rear axle clunks when drive changes to coast. Which clearance is outside the build specification?',
      [
        'Backlash map',
        'Backlash is the free movement between meshing teeth. Four readings on the ring gear are 0.29, 0.30, 0.31 and 0.30 mm. This case calls for 0.13–0.20 mm.'
      ],
      [
        'Companion checks',
        'Both universal joints show no excess play. The axle support bushings pass the load test.'
      ],
      [
        'Excess ring and pinion backlash',
        'Every reading exceeds the limit. The extra clearance lets the gear teeth move farther before contacting the opposite flanks.'
      ],
      [
        'A seized universal joint',
        'No joint fault is reported and it would not account for the measured tooth gap.'
      ],
      ['Backlash is too small', 'The smallest measurement is still 0.09 mm above the maximum.'],
      'All four backlash readings meet the range, the contact pattern passes and torque reversal is quiet.',
      'The shaft spins freely with no load.',
      'Free rotation does not quantify backlash. Repeating the map and contact check addresses the original evidence.'
    )
  ],
  A4: [
    lab(
      'One corner settles low',
      'suspension',
      'The right rear sits lower with luggage aboard. Compare settled spring compression with the matching corner.',
      'Spring rate describes force required for a unit of deflection. On this simple rig, extra compression under the same force indicates a lower spring rate.',
      'These are static spring measurements after motion stops. Both springs have the same free length, mounting geometry and preload. The positions and force readings have been verified.',
      'Added force',
      'mm',
      [0, 200, 400, 600, 800],
      ' N',
      [0, 5, 10, 15, 20],
      [0, 8, 16, 24, 32],
      [
        'Lower right spring rate',
        'The right spring deflects 32 mm at 800 N, giving 25 N/mm. The reference needs 40 N/mm. The lower rate explains the sag.'
      ],
      ['Greater right spring rate', 'A stiffer spring would move less under a given load.'],
      [
        'Reduced damping alone',
        'The rig reads after movement stops. Damping mainly affects how quickly the suspension settles.'
      ],
      'Both springs compress 20 mm at 800 N and loaded ride heights match.',
      'The two unloaded springs have identical lengths.',
      'Equal free length did not prevent the sag. Compare the settled deflection at the original force.'
    ),
    exam(
      'Fits until the bump',
      'tires',
      'A lowered coupe rubs at the left front during a tight turn. Which observation explains the mark on the tire?',
      [
        'Level floor',
        'Full left lock leaves 19 mm to the fender lip. Both lower control arms pass their play checks.'
      ],
      [
        'Travel sweep',
        'At the same lock a 32 mm simulated bump produces 25.9 mm of suspension compression. Clearance to the strut remains positive.'
      ],
      [
        'Tire shoulder meets the fender lip',
        'The available 19 mm minus 25.9 mm gives −6.9 mm. The tire and lip overlap in this simplified clearance model.'
      ],
      ['Tire meets the strut', 'The measured strut clearance stays positive throughout the sweep.'],
      ['No contact is possible', 'The parked check omits the suspension movement that causes contact.'],
      'The full steering and travel sweep retains positive clearance and a repeat drive shows no contact.',
      'The parked tire clears the lip with the wheels straight.',
      'The mark appeared under both compression and steering. A straight, unloaded check omits both conditions.'
    )
  ],
  A5: [
    lab(
      'Uneven braking',
      'brakes',
      'A simulator records a pull during braking. Compare the right front braking force with the left on a matched roller test.',
      'A brake converts hydraulic force into friction at the wheel. Equal line pressure does not guarantee equal pad friction or clamp force.',
      'The left front is the reference. Front pressures are equal at the calipers and rear forces match. The right front lining has visible oil contamination.',
      'Line pressure',
      'N',
      [0, 1, 2, 3, 4],
      ' MPa',
      [0, 700, 1400, 2100, 2800],
      [0, 450, 900, 1350, 1800],
      [
        'Reduced right front friction',
        'The pressure reaches both calipers but the right wheel develops less force. Contaminated lining is consistent with the shortfall.'
      ],
      ['Missing right hydraulic pressure', 'The pressure report shows equal pressure at both calipers.'],
      ['Rear side-to-side imbalance', 'Rear forces match. The recorded difference is at the front.'],
      'The contamination source is resolved, both front forces meet the reference and the simulated pull is gone.',
      'Both pressure readings still match.',
      'Equal pressure existed before the repair. Wheel force checks the friction output directly.'
    ),
    exam(
      'Heavy pedal',
      'brakes',
      'A simulated vacuum-assisted brake system needs unusually high pedal effort.',
      [
        'Vacuum supply',
        'The booster inlet has 65 kPa of vacuum relative to the atmosphere. The simulated minimum is 55 kPa. The supply check valve holds.'
      ],
      [
        'Assist bench',
        'The isolated booster loses vacuum beyond its limit and produces almost no extra pushrod force for the same input.'
      ],
      [
        'Booster cannot retain vacuum',
        'Supply is present, yet the isolated assembly leaks and provides little force multiplication. That explains the heavy pedal.'
      ],
      ['Insufficient vacuum at the inlet', 'Available vacuum exceeds this case’s minimum.'],
      [
        'Wheel speed sensor dropout',
        'A missing wheel pulse cannot explain the vacuum loss on the isolated bench.'
      ],
      'The booster holds vacuum within limits and output force recovers at the same pedal input.',
      'The brake lamps illuminate with the pedal depressed.',
      'A lamp proves switch operation. Stored vacuum and pushrod force test the assist function.'
    )
  ],
  A6: [
    lab(
      'Lights fade under load',
      'wiring',
      'The front lamps dim as more lamps switch on. Find where the voltage goes.',
      'Current flowing through a resistance causes a voltage drop. A connection that appears healthy at zero current can waste several volts under load.',
      'The feed stays at 12.6 V. The graph shows voltage drop across one connector compared with a good connector. The ground path passes its loaded check.',
      'Circuit current',
      'V',
      [0, 2, 4, 6, 8],
      ' A',
      [0, 0.04, 0.08, 0.12, 0.16],
      [0, 0.6, 1.2, 1.8, 2.4],
      [
        'High resistance at the feed connector',
        'Resistance equals voltage drop divided by current. This connector measures 2.4 ÷ 8 = 0.30 Ω under load, compared with 0.02 Ω for the reference.'
      ],
      ['Battery voltage collapses', 'The feed stays at 12.6 V in the recorded conditions.'],
      [
        'Ground connection has excessive resistance',
        'The large drop is measured across the feed connector and the ground check passes.'
      ],
      'At 8 A the connector drops 0.16 V and lamp brightness matches the reference.',
      'An unloaded voltmeter at the lamps reads 12.6 V.',
      'At zero current even the faulty connector wastes no voltage. Repeating the loaded measurement proves the resistance fell.'
    ),
    exam(
      'Two sensors go quiet',
      'wiring',
      'Two unrelated sensors suddenly report low values. Both use the same 5 V supply.',
      [
        'Reference line',
        'Both sensors receive 0.8 V while their grounds and the controller’s own supply are correct. The sensors share a reference wire.'
      ],
      [
        'Isolation record',
        'With the pressure sensor isolated, the reference rises to 5.0 V and the position reading returns. The pressure sensor itself fails its leakage test.'
      ],
      [
        'Pressure sensor loads the shared supply',
        'One internal leak can pull down the common reference and distort a second signal. The isolation result identifies the branch.'
      ],
      [
        'Both sensors failed independently',
        'The position sensor reads correctly as soon as the reference recovers.'
      ],
      ['The reference source cannot generate 5 V', 'The source delivers 5 V when the faulty load is absent.'],
      'Both sensors operate together at a stable 5 V reference and both signals respond correctly.',
      'The position sensor works while the pressure sensor is disconnected.',
      'The isolated circuit already worked. Confirm both loads can share the reference again.'
    )
  ],
  A7: [
    lab(
      'A missing blower speed',
      'wiring',
      'Ventilation works on low and high, but one middle setting feels dead.',
      'This training car uses a separate electrical path at each blower setting. Compare the requested step with current through the motor.',
      'All switch requests reach the module. Its third output path fails an isolated continuity test. The blower and shared return path both pass independent checks.',
      'Blower setting',
      'A',
      [0, 1, 2, 3, 4],
      '',
      [0, 3, 5, 8, 12],
      [0, 3, 5, 0, 12],
      [
        'Open third-speed path',
        'An open path interrupts current. The other working settings confirm the motor and common return can operate.'
      ],
      [
        'Clogged cabin filter alone',
        'A restriction cannot account for an electrically open path on just one setting.'
      ],
      ['Motor open at every setting', 'Current flows and the blower turns at the other active settings.'],
      'Current and airflow rise through each commanded step, including the missing speed.',
      'The highest blower setting still moves air.',
      'The high setting worked before. Repeat the complete sweep to prove the interrupted step now works.'
    ),
    exam(
      'Cold air fades away',
      'cooling',
      'Vent airflow falls during a long cooling run, then returns after a pause.',
      [
        'Thermal record',
        'An independent probe at the evaporator reaches −3 °C while the control sensor reports +12 °C. The cooling request stays active and ice appears on the fins.'
      ],
      [
        'Air path',
        'The fan maintains speed, the filter is clear and airflow recovers as the ice melts. The sensor reads too warm against a known temperature.'
      ],
      [
        'Warm-biased evaporator temperature signal',
        'This controller reduces cooling near freezing. A falsely warm signal delays that response, allowing ice to restrict airflow.'
      ],
      ['Blower motor slows down', 'The fan holds speed even as airflow falls.'],
      ['Permanent filter blockage', 'The filter is clear and airflow returns after the ice melts.'],
      'Both temperatures agree, cooling cycles before ice forms and airflow stays steady on the same long run.',
      'Cold air returns immediately after the pause.',
      'A pause already restored airflow. The repair must prevent repeat icing over the full run.'
    )
  ],
  A8: [
    lab(
      'Pressure fades at full load',
      'laptop',
      'A gasoline engine runs lean as power demand rises. Compare fuel pressure with the expected curve.',
      'A pressure trace under demand can reveal a delivery problem hidden at idle. Matching pressure gauges strengthen the measurement, but a pressure reading alone cannot identify the failed component.',
      'This vehicle targets constant fuel pressure. A second gauge agrees with the trace. Both banks add fuel as demand rises. The air intake passes its leak check.',
      'Engine load',
      'kPa',
      [20, 40, 60, 80, 100],
      '%',
      [400, 400, 400, 400, 400],
      [400, 396, 378, 335, 280],
      [
        'Fuel delivery fails to maintain pressure',
        'Pressure falls far below target as demand rises. Supply, regulation and flow still need to be distinguished before choosing parts.'
      ],
      ['Only the display is faulty', 'An independent gauge agrees with the low reading.'],
      ['Pressure rises above the target', 'The trace drops below the reference as load increases.'],
      'Pressure stays near 400 kPa across the sweep and both fuel corrections return to the allowed band.',
      'Fuel pressure reaches 400 kPa at idle.',
      'An idle reading passed before the repair. Recheck the high demand condition and the mixture response together.'
    ),
    exam(
      'Different readings at rest',
      'intake',
      'A car has poor throttle response. Can the controller trust its manifold pressure reading?',
      [
        'Engine stopped',
        'After pressure equalizes, an independent barometer reads 99 kPa absolute. The manifold pressure signal reads 76 kPa absolute. Both measure the same air.'
      ],
      [
        'Reference test',
        'A pressure simulator supplies a known 80 kPa absolute. The manifold sensor reports 57 kPa with correct power and ground.'
      ],
      [
        'The manifold sensor reads 23 kPa low',
        'The same offset appears at both reference points. Correct this measurement error before interpreting operating data.'
      ],
      [
        'The turbo makes too little boost',
        'Turbo performance cannot explain a stationary test using a known pressure input.'
      ],
      ['The barometer alone is wrong', 'A separate simulator reproduces the offset without the barometer.'],
      'The signal agrees at both known pressures and tracks the load change in a repeat run.',
      'The engine starts without a warning light.',
      'Independent pressure checks establish accuracy. Starting alone cannot show whether the offset remains.'
    )
  ],
  A9: [
    lab(
      'Fuel returning too quickly',
      'laptop',
      'A diesel takes too long to start. Compare four injector return volumes from a simulated bench report.',
      'A common rail stores pressurized fuel for all injectors. Excess return flow through one injector can delay pressure rise across the entire rail.',
      'All four bench runs use identical time and pressure. A reference injector returns 8 mL. This case allows up to 12 mL. Use the recorded readings only.',
      'Injector number',
      'mL',
      [1, 2, 3, 4],
      '',
      [8, 8, 8, 8],
      [8, 9, 26, 8],
      [
        'Injector 3 has excessive return flow',
        'Only injector 3 exceeds 12 mL. Excess internal leakage is consistent with the delayed rail pressure rise.'
      ],
      ['All four injectors exceed the limit', 'Three readings stay within the allowed range.'],
      ['Injector 2 has the largest return', 'Injector 2 differs by only 1 mL from the reference.'],
      'All return volumes meet the limit and the rail reaches its start threshold on time.',
      'Only injector 1 matches the reference volume.',
      'A passing injector was never the issue. Repeat the comparison and confirm rail pressure recovers during starting.'
    ),
    exam(
      'Heavy breathing',
      'intake',
      'A diesel cannot reach its air-flow target on a simulated hill climb.',
      [
        'Pressure map',
        'Air pressure upstream of the filter is 99 kPa absolute and downstream is 88 kPa. The allowed pressure difference at this flow is 4 kPa.'
      ],
      [
        'Location check',
        'The inlet duct before the filter is clear. A reference filter gives a 2 kPa difference at the same measured air flow. The downstream duct holds its shape.'
      ],
      [
        'Excess restriction across the filter',
        'The original drop is 11 kPa. Changing only the filter on the bench reduces the loss to 2 kPa at equal flow.'
      ],
      [
        'Blocked inlet before the filter',
        'That duct passed its inspection. The large drop occurs between the two filter taps.'
      ],
      [
        'Confirmed turbo failure',
        'The restriction was reproduced across the filter without changing the turbo. This evidence cannot establish turbo failure.'
      ],
      'Pressure loss stays below 4 kPa at the specified flow and the engine meets its hill-climb air target.',
      'The pressure difference falls to zero after the engine stops.',
      'With no air flowing the two pressures can equalize even across a restricted filter. Verification requires the original flow condition.'
    )
  ]
}
