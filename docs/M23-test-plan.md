# M23 · Gunboats, scoring and table controls

On your Mac, run `git pull` and `npm run dev -- --host`. Open the Network URL on the same Wi-Fi on your phone. Append `/dev-room` for the one-phone samples. Return with **Back to developer room → Reset** between samples.

## One phone

**Scheduled ending** — Choose **Last crate · Before final round → Preview phone → Pass → Yes → Confirm**. Tap **Advance to next round**. Expect the grey screen and scrolling image. The message fades in while the image moves. Tap **Continue**. Check the final round number (9, 12, 15 or 9 for three through six seats). Switch to another seat. It stays on the previous review until you tap **Advance to next round** on that seat. Expect one notice on advance and no repeat after **Continue**.

1. **Gunboats.** Choose five seats and **Gunboats · Round 9**. Expand the Round 9 row. Expect six cards each, empty piles and 18 extra cards. Deck composition should show 222 unique IDs. Tap **Preview phone**. The screen fades to grey, the image pans from the ships to the forts, and the announcement appears above it. With Reduce Motion enabled the image is still.
2. **One announcement per player.** Tap **Continue**. Expect the **Final Round** banner and six cards. Leave and reopen this preview. Only the banner remains. Switch to a different seat and preview that phone. It gets its own notice.
3. **Final settlement.** Reset with five seats and choose **Gunboats · Last crate → Preview phone → Continue → Pass → Yes → Confirm**. Review the warehouse, then tap **View Final Scores**. There is no round 10. Watch the medallions stamp down one at a time, then tap a name to check the goods and individual honors. First Merchant gets gold and Second Merchant gets silver, including ties. Coins, goods value and honors add up to each total. The developer sample repeats the same extra goods. Ordinary live rooms draw them at random.
4. **Review at your own pace.** With six seats, use **Last crate · Round 1 → Preview phone → Pass → Yes → Confirm**. Wait ten seconds. Andy’s warehouse stays open until you tap **Advance to next round**. Switch to Lin. Lin should still be reviewing Round 1. Advancing Lin should show Round 2, not deal another round.
5. **Bribe.** With six seats, use **Bribe · 17 silver → Load inspection sample → Preview phone → Bribe → Yes → Settle Bribe**. Enter 3 and select all four goods. Tapping the 17-silver total does nothing. **Warehouse Inspection → Back** preserves the selection. See [M21](M21-test-plan.md) to verify the inventory on Sam’s phone. **Pay Bribe** shows the breakdown with **Confirm Payment** above **Back**.

## Live room

Use the ordinary Network URL without `/dev-room`. Use three phones or browser tabs.

- **Host controls.** Start a game. Only the host should see **Admin Menu** at the bottom. Check the code and verify **End Game** sits above **Close**. Tap **End Game**, read the warning and tap **Cancel** at the bottom. Close the menu and verify nothing changed. Disconnect a guest. Use **End Game → End Game for Everyone**. Connected phones should return to the main menu. Reload the offline guest and check the old reservation and room code no longer work.
- **Rematch.** Finish a game and view the scores. One person taps **Play again**. They host a fresh lobby. Another can keep reviewing, then join that lobby with **Play again**. **Main Menu** leaves only that phone. Fill the seats and start again. Check for 50 coins, empty warehouses and six fresh cards each. In the developer preview, **Play again** resets the simulated table instead.

## Automated checks

Run `npm test`, `npm run build`, `node tests/rounds.mjs`, `node tests/bribe.mjs` and `npm run test:phone`. For WebKit run the browser scripts with `--webkit` or `npm run test:phone -- --webkit`. The rules tests cover exact exhaustion, weighted replacement, tied awards, individual announcement timing, reconnects, guest rejection and replay.
