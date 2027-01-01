# M18 · Automatic silver payments

**Back** lets you review the opened crate. **Next** pays the full amount once. **Confirm** completes the handoff and frees the official. Use [the M19 test plan](M19-test-plan.md) for payments in goods and the temporary warehouse line.

## One phone, three samples

1. On your Mac, run `git pull` and then `npm run dev -- --host` in the repository. Open the Network URL on your phone over the same Wi-Fi and append `/dev-room`. On the Mac, use [the developer room](http://localhost:5173/dev-room) on the default port.
2. Set **Seats** to **6**. Choose an **Inspection sample** below. Tap **Load inspection sample → Preview phone → Take a Look-see → Yes**.
3. At the verdict, tap **Back**. The original cards and declaration should appear. Open **Trade Ledger**. Andy and Sam should still have 50 coins each. Close it and tap **View Result**. The same amount should appear without another reveal.
4. Tap **Next**. Check for “Please hand the crate (phone) back to Andy!” Tap **Confirm**. Andy’s warehouse should open with **3 inspections remaining**.
5. Check Andy’s stack and both coin balances in **Trade Ledger**. Every other player should have 50 coins. Use **Close → Back to developer room → Reset** between samples.

| Inspection sample | Payment on Next | Andy’s coins | Sam’s coins | Andy’s warehouse |
| --- | --- | ---: | ---: | --- |
| Three Tea | Sam pays Andy 6 | 56 | 44 | Tea ×3 with 3 NEW |
| Two Tea + Salt | Andy pays Sam 4 | 46 | 54 | Tea ×2 with 2 NEW |
| No matches | Andy pays Sam 10 | 40 | 60 | Empty, no badge |

## Check the handoff

Use **Two Tea + Salt** again. After **Next**, leave the handoff open. Use **Back to developer room → View as → Preview phone** to switch seats. Refreshing the developer tab resets the sample.

- **Sam** should already have 54 coins. Andy’s completion box should still be empty.
- **Lily** should still be waiting for Sam. **Lin** can act because Alex is free.
- Return to **Andy**. Expect the handoff prompt again. Tap **Confirm**. Sam should now see a red 可 beside Andy, Lily can act, and the balances should stay at 46 and 54.

## Live refresh and repeated taps

Use three phones or isolated browser profiles at the normal game URL. Start a three-seat room. Both merchants choose **Keep All**, confirm, pack cards and declare.

1. Inspect one crate. Note the verdict and amount. Rapidly tap **Next** twice. Check the official’s ledger for exactly one transfer in the direction shown by the verdict. All three balances should total 150.
2. Refresh the merchant’s phone at handoff. It should restore the prompt with unchanged balances. Tap **Confirm**, refresh again and check the warehouse and balances. Only admitted cards should be present, once each.
3. Inspect and return the second crate. Both merchants should see **All inspections complete.** Each player can tap **Advance to next round** when ready.
