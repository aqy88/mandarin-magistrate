# M09 test plan · One Magistrate

Run `npm ci` and `npm run dev` from the repository root. Open [the developer room](http://localhost:5173/dev-room) using the port Vite prints. One tab is enough.

## Expected results

The developer room uses seed 42 for seat order. Each sequence below repeats unchanged three times. Round numbers start at 1.

| Seats | Rounds | Magistrates in each rotation | Lin's turns | Merchants per round |
| --- | --- | --- | --- | --- |
| 3 | 9 | Lin → Mei → Andy | 1, 4, 7 | 2 |
| 4 | 12 | Mei → Sam → Andy → Lin | 4, 8, 12 | 3 |
| 5 | 15 | Mei → Sam → Lily → Andy → Lin | 5, 10, 15 | 4 |

## Manual checks

1. Choose **3** seats. Verify that the host is Andy and no schedule appears before Start.
2. Press **Start Game** and expand **Magistrate schedule**. Compare all three rotations with the table. The lobby keeps Andy first even when another player serves first.
3. Check round 1. Lin handles Mei and Andy. In every round, one person serves and every other player appears exactly once as a merchant.
4. Select **Lin** under **View as**. Verify the three highlighted rounds against the table. Pause, switch to another player and resume. Only the highlighted turns and selected player's summary should change.
5. Press **Reset**. The schedule should disappear. Start again and verify that all assignments match the earlier run.
6. Repeat for **4** and **5** seats using the expected results above. In round 1, Mei handles everyone else.
7. Start with **6** seats. Expect the [M10 paired schedule](M10-test-plan.md) with two officials per round.
8. In a regular lobby at the root URL, start a full table. Verify that the developer inspector is absent. Live games shuffle independently, so matching the sample order is unnecessary.

M09 generates the schedule at Start. It does not advance rounds, deal cards or increment completed service counts.

## Automated checks

Run these from the repository root. Install the Playwright browsers once if needed.

```sh
npm test -- server/schedule.test.ts
npm test
npm run build
npx playwright install chromium webkit
npm run test:developer
npm run test:developer -- --webkit
npm run test:reconnect
```

The schedule tests check five seeds at each table size, every assignment, repeatable resets and repeated Start requests. If a check fails, record the seat count, seed, action sequence, browser, round, expected assignment and observed assignment.
