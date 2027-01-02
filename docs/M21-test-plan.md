# M21 · Bribe settlement

Run `git pull` and `npm run dev -- --host` on your Mac. Open the Network URL with `/dev-room` appended on your phone. Choose **6 seats → Bribe · 17 silver → Load inspection sample → Preview phone**. Use **Back to developer room → Reset** before each fresh sample.

1. **Agreement** — Tap **Bribe**. Look for the reminder to agree on terms before accepting. Tap **No** and verify all three options remain available. Try **Bribe → Yes**. Return the phone to Andy and tap **Settle Bribe**.
2. **Voluntary disclosure** — Select just one Tea. Tap **Warehouse Inspection**. Check that the prompt names Sam and includes face-down goods. Tap **Back**. Only one Tea should still be selected. To check the receiving phone in a separate run, tap **Reveal Warehouse** in that prompt. Switch to Sam using **Back to developer room → View as → Sam → Preview phone**. He should see two Tea, one Silk and one Salt. Tap **Close**. Switching developer previews clears the local draft. In a live game, the merchant keeps the draft throughout.
3. **Mixed payment** — Add the other Tea, Silk and Salt. Enter **3** silver. The plain text total should read **17 silver**. Tap **Pay Bribe**. Verify the breakdown and check that **Confirm Payment** comes before **Back**. On **Confirm Bribe**, tap **Confirm Payment**. Andy should go straight to his empty warehouse with **47 silver** and no receipt. Open Sam’s warehouse in Trade Ledger. Expect two Tea and one Silk face up and a single card back.
4. **Recipient** — Switch via **Back to developer room → View as → Sam → Preview phone**. Expect **53 silver**, one red 可 next to Andy and **Result: +3 silver, +2 Tea, +1 Silk, +1 Salt** below his name. The other official should see only the stamp. In Sam’s own warehouse the card back should now be identifiable as Salt. Switch to Lily. Sam should be free to inspect her crate.
5. **No Payment** — Reset and repeat the handoff. Leave silver blank and select nothing. Tap **No Payment → Back** to cancel. Tap **No Payment** again and confirm. Andy keeps 50 silver and all four cards. Only the two Tea and the Salt should have NEW badges.

## Notebook check

Reset with **Fine · Partial forgiveness**. Tap **Take a Look-see → Yes → Next → Review Payment**. Add Silk and confirm. The first line should be blank. Expect **Fine** and **−2 silver** on line two, **−4 in goods** on line three and **(6 silver forgiven)** on line four. Leave a blank line below the entry, with no black divider.

In a live room, reloading before payment clears the private selection. Reloading after payment restores the summary without repeating the transfer. Refreshing the developer room resets the entire test table.
