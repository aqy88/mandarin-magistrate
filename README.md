# Mandarin Magistrate

[Design v1.1](docs/Mandarin-Magistrate-Design.md) · [PDF](docs/Mandarin-Magistrate-Design.pdf) · [M01–M25](docs/Mandarin-Magistrate-Roadmap.md) · [Hosting roadmap](ROADMAP.md)

## Play over the internet

[Set up Render and check phone reconnection](docs/M27-render.md). Hosting still uses the in-person rules and phone handoff.

### Add Magistrate to an iPhone Home Screen

After deploying M29, open [the game](https://mandarin-magistrate.onrender.com/) in Safari. Choose **Share → Add to Home Screen**, turn on **Open as Web App** and tap **Add**. See [Apple's iPhone guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).

Launch **Magistrate** from its icon. The launch address is the game root, so it never hardcodes an invitation. Play requires a connection. There is no offline cache. For the best chance of resuming a seat, return through the same app or browser where you joined. If you return to the menu, use your original name and the code on another player's screen. The room must still be running.

For a device check, host from the icon, share an invitation in Messages and return to the lobby. Start a round, lock and unlock the phone, and check the hand, host controls and layout around the status bar and bottom gesture area. Repeat from Safari with a separate game.

### Invite friends

Create a room at the public game address. While seats remain, the host can tap **Share Invite** under the room code and choose Messages or another app. Browsers without native sharing show **Copy Invite Link**. If clipboard access is unavailable, select and copy the displayed URL. On a local network, host from the Mac's Network URL so guests can reach it from their phones.

The link fills in the room code. Each guest enters their own name and taps **Join room**. Opening the link alone reserves no seat. Manual word codes still work. The URL contains a room word and a public lobby identifier. It carries no name or seat credentials. A cancelled lobby's link expires even if the word is reused. A rematch has a fresh link.

## Run the production server on a Mac

Use Node.js 24 (tested on 24.24.0). With nvm, run `nvm install` from this directory to use the version in `.nvmrc`. Then run

```sh
npm ci
npm run build
npm start
```

One Node process serves the built game and Socket.IO. Open [the game](http://localhost:3000/) on the Mac. On an iPhone on the same Wi-Fi, open the printed **Network** address for the Mac's Wi-Fi interface. If needed, find the Mac's IP address under System Settings → Wi-Fi → Details → TCP/IP and use `http://<Mac-IP>:3000`. Allow incoming Node connections if macOS asks. Guest Wi-Fi may block connections between devices.

The default listener uses all IPv4 interfaces. Use `HOST=127.0.0.1 npm start` for Mac-only testing or `PORT=8080 npm start` to change the port. Rebuild and restart after client changes. **Stopping or restarting the process loses all rooms.** Keep the Mac awake during a game.

### Quick production check

1. Check that [the health endpoint](http://localhost:3000/health) returns `{"ok":true}`. The paths `/dev-room` and `/tests/games/` should return 404. Use `npm run dev` or `npm run playtest` for those tools.
2. Host a three-seat table on the Mac. Join by word code from another browser and the iPhone. Start should unlock only after both join. Check that each player sees six cards and **Goods Values** loads all eight pictures.
3. Have one merchant discard one card and the other keep all. Refresh the first merchant at Declaration and check the same hand returns. Declare one card each. Inspect one, pass the other and check the round reports.
4. Choose **Admin Menu → End Game → End Game for Everyone** on the host. Check that everyone returns to the menu and the old code fails.

For automated checks, install the browsers once and run

```sh
npx playwright install chromium webkit
npm run test:production
npm run test:production -- --webkit
```

Each run rebuilds the client and launches a separate server on an ephemeral loopback port. The suite checks HTTP, both Socket.IO transports, private hands, lobby cancellation and a full opening round with three and six independent browser sessions. Production uses random deals and excludes the developer namespace.

## Test room snapshots (M30a)

**Live rooms still end when the server restarts.** This milestone adds a server-only format and restoration tests. No database, deployment or live game is needed to run the checks. With Node 24, run these commands from the repository root.

```sh
npm ci
npm run test:snapshots
```

Look for six passing “restores every action” cases. Each starts from the same opening as an uninterrupted game. After each action the test loads JSON into a fresh room store, compares private phone views, players and pile order, then continues play. The standard three- through six-seat games and the Debt and Gunboats scenarios must produce identical final scores. Additional cases cover interrupted exchanges, concurrent inspectors, private warehouse disclosure, rematches and corrupt input.

### Server contract

- `store.snapshot(room)` returns detached version 1 JSON for one active lobby or game. Keep it private. It includes every hand, hidden good, pending payment and future draw. Never put it in logs, public files or a socket response.
- `store.restore(json)` validates the version, structure and game invariants before registering the room. It rejects conflicting codes and invalid snapshots. Every restored seat starts offline. The saved invitation and original host remain associated with the table.
- Card IDs reference a single ordered catalog. Restoration reuses the existing deal and schedule. A seeded game also restores its supply cursor. Live games continue to use fresh randomness for future shuffles and emergency draws.
- M30b must persist the snapshot and private seat reservations together, retire cancelled rooms, and rearm `watchRedraws` if animation acknowledgements are outstanding. A saved exchange is already dealt. Replaying it would draw twice.

## Play a repeatable full game

From the project directory with Node.js 22.12+ and dependencies installed, run

```sh
npm run playtest -- --host
```

Open the [round guide](http://localhost:5174/tests/games/) on the Mac. Select the player count or special scenario. The guide is separate from the game. It shows each inspector, discard and packing slots, declarations, decisions, payments, end-of-round balances and final scores. **Check hands** reveals both hands for a merchant, with selected cards outlined. Keep this tab with the tester.

| Players | Seed | Rounds | Crates | First officials | Scripted winner |
| ---: | ---: | ---: | ---: | --- | --- |
| 3 | 1843 | 9 | 18 | Lin | Andy, 183 |
| 4 | 1844 | 12 | 36 | Mei | Sam, 244 |
| 5 | 1845 | 15 | 60 | Sam | Andy, 194 |
| 6 | 1846 | 9 | 36 | Mei and Lin | Mei, 215 |

- **Playing alone** — Open [the developer room](http://localhost:5174/dev-room). Choose **Seats**, keep Andy selected, then tap **Full game · Seed …** and **Preview phone**. Use **Back to developer room → View as → Preview phone** to switch seats. Return to each merchant after discards to declare. Advance each seat after settlement. Use **Reset** and the full game button to replay. Changing seat count or reloading resets this sandbox.
- **Playing with friends** — Everyone opens the Network URL printed by Vite on the same Wi-Fi, using port 5174. Host a normal room and join by code in this order, stopping at your party size. **Andy → Lin → Mei → Sam → Lily → Alex**. Separate browsers or devices keep each seat private. The lobby displays the selected seed. Start when everyone is connected.
- **Following the guide** — Count hand slots from left to right, 1–3 above 4–6. Confirm all discards, then declare. Handle crates in printed order on the merchants’ phones. The guide's Next button only changes the instructions. You can also play freely on the same deal. Different choices or inspection order can change subsequent hands and scores.

**Stress scenarios** reuse the same seeds. Four-player **Debt** has Lin spend 50 on a bribe and face a 10-silver fine next round with 5 forgiven. Five-player **Gunboats** packs six cards per merchant. After eight rounds, the next refill uses the six remaining cards and generates 18 more. Everyone acknowledges the notice. The last exchange generates two more cards. Finish round 9 and score.

The seed fixes the official schedule. The opening deck uses seed + 10,000. Subsequent reshuffles and emergency draws use a separate stream starting at seed + 20,000. Room codes, reconnect credentials and card identities remain independent. On **npm run dev** ordinary rooms use fresh randomness. Built previews also stay unseeded. The existing developer **Start Game** and sample buttons retain the original test deals.

### Run the full-game checks

```sh
npm test
MM_STRESS=1 npx vitest run tests/games
npx playwright install chromium webkit
npm run test:games
npm run test:games -- --webkit
npm run test:games -- --touch --motion 3
```

The rules suite compares the server to an independent [script and scoring model](tests/games/plan.mjs). Stress mode adds 250 games per size. The browser suite runs all six scenarios with one isolated phone per seat. Pass one or more of `3 4 5 6 debt gunboats` to narrow it down. By default it clicks visible controls with reduced motion. Use `--touch` for simulated taps and `--motion` for animations. Run `npm run test:developer` to check the guide and the solo opening deals.

## Gunboats and the end of trade

To test the normal finale in `/dev-room`, select **Last crate · Before final round → Preview phone → Pass → Yes → Confirm → Advance to next round**. Each phone starts the Pearl River panorama when its player advances. The message appears during the pan. Tap **Continue** once per seat. Only a card shortage changes the supply.

[Check M23 on one phone](docs/M23-test-plan.md). In `/dev-room`, choose five seats and **Gunboats · Round 9** for the final deal or **Gunboats · Last crate** to jump to scoring. The five-player example starts Round 9 with six ordinary cards left and generates 18 more. The notice appears on every phone. Trade ends after that round, including all settlements.

The [Pearl River image supplied for Gunboats](https://cdn.britannica.com/69/197969-050-25685792/ships-British-battery-Chinese-Pearl-River-Opium-1841.jpg) is bundled locally for play over Wi-Fi.

**View Final Scores** ranks players by coins, warehouse value and Canton Trade Honors. Gold and silver medallions land beside the names of First and Second Merchants, including tied winners. Tap a name for the revealed cards and bonuses. **Play again** keeps the original host. Guests who tap it first wait for the host to open a new lobby. If the host chooses **Main Menu**, waiting guests return to the menu too. **Main Menu** leaves only your seat. During play, **Admin Menu** shows the room code and lets the host end the game for everyone with confirmation.

## Round transitions

[Check M22 on one phone](docs/M22-test-plan.md). Choose **Last crate · Round 1** or **Last crate · Final round** in `/dev-room` and tap **Preview phone**.

After the last settlement and phone return, each official earns one turn. Each player taps **Advance to next round** when ready. The first tap deals once and other phones keep their own review screens, even on refresh. Officials rotate and everyone draws back to six, keeping their remaining cards, silver and stored goods. **Game Over** appears once everyone has served three times or the Gunboats round ends.

## Inspection results and payment

[Check M21 on one phone](docs/M21-test-plan.md). Use the six-seat **Bribe · 17 silver** sample to settle the deal. Andy should end with 47 coins and Sam with 53. Only Sam sees the transferred Salt face down in his own warehouse.

[Check M20 on one phone](docs/M20-test-plan.md). In `/dev-room`, choose six seats and **Bribe · 17 silver**. Try **Bribe → Yes → Settle Bribe**. Enter 3 silver and add two Tea, one Silk and one Salt. Check the live total, then tap **Pay Bribe** to see the breakdown.

[Check M19 on one phone](docs/M19-test-plan.md). In `/dev-room`, choose six seats and **Fine · Silk and Salt**. Andy pays 2 coins, then covers the remaining 10 with Silk and Salt. Try **Compensation · Magistrate pays** to settle on Sam’s phone.

[Check M18 on one phone](docs/M18-test-plan.md). With six seats and **Three Tea**, tap **Next** on the verdict. Andy should have 56 coins and Sam 44. Tap **Confirm** at handoff to view the warehouse.

[Check M17 on one phone](docs/M17-test-plan.md). In `/dev-room`, choose **Three Tea** under **Inspection sample**, then **Load inspection sample → Preview phone → Take a Look-see → Yes**. Expect 6 silver in compensation. Reset and try **Two Tea + Salt** for a 4-silver fine.

## Pass and inspection reveal

[Check M15 and M16 on one phone](docs/M16-test-plan.md). In `/dev-room`, choose six seats and tap **Load inspection sample** → **Preview phone**. Try **Pass** with Andy’s six Tea claim, then reset and try **Take a Look-see** on the same shipment. Change **Crate size** before loading to try one to six cards.

Tap **Goods Values** for all eight illustrated cards with values and penalties. Tap **Trade Honors** at the bottom of the screen for **Canton Trade Honors**. The panel lists silver awards and tie rules for the goods in play. It stays available while the handoff scroll is visible and Trade Ledger is locked.

## Private phones, warehouses and declarations

[Run the M12 phone test plan](docs/M12-test-plan.md) to check private hands, inspector assignments, card enlargement, warehouses, silver balances, discards, redraws and declarations.

[Run the M11 test plan](docs/M11-test-plan.md) to verify every starting hand, balance, pile and retry.

[Run the M10 test plan](docs/M10-test-plan.md) to verify both officials and their merchant assignments.

[Run the M09 test plan](docs/M09-test-plan.md) to check the three rotations, merchant assignments and repeatable resets.

Use Node.js 22.12 or newer and npm. From the directory containing package.json, run

```sh
npm ci
npm test
npm run dev
```

Open the URL printed by Vite. The same command runs the phone interface and the local Socket.IO room server. Opening index.html directly will not start the server.

### Typography for new screens

Use the shared Cormorant Garamond family in `src/style.css` for all player-facing text. Controls inherit it. Use `--label-size` for compact instructions, `--text-size` for ordinary messages and `--action-size` for buttons. Keep the equal-height, fixed-width digits for balances, card counts and room codes. The developer diagnostics use a separate system font.

Check new screens at 320 and 390 pixels wide with six players, long names and two-digit card counts. The phone tests compare player-facing controls with the title typeface.

### Test on one laptop

Append `/dev-room` to the Vite URL, usually [localhost:5173/dev-room](http://localhost:5173/dev-room). The root URL still opens the ordinary lobby.

1. Choose **Seats** from 3 to 6. Each size restores a fixed set of names, IDs and seat order.
2. Use **View as** to switch between the host and guests. Only the host sees **Start Game**.
3. **Pause** blocks Start while leaving view switching available. **Resume** continues the same table.
4. Start as the host. Switch to a guest and verify **Game started**. **Reset** returns to the host with the same seats, ready to start a new game.

Each developer tab has a separate server-side test room. Its code cannot be used to join from the lobby. Changing size rebuilds the table. Refreshing or reconnecting opens a fresh three-seat setup. Developer controls are absent from production builds and the preview server.

### Verify deck composition

Open **Deck composition** in the developer room. Change **Seats** to compare the built deck with the catalog. Before Start the panel counts a preview deck. After Start it counts all active cards across the draw pile, discard pile, hands and warehouses. Both show the unique card ID count, quantities by good, values and fines.

| Seats | Legal | Contraband | Total | Porcelain |
| --- | ---: | ---: | ---: | ---: |
| 3 | 108 | 48 | 156 | 0 |
| 4–6 | 144 | 60 | 204 | 36 |

Run `npm test -- server/deck.test.ts` for independent checks against the rulebook quantities and the larger deck in `assets/deck.csv`. Each game gets fresh card IDs. Open **Opening deal** after Start for the remaining pile counts and selected hand.

### Test the roster in two tabs

1. Create a three-player room as **Andy**. The host appears first with a Host badge and the counter shows **1/3 seats filled**.
2. In another tab, choose **Join with a room code**. Try an invalid code and then try the correct code with the name "andy". Both attempts should fail without changing the roster.
3. Enter the four-letter word and join as **Lin**. Both tabs should show Andy and Lin and **2/3 seats filled** immediately. Codes ignore case. Display names can have up to 15 characters and must be unique in the room, ignoring case and surrounding spaces.
4. Fill the last seat in a third tab. Close Lin's tab. The other screens should show **Lin · Offline** and **3/3 seats filled**. The host can remove an offline guest to release the seat.

### Restore a seat

- **Dropped connection or refresh** — Leave the tab open and the browser automatically restores the seat when the server is reachable. Refreshing the host tab preserves the room and its controls.
- **Closed tab** — Open the same URL in the same browser profile, choose **Join with a room code** and enter the original code and name. This works for the host too. The browser supplies a private token. A separate browser profile with only the name and code cannot take the seat.
- **Removed seat** — Removal invalidates the reservation. Joining again creates a new seat if there is room.

Each tab remembers its active seat. Tabs in one browser profile share saved reservations for manual return. Use separate browser profiles or devices to test independent players. Clearing site data loses saved tokens. If storage is blocked, only an open page can recover automatically.

The server keeps rooms and reservations in memory until restart. Closing the host tab marks the host offline. Other players retain their places and nobody takes over as host.

### Start a game

1. Create a three-seat room. Only the host sees **Start Game**. It stays disabled until all three seats are occupied and connected.
2. Fill the room and close a guest tab. The host still sees **3/3 seats filled**, the guest goes offline and Start becomes disabled.
3. Restore the guest's seat and double-tap **Start Game**. Each phone shows **Round 1** and **Discard Phase** with its own six cards. The server creates one game and locks the roster and table size.
4. Refresh the host and a guest. Both return to the same game. The size selector and removal buttons stay hidden. A new player cannot join.

All six cards fly in face down and flip together once the last card lands. On subsequent rounds, only new cards make this entrance. Kept cards stay face up. The final refill waits until you dismiss the Gunboats notice. Refreshing the page restores your hand without replaying the deal.

Tap or click up to five cards to toggle their gold outlines. Hold a card to enlarge it. Merchants choose **Confirm Discard** or **Keep All** and review the choice before locking it in. Officials can enlarge their cards but cannot discard.

After **Yes**, discarded cards fly off to the right and leave empty slots. The last merchant to confirm triggers a single exchange for the table. The server puts all discards into the pile, then replaces the chosen cards in seat order. Kept cards stay in their slots. Replacement cards fly in face down from the left, even when the same good returns. Once the last card lands, all replacements pause briefly and flip together. Reduce Motion skips both flights and the flip. The server reshuffles the discard pile if the draw pile runs out. Each merchant’s discard record survives the reshuffle.

The server opens **Declaration Phase** automatically when all replacement hands have flipped face up, or immediately if everyone keeps all six cards. A suspended or disconnected phone can delay this transition by at most three seconds after the deal. Officials see **Awaiting merchant declarations...** beneath their hand.

Merchants select one to six cards from their refreshed hand and choose a legal label. The count is automatic. **Confirm Declaration** locks the choice. The merchant’s phone shows their name, the declared card with its count, and their discards grouped by good. The packed cards stay private. When everyone confirms, the server opens **Inspection Phase** and sends all claims to the officials. Merchants see only their own claim and discards. On the merchant’s phone, Trade Ledger locks at confirmation. Pass, Take a Look-see and Bribe appear after all claims are in. Each official can handle one crate at a time. Completed crates receive a red 可 stamp. Officials see the action under each stamped name, with silver changes from the inspecting official’s perspective. Live reconnects restore the same decisions.

**Pass** deposits every packed card once. Legal goods go face up even when declared as a different type. Contraband stays face down. **Confirm** on the return prompt frees the official, stamps the declaration and returns the merchant to their declaration while other crates are pending. Trade Ledger remains available for checking full warehouse contents.

**Take a Look-see** reveals the packed cards on that merchant’s phone. Ship backs fly in and turn over individually. The parchment verdict shows the amount owed. An honest crate earns compensation for every card. Otherwise the merchant owes a fine for mismatches alone. Matching cards enter the warehouse face up and every mismatch goes to the discard pile. **Back** lets you enlarge any original card and check the ledger. **View Result** reopens the verdict. Reduce Motion, a live refresh or reopening a preview skips straight to the result.

**Next** settles the inspection once. The assigned official pays an honest merchant or collects the fine for a mismatch. With enough silver, payment goes straight to the phone return prompt. The official stays busy until **Confirm** stamps the crate. Refreshing restores the current step. If silver runs out, the payer selects goods on their own phone. Use legal goods first, including newly cleared goods, then contraband. **Confirm Payment** transfers the chosen cards once. The recipient keeps their full value and gives no change. Any balance left after all assets are gone is forgiven.

When the merchant confirms their own fine, the phone is already back in their hands. **Confirm Payment** stamps the crate and frees the official in one step. If the official pays compensation on their own phone, the merchant’s phone still shows the return prompt.

After a crate is settled and returned, its merchant sees their declaration and discards with a waiting banner. The decision buttons disappear and Trade Ledger reopens. Each official sees completed actions on the stamped inspection cards. The payment signs show the inspecting official’s perspective. **Merchant Net Change** shows what that merchant gained or lost. Running official totals follow the cards.

**Copy of the Magistrate’s Report** opens for all merchants when the last crate is complete, including both officials’ assignments at six seats. Your entry appears first. Scroll the middle to review discards, declarations, accepted goods, confiscations and payments. Each official’s total appears at the end. **Net Change** shows the actual silver and card changes for each player. If a merchant with four Tea admits two more and pays one Tea as a bribe, the report shows **+1 Tea** and Trade Ledger shows **×5**. Other players’ face-down goods use the card back.

To check the full list in `/dev-room`, choose six seats and **Last crate · Round 1 → Preview phone → Take a Look-see → Yes → Next → Confirm**. Scroll to both officials. Switch to Sam for the stamped list with silver signs reversed and no Net Change rows.

Agree aloud before confirming **Bribe**. Acceptance admits the entire crate once. Return the phone before tapping **Settle Bribe** to open the private selection. Leave silver blank for goods alone or enter a positive whole amount up to the available balance. The total includes selected goods at printed value. Reloading clears the private draft and restores the handoff without admitting the crate again. **Warehouse Inspection → Reveal Warehouse** shows all goods, including contraband, only on the assigned official’s phone until they tap **Close** or the bribe settles. The draft stays private. **Total Bribe Value** is plain text. **Pay Bribe** opens the itemized confirmation. **Confirm Payment** transfers once and frees the assigned official. An empty bribe requires a separate **No Payment** confirmation. Both paths skip the return prompt because the merchant already has the phone.

Tap **Trade Ledger** below your silver balance. Each row lists coins above goods value. You see the full printed value of your stored cards. For others you see only the face-up subtotal, followed by **+** if they have hidden cards. Open a warehouse with its red crate button to see subtotals for the cards you can inspect. For populated examples in `/dev-room`, start the game, tap **Load sample warehouses**, then **Preview phone**. Compare Andy, Lin and Mei. This moves undealt cards into the test warehouses, preserving the opening hands. **Reset** clears the samples. Ordinary rooms start empty.

### Checks

Run `npm test` for room rules and Socket.IO integration tests, and `npm run build` for the type check and production build. For the phone tests, install the browsers once and run each engine separately.

```sh
npx playwright install chromium webkit
npm run test:phone
npm run test:phone -- --webkit
npm run test:reconnect
npm run test:reconnect -- --webkit
npm run test:developer
npm run test:developer -- --webkit
node tests/reveal.mjs
node tests/reveal.mjs --webkit
node tests/payment.mjs
node tests/payment.mjs --webkit
node tests/bribe.mjs
node tests/bribe.mjs --webkit
node tests/rounds.mjs
node tests/rounds.mjs --webkit
```

The test starts its own local server, uses isolated browser sessions, checks the gap between seat numbers and status dots, interrupts live connections and double-taps Start. To use an existing Chromium executable, set `CHROMIUM_PATH` to its full path.

[Game design](docs/Mandarin-Magistrate-Design.md)

### Test host controls

Create a four-seat table and fill it using three more tabs. Only the host sees the size selector and guest removal buttons. A fifth player cannot join and size 3 is disabled. Cancel a removal to keep the guest, then confirm it. The removed guest returns to the join form. Choose size 3 and verify that all remaining tabs show **3/3 seats filled**. Raise the size to 4 to let another guest join.

Removing someone frees a seat. They can join again if space is available.
