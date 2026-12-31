# M12 test plan · Private phone views

The first screen after Start shows Round 1 and **Discard Phase**. This build stops after the simultaneous reveal of declarations. Discard and redraw are live. Inspection and settlement are still pending.

## Quick check on one phone

1. Run `npm ci` in the repository. For a laptop browser, run `npm run dev` and open [the developer room](http://localhost:5173/dev-room), using the port Vite prints.
2. To test a physical phone, connect it and the laptop to the same trusted Wi-Fi. Run `npm run dev -- --host` on the laptop and open the **Network** URL printed by Vite on the phone. Append `/dev-room` to the URL. Stop Vite with Ctrl+C when finished.
3. Choose six seats, start as Andy and tap **Preview phone**. Check that Alex is Magistrate, Sam is Sub-Magistrate and Sam has the red **Your Inspector** label. It should overlap the lower border while both portraits and names stay aligned.
4. Read the two rows from left to right. Expect Camphor, Tea, Camphor, then Silk, Camphor, Opium. Hold Opium for about half a second. Look for the open brass tin, glossy dark paste, pipe, value 7 and penalty 4. Check that the Close button appears without extra captions. Close it and verify the hand is unchanged.
5. Tap **50 silver** and check that nothing opens. Tap **Trade Ledger** below it. The list should start with Andy **(You)**. Each row should show the player’s name, 50 silver and a red button with a white line drawing of wooden shipping crates. Check that thin rules separate the players with no extra lines above or below the list. Tap a crate button, verify the empty inventory and close the modal.
6. Tap **Back to developer room**, choose another seat under **View as** and preview again. Use the table below. The room uses schedule seed 42 and deck seed 11. [All expected hands](M11-test-plan.md) are available for comparison.

| Player | Round 1 role | What to check |
| --- | --- | --- |
| Andy | Merchant | Sam is your inspector |
| Lin | Merchant | Alex is your inspector |
| Mei | Merchant | Alex is your inspector |
| Sam | Sub-Magistrate | You are to inspect Lily and Andy. |
| Lily | Merchant | Sam is your inspector |
| Alex | Magistrate | You are to inspect Mei and Lin. |

## Discard and redraw

1. Preview Andy at six seats. Tap Tea once for a gold outline and again to remove it. Try the same with a mouse. Select one Camphor and check that its two duplicates stay unmarked.
2. Hold a selected card with a finger or mouse and release. On iPhone, check for any blue selection tint, drag preview or image menu. Close the enlarged view. Its gold outline should remain. Try an unselected card too. Scrolling across a card should neither select nor enlarge it. With a keyboard, use Space to toggle and Enter to enlarge.
3. Mark five cards and try a sixth. Only five should have gold outlines. Tap **Confirm Discard**, verify the five thumbnails and choose **No**. The selection should still be editable. For a repeatable check, select only cards 2–5 (Tea, Camphor, Silk, Camphor). Reopen the prompt and choose **Yes**. The four selected cards should fly off the right edge. Camphor and Opium should stay put, with four empty slots and a wait for three merchants.
4. Return to the developer room. Check that the draw pile still has 168 cards and the discard pile has zero. Preview Alex and Sam. Both should have gray hands and disabled **Process Declarations** buttons. Holding still shows the full-color card. Tapping cannot select it.
5. Preview Lin, Mei and Lily in turn. With nothing selected, choose **Keep All** and confirm with **Yes**. Before Lily confirms, both officials should still have gray buttons. After she confirms, check for **All merchants confirmed discards.**
6. Switch to Andy. Under **Opening deal**, verify 164 draw, 4 discard, six cards each and 300 silver total. **Deck composition** should still show 204 unique cards. Preview Andy. Expect Camphor, Tea, Tea, Silk, Tea, Opium. Cards 2–5 should fly in from the left on this first return to Andy. There should be no gold outlines or badges. Preview Andy again and check that the flight does not replay. Two replacements have the same artwork as before. The other players’ hands should be unchanged.
7. As Alex, tap **Process Declarations**. The button should lock and the status should name Sam. Check that Andy is still on **Discard Phase**. As Sam, tap **Process Declarations**. Every seat now shows **Declaration Phase**.

To see both flights in one preview, reset, start and have Lin, Mei and Lily keep all first. As Andy, discard five. After **Yes**, all five should clear the right edge before replacements enter from the left. The hand should stay the same size with no sideways scrolling. Repeat with Reduce Motion enabled to verify an immediate update. The developer room previews one seat at a time. Use a live room to check the officials’ wait.

## Warehouse samples

1. At six seats after Start, tap **Load sample warehouses** in the developer room. You can do this independently of discards. The samples move 37 cards out of the draw pile, leaving 131 before exchanges or 127 after the four-card example above. The deck inspector should still count 204 unique cards.
2. Preview Andy. Make a selection, then tap **Trade Ledger** and the crate button beside your balance. Check for ruled parchment with no background writing. The **Canton ◆ Customs** heading should fit on one line above Andy **(You)** and **50 silver**. The headings, player names and balances should share the same typeface. **Face up** and **Face down** should have no totals. Confirm Tea ×12 in the face-up section. Scroll inside the ledger. You should see Tea ×1, Salt ×3, Opium ×2, Guns ×1 and Christian Literature ×1 in the face-down group. Check that two-digit badges fit on one line.
3. Tap the right arrow to Lin. Expect five visible cards and one ship back marked ×3. Advance to Mei for the empty state. Check that **All players** and **Close** both have a red face and gold bezel. Use **All players** to return to the list. Closing should preserve your selection.
4. Preview Lin, then open Andy's warehouse. Only the face-up goods and a single ship back marked ×8 should appear. Both officials get this same view. Reset clears all sample goods.

## Declarations

1. As Andy, verify that all six cards are available. Pack one of the new Tea cards and choose Silk. **Your Discards** should match **Declare as** in size and typeface, with **Tea · Camphor × 2 · Silk** below. Check that there is no extra claim above **Confirm Declaration**. Browse warehouses and return. The selection and label should survive.
2. Pack the other five cards and tap **Confirm Declaration**. Expect **Andy’s Declaration** and one Silk card marked ×6. The mixed contents must stay hidden. Under **Discards**, expect Tea ×1, Camphor ×2 and Silk ×1 pictured in that order. Confirm as Lin and Mei. Both phones should show **Kept all** under **Discards**. Verify that the officials still see no claims.
3. As Lily, pack all six and declare Tea. Check that every phone now shows **Inspection Phase** and **All merchants have declared their goods.** On each official’s phone, compare the typeface, size and weight with the inspection assignment. They should match. Each merchant sees all claims but only their own discard summary. Alex and Sam see all four claims with the corresponding discards and their two inspection assignments identified.
4. Reset to three seats. Confirm as Andy and Mei. Lin's **Process Declarations** alone opens the next phase. Porcelain must be absent. Silk should be centered below Tea and Camphor with all three buttons equally wide.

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
6. Confirm a selection on one merchant phone and refresh it. Only that phone should show empty slots, without repeating the flight. Have the last merchant also discard cards. While replacements are arriving, both officials should see **Dealing replacement cards…** and a disabled button. Wait for **All merchants confirmed discards.** and check that the button unlocks. Refresh again and verify the same six cards in the same positions, with no extra draw or replay. All phones should stay on **Discard Phase** until the officials proceed. At six seats, refresh the first official after they proceed and check that they still wait for the second. After revealing claims, refresh a merchant and verify their own claim and discards reappear.

7. Repeat with everyone choosing **Keep All**. There should be no wait for animations. Then try closing one merchant’s phone after discarding but before the final confirmation. The officials should be able to proceed within three seconds of the final deal. Rejoin and verify the new hand.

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
