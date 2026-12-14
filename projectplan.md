# Whot build plan

The product name is still open. The build is one card table: a confidential Whot room on Ethereum Sepolia. Poker is the planned second world behind the same wallet and the same cWHOT balance, but it is not in this release.

## The experience

1. `/` is the arcade entrance. The visitor meets the cabinet, the daily house note and the two side interactions, then walks through the portal.
2. `/table/loading` is a short hand-off, not a fake progress bar. It carries the entrance into the table.
3. `/table` is the full-screen table. The setup asks Solo or With friends. With friends asks two or four seats, then whether chips are on the table.
4. A wallet is required before an on-chain hand. The wallet panel offers an injected wallet or a guest key generated in the browser.
5. The header keeps only the logo, the wallet and the settings gear. The table itself carries the turn, the market, the discard, the dealer hand and the player hand.

Visual rules: one blue felt, white faces, red backs, yellow player cards, teal and rose name plates, no rounded table border, equal card sizes across the dealer, market, discard and hand. Card fans use a parabolic lift and a real z-order so the centre card sits in front. Motion is native CSS and the Web Animations API, with a reduced-motion path.

## Wallet and chip policy

| Case | Decision |
| --- | --- |
| Judge arrives without a wallet | The dialog can make a Sepolia guest key in one click. The key stays in that browser and is labelled as a test key. |
| Guest needs gas | `/api/sponsor-guest` sends `0.005` Sepolia ETH from a server key, with a per-address cooldown and a daily cap. |
| First chips | `WhotChip.faucet()` mints 1,000 cWHOT once per wallet per UTC day. The chips are encrypted ERC-7984 balances. |
| Chips run out | Practice stays free. The next on-chain claim opens at 00:00 UTC. |
| Can test ETH buy chips | No. Test ETH pays gas only. Selling chips for test ETH adds a fake economy and does not improve the demo. |
| Sponsor is dry | The table says so, keeps practice open and leaves the on-chain buttons in a clear error state. It never invents a balance. |

The guest key is a convenience for judges, not a custody product. It is never described as secure for real funds.

## On-chain vs practice

`/api/whot` is the switch.

- `playable: false` means the server cannot load both manifests, cannot reach the RPC, or cannot verify the runtime hashes. The setup screen says `Whot · Practice`, deals a local hand and hides on-chain chip actions that need a contract. Practice uses the same rule engine as `WhotTable`, but no chain state and no chips.
- `playable: true` means the table and chip contracts are verified. Solo calls `open(true, 2)` on Sepolia. The auto-deal effect requests packets until five cards each and the opening discard are in place. The player decrypts only their own hand. The dealer moves in a real transaction. Public reveal and settlement use the Zama relayer.

The practice branch is unreachable when `info.playable` is true. A hard reset also drops a practice hand if the deployment appears mid-session. Friends tables are never local.

## Rules and privacy

The shoe is 54 encrypted cards in `WhotShoe`. Five are dealt to each seat, then one is turned up. A legal move matches the called shape or the top rank, and a Whot 20 can call a shape.

| Card | Effect |
| --- | --- |
| 1 | Hold on. The same seat plays again. |
| 2 | The next seat picks two. |
| 5 | The next seat picks three. |
| 8 | The next seat is suspended. |
| 14 | The next seat draws one and the player plays again. |
| 20 | The player calls a shape. |

The move is checked homomorphically against the sealed handle. Only the played card is made publicly decryptable, which is why the discard can be face up while the rest of the hand stays sealed. Seat counts, the discard, the called shape and the phase are public. Unplayed cards and chip balances are not.

Market exhaustion voids the table and refunds any stakes. A finished hand pays the encrypted pot to the winner. The UI never shows a payout until the settlement receipt exists.

## Stack

- Next.js App Router, React 19 and Tailwind CSS v4.
- Solidity 0.8.28 with `@fhevm/solidity`, `ZamaEthereumConfig`, `@openzeppelin/confidential-contracts` and `@fhevm/hardhat-plugin` equivalents through the local compile script.
- ethers 6 and `@zama-fhe/sdk` for encrypted inputs, permits and decryption.
- GSAP and the Web Animations API for the portal and card motion. The felt is a Three.js scene with a flat CSS poster fallback.

## Status, December 13

- The table, setup, dealer fan, hand fan, market, discard, timer, turn cluster and result panel are built.
- `WhotShoe`, `WhotChip` and `WhotTable` compile cleanly with solc 0.8.28.
- The practice engine is tested for the deal, debts, suspension, wild call and dealer draw.
- The guest key and the gas sponsor route are wired. The sponsor returns a clear unavailable state until `SPONSOR_PRIVATE_KEY` and `SEPOLIA_RPC_URL` are set.
- A production build passes. The latest local screenshot run starts a practice hand and plays a legal card.
- No Sepolia deployment exists in this checkout. `/api/whot` returns the practice reason. The on-chain Solo and friends paths are therefore not yet verified end to end.

## Before submission

1. Deploy `WhotChip` and `WhotTable`. Commit both manifests. Set the server RPC, relayer and sponsor keys.
2. Fund the sponsor key and finish a full Solo hand from a fresh guest wallet: faucet, operator approval, deal, decrypt, play, dealer turn, settle.
3. Repeat with a second wallet on a two-seat friends table and a 25 cWHOT stake. Confirm the pot payout and a void refund.
4. Run the debrief on a phone, a short laptop and a wrong-network wallet. Check that the setup does not overflow and that the hand stays above the safe area.
5. Capture the receipts. Keep practice out of the pitch as anything other than the no-deployment fallback.
6. Record the three-minute pitch with a real voice and a real screen. The sponsor brief does not accept an AI voice.

## Definition of playable

An independent wallet opens `/table`, sees `Whot · Sepolia`, claims chips, starts Solo, plays a legal card, waits for the dealer, finishes or voids the hand and can point to the matching Sepolia receipt. Until that happens, the honest label is practice.
