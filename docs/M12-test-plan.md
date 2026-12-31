# M12 test plan · Private phone views

The first screen after Start shows Round 1 and **Discard Phase**. Tapping a card enlarges it. Discard decisions and round advancement come later.

## Quick check on one phone

1. Run `npm ci` in the repository. For a laptop browser, run `npm run dev` and open [the developer room](http://localhost:5173/dev-room), using the port Vite prints.
2. To test a physical phone, connect it and the laptop to the same trusted Wi-Fi. Run `npm run dev -- --host` on the laptop and open the **Network** URL printed by Vite on the phone. Append `/dev-room` to the URL. Stop Vite with Ctrl+C when finished.
3. Choose six seats, start as Andy and tap **Preview phone**. Check that Alex is Magistrate, Sam is Sub-Magistrate and Sam has the red **Your Inspector** label. It should overlap the lower border while both portraits and names stay aligned.
4. Read the two rows from left to right. Expect Camphor, Tea, Camphor, then Silk, Camphor, Opium. Tap Opium. Expect an enlarged card, Contraband, value 7 and penalty 4 silver. Close it and verify the hand is unchanged.
5. Tap **All balances**. Verify six names, 50 silver each and **(You)** beside Andy. Close the list.
6. Tap **Back to developer room**, choose another seat under **View as** and preview again. Use the table below. The room uses schedule seed 42 and deck seed 11. [All expected hands](M11-test-plan.md) are available for comparison.

| Player | Round 1 role | What to check |
| --- | --- | --- |
| Andy | Merchant | Sam is your inspector |
| Lin | Merchant | Alex is your inspector |
| Mei | Merchant | Alex is your inspector |
| Sam | Sub-Magistrate | You are to inspect Lily and Andy. |
| Lily | Merchant | Sam is your inspector |
| Alex | Magistrate | You are to inspect Mei and Lin. |

## Readability and controls

- Check in portrait at normal zoom. The two rows of three cards should have separate tap targets and legible names. Allow vertical scrolling on shorter phones. No horizontal scrolling should be needed.
- Check a three-seat table as Lin. The single portrait should show Lin as Magistrate. Enlarge the last card, Christian Literature. Verify the full title, value 9, penalty 4 and an accessible Close button.
- Try long display names in a live room. Names should wrap without covering portraits, other names or card buttons.

## Live multiplayer and privacy

Use the root URL with independent devices or browser profiles. Tabs in one profile share saved reservations. The developer room deliberately lets a tester switch seats and cannot test live privacy.

1. Create a room and join with the room code. Start once all seats connect. Try three and six players. Live assignments and hands vary.
2. Confirm that each screen shows **Your Hand**, **Tap to Enlarge** and exactly six cards with no captions underneath. No phone, including the host, should offer seat switching or a deck inspector. Duplicate types across hands are normal.
3. At three seats both merchants report to the same official. At six seats both portraits appear and each official handles two different merchants. Compare the **Your Inspector** labels with the two officials' lists.
4. Check that the balances list agrees across devices. Refresh the host and a guest. Each should keep the same cards in the same order, inspector and balance.
5. Close a guest tab. Other phones should mark the guest offline. Rejoin on the original browser with the same room code and name. Confirm the original hand returns. A separate browser profile with the same name and code cannot reclaim that seat.

## Automated checks

Run from the repository root. Install browsers once with `npx playwright install chromium webkit`.

```sh
npm test
npm run build
npm run test:phone
npm run test:phone -- --webkit
npm run test:developer
npm run test:developer -- --webkit
npm run test:reconnect
npm run test:reconnect -- --webkit
```

The socket tests inspect actual events and replies for 3–6 seats, compare private card IDs across clients, and verify seat replacement. The browser tests exercise six isolated sessions at widths from 320 to 430 CSS pixels. WebKit coverage complements manual checks in Safari on an actual phone.

When reporting a problem include the device, browser, table size, selected role, action sequence and expected result. Keep reservation tokens and private hands out of public bug reports.
