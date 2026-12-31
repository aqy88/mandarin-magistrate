# Mandarin Magistrate

## M01 · Choose a table size

Use Node.js 22.12 or newer and npm. From the directory containing package.json, run

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. Select 3, 4, 5 and 6 in turn. Exactly one tile should be highlighted and the selected count should follow it. Try Tab and the arrow keys too. Reload to reset to 3.

The selection lives only on this screen. M01 ends before room creation. The automated tests check the allowed sizes and reject invalid inputs, including 2 and 7.

Use `npm run build` for a TypeScript check and production build. Stop the development server with Ctrl+C.

[Game design](docs/Mandarin-Magistrate-Design.md)
