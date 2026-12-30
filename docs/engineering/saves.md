# What happens after a win?

[Engineering guide](README.md) · [Previous · Graphics and sound](graphics.md) · [Player recovery instructions](../accounts.md)

Crossing the finish line changes two things. The game can pay you for the event, and the profile layer can remember that result after Chrome closes. Those are separate operations. If the finish screen looks right but a garage appears empty later, first check which copy of the game you opened.

![A completed race with finishing position, time and earnings](../previews/city-result.png)

## 1. Follow the money

[`finish`](../../src/heat.js#L130-L150) calculates the result. [`endScreen`](../../src/race.js) passes the final time and win flag to the [callback in `main.js`](../../src/main.js#L640-L669). The callback skips rewards on a loan car. For an owned car it calls [`reward`](../../src/economy.js#L206-L222) and asks the current profile to save.

A personal best belongs to a car and an event key. The same car can keep different bests for a wet time trial and a dry race. [`racePlan`](../../src/events.js#L31-L99) chooses the key and the prizes, including the difficulty multiplier. The model uses simulated dollars.

**Change the distance.** The game saves the length choice in `raceSettings.extended`. A missing value defaults to false. At Normal difficulty against one AI, the quarter mile retains its original `drag` key. A half mile uses `drag/1/1/0/long`. On a wet city route, `/wet` comes after `/long`. Switching back restores the original board.

**Prediction.** You win twice under the same conditions. Your second run is slower. Which numbers change on the second win?

From the repository root, use a macOS or Linux shell after `npm ci`. This calls the reward function on a new in-memory garage. It supplies two fictional finishes and bypasses the driving and finish-order checks.

```sh
node --input-type=module <<'JS'
import {initial, reward, carById} from './src/economy.js'
import {specFor} from './src/catalog.js'
import {setup, racePlan} from './src/events.js'
import {validateSave} from './src/saveFormat.js'
const g = initial(), car = g.fleet[0]
const plan = racePlan(setup({id:'drag', mode:'ai', level:1, opponents:1}), specFor(carById(car.id)))
for (const seconds of [11.4, 11.8]) {
  const {record, value} = reward(g, car, plan.key, seconds, true, plan)
  console.log(record, value, g.balance, g.wins, car.best[plan.key])
}
const restored = JSON.parse(JSON.stringify(g))
console.log(validateSave(restored))
restored.selected = restored.fleet.length
console.log(validateSave(restored))
JS
```

```text
true 3300 41800 1 11.4
false 3300 45100 2 11.4
true
false
```

Each win adds $3,300 to the initial $38,500 balance. The personal best stays at 11.4 seconds. The final line deliberately selects an index just beyond the last car. [`validateSave`](../../src/saveFormat.js#L185) rejects that snapshot. Run the snippet again for a fresh garage. This validation checks the shape and permitted values of a save. It does not prove a lap was driven.

### Which numbers survive a race?

Finishing and saving consumables are separate operations. An owned car can return with less tread and less nitrous even when you quit before the finish. Pause, finish and exit all check for changes. The [race handler](../../src/race.js#L207-L223) skips unchanged readings and loan cars.

| In memory | What goes into the garage | Check it |
| --- | --- | --- |
| Four tire wear values | Per-car wear for the installed compound | [`recordWear`](../../src/alignment.js) |
| Bottle charge in pounds | `nitrousLb` on the car, from 0 to 10 | [Save validation](../../src/saveFormat.js#L137-L171) |
| Pressure, current flow and burst timer | Recreated for each new race | [`bottle`](../../src/nitrous.js#L26-L32) |
| Diagnostic reports and case answers | Case IDs, best scores and current attempt | [Academy restore logic](../../src/lessons.js) |

**An empty bottle is meaningful.** The controller reads `unit?.nitrousLb ?? capacity`. The double question mark supplies a full bottle when the field is absent, which handles an older garage. A saved zero stays zero. Refitting an owned kit preserves the car’s inventory. In the workshop, **Refill installed bottle** quotes $9 per missing pound, rounded up to the next whole game dollar. The confirmed [service](../../src/nitrous.js#L84-L91) spends immediately. Editing an ordinary parts draft leaves the wallet alone.

## 2. Find the copy that owns your progress

`state` is a JavaScript object in the active page. A **snapshot** is the whole garage at one instant. JSON is a text representation of that object. On launch, [`startGame`](../../src/main.js) awaits [`profiles.start`](../../src/profiles.js#L200-L213) before it draws your garage.

| How you launched | What Chrome opens | Where the snapshot goes |
| --- | --- | --- |
| AlexFlux demo | The website’s static build | Guest storage for that browser profile and site |
| Standalone | `Revline.html` on disk | Guest storage associated with the file in Chrome. Keep its path stable |
| `npm run dev` or `npm run preview` | The development or preview address | Guest storage at that address |
| `npm start` as guest | The local launcher | Guest storage at the launcher address |
| `npm start` signed in | The same local launcher | The local account database on this computer |

An **origin** combines protocol, host and port. A different port can explain why a development garage appears empty. Signed-in accounts are available through the local Node launcher. The AlexFlux demo has no connection to that database.

```mermaid
flowchart TD
  X["Owned race ends"] --> R["reward updates state"]
  R --> Q["profiles.save"]
  W["Pause, finish or exit"] -->|Owned car and readings changed| U["Record tire wear and bottle charge"]
  U --> Q
  Q -->|Guest| G{"Stored text changed since loading?"}
  G -->|No| L["localStorage / revline-v1"]
  G -->|Yes| H["Keep the edit in this tab and warn"]
  Q -->|Signed in| S["Clone state and checkpoint in sessionStorage"]
  S --> P["PUT /api/save with account and revision"]
  P --> V{"Session, save and revision valid?"}
  V -->|Yes| D["SQLite writes snapshot and increments revision"]
  D --> A["Acknowledge new revision to tab"]
  V -->|Stale revision| C["409 / compare both garages"]
```

### Guest path

[`guest` and `writeGuest`](../../src/profiles.js#L38-L91) read and compare `revline-v1`. On an ordinary write the code compares the browser’s current text with the last version the tab saw. An unexpected change warns about another writer. This is a check followed by a write, so avoid simultaneous edits. A corrupt existing save is preserved instead of immediately being overwritten by a fresh garage.

Use **Guest → Download backup** to keep a separate JSON snapshot. **Restore backup** [checks it and offers a preview](../../src/accountPanel.js#L55-L72) before replacing a garage. A replacement takes the whole snapshot. Chrome stores [wheel calibration](driving.md#recover-the-setup) under `drive.controls.v1` for the current browser profile and site. Personal engine recordings also stay with the browser. [Radio settings](../../src/radio.js#L16-L41) use the browser key `revline.radio.v1` for the station, track index, volume and playback preference. These settings stay with the browser profile and origin. Credentials and an active login are outside a garage backup.

### Local account path

[`serveGame`](../../server/accounts.mjs#L225-L249) marks the served HTML with `revline-accounts`. [`createProfiles`](../../src/profiles.js#L32-L36) uses that marker to decide whether to look up a signed-in player. An account has a **revision**, an integer identifying the saved version.

1. [`queue`](../../src/profiles.js#L151-L157) takes a copy so later edits cannot change a request already in flight. [`checkpoint`](../../src/profiles.js#L83-L121) tries to keep unacknowledged progress in this tab’s session storage under the account ID.
2. [`send`](../../src/profiles.js#L124-L150) allows one write at a time. If a player changes several settings while waiting, the next request carries the newest snapshot and the newly acknowledged revision.
3. [The server](../../server/accounts.mjs#L197-L222) checks the session and account, validates the snapshot, and updates the matching row in SQLite. SQLite is the file-backed database used by the launcher. Its default path is `.revline-data/accounts.sqlite`. The `players` table stores a whole save as text beside its revision. The `sessions` table tracks logins.
4. A successful reply gives the next revision and save time. [The profile button](../../src/accountPanel.js#L11-L30) reports saving, saved or a problem. If writing fails, keep the tab open and back up your draft before retrying.

[`guestTransfer.js`](../../src/guestTransfer.js) handles the optional copy from the portable file to the launcher. The two windows exchange a one-time identifier and check their message source. The receiving tab validates the garage before offering it at registration. The portable guest remains separate.

## 3. Resolve two competing edits

In the [offline lab](lab.html), select **Save conflict**. Save tab A and then tab B. Before choosing a recovery, predict what name and revision each button will leave on disk. This is a teaching example with fictional names and no database access.

```mermaid
sequenceDiagram
  participant A as Tab A
  participant DB as Launcher and SQLite
  participant B as Tab B
  DB-->>A: Base at revision 7
  DB-->>B: Base at revision 7
  A->>DB: Save Apex based on 7
  DB-->>A: Saved at 8
  B->>DB: Save Coast based on 7
  DB-->>B: 409 conflict
  B->>DB: Read latest account snapshot
  DB-->>B: Apex at 8
  alt Load account save
    B->>B: Use Apex at 8
  else Save this tab
    B->>DB: Replace with Coast based on 8
    DB-->>B: Saved at 9 if still current
  end
```

The key is the [database update condition](../../server/accounts.mjs#L143-L150) `WHERE id=? AND revision=?`. The stale write matches zero rows. HTTP 409 tells the tab to compare the two versions. **Load account save** adopts the other tab’s progress. **Save this tab** deliberately replaces it, subject to a fresh revision check. There is no automatic merge of money, parts or race results.

## 4. Locate the first failing step

| Observation | Start here | Healthy signal |
| --- | --- | --- |
| Finish screen pays nothing | [Owned versus loan callback](../../src/main.js#L640-L669) | An owned race returns a reward. A test drive leaves records and balance alone |
| Correct balance until reload | [Profile status](../../src/profiles.js) and launch address | Same guest location or same signed-in account, with no pending error |
| HTTP 401 | [Session check](../../server/accounts.mjs#L197-L222) | Sign back in to the original account before retrying |
| HTTP 409 | [Compare and choose](../../src/accountPanel.js#L210-L244) | Confirm the account first, then compare revisions if two saves diverged |
| Restore rejected | [Snapshot checks](../../src/saveFormat.js) | A supported backup passes validation and displays a preview before replacement |

Run `node --test tests/saveFormat.test.mjs tests/profiles.test.mjs tests/accounts.test.mjs` to check the data and server paths. After `npm run build`, `npm run check:accounts` runs [the browser scenarios](../../tests/accounts-browser.mjs) with temporary profiles and a disposable database. It covers a transfer, purchase, race, reload, interrupted save, sign-out and recovery. Never put a player database or an exported garage into a website build or a commit.

[Continue to the build and debugging guide](build.md) · [Return to the map](README.md)
