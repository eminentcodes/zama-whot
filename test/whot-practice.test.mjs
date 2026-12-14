import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beginPractice, dealPacket, dealerTurn, drawCard, playCard } from '../lib/whot-practice.js';
import { canMatch, faceCodes, wildFace } from '../lib/whot-pack.js';

function packed(overrides = {}) {
  return {
    ...beginPractice({ name: '0x1111111111111111111111111111111111111111' }),
    phase: 'playing',
    deck: [...faceCodes].reverse(),
    hands: [[], []],
    top: 7,
    suit: 0,
    turn: 0,
    debt: 0,
    ...overrides,
  };
}

test('practice deals five each, then turns the opening card', () => {
  let state = beginPractice({ name: 'player' });
  assert.equal(state.deck.length, 54);
  state = dealPacket(state, 6);
  assert.equal(state.phase, 'dealing');
  assert.deepEqual(state.counts, [3, 3]);
  state = dealPacket(state, 6);
  assert.equal(state.phase, 'playing');
  assert.deepEqual(state.counts, [5, 5]);
  assert.equal(state.stock, 43);
  assert.ok(faceCodes.includes(state.top));
  assert.equal(state.hands.flat().length, 10);
});

test('a pick two leaves a debt that must be drawn before playing', () => {
  let state = packed({ hands: [[2, 23], [10, 26]], top: 7, suit: 0 });
  state = playCard(state, 0, 0, 0);
  assert.equal(state.top, 2);
  assert.equal(state.debt, 2);
  assert.equal(state.turn, 1);
  assert.throws(() => playCard({ ...state, turn: 1 }, 1, 0, 0), /Pick 2/);
  state = drawCard({ ...state, turn: 1 }, 1);
  assert.equal(state.debt, 1);
  assert.equal(state.turn, 1);
  state = drawCard(state, 1);
  assert.equal(state.debt, 0);
  assert.equal(state.turn, 0);
});

test('suspension skips the next seat in a four-seat hand', () => {
  let state = packed({ seats: 4, hands: [[8, 7], [], [], []], top: 7, suit: 0 });
  state = playCard(state, 0, 0, 0);
  assert.equal(state.turn, 2);
});

test('a wild card calls a shape and normal cards hand the turn over', () => {
  let state = packed({ hands: [[wildFace, 55, 7], [10, 26]], top: 7, suit: 0 });
  state = playCard(state, 0, 0, 3);
  assert.equal(state.top, wildFace);
  assert.equal(state.suit, 3);
  assert.equal(state.turn, 1);
  state = playCard({ ...state, turn: 0 }, 0, 0, 0);
  assert.equal(state.turn, 1);
});

test('the dealer draws when nothing in its hand fits', () => {
  const state = packed({ hands: [[7], [16]], top: 7, suit: 0, turn: 1, solo: true });
  const next = dealerTurn(state);
  assert.equal(next.counts[1], 2);
  assert.equal(next.turn, 0);
});

test('a full practice hand reaches a finished or void table', () => {
  let state = beginPractice({ name: 'player' });
  while (state.phase === 'dealing') state = dealPacket(state, 6);
  let moves = 0;
  while (state.phase === 'playing' && moves < 120) {
    const legal = state.hands[0].findIndex(face => canMatch(face, state.top, state.suit));
    state = state.turn === 1 ? dealerTurn(state) : legal >= 0 && !state.debt ? playCard(state, 0, legal, 0) : drawCard(state, 0);
    moves += 1;
  }
  assert.ok(['finished', 'void'].includes(state.phase));
  assert.ok(moves < 120);
});
