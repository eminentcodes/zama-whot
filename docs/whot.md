# At the Whot table

Open `/arena?game=whot`. You sit at the near edge. The dealer sits opposite; a four-seat table adds a seat on each side. Choose **Friends** to see that arrangement before opening a room. The unopened table shows printed faces and a back design so you can inspect the pack without inventing a deal. Cut the market pack to feel the riffle. In a live room, only confirmed changes in the deal count or discard move cards across the felt.

On a phone turned sideways, your hand stays on the felt while the controls sit to its right. Scroll that strip to read the rules without moving the cards. Each opponent shows up to five backs; the number on the nameplate is their full count. If you’re watching instead of playing, even the near seat stays face down.

## House rules

Five cards per seat, from the same 54-card pack. Match the active shape or the top card’s number, or play a Whot 20 and call a shape. A 1 keeps the turn. A 2 makes the next seat draw twice and lose its turn; penalties do not stack. Other ranks have no special action here. A player may draw instead of playing. Empty your hand to win, including with an action card. If the market cannot supply a required draw, it’s a tie. The opening discard doesn’t trigger a penalty; an opening 20 calls Circle. No wagers.

Friend tables seat two or four distinct wallets. The link contains a public room number, not a private invitation key: the first eligible wallets to join get the open seats. Once a room fills, new arrivals can watch but cannot take a turn. The house dealer picks the first legal card in its own hand and calls Circle on a wild.

## What Zama does

`WhotShoe` packs the deck into seven encrypted words. For each draw, a fresh `FHE.randEuint64()` selects a remaining slot. Encrypted selects, shifts and a swap with the last slot remove that card without exposing the index. The small rejection tail that cannot divide evenly into the stock size invalidates the shoe; its next public move check voids the game. This is a lazy shuffle without replacement, not 54 browser random numbers.

`WhotTable` grants each drawn handle to the contract and, for human seats, that seat’s wallet. A player signs a Zama permit in their browser to read their own faces. Plaintext hands never go into the server response or local storage. The dealer scans up to five encrypted cards per transaction and opens only its chosen move, not a list of legal cards. The contract checks a KMS signature against the pending handle before accepting a public discard. Public information includes seat addresses, hand sizes, the called shape and cards offered for play. A player can of course disclose their own cards.

## Sepolia release checklist

1. Set the RPC, relayer API key and local deployer credentials described in the README. Compile with `npm run compile:contracts`. **Only when ready to spend test ETH**, run `npm run deploy:sepolia -- --whot`, retain `deployments/whot.json` with the release and restart the app. The runtime checks the creation receipt and bytecode before it opens the table.
2. With a funded Sepolia wallet, open a dealer game. Deal individually or in packets of up to three; the buttons send transactions. Do not assume the larger packet fits until measured on the current network. Check the opening discard, then turn up your hand. On a slow reveal, retry the same move, not a fresh draw.
3. Open a friend table with a second wallet, then repeat with four. Reload the invitation mid-deal. Check that each wallet sees its own cards at the bottom and only backs at the other seats. In a separate wallet, verify that the relayer refuses an opponent’s handle even though the handle itself is public. Do not log the decrypted hands.
4. Finish a round, verify the last move’s receipt, try Hold On and Pick Two, and repeat after rejecting a signature and changing wallets. Record the real receipts, wallet prompts, elapsed deal time and gas costs before calling this live. Compiling and checking the layout offline do not test the coprocessor or KMS.
