# M15 · Pass and phone return

> For the current game, use the [combined M15 and M16 walkthrough](M16-test-plan.md).

Use **Pass** for every merchant to finish the sample. **Take a Look-see** and **Bribe** still stop at **Decision Recorded**. M22 adds the next round.

## One phone · six seats

Run `npm run dev -- --host`. Open the Network URL on your phone over the same Wi-Fi and append `/dev-room`. On the Mac you can use [the local developer room](http://localhost:5173/dev-room) on the default port.

Choose **6** seats → **Load inspection sample** → **Preview phone**. Switch seats with **Back to developer room** → **View as** → **Preview phone**. That shortcut also appears in the return prompt for testing. Refreshing the developer tab resets the sample.

| Try | Expected |
| --- | --- |
| As Andy, choose **Pass → No**. | All choices remain available. Lily can still act. |
| As Andy, choose **Pass → Yes**. Stop before **Confirm**. | A dimmed screen asks “Please hand the crate (phone) back to Andy!” Tapping outside cannot dismiss it. |
| Switch to Lily, then Lin. | Lily’s three actions are disabled while Sam handles Andy. Lin’s are available because Alex is free. |
| Switch to Sam. Open Andy’s warehouse from Trade Ledger. | Andy’s box is still empty on the overview. In the ledger, Tea ×2, Camphor ×1 and Silk ×2 are face up despite the six Tea claim. One card back hides the final good. Silver stays at 50. |
| Return to Andy and tap **Confirm**. | The warehouse opens directly. Andy sees Opium ×1 face down and the same face-up stacks. Four gold badges show **2 NEW**, **1 NEW**, **2 NEW** and **1 NEW** until the summary closes. The ledger works and the count reads **3 inspections remaining**. |
| Check both officials, then Lily. | Only Andy has the red 可. Both officials still see his original claim. Lily can now act. |
| Pass and confirm Lily, Lin and Mei in turn. Revisit Andy and both officials. | The count drops to 2, then 1, then **All inspections complete.** Both officials see four stamps. No extra cards or silver appear. |

## Already stocked warehouse

Reset to six seats. Tap **Load inspection sample** and **Load sample warehouses** before previewing Andy. Pass and confirm. Tea increases from 12 to 14, Camphor from 4 to 5, Silk from 3 to 5 and face-down Opium from 2 to 3. Only those four stacks get **NEW**. Porcelain ×2 and the separate face-down Tea ×1 stay unchanged. Scroll the ruled area to see the lower rows. The count should stay visible. With Reduce Motion enabled the badges should stay still and visible.

## Live recovery · three phones or separate browser profiles

1. Open the normal game URL and fill a three-seat room. Both merchants keep all, pack one card and declare. Note the actual cards.
2. Open **Pass** on both merchant phones and confirm **Yes** almost simultaneously. One phone gets the return prompt. The other loses its prompt and its buttons lock.
3. Refresh the winning phone before returning it. The same prompt should reappear and the other merchant should remain blocked.
4. Tap **Confirm**, then refresh again. The same single card should be in the warehouse, with one inspection remaining. Everyone should still have 50 silver. Check from the official’s ledger that any contraband appears only as a card back.
5. Pass and return the last crate. Both merchants should see **All inspections complete.**

Keep the server running throughout. Live seats survive a browser refresh. Restarting the development server clears in-memory games.

## Automated checks

Run `npm test` and `npm run build`. With Playwright browsers installed, run `npm run test:developer` and `npm run test:phone`. Repeat both browser commands with `-- --webkit` for WebKit.
