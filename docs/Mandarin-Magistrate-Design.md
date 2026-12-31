# Mandarin Magistrate

**Game design and technical reference · Version 1.0**

Three to six Western traders export legal goods from Qing China and try to smuggle contraband into the country. Players take turns as customs officials. They negotiate aloud and use their phones to pack crates, declare goods and settle inspections. The highest total of silver, warehouse value and bonuses wins.

## 1. Lobby and game setup

The host chooses the player count. Every player's service count starts at zero. A full game gives everyone **exactly three turns as an official**. The host cannot change this limit. Gunboats can end trade early.

| Players | Officials per round | Merchants per round | Rounds per rotation | Full game |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 1 | 2 | 3 | 9 rounds |
| 4 | 1 | 3 | 4 | 12 rounds |
| 5 | 1 | 4 | 5 | 15 rounds |
| 6 | 2 | 4 | 3 | 9 rounds |

### Joining and starting

- The host takes one seat and shares a six-character room code. Other players join by entering that code in a phone browser. Everyone chooses a unique display name. No account is required.
- The lobby shows names, connection status and occupied seats. Before play, the host can remove players or change capacity. Capacity must cover all occupied seats.
- Only the host can select **Start Game**. The server checks that exactly the requested number of seats are occupied and every seat is connected. It locks the roster and settings and starts once.
- Randomly assign seats and set the schedule. Shuffle the deck for the player count. Give everyone, including the officials, **six cards and 50 silver** once. Open the first Discard phase.

### Reconnecting

Reserve a disconnected player's seat. Let others finish their choices, then wait if the missing player must act. A private reconnect token on the phone restores the same seat, role, hand, warehouse and confirmed choices. A display name alone cannot reclaim a seat.

### Round sequence

Choose the officials and fill hands to six before **Discard**. Merchants then **Declare Goods**. During **Inspection**, resolve every crate and payment. Record the officials' turns and either open the next round or score. Section 6 explains how Gunboats makes the current round the last.

## 2. Goods and hidden information

Use the same goods list for deck construction, inspection penalties, scoring and the **View Goods Bonuses** screen. Values, penalties and bonuses are in silver. A dash means no majority bonus.

| Good | 3 players | 4–6 players | Value | Penalty | First | Second |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tea | 48 | 48 | 2 | 2 | 20 | 10 |
| Camphor | 36 | 36 | 3 | 2 | 15 | 10 |
| Porcelain | 0 | 36 | 3 | 2 | 15 | 10 |
| Silk | 24 | 24 | 4 | 2 | 10 | 5 |
| Salt | 18 | 22 | 6 | 4 | — | — |
| Opium | 16 | 21 | 7 | 4 | — | — |
| Guns | 9 | 12 | 8 | 4 | — | — |
| Christian Literature | 5 | 5 | 9 | 4 | — | — |
| **Total cards** | **156** | **204** | | | | |

Red borders identify legal exports. Black borders identify contraband smuggled into China. At three players, omit Porcelain from the deck, extra draws, declaration choices and bonus standings. Keep the approved artwork unchanged.

### What each player can see

| Information | Who can see it during play |
| --- | --- |
| Silver | Everyone sees each player's current balance. Confirmed payments update both balances together. |
| Pending bribe | Only the merchant and assigned official see the offer in the app. Players can negotiate aloud at the table. |
| Hand and packed crate | Only the owner sees the hand and packed cards. An inspection also reveals the crate to the assigned official. |
| Confirmed label | The declared type and exact count become public when every merchant has confirmed. |
| Warehouse | Everyone sees face-up cards and the number of face-down cards. The owner can inspect both sides of every card in their own warehouse. |
| Voluntary discards | Once all merchants finish, the current officials see each merchant's batch by display name. Other merchants see only their own cards. |

### Where cards live

Every card, including each extra card generated under Gunboats, has a unique identity. It occupies exactly one location among the draw pile, discard pile, a hand, a crate or a warehouse. A discard record preserves the round, player and cards even after reshuffling. It never adds a second playable copy.

## 3. Who inspects whom

For three to five players, shuffle the seat order once and follow it for three rotations. The Magistrate handles every other player in that round. A rotation ends when everyone has served once.

### Six-player division of responsibility

The Magistrate and Sub-Magistrate each handle two of the four merchants. They can confer at the table. Only the assigned official can accept a bribe, inspect or pass that merchant's crate. That official receives the bribe or fine and pays any compensation. Both offices count equally toward the three-turn limit.

Show both names and portraits on each merchant's phone and emphasize **Your inspector**. Assignments stay fixed for the round. Both officials see all four discard batches, and each controls only their own two crates.

### A balanced nine-round schedule

Shuffle the six players into seats A through F once. Use the schedule below for the entire game. Each group of three rounds is one rotation. An assignment counts whether the official inspects or passes the crate.

| Round | Magistrate | Merchants | Sub-Magistrate | Merchants |
| ---: | :---: | :---: | :---: | :---: |
| 1 | A | D, F | B | C, E |
| 2 | C | A, E | D | B, F |
| 3 | E | B, D | F | A, C |
| 4 | C | D, F | A | B, E |
| 5 | D | A, C | F | B, E |
| 6 | B | D, F | E | A, C |
| 7 | A | C, F | D | B, E |
| 8 | F | C, D | B | A, E |
| 9 | E | D, F | C | A, B |

### Coverage over three rotations

Each official has six assignments across three turns and only five possible merchants. This schedule gives everyone four distinct merchants on their first two turns, then the fifth merchant and one repeat on the third. For example, A covers D and F, then B and E, then C and F.

Every player serves with three different partners, holds each office at least once and faces all five other players as inspectors. Nobody serves in consecutive rounds.

## 4. Playing a round

Every phone shows the round number, current phase and officials. Merchants see their assigned inspector at the top. Players can browse warehouses or select **View Goods Bonuses** without losing an unfinished choice.

### Opening the round

Set the round number and officials first. The initial deal fills all hands for round 1. From round 2 onward, deal in seat order until **every player has six cards**, including the new officials. Players keep any unplayed cards. If both piles run out, apply Gunboats to this round and finish the refill under section 6.

### Discard

Each merchant selects zero to five cards. Show the selected cards and count before **Confirm Discard**. A merchant keeping everything must confirm **Keep All**. Officials keep their hands and skip this phase.

Wait for all merchants to lock their choices. Move those cards to the discard pile, record each batch and replace exactly the number discarded in one redraw per merchant. Resolve in seat order so connection speed never determines who draws first.

Give the current officials a review screen grouped by merchant name, including anyone who kept their full hand. Retain the record if the cards have already returned to circulation. The merchants can start packing while the officials review.

### Declare Goods

A merchant privately packs **one to six cards** from their hand. They can mix any goods and even declare a type they never packed. The phone counts the cards automatically. Only the declared type can be false.

Offer one button per available legal good. Require exactly one selection and show the resulting label before **Confirm Declaration**. The merchant can edit until confirmation. Lock the crate and label together and keep them private until all merchants have committed.

> **Example** — A merchant packs two Tea and one Salt. They may declare three Tea or three Silk. The phone blocks two Tea because the count is wrong and three Salt because Salt is contraband.

### Inspection

Reveal all labels together. Each official sees **Bribe**, **Inspect** and **Pass** on each assigned crate. Merchants can confirm a bribe or acknowledge an inspection result. They cannot pass their own crates. Section 5 covers settlement.

### Closing the round

Finish every crate, debt and required acknowledgment. Record the round once. Credit one turn to each official who served, including both officials in a six-player game.

If Gunboats triggered this round or everyone has served three times, score once and end the game. Otherwise advance to the next scheduled round. Hands refill only when that round opens.

## 5. Bribes, inspections and debt

Each crate has one outcome. Show pending offers, payments and results on both participants' phones. A second tap or a reconnect cannot move cards or transfer silver twice.

### Pass and Bribe

**Pass** moves matching cards into the warehouse face up. All others go in face down, even a different legal good. The official sees only the public warehouse view.

**Bribe** lets the assigned official enter the agreed amount after negotiating in person. Show both players the payer, recipient and amount in whole silver. Both must confirm the same positive amount. An edit clears both confirmations. Rejection or cancellation returns the crate to inspection.

The merchant must pay in full in silver. Transfer the silver and pass the crate together. An accepted bribe guarantees passage. Goods, promises and credit are excluded.

### Inspect

Reveal the whole crate to the merchant and assigned official. The merchant's phone shows the cards, the calculation and the appropriate result below. Replace X with the total owed.

| Finding | Payment | Card movement |
| --- | --- | --- |
| Every card matches | The official pays the merchant the penalties on all cards. | Place the whole crate face up in the warehouse. |
| Any card differs | The merchant pays the official the penalties on mismatches only. | Discard every mismatch. Put matching cards in the warehouse face up before settling the fine. |

> **Caught!** The magistrate fines you X silver.

> **Corrupt!** You demand X silver compensation from the magistrate.

If the label says three Tea and all three match, the merchant receives 6 silver. If one is Salt, the merchant pays 4 silver. Six Salt declared as six Tea cost 24 silver.

### Paying a penalty or compensation

1. Pay as much of the debt as possible in silver. The debtor then chooses legal goods from their warehouse, including hidden legal goods and **matching cards just cleared from their crate**.
2. If legal goods fall short, surrender them all. The debtor then chooses and reveals enough contraband to cover the rest. Use printed values. Give no change and forgive any debt left after all goods are gone.
3. Move payment cards face up into the creditor's warehouse. Keep the result visible until the merchant taps **Confirm**. Finish payment and acknowledgment before closing the round.

**Example** — A merchant with no silver or stored goods declares three Tea. Two Tea match and one Salt is confiscated. The two newly cleared Tea, worth 2 each, can pay the entire 4-silver fine.

## 6. Gunboats and final scoring

### Exhausting the supply

When the draw pile empties, shuffle any available discards into it and continue drawing. If the last draw leaves **both piles empty**, mark the current round as the final round. This also applies when the last card fills a hand exactly. Display this notice once to everyone and keep a final-round banner visible.

> Gunboats on the horizon! Trade will be halted after this round.

### Finishing the final round

1. Keep all cards already dealt. The server generates one extra card for each remaining draw, including voluntary redraws later in this round. If no draws remain, it generates zero cards. Once the notice appears, subsequent discards stay in the discard pile.
2. Choose each extra card independently using the original quantities for this player count in section 2. For example, in a five-player game the chance of Tea is 48 in 204 and the chance of Christian Literature is 5 in 204. At three players, Porcelain has zero chance.
3. Treat extra cards exactly like starting cards for packing, inspections, warehouse value and bonuses. Keep their origin private so a generated card gives no clue about a player's hand.
4. Finish all remaining phases, payments and acknowledgments. Credit the officials for the completed round. Score once, even if some players have served fewer than three times. Nothing can reopen trade after the notice appears.

### Five-player example

Suppose all four merchants get six goods through each round. After eight rounds, 192 cards are in warehouses, the outgoing official holds six and the other four hands are empty. Six of the original 204 cards remain available.

**Round 9 opens** with 24 cards needed. Deal the six remaining cards, show Gunboats and generate 18 more. Everyone now holds six cards. Play round 9 through inspection and settlement, then score. There is no round 10.

### Ranking the players

Reveal **every warehouse card** before calculating scores. Count all warehouse goods at printed value. Previously hidden legal goods also count toward majority bonuses. Cards left in hand earn nothing.

**Final score = silver on hand + warehouse value + goods bonuses.**

For each legal good, exclude zero holdings. Award first and second to the highest eligible counts. If first is tied, combine both prizes, divide among the leaders and round down. No separate second prize remains. For a tie at second, divide only that prize and round down. Leave unearned prizes and remainders unawarded.

Three players tied for first in Camphor receive 8 each from 25. Two tied for second in Silk receive 2 each from 5.

Display each player's silver, warehouse value, bonuses by good and final total. Rank players from highest total to lowest. Equal final totals share a rank. For example, two players tied for first are followed by third place.

## 7. Application design

The lobby gives the group one place to gather and start. Once play starts, one server owns the game state. Each phone sends a player's decisions and renders only what that player may see. Keeping the rules independent of the screen makes it possible to test a whole game without opening a browser.

### Responsibilities

| Component | Responsibility |
| --- | --- |
| Lobby | Manage room codes, seats, host controls and connections. Start one game and reconnect players to their existing seats. |
| Game and schedule | Hold the shuffled seat order, round number, assignments and completed rounds. Record the final round when Gunboats triggers. Score once after the last round. |
| Round and phases | Track who must act, who has confirmed and which crates remain. Advance only when all required actions are complete. |
| Player | Associate a seat and display name with silver, a private hand, a crate and a warehouse. A player's role changes by round. |
| Deck | Build the supply, recycle discards and preserve discard history. Report exhaustion once. Generate and track extra cards for the final round using the goods table. |
| Inspection and payment | Check the assigned official, enforce mutual consent, compare cards, transfer silver and goods and settle unpaid balances. |
| Scoring | Reveal warehouse contents, count every eligible card, split awards and assign shared ranks. Use the same values as the goods screen. |
| Player view and UI | Filter on the server before sending. Render actions, results and waiting states. Host privileges do not reveal hidden cards. |

### A single decision at a time

Process decisions in order within each game. Check the seat, round, phase and affected crate before accepting an action. Reject stale decisions. If the same confirmation arrives twice, return the already recorded result. Resolve a payment and its card movements together before publishing updated views.

On reconnect, send the latest permitted view for that seat. Preserve the exact hand, including any extra cards already dealt. Keep submitted choices locked. Restore the final-round banner and any outstanding result screen. Show whose decision is still pending.

### Technical stack

Use one TypeScript application with a Node.js server, Socket.IO for live updates and a React interface built with Vite. The initial design holds active games in server memory. A phone can reconnect while the server is running. A server restart ends any active games.

## 8. Testing on one laptop

All three test setups use the same rules as a live game.

- **Rules tests with Vitest.** Fix the deck order and the random draws for Gunboats. Save the setup and decisions to replay a game without a browser.
- **Developer room.** Set up three to six seats, switch views, load hands and balances, reset play or simulate a disconnect. Keep these controls and the full deck view out of live rooms.
- **Browser tests with Playwright.** Join one room with an isolated phone-sized browser session per seat. Check both what each phone shows and what the server sends it.

### Acceptance examples

| Situation | Expected result |
| --- | --- |
| Join by room code | No account is required. One disconnect disables Start. On reconnect, a double tap starts just one game. |
| Three players start | Deal 18 of 156 cards. The draw pile holds 138. Each player has 50 silver. No Porcelain appears. |
| Six players finish normally | In nine rounds, each seat serves three times, covering two merchants per turn and five different merchants in total. |
| Keep all or discard five | Both choices require confirmation. A reshuffle preserves the report. A second exchange is blocked. |
| A mixed crate passes | Two Tea and a Salt declared as three Tea yield two visible Tea and one hidden card. No other phone receives the hidden identity. |
| A bribe changes from 5 to 7 | The offer stays private. Both confirm again. A retry transfers 7 only once. All phones see the updated balances. |
| An official inspects three Tea | If all match, the official pays 6. With one Salt instead, the merchant pays 4. Only the Salt is discarded. |
| The debtor owes 12 with 2 silver | One Silk and one Salt cover the remaining 10. With only the Silk, transfer it and forgive 6. |
| A fine uses cleared goods | In the section 5 example, both Tea go to the official. Discard the Salt. The merchant keeps none of the three. |
| Both piles run out | In section 6, generate 18 cards. Reconnection restores the same hand. Show one notice, finish round 9 and score once. |
| The last card fills a hand exactly | Gunboats triggers with no extra cards due. If a merchant then discards two, generate exactly two replacements. |
| Bonus ties and empty holdings | Verify both section 6 examples. Zero holdings earn nothing, even if only one player holds the good. |
| A hidden Tea breaks a tie | Reveal the hidden Tea. Three Tea beat two for bonuses of 20 and 10. Equal final totals still share a rank. |

After each decision, count each original and generated card exactly once. Total silver stays at 50 times the seat count until scoring. No balance goes negative and no seat acts for another.
