import { canMatch, faceCodes, wildFace } from './whot-pack.js';

// The table rules live here for practice hands. Same openings, same debts,
// same suspension and market behaviour the contract enforces.

const now = () => Math.floor(Date.now() / 1000);
const nextSeat = (turn, seats) => (turn + 1) % seats;

function random() {
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return value[0] / 4294967296;
  }
  return Math.random();
}

export function shuffle(cards) {
  const deck = [...cards];
  for (let index = deck.length - 1; index > 0; --index) {
    const swap = Math.floor(random() * (index + 1));
    [deck[index], deck[swap]] = [deck[swap], deck[index]];
  }
  return deck;
}

function snapshot(state) {
  return {
    ...state,
    counts: state.hands.map(hand => hand.length),
    stock: state.deck.length,
  };
}

export function beginPractice({ name = 'You', seats = 2 } = {}) {
  const hands = Array.from({ length: seats }, () => []);
  return snapshot({
    id: `practice-${Date.now()}`,
    practice: true,
    phase: 'dealing',
    solo: true,
    paid: false,
    seats,
    joined: 2,
    dealt: 0,
    turn: 0,
    top: 0,
    suit: 0,
    winner: 255,
    debt: 0,
    movedAt: now(),
    players: [name, 'House dealer', ...Array(Math.max(0, seats - 2)).fill('Open seat')],
    hands,
    deck: shuffle(faceCodes),
  });
}

export function dealPacket(state, packet = 1) {
  if (state.phase !== 'dealing') return state;
  const hands = state.hands.map(hand => [...hand]);
  const deck = [...state.deck];
  let dealt = state.dealt;
  let top = state.top;
  let suit = state.suit;
  let phase = state.phase;

  for (let count = 0; count < packet; ++count) {
    if (dealt === state.seats * 5) {
      const opening = deck.pop();
      if (opening === undefined) { phase = 'void'; break; }
      top = opening;
      suit = opening === wildFace ? 0 : opening >> 4;
      phase = 'playing';
      break;
    }
    const card = deck.pop();
    if (card === undefined) { phase = 'void'; break; }
    hands[dealt % state.seats].push(card);
    dealt += 1;
  }

  return snapshot({ ...state, hands, deck, dealt, top, suit, phase, movedAt: now() });
}

function finish(state, winner) {
  return snapshot({ ...state, phase: 'finished', winner, debt: 0, movedAt: now() });
}

function voidTable(state) {
  return snapshot({ ...state, phase: 'void', debt: 0, movedAt: now() });
}

function settleTurn(state, rank, seat) {
  const turn = state.turn;
  if (rank === 1) return state;
  if (rank === 14) {
    if (!state.deck.length) return voidTable(state);
    const hands = state.hands.map(hand => [...hand]);
    hands[nextSeat(turn, state.seats)].push(state.deck[state.deck.length - 1]);
    return snapshot({ ...state, hands, deck: state.deck.slice(0, -1) });
  }
  if (rank === 8) return snapshot({ ...state, turn: (turn + 2) % state.seats });
  return snapshot({ ...state, turn: nextSeat(turn, state.seats) });
}

export function playCard(state, seat, slot, call = 0) {
  if (state.phase !== 'playing') throw new Error('The hand is not open yet.');
  if (state.turn !== seat) throw new Error('Wait for your turn.');
  if (state.debt) throw new Error(`Pick ${state.debt} from the market before playing.`);
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.hands[seat].length) throw new Error('That card is not in your hand.');

  const face = state.hands[seat][slot];
  if (!canMatch(face, state.top, state.suit)) throw new Error('That card does not match the shape or number on the table.');

  const hands = state.hands.map(hand => [...hand]);
  hands[seat].splice(slot, 1);
  const suit = face === wildFace ? Math.min(4, Math.max(0, Number(call) || 0)) : face >> 4;
  let next = snapshot({ ...state, hands, top: face, suit, movedAt: now() });
  if (!hands[seat].length) return finish(next, seat);

  const rank = face === wildFace ? 0 : face % 16;
  if (rank === 2) next = { ...next, debt: 2 };
  else if (rank === 5) next = { ...next, debt: 3 };
  return settleTurn(next, rank, seat);
}

export function drawCard(state, seat) {
  if (state.phase !== 'playing') throw new Error('The hand is not open yet.');
  if (state.turn !== seat) throw new Error('Wait for your turn.');
  if (!state.deck.length) return voidTable(state);

  const hands = state.hands.map(hand => [...hand]);
  hands[seat].push(state.deck[state.deck.length - 1]);
  const debt = Math.max(0, state.debt - 1);
  return snapshot({
    ...state,
    hands,
    deck: state.deck.slice(0, -1),
    debt,
    turn: debt ? state.turn : nextSeat(state.turn, state.seats),
    movedAt: now(),
  });
}

function bestCall(hand) {
  const counts = [0, 0, 0, 0, 0];
  for (const face of hand) if (face !== wildFace) counts[face >> 4] += 1;
  return counts.indexOf(Math.max(...counts));
}

export function dealerTurn(state) {
  if (state.phase !== 'playing' || state.turn !== 1 || !state.solo) return state;
  if (state.debt) return drawCard(state, 1);
  const slot = state.hands[1].findIndex(face => canMatch(face, state.top, state.suit));
  if (slot < 0) return drawCard(state, 1);
  return playCard(state, 1, slot, bestCall(state.hands[1]));
}

export function practiceHand(state) {
  if (!state) return [];
  return state.hands[0].map((face, slot) => ({ slot, face }));
}
