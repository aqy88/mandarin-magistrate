# M17 · Inspection results

Use one phone to compare three crates that all claim **3 Tea**. The verdict tells you who owes silver. Both players keep their 50 coins until M18 adds payment.

## Run a sample

1. On your Mac, run `git pull` and `npm run dev -- --host` from the repository. On the same Wi-Fi, open the printed Network URL on your phone and append `/dev-room`. On the Mac you can use [the developer room](http://localhost:5173/dev-room) on the default port.
2. Set **Seats** to **6**. Choose an **Inspection sample** from the table. Tap **Load inspection sample → Preview phone**.
3. On Andy’s phone tap **Take a Look-see → No**. All three choices should remain available. Try again with **Yes**. The cards should flip one at a time, hold face up for about a second, then fade into the result.
4. Check the red amount and the stacks below it. Tap **View Crate → Trade Ledger** and open Andy’s warehouse. Only admitted goods should be there, all face up. Check his goods value against the last column.
5. Close the ledger. Tap **View Result** to check the same verdict again. Use **View Crate → Back to developer room → Reset** before choosing the next sample.

| Inspection sample | Verdict | Admitted | Confiscated | Andy’s goods value |
| --- | --- | --- | --- | --- |
| Three Tea | Honestly! Magistrate owes 6 | Tea ×3 | Section absent | 6 silver |
| Two Tea + Salt | Caught! Andy owes 4 | Tea ×2 | Salt ×1 | 4 silver |
| No matches | Caught! Andy owes 10 | None | Silk ×1, Salt ×1, Opium ×1 | 0 silver |
| Dealt cards, size 3 | Caught! Andy owes 2 | Tea ×2 | Silk ×1 | 4 silver |
| Dealt cards, size 6 | Caught! Andy owes 10 | Tea ×2 | Silk ×2, Camphor ×1, Opium ×1 | 4 silver |

The last two cases use the six-seat deal. Silk is legal, but it still costs 2 when declared as Tea. Only mismatches count toward a fine. On a short screen, scroll the goods while the amount and **View Crate** stay in reach.

## Check the other phones

After **Two Tea + Salt**, tap **View Crate → Back to developer room**. Change **View as** and tap **Preview phone** for each check.

- **Sam** should see Andy’s original declaration and an empty completion box. His ledger should show Andy’s two Tea. The reveal and verdict stay on Andy’s phone.
- **Lily** waits for Sam. **Lin** can still act because Alex is free.
- **Andy** should see the same 4-silver verdict immediately. Tap **View Crate**, enlarge Salt, close it and check that the warehouse still holds just two Tea. The crate shows the original contents for review.

**Next**, payment and the return prompt for inspected crates come after M17. Use **Reset** to free the test table. Refreshing the developer tab clears the sample.

## Optional live refresh and accessibility checks

- Use three phones or isolated browser profiles at the normal game URL. Start a three-seat game. Both merchants choose **Keep All**, confirm, pack several cards and declare. Inspect one crate and refresh that merchant’s phone mid-flip. Expect the verdict immediately without a replay. Refresh again and compare the amount, stacks and ledger. No card should arrive twice.
- Turn on **Settings → Accessibility → Motion → Reduce Motion** on iPhone and inspect a fresh sample. The result should appear immediately. **View Crate** should still show every card. Restore your usual setting afterward.
