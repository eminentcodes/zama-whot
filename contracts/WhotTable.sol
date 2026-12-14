pragma solidity 0.8.28;

import {FHE, ebool, euint8, euint16, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {WhotShoe} from "./WhotShoe.sol";
import {WhotChip} from "./WhotChip.sol";

contract WhotTable is ZamaEthereumConfig {
    using WhotShoe for WhotShoe.Bag;
    enum Phase { Missing, Seating, Dealing, Playing, Revealing, Finished, Void }
    enum Move { Opening, Human, Dealer }
    uint8 public constant WILD = 96;
    uint16 private constant MARKET = 65535;
    uint16 private constant VOID = 65534;

    struct Board {
        Phase phase;
        bool solo;
        bool paid;
        uint8 seats;
        uint8 joined;
        uint8 dealt;
        uint8 turn;
        uint8 top;
        uint8 suit;
        uint8 winner;
        uint8 debt;
        uint64 movedAt;
        address[4] players;
    }
    struct Pending { Move kind; uint8 slot; uint8 face; uint8 call; euint16 result; }
    struct Room { Board board; WhotShoe.Bag shoe; euint8[][4] hands; Pending pending; uint8 toScan; euint16 candidate; euint64 pot; euint64[4] stakes; }
    mapping(uint256 => Room) private rooms;
    uint256 public roomCount;
    WhotChip public immutable chip;
    event RoomOpened(uint256 indexed roomId, address indexed host);
    event MoveChecked(uint256 indexed roomId, uint8 turn, uint8 discard);
    error NotAvailable();
    error NotYourTurn();
    error BadCard();

    constructor(address chipAddress) {
        if (block.chainid != 11155111) revert NotAvailable();
        chip = WhotChip(chipAddress);
    }

    function open(bool solo, uint8 seats) external returns (uint256 id) {
        id = _open(solo, seats);
    }

    function openPaid(bool solo, uint8 seats, externalEuint64 bet, bytes calldata proof) external returns (uint256 id) {
        if (solo) revert NotAvailable();
        id = _open(solo, seats);
        Room storage room = rooms[id];
        room.board.paid = true;
        euint64 stake = FHE.allowThis(_stake(bet, proof));
        room.stakes[0] = stake;
        room.pot = stake;
    }

    function _open(bool solo, uint8 seats) private returns (uint256 id) {
        if ((seats != 2 && seats != 4) || (solo && seats != 2)) revert NotAvailable();
        id = ++roomCount;
        Room storage room = rooms[id]; Board storage board = room.board;
        board.phase = solo ? Phase.Dealing : Phase.Seating;
        board.solo = solo; board.seats = seats; board.joined = solo ? 2 : 1; board.winner = 255;
        board.players[0] = msg.sender; room.shoe.fill(); emit RoomOpened(id, msg.sender);
        board.movedAt = uint64(block.timestamp);
    }

    function join(uint256 id) external {
        _join(id, false);
    }

    function joinPaid(uint256 id, externalEuint64 bet, bytes calldata proof) external {
        Room storage room = rooms[id];
        uint8 seat = room.board.joined;
        _join(id, true);
        euint64 stake = FHE.allowThis(_stake(bet, proof));
        room.stakes[seat] = stake;
        room.pot = FHE.allowThis(FHE.add(room.pot, stake));
    }

    function _join(uint256 id, bool paidCall) private {
        Board storage board = rooms[id].board;
        if (board.phase != Phase.Seating || board.paid != paidCall) revert NotAvailable();
        for (uint8 index; index < board.joined; ++index) if (board.players[index] == msg.sender) revert NotAvailable();
        board.players[board.joined++] = msg.sender;
        if (board.joined == board.seats) board.phase = Phase.Dealing;
        board.movedAt = uint64(block.timestamp);
    }

    function table(uint256 id) external view returns (Board memory board, uint8 stock, uint8[4] memory counts, bytes32 reveal) {
        Room storage room = rooms[id]; board = room.board; stock = room.shoe.left;
        for (uint8 seat; seat < board.seats; ++seat) counts[seat] = uint8(room.hands[seat].length);
        if (board.phase == Phase.Revealing) reveal = FHE.toBytes32(room.pending.result);
    }

    function myHand(uint256 id) external view returns (euint8[] memory) {
        Room storage room = rooms[id];
        for (uint8 seat; seat < room.board.joined; ++seat) if (room.board.players[seat] == msg.sender && msg.sender != address(0)) return room.hands[seat];
        revert NotYourTurn();
    }

    function serve(Room storage room, uint8 seat) private {
        euint8 card = room.shoe.take(); FHE.allowThis(card);
        address owner = room.board.players[seat];
        if (owner != address(0)) FHE.allow(card, owner);
        room.hands[seat].push(card);
    }

    function queue(Room storage room, Move kind, euint16 candidate) private {
        euint16 result = FHE.select(room.shoe.fair, candidate, FHE.asEuint16(VOID));
        FHE.allowThis(result); FHE.makePubliclyDecryptable(result);
        room.pending.kind = kind; room.pending.result = result; room.board.phase = Phase.Revealing;
        room.board.movedAt = uint64(block.timestamp);
    }

    function deal(uint256 id, uint8 packet) external {
        Room storage room = rooms[id]; Board storage board = room.board;
        if (board.phase != Phase.Dealing || packet == 0 || packet > 6) revert NotAvailable();
        for (uint8 count; count < packet; ++count) {
            if (board.dealt == board.seats * 5) { queue(room, Move.Opening, FHE.asEuint16(room.shoe.take())); break; }
            serve(room, board.dealt % board.seats); ++board.dealt;
        }
        board.movedAt = uint64(block.timestamp);
    }

    function requirePlayer(Board storage board) private view {
        if (board.phase != Phase.Playing || board.players[board.turn] != msg.sender) revert NotYourTurn();
    }

    function play(uint256 id, uint8 slot, uint8 face, uint8 call) external {
        Room storage room = rooms[id]; Board storage board = room.board; requirePlayer(board);
        if (board.debt != 0 || slot >= room.hands[board.turn].length || call > 4) revert BadCard();
        if (face != WILD && face / 16 != board.suit && (board.top == WILD || face % 16 != board.top % 16)) revert BadCard();
        room.pending.slot = slot; room.pending.face = face; room.pending.call = call;
        queue(room, Move.Human, FHE.asEuint16(FHE.eq(room.hands[board.turn][slot], face)));
    }

    function market(Room storage room) private {
        Board storage board = room.board;
        if (room.shoe.left == 0) { voidRoom(room); return; }
        serve(room, board.turn);
        if (board.debt > 0) --board.debt;
        if (board.debt == 0) board.turn = (board.turn + 1) % board.seats;
        board.movedAt = uint64(block.timestamp);
    }

    function voidRoom(Room storage room) private {
        room.board.phase = Phase.Void; room.board.movedAt = uint64(block.timestamp); refund(room);
    }

    function draw(uint256 id) external { Room storage room = rooms[id]; requirePlayer(room.board); market(room); }

    function dealer(uint256 id) external {
        Room storage room = rooms[id]; Board storage board = room.board;
        if (!board.solo || board.turn != 1 || board.phase != Phase.Playing) revert NotAvailable();
        if (board.debt != 0) { market(room); return; }
        euint8[] storage hand = room.hands[1];
        uint8 cursor = room.toScan == 0 ? uint8(hand.length) : room.toScan;
        euint16 choice = room.toScan == 0 ? FHE.asEuint16(MARKET) : room.candidate;
        for (uint8 steps; steps < 5 && cursor > 0; ++steps) {
            uint8 slot = --cursor; euint8 card = hand[slot];
            ebool fits = FHE.or(FHE.eq(card, WILD), FHE.eq(FHE.shr(card, uint8(4)), board.suit));
            if (board.top != WILD) fits = FHE.or(fits, FHE.eq(FHE.and(card, uint8(15)), uint8(board.top % 16)));
            choice = FHE.select(fits, FHE.or(FHE.asEuint16(card), uint16(slot) << 8), choice);
        }
        room.toScan = cursor;
        if (cursor != 0) room.candidate = FHE.allowThis(choice);
        else queue(room, Move.Dealer, choice);
    }

    function discard(Room storage room, uint8 slot, uint8 face, uint8 call) private {
        Board storage board = room.board;
        euint8[] storage hand = room.hands[board.turn]; hand[slot] = hand[hand.length - 1]; hand.pop();
        board.top = face; board.suit = face == WILD ? call : face / 16;
        board.movedAt = uint64(block.timestamp);
        if (hand.length == 0) { board.phase = Phase.Finished; board.winner = board.turn; pay(room); return; }
        uint8 rank = face == WILD ? 0 : face % 16;
        if (rank == 1) return;
        if (rank == 2) board.debt = 2;
        else if (rank == 5) board.debt = 3;
        else if (rank == 8) { board.turn = (board.turn + 2) % board.seats; return; }
        else if (rank == 14) { if (room.shoe.left == 0) voidRoom(room); else serve(room, (board.turn + 1) % board.seats); return; }
        board.turn = (board.turn + 1) % board.seats;
    }

    function _stake(externalEuint64 bet, bytes calldata proof) private returns (euint64) {
        euint64 amount = FHE.fromExternal(bet, proof);
        return chip.confidentialTransferFrom(msg.sender, address(this), amount);
    }

    function pay(Room storage room) private {
        Board storage board = room.board;
        if (!board.paid || board.winner == 255) return;
        address winner = board.players[board.winner];
        if (winner == address(0)) winner = board.players[0];
        if (winner == address(0)) return;
        chip.confidentialTransfer(winner, room.pot);
    }

    function refund(Room storage room) private {
        Board storage board = room.board;
        if (!board.paid) return;
        for (uint8 seat; seat < board.joined; ++seat) {
            address player = board.players[seat];
            if (player != address(0)) chip.confidentialTransfer(player, room.stakes[seat]);
        }
    }

    function settle(uint256 id, bytes calldata clear, bytes calldata proof) external {
        Room storage room = rooms[id]; Board storage board = room.board;
        if (board.phase != Phase.Revealing) revert NotAvailable();
        Pending memory pending = room.pending;
        bytes32[] memory handles = new bytes32[](1); handles[0] = FHE.toBytes32(pending.result);
        FHE.checkSignatures(handles, clear, proof);
        uint16 result = abi.decode(clear, (uint16)); delete room.pending; board.phase = Phase.Playing;
        if (result == VOID) { board.phase = Phase.Void; refund(room); }
        else if (pending.kind == Move.Opening) { board.top = uint8(result); board.suit = result == WILD ? 0 : uint8(result / 16); }
        else if (pending.kind == Move.Human) { if (result == 1) discard(room, pending.slot, pending.face, pending.call); }
        else if (result == MARKET) market(room);
        else discard(room, uint8(result >> 8), uint8(result), 0);
        board.movedAt = uint64(block.timestamp);
        emit MoveChecked(id, board.turn, board.top);
    }
}
