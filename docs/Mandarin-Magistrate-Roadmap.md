# Mandarin Magistrate • Milestone roadmap

[Design v1.1](Mandarin-Magistrate-Design.md) · [PDF](Mandarin-Magistrate-Design.pdf) · [M15 + M16 test plan](M16-test-plan.md) · [M17 test plan](M17-test-plan.md) · [M18 test plan](M18-test-plan.md) · [M19 test plan](M19-test-plan.md) · [M20 test plan](M20-test-plan.md) · [M21 test plan](M21-test-plan.md) · [M22 test plan](M22-test-plan.md) · [M23 test plan](M23-test-plan.md)

M01–M23 are complete. The M23 update also delivers the planned M24 scoring and M25 host controls. Exchanges, recycling, private warehouses, packing, declarations and automatic phase changes also shipped before M13. This list replaces the earlier numbering. The server decides outcomes and the phone presents them. For each milestone include a repeatable developer scenario, automated coverage and manual checks. Test reconnects, retries, card conservation and total silver whenever state changes.

## A. A working lobby · M01–M06

**Demo goal** — Three browser sessions share one room. Disconnecting a seat blocks Start. Rejoining lets the host start exactly once.

| ID | One change | Acceptance check | Effort |
| --- | --- | --- | --- |
| M01 | Pick a table size locally | From a clean checkout, launch a phone-sized host screen. Select 3, 4, 5 or 6. A rules test rejects 2 and 7. Stop before creating a room. | Medium |
| M02 | Create a room | Enter a host name and choose 3. The server returns a four-letter code and the host sees 1/3 seats filled. A second room gets a different code. | Medium |
| M03 | Join by code | Join from an isolated browser session. Both screens show 2/3 without refreshing. An invalid code or duplicate name leaves the roster unchanged. | Medium |
| M04 | Let the host manage seats | At 4/4, reject a fifth join and a reduction to 3. The host can remove a seat and then shrink to 3. Guests cannot change either setting. | Medium |
| M05 | Reserve a disconnected seat | Drop one of three connections. The seat stays occupied but offline. A matching name alone cannot reclaim it. Reconnect with the same phone and restore the original seat. | High |
| M06 | Start exactly once | Reject Start from a guest, a short roster or an offline table. Reconnect and double-tap Start. The server locks one roster and creates one game. Stop before dealing. | High |

## B. A private opening deal · M07–M12

**Demo goal** — Test three and six seats on one laptop. Each player sees the correct officials, their own six cards and everyone's silver.

| ID | One change | Acceptance check | Effort |
| --- | --- | --- | --- |
| M07 | Load a repeatable developer room | Choose 3–6 seats, switch views, pause and reset. The same setup reproduces the same seats. Ordinary rooms cannot invoke developer controls. | Medium |
| M08 | Build the goods catalog and deck | Check every good against section 2. Three seats give 156 unique cards and no Porcelain. Four through six give 204. The existing deck CSV describes the larger deck. | Medium |
| M09 | Schedule one official | Shuffle seats once with a fixed seed. For 3, 4 and 5 seats, verify 9, 12 and 15 scheduled rounds respectively and three turns per person. | Medium |
| M10 | Assign six-player pairs | Check all nine rows of section 3. Each official gets two merchants, three partners and five distinct merchants. The sole repeat comes on the third turn. | Medium |
| M11 | Deal the starting hands | A three-seat start deals 18 cards, leaves 138 and grants 50 silver per seat. Retrying Start preserves those exact cards and balances. Save this setup for replay. | Medium |
| M12 | Deliver private phone views | Show each player's cards, the phase, balances and assigned inspector. In a six-seat room both portraits appear. Even the host receives no other player's hand. | High |

## C. Inspection and settlement

| ID | Scope | Acceptance check | Astra |
| --- | --- | --- | --- |
| M13 | Handoff and decision UI | Lock the merchant ledger, show the handoff scroll, keep Canton Trade Honors available, preview three confirmations and both box states with 可. No outcome writes. | High |
| M14 | Authoritative decisions | Keep other claims on official phones only. Validate seat, assignment and round. Race two merchants for one official. Accept one, allow a second official concurrently and restore on reconnect. | High |
| M15 | Pass and return | Deposit by category once. Confirm return, stamp the claim and show the round report with net changes. | High |
| M16 | Reveal sequence | Show 1–6 backs, sequential flips, pause and reduced motion. Refresh skips replay. | High |
| M17 | Inspection results | Test three honest Tea versus one Salt substitution. Show 6 compensation or 4 fine and separate admitted and confiscated goods. | High |
| M18 | Automatic silver | Next transfers sufficient silver in either direction exactly once. | Medium |
| M19 | Insufficient funds | Debtor selects cleared legal goods first, then revealed contraband. Test overpayment, forgiveness, a magistrate debtor and the payment shown in the report. | High |
| M20 | Bribe interface | Admit first, select goods and silver, validate input and itemize the 17-value example. | Medium |
| M21 | Bribe settlement | Transfer once or explicitly confirm No Payment. Test private warehouse disclosure to the assigned official and hidden contraband. | High |

## D. Full game

| ID | Scope | Acceptance check | Astra |
| --- | --- | --- | --- |
| M22 | Round transition | Wait for all returns. Advance each phone independently. Credit officials once, rotate, refill to six at round start. End after three turns each. | High |
| M23 | Gunboats | Show the panorama as each player enters the final round, including early exhaustion. Exercise exact exhaustion, weighted generation and the five-player round 9 example. No extra round. | High |
| M24 | Bonuses and scores | Apply Canton Trade Honors and stamp gold and silver medallions. Reveal warehouses, exclude zero holdings, split ties and rank shared totals. Test all sizes, verify conservation and offer a shared rematch lobby. | High |
| M25 | Host-only game cancellation | **Admin Menu** in the footer shows the invite code and **End Game**. **Cancel** dismisses the warning without changing play. **End Game for Everyone** closes the room without scoring and returns all connected players to the title screen with a notice. Verify cancellation works while a player is offline, the server rejects guest requests and reconnecting cannot restore the canceled game. | Medium |
