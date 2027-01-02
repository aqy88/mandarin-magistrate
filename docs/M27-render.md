# Deploy Mandarin Magistrate on Render

Use one instance. Every room lives in the memory of the Node process that created it. A restart, redeploy or free-tier spin-down clears all rooms. A browser reconnect only works while that room still exists.

## First deployment

1. Sign in to the [Render Dashboard](https://dashboard.render.com/) with GitHub. Select **New → Blueprint**.
2. Connect `aqy88/mandarin-magistrate`. If GitHub prompts for repository access, grant access to this repository.
3. Name the Blueprint `mandarin-magistrate`. Select **feature/hosted-server** as the branch. Leave the path at `render.yaml`. If Render cannot find the file, check the branch.
4. Review the plan before clicking **Deploy Blueprint**. Expect one new **Free** Node web service in Virginia, with no database. Stop if the plan shows charges or changes to another service.
5. In the Blueprint's **Settings**, set **Auto Sync** to **No**. This controls configuration changes separately from the service's **Auto-Deploy**, which the Blueprint sets to **Off**.
6. Open the web service. Check that its branch is `feature/hosted-server`. Wait for **Live** and copy its assigned HTTPS address. Use that same address on every phone. The Mac can stay off.

The [Blueprint](../render.yaml) uses the repo's Node major version in `.nvmrc`, installs build dependencies, builds the browser client and starts one Node server. Render supplies the port. No game secrets or manual environment variables are required.

## Verify the deployment

- Open the service URL with `/health` appended. Expect `{"ok":true}`. Open the base URL to play.
- From the Mac checkout with dependencies installed, replace the example URL below. This creates a temporary lobby, checks a polling-to-WebSocket upgrade and a polling-only guest, reconnects that guest and cancels the lobby.

```sh
npm run test:hosted -- https://YOUR-SERVICE.onrender.com
```

- Host a three-seat room in Safari on an iPhone with Wi-Fi off. Join from two separate Mac browsers over Wi-Fi. Start the game and compare the small room codes at the bottom of all three screens.
- Close the host tab. Once another phone shows the host offline, open the same service in a new tab in the original browser profile. Choose **Join with a room code**, enter the code from a guest's footer and the original host name. Verify the same six cards and **Admin Menu**. A different browser, private session or cleared site storage lacks the saved seat token.
- Finish a round and end the game. Close all tabs for over 15 minutes, then reopen the site to check cold start. Allow about a minute for a [free service](https://render.com/docs/free) to wake up.

## Ship an update between games

Use **Manual Deploy → Deploy latest commit** on the service for code changes. For changes to `render.yaml`, review the [Blueprint](https://render.com/docs/infrastructure-as-code) changes and sync manually. Recheck health and run the hosted test after deploying. Never deploy during a game.
