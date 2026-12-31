# Mandarin Magistrate

## M03 · Join a room and see the live roster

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
4. Close the guest tab. The host should see **1/3 seats filled** again. To test all six seats, create a six-player room and join from five other tabs.

Rooms exist in server memory. Refreshing or closing the host tab closes the room and notifies guests. A disconnected guest must join again. Seat reservation and reconnect tokens are planned for M05.

### Checks

`npm test` runs Vitest checks for table sizes, invalid requests, code collisions and room creation, joining, duplicate requests and roster isolation over Socket.IO. Use `npm run build` for the TypeScript check and production client build. Use `npx vite preview` after building to try the built client with the local room server.

[Game design](docs/Mandarin-Magistrate-Design.md)
