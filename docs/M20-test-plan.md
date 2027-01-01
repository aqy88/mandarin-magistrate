# M20 · Bribe preview

Run `git pull` and `npm run dev -- --host` on your Mac. Open the Network URL with `/dev-room` appended on your phone. Set **Seats** to **6**, select **Bribe · 17 silver** and tap **Load inspection sample → Preview phone**.

1. **Handoff** — Tap **Bribe → No**. The declaration should stay open. Try **Bribe → Yes**. The phone should ask to be returned to Andy, with Trade Ledger locked and no goods visible. Tap **Settle Bribe**. It should say **To Sam**. The crate contributed two Tea and a hidden Salt. The Silk was already in Andy’s warehouse.
2. **Mixed bribe** — Add Salt first. Enter **3** silver, add both Tea and one Silk. Read **Total Bribe Value**, then tap **Pay Bribe**. Expect 3 coins + 4 Tea value + 4 Silk value + 6 Salt value = **17 silver**. Tap **Back**. Removing one Tea should reduce the total to **15**.
3. **Limits** — Try a third Tea or a second Salt. The plus buttons should stop at the stock limits. Try **0**, **51**, and, by pasting if needed, **−1** or **1.5**. Each should show an error and disable payment. Clear the field to count goods alone. **50** should work.
4. **Privacy** — Open Trade Ledger. Andy still has 50 coins. Switch via **Back to developer room → View as → Sam → Preview phone**. Sam should see an empty box for Andy and only a card back for the Salt in Andy’s warehouse. Lily must wait for Sam. Lin can still act with Alex.

For this preview check, leave without confirming payment. Leaving the phone preview clears the private selection. The admitted cards stay in Andy’s warehouse exactly once. **Reset** between samples. See [M21](M21-test-plan.md) for transfers, explicit No Payment and Warehouse Inspection.

## Two quick fine checks

- **Fine · Silk and Salt** — After **Take a Look-see → Yes → Next**, verify **Return phone (crate) to Andy** and the bold **10 silver**. Tap **Review Payment** and check **Owed 12**, **Paid 2**, **Due 10**. Select Silk and Salt. Confirm once to go straight to the warehouse.
- **Two Tea + Salt** — Inspect, tap **Next** and confirm the handoff. Check for a blank first line, **Fine** and **−4 silver** on the second, then another blank line. Open Andy’s warehouse through Trade Ledger. The fine should be absent there.
