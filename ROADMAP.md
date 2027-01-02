# Mandarin Magistrate roadmap

The next priority is a cloud-hosted game that friends can open from a phone and resume after an interruption. This file tracks upcoming work. See the [original milestone roadmap](docs/Mandarin-Magistrate-Roadmap.md) for M01–M25 and the [game design](docs/Mandarin-Magistrate-Design.md) for the rules.

## M26a and M26b complete on `feature/hosted-server` · Production Node.js server

One Node process serves the built app and the existing Socket.IO room server. Game rules, phone messages and in-memory storage are unchanged. Vite still handles development, seeded playtests and browser builds. [Run the production checks on a Mac](README.md#run-the-production-server-on-a-mac).

| Step | Scope | Acceptance check | Astra |
| --- | --- | --- | --- |
| M26a | Add a production entry point, a start command and a tested Node runtime. Serve only the client build, attach the existing room server once and expose a health check. | A clean build starts on the configured port without Vite running. The health check, page, artwork and Socket.IO handshake work. Server source, developer rooms and test fixtures are unavailable. | Medium |
| M26b | Exercise the production process in the browser test suite. Keep existing development tests. | Three and six clients start games. Check private hands, a discard, a declaration, an inspection, a reconnect and host cancellation. A missing asset returns 404. | High |

## Cloud hosting, invitations and recovery

[Render setup and acceptance checks](docs/M27-render.md) are ready on `feature/hosted-server`. M27 is live on Render. Cross-network play and cold-start verification remain open. M28 is implemented on the feature branch. Verify the iPhone share sheet after deploying it. M29 adds a standalone Home Screen launch. Verify installation and returning to play on a physical iPhone. M30a is complete on the feature branch. [Check snapshot restoration](README.md#test-room-snapshots-m30a). M30b is next.

| ID | Scope | Acceptance check | Astra |
| --- | --- | --- | --- |
| M27 | Deploy one instance at a stable HTTPS address. Render is the initial candidate. Use controlled deployments during testing. | Join from Wi-Fi and cellular. Check a cold start, WebSocket upgrade, polling fallback and reconnect. Document that a restart still ends games. | Medium |
| M28 | Add room links and a native share action with a copy-link fallback. Keep manual word codes. | A fresh link opens the correct join form. An expired room fails clearly. No seat credentials appear in the URL. | Medium |
| M29 | Add a home-screen launch option. | Launch on iPhone, open a table and invite friends. Verify return behavior in Safari and standalone mode. | Medium |
| M30a | Define versioned room snapshots and test restoration before connecting durable storage. | Restore hands, pile order, assignments, hidden goods, pending inspections, balances and each player's round review. Continue the same seeded game to identical scores. | High |
| M30b | Save accepted actions atomically with seat reservations and restore on startup. | Stop the process during a bribe, fine and redraw. Reconnect as the original host and guests. No duplicate transfers, lost confirmed actions, stuck phases or revived canceled rooms. | High |
| M30c | Test deployment recovery and abandoned-room cleanup. | A compatible release resumes an active game. Old clients get a clear refresh path. Expired seats cannot reclaim a reused room code. | High |

A stable URL and a recoverable game are separate deliverables. Keep one authoritative game process until coordination between instances is designed and tested. If real games start before M30, prioritize recovery over M28–M29.

## Nice to have

- **Local Play / Online Play.** Add a main-menu selector before changing bribes for remote play. Local Play keeps the phone handoff and spoken negotiation even when the server runs in the cloud. Design remote negotiation, agreement and settlement separately.
- **Short custom domain.** Revisit once the permanent hosting address and invite flow work.
- **Release-based deployment.** Publish tested versions independently of routine pushes to main. Verify rollback with saved games first.
