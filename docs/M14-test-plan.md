# M14 · Inspection decisions

> This plan describes M14. Use the [M15 test plan](M15-test-plan.md) for the current Pass and return flow.

A confirmed decision now survives a live reconnect. Each official can handle one crate at a time. **Decision Recorded** is the stopping point for this build. Crate return starts in M15, so no one gets a completion stamp, cards and silver stay put, and the next round does not start.

## One phone · about two minutes

Run `npm run dev -- --host` from the repository. Open the printed Network URL on a phone on the same Wi-Fi and append `/dev-room`. On the Mac, use [the developer room](http://localhost:5173/dev-room) if Vite uses its usual port.

Choose **6** seats → **Load inspection sample** → **Preview phone**. Use **Back to developer room** and **View as** to switch seats. Keep the developer tab open. Refreshing it creates a fresh table.

| Seat | Try | Expected |
| --- | --- | --- |
| Andy | Check the declaration and discards. Tap **Pass** → **No**. | Only Andy’s claim appears. The ledger stays gray and all three choices remain available. |
| Lily | Check the three actions. | All enabled. Andy’s canceled prompt never reserved Sam. |
| Andy | **Pass** → **Yes**. Open Trade Ledger. | **Decision Recorded** shows **Pass**. The scroll and action buttons disappear. The ledger opens, everyone still has 50 silver and all warehouses are empty. |
| Lily | Try to select a decision. | Sam is handling another crate. All three buttons and the ledger are disabled. Trade Honors still works. |
| Lin | **Bribe** → **Yes**. | Alex is independent of Sam. Lin’s bribe is recorded without moving any silver. |
| Mei | Check the three actions. | Alex is busy. All three are disabled. |
| Sam and Alex | Check the overviews. | Both see four declarations with discards, two assignments each and four empty squares. No decision buttons or bribe history. |
| Andy | Revisit the same seat. | Pass is still recorded and cannot be changed. |

**Reset** and load a new sample to try **Take a Look-see**. It records the choice. Card flips come in M16. At three seats, Andy and Mei share Lin, so either merchant’s confirmed choice blocks the other.

## Live race and recovery · three phones

1. Use the root game URL in three independent browser sessions. Fill a three-seat room and start. Both merchants keep all, pack a card and declare. Until the second declaration, the first merchant sees no other claim, countdown or action buttons.
2. On one merchant’s phone open **Pass**. On the other open **Take a Look-see**. Both prompts can stay open until someone confirms.
3. Tap **Yes** on both as close together as possible. Exactly one phone shows **Decision Recorded** and regains ledger access. The other prompt closes and its actions lock. Either phone may win.
4. Refresh both merchant phones. The recorded choice and the other merchant’s lock must survive. Disconnect the winning phone briefly and check the other still cannot act. Reconnect to the same seat. The official still sees two empty boxes.
5. For a six-seat test, confirm two merchants with different inspectors. Both should succeed. The remaining merchant in each pair should be blocked.

Keep Vite running for reconnect testing. Games live in server memory. Restarting Vite or refreshing the isolated developer tab resets the relevant test state.

## Automated checks

After a fresh checkout use `npm ci` and `npx playwright install chromium webkit`. Run the following commands separately.

```sh
npm run build
npm test
npm run test:developer
npm run test:developer -- --webkit
npm run test:phone
npm run test:phone -- --webkit
```

The rules tests cover every table size, premature and stale requests, invalid seats and assignments, duplicate submissions, conflicting decisions and conservation of cards and silver. A Socket.IO test races two real clients and restores both seats. The phone suite checks stale prompts, independent officials and reloads.
