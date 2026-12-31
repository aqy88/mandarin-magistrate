# M11 test plan · Opening deal

From the repository root, run `npm ci` and `npm run dev`. Open [the developer room](http://localhost:5173/dev-room) using the port Vite prints. Use one tab. The developer room uses deck seed 11 and schedule seed 42. Live rooms shuffle independently.

## Expected counts

| Seats | Unique cards | Dealt | Draw pile | Discard pile | Total silver |
| --- | --- | --- | --- | --- | --- |
| 3 | 156 | 18 | 138 | 0 | 150 |
| 4 | 204 | 24 | 180 | 0 | 200 |
| 5 | 204 | 30 | 174 | 0 | 250 |
| 6 | 204 | 36 | 168 | 0 | 300 |

## Manual checks

1. Choose **3** seats. Verify the deck preview shows 156 cards and no Porcelain. The opening panel appears only after **Start Game**.
2. Start as Andy. Expand **Opening deal** and check the first row above. Every seat gets six cards and 50 silver, including Lin, the first Magistrate.
3. Compare Andy's hand with the list below. Tap **Retry Start** twice. Only the retry counter should change. Pause and verify that retry is disabled. Resume.
4. Switch **View as** through every player. Check their cards in order. Only the host has the retry button. Return to Andy and confirm the hand is unchanged.
5. Open **Deck composition**. It must report a match across all locations. The draw pile plus hands plus discards must equal the unique card count.
6. Reset and start again. The same goods return in the same order with fresh card IDs and zero retries. Repeat for 4, 5 and 6 seats. At six seats check both first-round officials, Alex and Sam.
7. Start a regular lobby with three connected tabs. It should still show **Game started** with no developer controls. Live phone hands follow in M12.

## Expected developer hands

The server deals one card per seat in lobby order for six passes.

### 3 seats

| Player | Cards in draw order |
| --- | --- |
| Andy | Tea, Tea, Tea, Tea, Camphor, Silk |
| Lin | Tea, Salt, Silk, Salt, Camphor, Christian Literature |
| Mei | Camphor, Opium, Tea, Tea, Camphor, Camphor |

### 4 seats

| Player | Cards in draw order |
| --- | --- |
| Andy | Camphor, Silk, Tea, Camphor, Camphor, Tea |
| Lin | Camphor, Opium, Tea, Camphor, Porcelain, Silk |
| Mei | Camphor, Tea, Salt, Porcelain, Silk, Silk |
| Sam | Tea, Silk, Camphor, Silk, Guns, Tea |

### 5 seats

| Player | Cards in draw order |
| --- | --- |
| Andy | Camphor, Opium, Salt, Silk, Tea, Tea |
| Lin | Camphor, Tea, Camphor, Camphor, Silk, Porcelain |
| Mei | Camphor, Silk, Camphor, Porcelain, Silk, Tea |
| Sam | Tea, Tea, Camphor, Silk, Tea, Camphor |
| Lily | Silk, Tea, Porcelain, Guns, Camphor, Salt |

### 6 seats

| Player | Cards in draw order |
| --- | --- |
| Andy | Camphor, Tea, Camphor, Silk, Camphor, Opium |
| Lin | Camphor, Silk, Camphor, Guns, Tea, Silk |
| Mei | Camphor, Tea, Porcelain, Tea, Porcelain, Opium |
| Sam | Tea, Tea, Silk, Silk, Tea, Opium |
| Lily | Silk, Salt, Camphor, Silk, Camphor, Camphor |
| Alex | Opium, Camphor, Porcelain, Tea, Salt, Silk |

## Automated checks

Run `npm test -- server/game.test.ts` for the opening deal, then `npm test` and `npm run build`. Install Playwright browsers once with `npx playwright install chromium webkit`. Run `npm run test:developer`, `npm run test:developer -- --webkit` and `npm run test:reconnect`.

The server keeps the initial shuffled deck, seat IDs and schedule in memory for the lifetime of the game. The replay test serializes this setup and deals it again, comparing all card IDs, balances and the remaining draw order. This record is separate from playable cards. Restarting the server clears it.

For a failure, record the seat count, selected player, seeds, browser, ordered actions, expected and actual hand, pile counts and balances.
