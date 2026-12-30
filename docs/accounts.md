# Revline · Driver profiles

## Play as a guest

Open the [AlexFlux garage](https://www.alexflux.com/demos/garage/index.html) to play as a guest. You can also [build the game](../README.md#quick-start) and open **Revline.html** in Chrome, or play in the launcher without signing in. Start driving right away. The **Guest** button beside your balance opens the driver profile. You can also open **Settings → Driver profile**.

Guest saves stay in that browser profile. Keep using the same file path or the same launcher address. The website, HTML file and launcher each have separate browser storage. Use a backup to transfer saves between them. Changing paths or clearing browser data can make a guest garage disappear. Download a backup first. Avoid private browsing for a permanent guest garage.

## Use accounts on this computer

1. Build the game from the repository first. Keep the game files together. The launcher needs Node.js 22.13 or newer and a writable game folder. On Mac double-click **Start Revline.command**. On Windows use **Start Revline.cmd**. Keep the terminal open while you play. The local game opens in Chrome at [127.0.0.1 on port 43871](http://127.0.0.1:43871/).
2. Choose **Guest → Create account**. If you already play by opening the standalone HTML, first start the launcher, then choose **Guest → Create account** in your original **Revline.html** tab. Leave **Copy my guest garage** checked. Check the garage name and balance on the form. This copies the original only when you finish registration. You can uncheck the box to start fresh.
3. Pick a username with 3–24 letters, numbers, underscores or hyphens. Uppercase and lowercase versions refer to one account. Use a unique password of 12–128 characters. Save it somewhere safe. There is no email recovery service.
4. Open your driver profile to check the last saved time. Sign out on shared browsers and close any other tabs for that driver. The launcher returns to its own browser guest. **Sign in** in another Chrome profile on this computer to resume the account.
5. After saving, press **Ctrl+C** in the launcher to stop it. Reopen it next time you want to play.

The gray dot means guest, amber means saving, green means saved and orange means the save needs attention. The button title includes the current status.

## What follows a driver

- All cars and project shells, installed and purchased parts, tunes, alignment, tire wear, paint, wraps, thumbnails and saved workshop drafts.
- Garage name, lighting, tools, balance, race winnings, wins, starts, personal bests, race preferences and Academy scores and active lessons.
- In-game audio, units, graphics, racing line and camera motion preferences. Wheel calibration, input mappings and personal engine recordings stay with the browser and origin that recorded them. An unfinished race and purchases still in a preview are outside the save.

## Back up or recover a garage

**Keep the calibration guide with your backup.** You can rename the downloaded file as long as you retain its JSON contents and `.json` extension. The file carries the garage. Chrome stores wheel mappings separately under `drive.controls.v1`. If you change browser profiles or move from the website to a local copy, use the [G29 diagram and mapping procedure](engineering/driving.md#logitech-g29-calibration) to check or recreate your controls.

Choose **Download backup** in the driver profile. The JSON file contains game data, including your garage name and designs. It excludes account credentials. To move a garage to another computer, open the destination guest or account and choose **Restore backup**. Check the preview and the destination before choosing **Replace garage**. This replaces the whole garage. It does not merge inventories. Back up the destination first.

- If the launcher stops, keep the game tab open, restart the launcher and choose **Retry save** in the original tab. If the login expires, sign back in as the same driver. Download a backup if you cannot reconnect.
- If two windows edit the same account, **Compare saves** shows both garages. Download the local copy before choosing **Load account save** or **Save this tab**. For guest conflicts, back up your tab and reload to see the newer guest.
- If Chrome blocks storage or runs out of space, download a backup before leaving. If an old guest is unreadable, **Download unreadable original** preserves its contents for inspection. Revline checks backups before allowing replacement. Account requests and backup files are limited to 8 MiB. Allow cookies for the launcher.
- If a new tab cannot connect, open the launcher first. If pop-ups are blocked, transfer the guest with **Download backup** and **Restore backup**.

## Where the data lives

Accounts live in the hidden `.revline-data/accounts.sqlite` file inside the game folder. Keep this folder private. When moving an installation, shut down the launcher first. Keep the database with your own copy and never send it to other players. A folder synchronized by the operating system may be copied by that service. Use a private, unsynced location for local-only storage. Players using another installation can move individual garages via backup files.

The account service listens on this computer only. There is no internet synchronization, payment service or public leaderboard. Saves are editable game data. Anyone with operating-system access to the database can read the garages. Use separate OS logins when you need privacy from other users on the same computer.

Revline uses a separate random salt and scrypt password hash per account, plus expiring seven-day sessions. The login token is kept in an HttpOnly cookie. The browser may hold unacknowledged edits in tab storage until the service confirms the save. The standalone file contacts the launcher only when you explicitly open it. For implementation details see [OWASP on password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt), [OWASP on session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [MDN on file storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) and [MDN on window messaging](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).
