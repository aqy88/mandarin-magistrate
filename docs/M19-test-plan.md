# M19 · Paying with goods

On your Mac, run `git pull` and `npm run dev -- --host`. On your phone, append `/dev-room` to the Network URL. On the Mac, open [the developer room](http://localhost:5173/dev-room) on the default port.

Set **Seats** to **6**. Choose an **Inspection sample** and tap **Load inspection sample → Preview phone → Take a Look-see → Yes → Next**. Use **Back to developer room → Reset** between samples. The debt samples move spare coins to an uninvolved player to keep 300 silver on the table.

## Quick checks

1. **Two Tea + Salt** — Tap **Confirm** at the handoff. Andy should have 46 coins and see **Fine** and **−4 silver** in red on the second ruled line with a blank line before **Face Up**. Open **Trade Ledger → Andy’s crate**. The line should be absent there. Close the ledger and check that the line is still on the return screen. Repeat with **Three Tea** for a green **Compensation** entry of **+6 silver** and 56 coins. A **Pass** should show neither line.
2. **Fine · Newly cleared Tea** — Give Andy his phone and tap **Review Payment**. He has no coins. Add Tea twice. **Confirm Payment** should unlock only after the second Tea. Tap **Confirm Payment**. The warehouse should open immediately with no second handoff. Check that Sam sees 可 and Lily can proceed. Andy should see **Fine · −4 in goods**, an empty warehouse and no NEW badges. Sam should have both Tea face up.
3. **Fine · Silk and Salt** — Andy owes 12, pays 2 coins automatically and has 10 left to cover. Tap **Review Payment**. Only Silk should appear. Add Silk, then Salt. Remove Silk and check that Salt disappears and the selected value returns to zero. Add both again. Check that no warning appears. Confirm payment to go directly to the warehouse. Andy should see **Fine · −2 silver · −10 in goods**. Sam should have 52 coins, one face-up Silk and one hidden card. Only Sam can see that it is Salt.
4. **Compensation · Magistrate pays** — Andy should see **Awaiting Payment**. Switch with **Back to developer room → View as → Sam → Preview phone**. Sam owes 6, has paid 1 coin and must cover 5. Add Camphor and Salt. Above **Confirm Payment**, check for **Overpayment of 4 silver** and a message saying Andy keeps goods worth 9 silver with no change. Remove Salt to clear the warning, then add it again. Confirm payment and switch back to Andy for handoff. He should have 51 coins, three Tea and one Camphor face up, and one Salt face down. All three stacks get NEW badges. Check **Compensation · +1 silver · +9 in goods**. Sam receives no change.

## Forgiveness and retry checks

- **Fine · Partial forgiveness** — Tap **Review Payment** and add the only Silk. Above **Confirm Payment**, check for **Insufficient funds! Remaining 6 silver penalty forgiven.** Confirm and check the warehouse for **−2 silver**, **−4 in goods** and **(6 silver forgiven)** on its own line.
- **Fine · Empty warehouse** — Andy has no coins or goods. Tap **Review Payment**. The ruled area should say **Insufficient funds! Remaining 12 silver penalty forgiven.** Confirm and check for **(12 silver forgiven)** in the warehouse without another handoff. Sam still has 50 coins.
- On a mixed payment, switch away before confirming. Sam should be waiting and Lily blocked. Lin can still act with Alex. Reopen Andy’s phone and reselect the goods. The 2 coins should have moved only once. Double-tap **Confirm Payment** and check Sam’s stock for duplicates. Lily can act as soon as Andy confirms payment.

The developer tab resets on refresh. The automated socket test restores an outstanding debt on a new connection and submits two simultaneous confirmations. Ordinary rooms still start with 50 coins per player.
