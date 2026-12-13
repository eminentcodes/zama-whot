# Game Arena

Tap the cabinet at `/`. On the first entrance each UTC day it spins, stamps a house note and carries you into the games room. The note stays readable there. The robot answers questions; the trophy opens the scoreboard. Sound lives beside the wallet. Walking in never asks for a signature.

The four cabinets are **Mines, Three Cups, Battleship and Whot**. Each opens a full-screen playfield. Mines has an odds notebook; Battleship has a coordinate chart. Whot has a green-felt 3D table, a dealer and shareable tables for two or four. The face-up cards before a game are a labelled pack guide, not a hand. Whot and Three Cups have Solidity contracts and wallet clients, but this checkout has no recorded deployment for either. Wagers and the faucet are off. The product name is not final.

See the [Whot rules, deployment and release checks](docs/whot.md), [arena design record](docs/arena-study.md), [art credits](docs/assets.md) and [product plan](projectplan.md).

## Run it locally

Use Node 22.12 or newer. The frontend runs on Next.js App Router with React and Tailwind CSS v4. From the project directory:

```sh
npm ci
npm run dev -- --port 3001
```

Open [the entrance](http://127.0.0.1:3001/) or [the arena](http://127.0.0.1:3001/arena). Neither requires a wallet. `/fairness` explains which parts of a round are public. To run a production preview instead, use `npm run build`, then `npm start -- --hostname 127.0.0.1 --port 3001` after stopping the dev server.

`npm test` checks the contract build, draw distribution, release gates and local art. After `npm run build`, run `npm run review:arena` for route, font, layout, keyboard, reduced-motion, data-saver and accessibility checks. `node scripts/review-wallet.mjs` exercises the wallet panel using an isolated browser provider; it sends no transactions. Both scripts start a local Next production server on a free port and need Edge on Windows or Chrome elsewhere. These checks do **not** certify a real-wallet transaction or a live FHE round.

## Open the Sepolia table

1. Set `SEPOLIA_RPC_URL` and a [Zama relayer API key](https://docs.zama.org/protocol/sdk/guides/authentication) as `RELAYER_API_KEY` in your local `.env`. The public proof request runs on the server; neither value is sent to the browser.
2. For deployment only, put `SEPOLIA_RPC_URL` and `DEPLOYER_PRIVATE_KEY` in `.env.deploy`, or set them in the deploy shell. Use a dedicated wallet with Sepolia ETH. Keep that file off the host and out of git. Run `npm run compile:contracts`, then deliberately run `npm run deploy:sepolia`. This spends testnet gas. It refuses mainnet and won't overwrite a recorded deployment.
3. The script records the confirmed address, deployment receipt, start block and runtime hash in `deployments/sepolia.json`. Keep the manifest with the release. Verify `contracts/ThreeCups.sol:ThreeCups` on the explorer using `artifacts/standard-input.json` and the exact compiler printed by the build. The server also checks the runtime bytecode and creation receipt before accepting a round. Restart it after configuring or deploying.
4. Open Three Cups with a Sepolia wallet. Lock a cup, reload the round link and open Judge X-Ray. Compare the handle with the opening receipt. A zero result means void, not cup zero. The address, pick and final cup are public; the cup stays secret only until the pick locks.
5. For the end-to-end release check, set `PLAYER_PRIVATE_KEY` for a separate funded test wallet in `.env.player` and run `npm run check:sepolia`. This sends real practice transactions. It checks the access change, rejects an invalid or foreign pick on an open round, checks one-time settlement and prints the three actual explorer links. If interrupted, run it again to finish the same unfinished round. Also finish a round manually from the hosted site before calling the game live.

Use a Next.js Node host behind HTTPS. Build with the release manifest present and set the runtime environment from step 1. Keep the RPC URL and relayer key server-only; neither belongs in a `NEXT_PUBLIC_` variable. Set a rate limit on `/api/rounds/` at your hosting provider. A static-only host cannot serve the signed reveal route. Don't publish a placeholder address or sample receipt to make the lobby look open.

## Read the code

| File | What to check |
| --- | --- |
| `contracts/ThreeCups.sol` | One encrypted draw per round, who may lock the pick, when the ACL becomes public and which handle must match the proof. No owner or redraw function. |
| `lib/table.mjs` | Sepolia deployment checks, onchain receipts and the signerless Zama SDK call for public decryption. The service accepts a round ID, never an arbitrary handle. |
| `app/arena/page.jsx` | Public game directory. Choosing a title for the lineup doesn't open it for play. |
| `components/portal.jsx` | The entrance, daily note and poster fallback. `lib/scene/house-model.js` builds the moving cabinet; art never decides a move. |
| `lib/scoreboard.mjs` | Ranks wins in the last 32 Three Cups rounds opened at one finalized block. A void, loss or unfinished round earns no win. A missing deployment is not an empty ledger. |
| `lib/cups-client.js` and `components/use-cups-round.js` | Wallet checks, pending transaction recovery and confirmed round reads. No private game state in local storage. |
| `scripts/check-sepolia.mjs` | The real-network acceptance check. It doesn't use a cleartext transport or a mock coprocessor. |

Each of cups 1, 2 and 3 has 21,845 possible encrypted draws. The final 16-bit value has no cup; making that one draw void gives every cup exactly the same chance. A profitable payout table is a separate question. No wagers are enabled in this build.

## Publish a house note

Eight numbered tips belong to the house. Without a finalized Zama publication, the cabinet uses the editorial calendar and shows no draw receipt. Local storage limits the entrance effect to once per browser per UTC day; it is not an identity check or a token entitlement.

To publish on Sepolia deliberately, compile and run `npm run deploy:sepolia -- --house-notes`, then `npm run publish:note -- --tomorrow` using the local deployment and relayer credentials. Both commands spend testnet gas. The publisher can resume a pending draw. `HouseNotes` locks one `FHE.randEuint8(8)` handle per day and checks the signed index. The read endpoint verifies the deployment and reads the finalized publication, not a browser-generated number. Keep the order of the eight notes fixed for this contract.
