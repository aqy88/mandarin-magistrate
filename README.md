# Mandarin Magistrate

## M06 · Start a game once

Use Node.js 22.12 or newer and npm. From the directory containing package.json, run

```sh
npm ci
npm test
npm run dev
```

Open the URL printed by Vite. The same command runs the phone interface and the local Socket.IO room server. Opening index.html directly will not start the server.

### Test the roster in two tabs

1. Create a three-player room as **Andy**. The host appears first with a Host badge and the counter shows **1/3 seats filled**.
2. In another tab, choose **Join with a room code**. Try an invalid code and then try the correct code with the name "andy". Both attempts should fail without changing the roster.
3. Enter the six-character code and join as **Lin**. Both tabs should show Andy and Lin and **2/3 seats filled** immediately. Codes ignore case. Display names must be unique in the room, ignoring case and surrounding spaces.
4. Fill the last seat in a third tab. Close Lin's tab. The other screens should show **Lin · Offline** and **3/3 seats filled**. The host can remove an offline guest to release the seat.

### Restore a seat

- **Dropped connection or refresh** — Leave the tab open and the browser automatically restores the seat when the server is reachable. Refreshing the host tab preserves the room and its controls.
- **Closed tab** — Open the same URL in the same browser profile, choose **Join with a room code** and enter the original code and name. This works for the host too. The browser supplies a private token. A separate browser profile with only the name and code cannot take the seat.
- **Removed seat** — Removal invalidates the reservation. Joining again creates a new seat if there is room.

Each tab remembers its active seat. Tabs in one browser profile share saved reservations for manual return. Use separate browser profiles or devices to test independent players. Clearing site data loses saved tokens. If storage is blocked, only an open page can recover automatically.

The server keeps rooms and reservations in memory until restart. Closing the host tab marks the host offline. Other players retain their places and nobody takes over as host.

### Start a game

1. Create a three-seat room. Only the host sees **Start Game**. It stays disabled until all three seats are occupied and connected.
2. Fill the room and close a guest tab. The host still sees **3/3 seats filled**, the guest goes offline and Start becomes disabled.
3. Restore the guest's seat and double-tap **Start Game**. All screens show **Game started**. The server creates one game and locks the roster and table size.
4. Refresh the host and a guest. Both return to the same game. The size selector and removal buttons stay hidden. A new player cannot join.

This milestone stops before scheduling officials or dealing cards.

### Checks

Run `npm test` for room rules and Socket.IO integration tests, and `npm run build` for the type check and production build. For the phone tests, install the browsers once and run each engine separately.

```sh
npx playwright install chromium webkit
npm run test:reconnect
npm run test:reconnect -- --webkit
```

The test starts its own local server, uses isolated browser sessions, checks the gap between seat numbers and status dots, interrupts live connections and double-taps Start. To use an existing Chromium executable, set `CHROMIUM_PATH` to its full path.

[Game design](docs/Mandarin-Magistrate-Design.md)

### Test host controls

Create a four-seat table and fill it using three more tabs. Only the host sees the size selector and guest removal buttons. A fifth player cannot join and size 3 is disabled. Cancel a removal to keep the guest, then confirm it. The removed guest returns to the join form. Choose size 3 and verify that all remaining tabs show **3/3 seats filled**. Raise the size to 4 to let another guest join.

Removing someone frees a seat. They can join again if space is available.
