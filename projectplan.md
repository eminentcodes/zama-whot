# Confidential game arcade: build plan

The name is still open. A visitor touches the arcade portal and picks a cabinet on the other side. The trophy is a separate interaction. Ask for a wallet before the first move, never at the door.

## What we're entering

[Zama's Season 5 brief](https://www.zama.org/post/zama-developer-program-mainnet-season-5-confidential-gaming) asks for a working confidential game on **Ethereum Sepolia**, despite the word *Mainnet* in the program name. Judges look at gameplay and UX, what needs to stay secret, fairness, end-to-end functionality, the pitch and code quality. The 5,000 cUSDT is the prize pool, not our treasury. The sponsor doesn't require four games or a particular wagering token.

**Deadline:** December 14, 2026 at 23:59 AoE, or December 15 at 12:59 p.m. in Lagos. Aim to submit by 6 p.m. Lagos time on December 14. The [entry form](https://forms.zama.org/zama-developer-program-mainnet-season-5-confidential-gaming) calls for contract and frontend code, a working hosted site, documentation, a three-minute pitch by a real person and an introductory X thread or article. No AI-generated pitch video or voice.

**Approved lineup:** Mines, Three Cups, Battleship and Whot. All four have an illustrated cabinet in `config/lineup.json`. Build and release one confidential game at a time. A contract in the repo isn't a release; have someone outside the team finish a round from the hosted site before announcing a table as playable.

## What other Web3 arcades get right

These observations come from the operators' public pages and documentation, not signed-in playtests. The last column records our decisions, not features we've already built.

| Reference and pages studied | Mechanism and player experience | What we'll take or leave |
| --- | --- | --- |
| Ronin: [game directory](https://www.roninchain.com/games), [Aquarium Quest](https://www.roninchain.com/games/aquarium-quest) | The directory leads with game titles rather than wallet controls. Aquarium Quest has its own page, labels itself as a cozy browser game and explains the fishing and exploration loops. Exploration consumes daily energy. | Give each cabinet a recognizable object and a direct link. Keep the one-line rule; skip energy and daily-task gates. A new player shouldn't need to learn a second economy to pick a cup. |
| Cartridge: [Arcade setup](https://docs.cartridge.gg/arcade/setup), [Controller sessions](https://docs.cartridge.gg/controller/sessions), [achievements](https://docs.cartridge.gg/controller/achievements) | Arcade registers individual game editions. Players can approve a limited set of actions for a session instead of signing every turn. Achievements track actual play. | Give every cabinet a stable link and a way to resume. Count wallet prompts in a whole Mines round. Borrow the interaction idea, not Cartridge's Starknet infrastructure. Never bundle spending authority into a practice session. |
| Immutable Play: [Gods Unchained game page](https://play.immutable.com/games/gods-unchained/) | The game has a dedicated page with its platform, quests and rewards, trailer, gameplay and art gallery. It answers discovery questions separately from the game itself. | Borrow the permanent game page and game-specific artwork. Our destination is the board: one sentence of rules and a play action above it, not an obligatory trailer or a second marketing page. |
| GAMEE: [Arc8 onboarding](https://wiki.gamee.com/whitepaper/arc8-app), [gameplay FAQ](https://wiki.gamee.com/gameplay/gamee-arc8-faqs) | Arc8 introduced wallet concepts through familiar mobile games. GAMEE's FAQ says the app closed; this is a historical reference, not a live competitor test. | Let visitors see the game before discussing tokens. Unlike a competitive matchmaking arcade, every playable cabinet here must work for one person. |

## The screens

| Page | Sections, in the order a player needs them |
| --- | --- |
| Entrance `/` | Logo, speaker and wallet. The cabinet gives a useful house note on the browser’s first entry each UTC day, then opens the floor. Tap the robot for FAQs or the trophy for standings. No token reward or game selection at the door. |
| Arena `/arena` | Four illustrated windows in one jade-and-brass frame. Each opens a full-screen playfield under a shareable `?game=` URL. The header wallet is the profile; Season 2 sits behind one disclosure. |
| Game `/play/:game` | Back to lobby, mode, short rules, then the actual board. Keep the main action against the board rather than in a distant header. Put stake and gross payout together in wager mode. During a round, keep the board visible; after it ends, show the outcome, receipt and a deliberate replay action. Never start a new stake automatically. |
| Round `/round/:game/:id` | Reloadable receipt: network, contract, round number, opening transaction, locked move, reveal and settlement if applicable. Show the last confirmed state even while waiting for the next one. Return directly to an unfinished round from this link. |
| Bankroll `/bankroll` | Private available balance, unlock action, claim status, deposit and withdrawal. Explain what the wallet signature permits and when it expires. Disconnected, locked, empty, unfunded faucet and unreadable balance are different states; an RPC error is never a zero. |
| How fairness works `/fairness` | One worked path using a real completed round. Put the rules version beside the explorer link. Explain what observers can see, what only the player can read and what neither party can read before a move. Until a receipt exists, show instructions, not a sample transaction. |

**What it should feel like.** A tabletop arcade, not a trading terminal. Start with warm felt, matte numbered cups and one bright pearl. Give Mines chunky tile edges, Battleship a chart grid and Whot its familiar shape marks. These are art directions, not fixed branding. Keep labels and numbers quiet enough that the board wins attention. A cup lift should follow the confirmed reveal; never animate a fabricated shuffle as a clue to the actual pearl. Sound is optional and off initially. Reduced motion gets the same result without the lift.

On a phone, put the board before the stake controls; keep the next action within thumb reach without covering the last row. On desktop, put the optional judge inspector beside the board. On a phone it opens below it. Aim for 44 px tap targets, visible keyboard focus, numbered cups and hit/miss symbols that still read without color. Check at 360 px and with a keyboard. Watch a first-time player start, refresh mid-round and find their receipt without coaching. Count taps, signature prompts and actual wait time; don't publish a speed claim until we've measured it.

## Games and their release gates

| Game | Rules we owe the player | What must hold before launch |
| --- | --- | --- |
| Three Cups | One of three cups; one pick. A correct wager returns 2.8× the stake **including** the initial stake. | The contract fixes an encrypted draw before the pick. Three cups are equally likely on non-void rounds. A player can reopen the same round after a dropped connection; nobody can change the pick after locking it. |
| Mines | 25 tiles, exactly 5 distinct bombs. Stop after a safe pick to take the displayed payout, or risk the next tile. | Generate the board once without duplicate bombs. Do not disclose unpicked tiles or accept a tile twice. Publish the complete cash-out table and verify the return at each depth. |
| Battleship | Three hidden ships on a 6×6 board. Fourteen shots; sink the fleet for a proposed 2.2× gross return. | Freeze ship lengths, non-overlap and placement rules. A shot reveals only its hit/miss response until the round ends. Test the last missile, replayed targets and the cost of an entire game. |
| Whot | Five cards each. Play the dealer or invite two/four total seats. A 20 calls a shape, a 1 keeps the turn, a 2 forces two draws. The final legal card wins. | `WhotTable` and `WhotShoe` implement the deal, protected hand reads and dealer choice. See [rules and release checks](docs/whot.md). Measure full-round cost and verify opposing wallets on Sepolia before announcing play. |

Season 2 has three non-interactive previews: **Hidden Treasure Radar** (8×8, one chest, two traps, six digs and a temperature clue), **Cut the Wire** (six wires, one hidden losing wire and a cash-out choice), and **Confidential Blackjack** (dealer hole card and remaining deck stay private). No fabricated games behind those cards.

## Real Zama integration

Use [Zama's Hardhat template](https://github.com/zama-ai/fhevm-hardhat-template) as the compatibility reference. Pin the Solidity library, compiler and browser SDK together, generate the ABI from the compiled source, and record the deployment transaction, chain ID, start block and verified source. The frontend must check the chain and deployed bytecode; no local roll in place of a failed contract call.

1. **Open.** For Three Cups, draw an encrypted 16-bit word onchain using [Zama randomness](https://docs.zama.org/protocol/solidity-guides/smart-contract/operations/random). Store one handle for the round. Give only the contract permission to use it at this stage. In wager mode the same opening transaction must lock the actual stake and reserve the maximum payout before accepting a pick. No admin redraw.
2. **Pick.** Lock the player's choice once. Map values 0–65,534 to cups by remainder modulo three: 21,845 values per cup. Value 65,535 voids the round; return any stake in full. This avoids both modulo bias and an unbounded retry loop. Expose only the round-specific result needed for the agreed reveal policy after the pick. No browser or server randomness determines a round.
3. **Reveal.** Use Zama's [public decryption flow](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle) to verify the proof against the handle stored for that round. A second submission cannot settle twice. For a private hand or balance, use wallet-authorized user decryption instead; never mark those handles public. A relayer delay keeps the same pick pending, not lost.
4. **Inspect.** Judge X-Ray shows the real handle, who may decrypt it, and the opening/pick/reveal receipts. A handle is a reference to ciphertext, not the raw encrypted bytes and not proof of fairness by itself. The judge should check that the contract locked that handle before accepting the pick and verified the later proof. Addresses, timing, transaction senders, public moves and deliberately revealed results remain observable. Do not promise anonymity or protection from deductions based on public moves.

Free practice uses the same onchain rules with no chip movement. An unfunded guest gets one-click play only if a separately funded, method-limited gas sponsor and real guest signer work end to end. Otherwise say that Sepolia ETH and a wallet are needed. The Zama decryption relayer isn't a gas sponsor. Never silently switch to a local game.

## Bankroll, faucet and payout math

The [Sepolia registry](https://docs.zama.org/protocol/protocol-apps/addresses/testnet/sepolia) lists the publicly mintable test-underlying USDT wrapper as `cUSDTMock`, not `cUSDT`. That is a real deployment with a test asset; it is **not** the non-mock cUSDT requested for wagers. Don't relabel it, create a lookalike token or silently substitute it. Keep wagers and the 500-chip claim off unless an acceptable official asset and funding route are confirmed. A live zero-stake round still meets the sponsor's game requirement.

If funded, use a single vault and [ERC-7984](https://docs.openzeppelin.com/confidential-contracts/api/interfaces). Credit deposits from the encrypted amount actually transferred, not the amount requested. A time-limited operator permission or a direct transfer-and-callback funds the bankroll; a round spends from that balance without asking for another token approval. Compute stake bounds, reserves and payouts under encryption. Keep stake amounts out of calldata in cleartext, events, analytics and browser storage. Document what a public underlying-token wrap can reveal.

The 500-chip claim should transfer from a funded faucet, not mint arbitrary official tokens. Enforce a claim limit, say that a fixed public claim amount is inferable, and link its receipt. The proposed 1,000,000-chip house reserve is a **funding target**, not a starting balance to render. Block new liabilities if reserves won't cover them; preserve existing settlement and withdrawals. No real-money bets, mainnet LPs or 1% protocol fee in this release.

**A correction to the proposed odds:** Three Cups returns 2.8/3 of stakes on average on non-void rounds, a 6⅔% edge before rounding. In Mines the probability of surviving four picks is `(20/25) × (19/24) × (18/23) × (17/22)`. Paying 3× there returns **114.90%** in expectation. Don't ship that ladder as a sustainable house edge. Pick a target return, divide it by each depth's survival probability and round down in published units. Test rounding and maximum stake, including the final safe tile. Battleship and Whot depend on strategy; neither has a substantiated 3–6.6% edge. A house can also lose in the short term even when the math favors it.

## Build and handoff

| Lagos working date | Finish line |
| --- | --- |
| Dec 10 | Finish the Next.js and Tailwind portal, four-cabinet collection and wallet flow. Pin the contract tools and check the token registry separately. |
| Dec 11 | Connect the cabinet to Sepolia. Finish one round from the hosted site, save the real receipts, then repeat on a phone after a page reload. Try the same round from an unrelated account. |
| Dec 12 | Add funded private bankroll only if its asset gate clears. Start the second chosen game once the first passes a real round. Check any proposed payout against independently derived odds. |
| Dec 13 | Take on the third game only if the second passes. Freeze the playable list. Check keyboard, small screens, wrong network, rejected signature, slow decryption, duplicate actions and vault limits. |
| Dec 14 | No new games. Rehearse on fresh wallets; verify hosted links and explorer receipts. Have a teammate record their own screen and voice for the three-minute pitch. Publish the X introduction and submit early. |

Keep rules in contracts, wallet and proof calls in a small chain adapter, and presentation in the cabinet. Use names that describe game actions, such as `lockPick`, not a generic transaction manager for every button. For each game, document who can read what, the order of calls and one real receipt. In review, follow one round from the button to the emitted event. Check duplicate settlement, stake arithmetic, access permissions and recovery before polishing animation.

Use the team's [creator-skills revision](https://github.com/neromtoobad/creator-skills/tree/59821d91934c12e5f7bb2b2a58536178572145d2/skills): `ui-inspiration` for reference studies, `ui-ux-layout-advisor` for board hierarchy, `anti-ai-slop-writing` for player text and docs, and `code-review-skill` before a release. Say what happened: *Your pick is locked. The reveal isn't ready yet.* Don't tell someone they won until the contract says so. Read buttons, errors, README instructions and the pitch aloud before handoff.

**Definition of submitted:** An independent tester finishes a real Sepolia round, follows it from the hosted UI to verified contract code, and explains why the hidden piece couldn't change after their move. Record the measured flow, including waits. Anything still missing a receipt stays out of the playable shelf.

**Build status, December 10:** The Three Cups practice contract compiles, and the local lobby, board, fairness page and receipt inspector are implemented. Local checks cover the draw distribution, reproducible build and unavailable-network behavior. No Sepolia deployment or played round is recorded yet. [Deployment and acceptance instructions](README.md#open-the-sepolia-table) are the next step; wagers and the faucet remain off.
