# M12 test plan · Private phone views

The first screen after Start shows Round 1 and **Discard Phase**. This build stops at the officials’ discard report. Hands, piles and phase stay unchanged.

## Quick check on one phone

1. Run `npm ci` in the repository. For a laptop browser, run `npm run dev` and open [the developer room](http://localhost:5173/dev-room), using the port Vite prints.
2. To test a physical phone, connect it and the laptop to the same trusted Wi-Fi. Run `npm run dev -- --host` on the laptop and open the **Network** URL printed by Vite on the phone. Append `/dev-room` to the URL. Stop Vite with Ctrl+C when finished.
3. Choose six seats, start as Andy and tap **Preview phone**. Check that Alex is Magistrate, Sam is Sub-Magistrate and Sam has the red **Your Inspector** label. It should overlap the lower border while both portraits and names stay aligned.
4. Read the two rows from left to right. Expect Camphor, Tea, Camphor, then Silk, Camphor, Opium. Hold Opium for about half a second. Check that the artwork and Close button appear without extra captions. Close it and verify the hand is unchanged.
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

## Discard choices

1. Preview Andy at six seats. Tap Tea once for a gold outline and again to remove it. Try the same with a mouse. Select one Camphor and check that its two duplicates stay unmarked.
2. Hold a selected card with a finger or mouse and release. On iPhone, check for any blue selection tint, drag preview or image menu. Close the enlarged view. Its gold outline should remain. Try an unselected card too. Scrolling across a card should neither select nor enlarge it. With a keyboard, use Space to toggle and Enter to enlarge.
3. Mark five cards and try a sixth. Only five should have gold outlines. Tap **Confirm Discard**, verify the five thumbnails and choose **No**. The selection should still be editable. Change it, reopen the prompt and choose **Yes**. Expect **Confirmed**, a locked selection and a wait for three merchants.
4. Return to the developer room. Check that the draw pile still has 168 cards and the discard pile has zero. Preview Alex and Sam. Both should have gray hands and disabled **View Discards** buttons. Holding still shows the full-color card. Tapping cannot select it.
5. Preview Lin, Mei and Lily in turn. With nothing selected, choose **Keep All** and confirm with **Yes**. Before Lily confirms, both officials should still have gray buttons. After she confirms, check for **All merchants confirmed discards.**
6. As Alex and then Sam, tap **View Discards**. Both reports should list Andy’s selected goods, with repeated goods grouped, and **Kept all** for Lin, Mei and Lily. Merchants should have no report button. Every player should still have the same six cards. Use **Reset** to test again.

## Readability and controls

- Check in portrait at normal zoom. The two rows of three cards should have separate tap targets and legible names. Allow vertical scrolling on shorter phones. On taller phones look for space on both sides of the hand vertically, with confirmation near the bottom. No horizontal scrolling should be needed.
- Check a three-seat table as Lin. The single portrait should show Lin as Magistrate. Enlarge the last card, Christian Literature. Verify the full title, value 9, penalty 4 and an accessible Close button.
- Try long display names in a live room. Names should wrap without covering portraits, other names or card buttons.

## Live multiplayer and privacy

Use the root URL with independent devices or browser profiles. Tabs in one profile share saved reservations. The developer room deliberately lets a tester switch seats and cannot test live privacy.

1. Create a room and join with the room code. Start once all seats connect. Try three and six players. Live assignments and hands vary.
2. Confirm that each screen shows **Your Hand**, **Hold to Enlarge** and exactly six cards with no captions underneath. No phone, including the host, should offer seat switching or a deck inspector. Duplicate types across hands are normal.
3. At three seats both merchants report to the same official. At six seats both portraits appear and each official handles two different merchants. Compare the **Your Inspector** labels with the two officials' lists.
4. Check that the balances list agrees across devices. Refresh the host and a guest. Each should keep the same cards in the same order, inspector and balance.
5. Close a guest tab. Other phones should mark the guest offline. Rejoin on the original browser with the same room code and name. Confirm the original hand returns. A separate browser profile with the same name and code cannot reclaim that seat.
6. Confirm a selection on one merchant phone and refresh it. Only that phone should show its locked outlines. Confirm the remaining merchants. All phones should stay on **Discard Phase** with the same cards and balances.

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
