# M13 · Inspection handoff

This historical plan covers the M13 preview. Use [M14](M14-test-plan.md) for the current build.

M13 tests the phones at the moment the magistrate takes a crate. **Yes** previews the choice locally. It leaves the ledger locked and the game in Inspection. Server decisions begin in M14. No card flips, payments, transfers or round changes are expected here.

## One phone · about two minutes

Run `npm ci` after a fresh checkout, then `npm run dev -- --host`. On the same Wi-Fi, open Vite’s Network URL with `/dev-room` appended in iPhone Safari. On the Mac use [the developer room](http://localhost:5173/dev-room) if Vite used its default port.

1. Choose **6** seats. Before starting, tap **Load inspection sample**, then **Preview phone**. If a game is running, tap **Reset** first. The sample is private to this developer tab.
2. Andy should have 50 silver and a disabled gray **Trade Ledger**. Verify a Tea card marked ×6 on the left, **Pass**, **Take a Look-see** and **Bribe** on the right and two discard stacks below (Tea ×1 and Camphor ×2). Check that both lines of the scroll reminder have space above and below them, clear of the gold trim. The actual packed faces must stay hidden.
3. Try each action below. Choose **No**, reopen, then choose **Yes**. Check that the correct preview appears, the same buttons remain usable and the ledger stays locked. On a keyboard also dismiss a prompt with Escape.
4. **Back to developer room** → **View as** → **Sam** → **Preview phone**. Check four claims with three empty boxes and Lily’s red brush 可. Two claims show **Your inspection**. Check the colon after **Discards:** and the **Kept all** case. Open and close **Trade Ledger**. No decision buttons should appear.
5. Repeat as **Alex**. The other two claims should be assigned. The stamp is a display sample on both officials’ phones. Resetting clears it.
6. Try three seats. Andy declares six Tea, Mei declares one Silk and Lin is the sole official. Check narrow portrait mode and a tall phone. No horizontal scrolling, clipped labels or overlapping tap targets.

| Button | Expected question |
| --- | --- |
| Pass | Allow Andy's goods through customs? |
| Take a Look-see | Open Andy's crate for inspection? |
| Bribe | Accept Andy's bribe and allow their goods through customs? |

## Canton Trade Honors

1. From Andy’s locked phone, tap the red, gold-trimmed **Trade Honors** button at the bottom of the screen. Check the four illustrated rows. First and Second Merchant awards should be Tea 20/10, Camphor 15/10, Porcelain 15/10 and Silk 10/5. No player standings should appear.
2. Expand **How Ties Work**. Check that the rules scroll on a short phone and **Close** stays reachable. Close the panel and check that the ledger remains locked.
3. Check an official’s phone, then try a three-seat game. Porcelain should be absent with three seats.
4. In a live game, open and close **Trade Honors** after marking discards and again after choosing a card and a label during declaration. Check that the selections survive.

## Live table · three separate tabs or devices

1. At the root URL host three seats, join twice and start. One merchant exchanges cards and the other keeps all.
2. Confirm just one declaration. On that phone look for “Place your crate (phone) down for potential inspection!” Silver stays visible. The ledger locks immediately. No waiting count, action buttons or other claims should appear yet. The second merchant can still use their ledger.
3. Confirm the last declaration. All three phones should show **Inspection Phase**. Only the official sees the declaration completion message. Only merchants have decision buttons. The official sees both claims, both discard lists and two empty squares.
4. Try **Take a Look-see** → **Yes**. Reload that merchant’s phone. The preview disappears, the declaration survives and the ledger remains locked. Both squares remain empty. Confirm balances and warehouses are unchanged on the official’s phone.
5. Repeat with six seats to verify two assignments per official. Keep one merchant waiting while checking that nobody can act early.

## Automated checks

Use Node 22.12+ and install browsers with `npx playwright install chromium webkit`. Run these from the repo root. The phone suite uses six separate browser contexts. WebKit covers the browser engine. Check touch behavior and visual fit on a physical iPhone as well.

```sh
npm run build
npm test
npm run test:developer
npm run test:developer -- --webkit
npm run test:phone
npm run test:phone -- --webkit
```
