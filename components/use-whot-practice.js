'use client';

import { useCallback, useRef, useState } from 'react';
import { beginPractice, dealerTurn, dealPacket, drawCard, playCard, practiceHand } from '../lib/whot-practice';

export function useWhotPractice(name) {
  const [room, setRoom] = useState(null);
  const [notice, setNotice] = useState('');
  const current = useRef(null);

  const commit = useCallback(next => {
    current.current = next;
    setRoom(next);
    setNotice('');
  }, []);

  const begin = useCallback(() => {
    commit(beginPractice({ name: name || 'You' }));
  }, [commit, name]);

  const reset = useCallback(() => {
    current.current = null;
    setRoom(null);
    setNotice('');
  }, []);

  const act = useCallback((kind, ...args) => {
    const state = current.current;
    if (!state) return false;
    try {
      if (kind === 'deal') { commit(dealPacket(state, args[0] ?? 1)); return true; }
      if (kind === 'play') { commit(playCard(state, 0, args[0], args[2])); return true; }
      if (kind === 'draw') { commit(drawCard(state, 0)); return true; }
      if (kind === 'dealer') { commit(dealerTurn(state)); return true; }
      if (kind === 'hand' || kind === 'settle') return true;
      return false;
    } catch (error) {
      setNotice(error.message || 'That move did not land.');
      return false;
    }
  }, [commit]);

  return {
    active: Boolean(room),
    room,
    hand: practiceHand(room),
    busy: false,
    notice,
    begin,
    reset,
    act,
  };
}
