# Arcade entrance and floor: design record

The cabinet opens the games room, the trophy opens standings and the robot answers FAQs. Guests can inspect all four games. Choosing one replaces the entire floor with its playfield; a wallet dialog appears only when needed to play.

## What the references actually show

The four supplied images play different roles. The blue-and-gold card table puts the active card in the centre and the hand at the player's edge. The scratch cabinet puts one lit object inside a darker environment and keeps wager controls alongside it. The small crop shows a bridge and a floating island; the wider collage explains the terrain, characters and distinctly coloured inventory. None of the screenshots have been republished as our game art.

The entrance keeps the reference cabinet’s gold crown and jade foot. Four illustrated tiles identify the games inside. A render from the same camera keeps the controls in place without WebGL. The Whot reference informed the near hand and curved rail, not the final colour: this room has green patterned cloth, a walnut apron, brass inlay and burgundy card backs. No opponent’s face is drawn into a back.

## Web3 arena research

Reviewed the public pages and first-party technical material. No claims here about signed-in gameplay, user retention or transaction speeds.

| Surface checked | What was observable | Product decision |
| --- | --- | --- |
| [Ronin Games](https://www.roninchain.com/games) → [Aquarium Quest](https://www.roninchain.com/games/aquarium-quest) | The directory names the games before asking for a wallet. A title leads to a distinct page with genre, browser support, game systems and a Play Now action. | Keep entrance, directory and play as different destinations. Let a player inspect the floor first. Don't make them connect for navigation. |
| [Cartridge Arcade editions](https://docs.cartridge.gg/arcade/setup) and [Controller sessions](https://docs.cartridge.gg/controller/sessions) | An edition can show indexed transactions. Session policies limit which actions don't need another approval. Its achievement feed depends on emitted events. | A receipt should link to something that actually happened. Count wallet prompts over a whole round, not just the first click. Don't copy a Starknet session policy into an Ethereum game or imply that connecting grants permission to spend. |
| [Immutable Play: Gods Unchained](https://play.immutable.com/games/gods-unchained/) | Genre, gameplay artwork and a Play Now action are distinct from quests, followers and social links. | Carry each game's artwork into its playable board. Drop follower counts and quests from the critical path. Fourteen shots at sea shouldn't feel like fourteen card plays on a renamed screen. |
| [GAMEE's Arc8 documentation](https://wiki.gamee.com/whitepaper/arc8-app) | Its published design introduces wallet concepts after familiar mobile game actions; the same page announces the app closure. | Use as a historical onboarding reference, not evidence of a currently playable arcade. Our flow explains wallet permissions where someone actually needs them. |

## Mechanisms checked before implementation

- **Connect:** [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963) defines discovery events; [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193) defines requests, rejection and account/network changes. Announce/discover passively. Call `eth_requestAccounts` only for the wallet someone chooses; don't ask for a signature. Treat extension names as text, not trusted markup.
- **Scene:** [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) and the [glTF specification](https://github.com/KhronosGroup/glTF/tree/main/specification/2.0) describe meshes, shared geometry and textures. Load the licensed models locally, light and pick them as geometry, and render small fallback images from the *same cameras*. A failed GPU must not block navigation.
- **Motion:** the attendant waves even when the pointer is still. Idle rendering stops offscreen, on a hidden tab or with reduced motion. The same preference skips the zoom and deal flights. Chimes respect the speaker beside Connect wallet.
- **Confidentiality:** [Zama randomness](https://docs.zama.org/protocol/solidity-guides/smart-contract/operations/random), [ACL](https://docs.zama.org/protocol/solidity-guides/smart-contract/acl) and [public decryption](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle). A map animation never decides a move or generates a proof. Show a round result only after the contract has accepted the reveal that belongs to it.

## One game at a time

All four games are approved for the collection. Before opening a cabinet for play, freeze its rule sheet, including exceptional turns, win/loss conditions and who can see which field. Test one entire round on Sepolia before moving on.

| Candidate | Board and physical response | Confidential contract boundary |
| --- | --- | --- |
| Mines | A forest dig site. A tile lifts; confirmed safe ground exposes a stone seam. Cash out beside the grid, never in a new form. | Set five distinct hazards before the first pick. A reveal can disclose the chosen cell, not neighbouring cells. Verify every payout depth independently. |
| Three Cups | A close-up pearl cabinet. Shuffle as theatre, seat the cups, then raise only the confirmed result. A pointer hover is not a hint. | Store the encrypted cup first; lock one pick; verify the signed handle. A uniform 16-bit draw has one void value. The existing contract is not a claim of deployment. |
| Battleship | A chart table. A coordinate has a raised targeting marker; a confirmed shot leaves a hit or miss peg. Count down real shots. | Place a non-overlapping fleet once. Release a single hit bit per shot. Agree on ship lengths and how repeats work before calculating the odds. |
| Whot | A green card table with room for four. Deal to each seat; the near hand faces its owner. | An encrypted shoe and dealer, owner-only face reads and a checked public discard. Our [house rules](whot.md) specify penalties, wilds and market exhaustion; [Pagat](https://www.pagat.com/com/whot.html) describes other Nigerian variants. |

For each released game: refuse a move without the player's connected wallet; retry a slow reveal without generating a new round; test an unrelated observer; reload between choice and settlement; link real opening and result receipts. Free practice means zero chips, not an unlabelled local simulation. Don't open wagers until the asset and treasury checks in [the plan](../projectplan.md) pass.

## Tools and authors

The copy and layout review uses the team's [creator-skills revision](https://github.com/neromtoobad/creator-skills/tree/59821d91934c12e5f7bb2b2a58536178572145d2/skills): `ui-inspiration`, `ui-ux-layout-advisor`, `anti-ai-slop-writing` and `unslop`. The last skill credits Damir Sokolovsky. Nothing from the skill repository is bundled into the app. See [art and type credits](assets.md) for the shipped assets.
