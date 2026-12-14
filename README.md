# Whot

A confidential Whot table on Ethereum Sepolia. Cards are dealt from a sealed on-chain shoe, the player's hand is readable only through a wallet permit, and chips are ERC-7984 balances. The product name is still open.

The app opens at `/`, walks through the arcade entrance, then lands on `/table`. The table setup is Solo or With friends. Friends tables support two or four seats and an optional cWHOT stake.

## Two ways to sit down

**On-chain Solo.** When `deployments/whot.json` and `deployments/whot-chip.json` exist and the server has `SEPOLIA_RPC_URL`, `/api/whot` reports the table as playable. Solo then opens a real `WhotTable` room on Sepolia, deals from the encrypted shoe and lets the on-chain dealer take its turn. This is the mode judges should see.

**Practice Solo.** If the contract is missing or the server cannot verify it, the setup screen says `Whot · Practice` and deals a local hand. The rules are the same as the contract, including the 1, 2, 5, 8, 14 and 20 cards, but nothing touches the chain and no chips move. Practice exists so the table is never a dead end in a checkout without a deployment. It is not offered when `/api/whot` reports `playable: true`, and a practice hand is dropped if the table becomes playable mid-session.

Friends tables and cWHOT are on-chain only.

## Wallets and chips

The header wallet button accepts an injected wallet such as MetaMask, or generates a guest key in the browser. A guest key is a real Sepolia account kept in local storage. It is for test chips only, and the dialog says so. After creating one, the app asks `/api/sponsor-guest` for `0.005` Sepolia ETH so the wallet can send its first transactions. The sponsor has a per-address cooldown and a daily cap.

`WhotChip` mints 1,000 test cWHOT once per wallet per UTC day. The chip balance and every transfer stay encrypted. Chips are not sold for test ETH. Test ETH is only gas. If a wallet empties its chips, the player can still play a practice hand, and the next claim opens at 00:00 UTC.

Before a friends table takes a stake, the chip contract approves the table as an operator for 30 days and the table pulls the encrypted stake with `confidentialTransferFrom`. The pot and payout are both encrypted. The winner receives the pot when the hand ends, and a voided table refunds the stakes.

## Rules on the table

Each seat gets five cards, then one card is turned up. A move matches the called shape or the top rank. A Whot 20 can call any shape. A 1 keeps the turn, a 2 adds two cards to the next seat, a 5 adds three, an 8 skips the next seat, a 14 gives the next seat one card and lets the player go again, and a 20 sets the called shape. An empty hand wins. If the market runs out before a hand finishes, the table voids and refunds any stakes.

The contract checks a played card against the sealed handle with `FHE.eq`. Only the single played card is made publicly decryptable, so the discard can be shown without exposing the rest of the hand. Seat counts, the discard, the called shape and the table phase are public. Unplayed cards and chip balances are not.

## Run it locally

Use Node 22.12 or newer.

```sh
npm ci
npm run dev -- --port 3002
```

Open `http://127.0.0.1:3002/table`. The arcade entrance is at `/`. Without a deployment the setup screen offers practice. The wallet dialog can create a guest key, but the sponsor and chip routes stay idle until the environment below is set.

Production build:

```sh
npm run build
npm start -- --hostname 127.0.0.1 --port 3002
```

`npm run build` also compiles the Solidity contracts into `artifacts/`. `npm test` runs the contract and rules checks, including the practice engine.

## Environment

Server-side values belong in `.env` or the host's environment, never in a `NEXT_PUBLIC_` variable except the optional RPC URL used by the browser guest wallet.

| Variable | Use |
| --- | --- |
| `SEPOLIA_RPC_URL` | Server reads, deployment checks and the gas sponsor. |
| `RELAYER_API_KEY` | Not needed on Sepolia. The testnet relayer is open; a key is only required on mainnet. |
| `SPONSOR_PRIVATE_KEY` | Funded Sepolia key that sends the guest gas drip. |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | Optional browser RPC for guest wallets. Defaults to a public Sepolia endpoint. |
| `SPONSOR_DAILY_CAP` | Optional cap in ETH for the sponsor, default `0.2`. |

`.env.example` lists the names without values.

## Deploy the table

1. Put `SEPOLIA_RPC_URL` and a funded `DEPLOYER_PRIVATE_KEY` in `.env.deploy`. Keep the file out of git.
2. Run `npm run deploy:sepolia`. The script deploys or reuses `WhotChip`, records `deployments/whot-chip.json`, then deploys `WhotTable` and records `deployments/whot.json` with the chip address and both runtime hashes.
3. Set the server environment from the table above and restart Next.
4. Check `/api/whot`. It should return `playable: true`, the table address and the chip ABI. If it returns a reason, the setup screen stays on practice and the reason is shown in the table settings.
5. Fund the sponsor key with a little Sepolia ETH. A guest wallet needs gas before it can claim chips.
6. Finish one hand from a fresh wallet, then repeat it after a page reload. Watch the faucet, the operator approval, the deal, the hand decryption, a play, the dealer turn and the final receipt.

Deployment manifests belong in the release. Without them the hosted app has no table to read.

## What to read first

| Path | Purpose |
| --- | --- |
| `contracts/WhotShoe.sol` | Encrypted 54-card shoe, unbiased draw and swap-remove. |
| `contracts/WhotChip.sol` | ERC-7984 test chips, daily faucet and operator window. |
| `contracts/WhotTable.sol` | Rooms, encrypted stakes, move checks, dealer, public reveal and settlement. |
| `lib/whot-table.mjs` | Server-side deployment checks and room reads. |
| `lib/whot-client.js` | Wallet-bound table calls, encrypted stakes and hand decryption. |
| `lib/guest-wallet.js` | Browser guest key and the EIP-1193 shim ethers and the Zama SDK use. |
| `lib/whot-practice.js` | Local rules used only when the on-chain table is unavailable. |
| `components/whot-room.jsx` | The full-screen table, setup, wallet state and controls. |
| `components/whot-cards.jsx` | Card faces, action badges and the fanned hand. |

## Current limit

This checkout has no recorded Sepolia deployment, so `/api/whot` currently reports practice. The on-chain Solo and friends paths are wired but need the deployment and relayer environment before they can be called verified. Do not describe the hosted table as live until `/api/whot` says `playable: true` and a fresh wallet finishes a hand.
