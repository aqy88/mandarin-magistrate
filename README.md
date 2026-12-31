# Mandarin Magistrate

## M02 · Create a room

Use Node.js 22.12 or newer and npm. From the directory containing package.json, run

```sh
npm ci
npm test
npm run dev
```

Open the URL printed by Vite. The same command runs the phone interface and the local Socket.IO room server. Opening index.html directly will not start the server.

### Try it in two tabs

1. Choose 3 players. Leave the name blank or enter spaces. Create room should stay disabled.
2. Enter a name and select **Create room**. Expect a six-character code, your name and **1/3 seats filled**.
3. Keep that tab open. Open the same local URL in another tab, select 6 and create another room. Expect a different code and **1/6 seats filled**. The first room stays unchanged.

Rooms exist in server memory while their host is connected. Refreshing the page or restarting the server ends the room. Joining and reconnecting come in later milestones.

### Checks

`npm test` runs Vitest checks for table sizes, invalid requests, code collisions and room creation over two real Socket.IO connections. Use `npm run build` for the TypeScript check and production client build. Use `npx vite preview` after building to try the built client with the local room server.

[Game design](docs/Mandarin-Magistrate-Design.md)
