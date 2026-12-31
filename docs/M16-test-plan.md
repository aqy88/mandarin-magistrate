# M15 + M16 · Pass and inspection reveal

Try Andy’s six-card shipment twice. **Pass** puts it in his warehouse. **Take a Look-see** reveals the cards on his phone. For the verdict and card movements, see [the M17 test plan](M17-test-plan.md).

## Set up one phone

1. On your Mac, run `git pull` and then `npm run dev -- --host` in the repository.
2. On the same Wi-Fi, open the printed Network URL on your phone and append `/dev-room`. On the Mac, use [the developer room](http://localhost:5173/dev-room) on the default port.
3. Set **Seats** and **Crate size** to **6**. Tap **Load inspection sample → Preview phone**. Andy should declare six Tea.

Switch seats with **Back to developer room → View as → Preview phone**. Refreshing this tab clears the sample.

## M15 · Pass

1. Tap **Pass → No**. All three choices should remain available.
2. Tap **Pass → Yes**. At the dimmed handoff prompt, **wait before tapping Confirm**.
3. Switch to **Lily**. Her buttons should be disabled while Sam handles Andy. **Lin** can act because Alex is free.
4. As **Sam**, check that Andy’s box is empty. Open **Trade Ledger** and tap Andy’s crate. Expect Tea ×2, Camphor ×1 and Silk ×2 face up, plus one card back. Andy’s ledger row should show **50 silver (coins)** above **15+ silver (goods)**. The face-up heading shows 15 silver. The face-down heading has no value.
5. Return to **Andy** and tap **Confirm**. His warehouse opens with Opium ×1 visible to him in the face-down row. Check the two subtotals of **15 silver** and **7 silver**. Andy sees **22 silver (goods)** in the ledger. After closing the ledger, the four arrival badges should still be visible under the card names. Expect **3 inspections remaining**.
6. Both officials should see a red 可 beside Andy only. Lily can now act. Pass and confirm Lily, Lin and Mei to see **All inspections complete.** Round advancement comes in M22.

## M16 · Take a Look-see

1. Tap **Reset** in the developer room. Load and preview the same six-seat, six-card sample.
2. Tap **Take a Look-see → No**. Nothing should flip. Repeat and tap **Yes**.
3. The harbor fades to gray. Six ship backs fly in from the left, settle in two rows, then flip one at a time in silence.
4. Expect **Tea, Tea, Silk** above **Silk, Camphor, Opium**. After a short pause, tap **View Crate** on the verdict. Check **Declared 6 Tea**. Tap Opium to enlarge it and close it again. All six faces should stay visible. Check **Trade Ledger** for two face-up Tea and 50 silver in coins.
5. As **Sam**, check Andy’s claim and empty box. Only Andy’s phone shows the reveal. Lily stays blocked until settlement arrives in a later milestone. Revisit Andy. The verdict should appear immediately without replay.

## Optional checks

- **Layout.** Reset between runs. Select **Crate size** before loading. One to three cards form one centered row. Four form 2 + 2, five form 3 + 2 with the lower pair centered, and six form 3 + 3. Check for clipping.
- **Reduce Motion.** Enable **Settings → Accessibility → Motion → Reduce Motion** on iPhone. Inspect a fresh sample. Expect the verdict immediately. Restore your usual setting afterward.
- **Existing stock.** Reset to six seats and six cards. Tap **Load inspection sample → Load sample warehouses → Preview phone**. Pass and confirm. Tea ×14 and Silk ×5 should each show **2 NEW**. Camphor ×5 and face-down Opium ×3 should each show **1 NEW**. No other stacks get a badge. Check for **127 silver (goods)** as Andy and **69+ silver (goods)** as Sam.

## Live refresh · three phones or separate browser profiles

Keep the server running. Start a three-seat room at the normal game URL. Both merchants keep all, pack several cards and declare.

1. Pass the first merchant. Refresh at the handoff prompt. It should reappear. Confirm and refresh again. Check that each packed card arrived exactly once.
2. Inspect the second merchant. Refresh mid-flip. The verdict should appear immediately. Tap **View Crate** to see all packed cards face up. The official should see a stamp only for the first merchant.
