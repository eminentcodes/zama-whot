# Whot on Solana

A two-seat Whot table. The money sits on Solana, the game runs on a MagicBlock
ephemeral rollup, and the shuffle comes from the VRF oracle.

## What runs where

| Piece | Chain | Why |
|---|---|---|
| `Table` PDA | Solana, then delegated | stakes, turn, top card, winner |
| `Hand` PDAs | delegated to the TEE validator | a player can read only their own cards |
| `Shoe` PDA | delegated to the TEE validator | no client can read the undealt order |
| chip vault | Solana | SPL token escrow, paid on settle |
| every `play_card` / `draw_card` | rollup | no fee, one block of latency |

## Instructions

Base layer: `create_table`, `join_table`, `delegate_table`, `delegate_hand`,
`delegate_shoe`, `settle_table`, `cancel_table`.

Rollup: `request_deal` (VRF), `vrf_deal` (callback), `play_card`, `draw_card`,
`commit_table`, `undelegate_table`, `init_permission` (TEE only).

## The shuffle

`request_deal` asks the oracle for 32 bytes. `vrf_deal` folds them into a
xorshift state and runs Fisher-Yates over the 55-card shoe, then deals six cards
each and turns the 13th face up. Same seed, same order, on any machine, which is
what makes the deal checkable after the fact.

## Hidden hands

Both hands and the shoe are delegated to `devnet-tee.magicblock.app`. On that
validator an account with no permission is public, so `init_permission` wraps
each hand in an `EphemeralPermission` with exactly one member: the wallet that
owns the seat. The program still reads the cards to validate a play; a client
that is not the owner gets nothing back.

## Settlement

When a hand empties, the program records the winner and wipes both hands before
anything leaves the rollup. `undelegate_table` commits the final state back to
Solana, then `settle_table` moves the pot from the vault to the winner's token
account. The table PDA signs that transfer, so no one has to hold a key to the
pot.

## Deploy

The GitHub workflow builds on every push and deploys on manual dispatch:

1. Add `SOLANA_PROGRAM_KEYPAIR` to the repository secrets. It is the JSON array
   for `target/deploy/whot-keypair.json`. The program id is
   `8oCqZHycYoGWkPnh42s8tpPYC5VXugpU18x6ZQbbmqmv`, so that keypair is the one.
2. Fund that address with devnet SOL.
3. Run the `solana` workflow with `deploy` checked.

Locally, with the usual Solana and Anchor toolchains:

```sh
anchor build
cargo test -p whot --lib
anchor deploy --provider.cluster devnet
```

## Still open

- `create_table` takes a mint; the chip mint itself is deployed separately and
  set as `NEXT_PUBLIC_CHIP_MINT`.
- Session keys are stored on the hand, so a wallet signs once and the session
  key signs every play. The client for that is next.
- `cancel_table` refunds the host only while the table is still open. A guest
  who sits and walks away needs a timeout instruction, which is not written yet.
