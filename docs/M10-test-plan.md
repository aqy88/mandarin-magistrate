# M10 test plan · Six-player assignments

## Setup

Run `npm ci` and `npm run dev` from the repository root. Open [the developer room](http://localhost:5173/dev-room) using the port Vite prints. Choose **6** seats, keep **Andy** as host, press **Start Game** and expand **Magistrate schedule**.

The developer room uses seed 42. The shuffled seats A–F are Alex, Sam, Lily, Mei, Andy and Lin. The lobby still lists players in join order. Live games shuffle independently.

## Expected schedule

Each round occupies two rows on the phone. Check both names, both offices and all four merchants against this table.

| Round | Magistrate | Merchants | Sub-Magistrate | Merchants |
| --- | --- | --- | --- | --- |
| 1 | Alex | Mei, Lin | Sam | Lily, Andy |
| 2 | Lily | Alex, Andy | Mei | Sam, Lin |
| 3 | Andy | Sam, Mei | Lin | Alex, Lily |
| 4 | Lily | Mei, Lin | Alex | Sam, Andy |
| 5 | Mei | Alex, Lily | Lin | Sam, Andy |
| 6 | Sam | Mei, Lin | Andy | Alex, Lily |
| 7 | Alex | Lily, Lin | Mei | Sam, Andy |
| 8 | Lin | Lily, Mei | Sam | Alex, Andy |
| 9 | Andy | Mei, Lin | Lily | Alex, Sam |

## Manual checks

1. **Andy** should have three highlighted rows, in rounds 3, 6 and 9. In round 1, Sam should be marked **Your Inspector**. Each merchant round should have exactly one such label.
2. Switch **View as** to **Alex**. His highlighted rounds should be 1, 4 and 7. He handles Mei and Lin, then Sam and Andy, then Lily and Lin. Lin is the only repeat. His partners are Sam, Lily and Mei. In round 2 his inspector is Lily.
3. Check the remaining views. Sam serves in 1, 6 and 8. Lily serves in 2, 4 and 9. Mei serves in 2, 5 and 7. Lin serves in 3, 5 and 8. Each player holds both offices and serves once per rotation.
4. Pause, switch views and resume. All assignments must stay fixed. Reset and start again. The same nine rounds should return.
5. Change to five seats and start. Expect 15 rounds with one Magistrate each, as in [M09](M09-test-plan.md).

This plan checks scheduling. See [M11](M11-test-plan.md) for the opening deal. The full schedule inspector is developer-only.

## Automated checks

Run `npm test -- server/schedule.test.ts` to compare the exact nine rows with section 3 and test five seeds. The checks cover partner diversity, merchant coverage in both directions, role balance, consecutive turns and the timing of repeats.

For regression testing run `npm test` and `npm run build`. Install browsers once with `npx playwright install chromium webkit`, then run `npm run test:developer`, `npm run test:developer -- --webkit` and `npm run test:reconnect`.

For a failure, record the browser, seat count, seed, selected player, round, expected and observed assignments, and steps since reset.
