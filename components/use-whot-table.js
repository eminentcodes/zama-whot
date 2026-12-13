'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { handReader, openedRoom, signedTable, whotRead } from '../lib/whot-client';
import { checkMove, walletAtTable } from '../lib/evm-client';

function explain(error) {
  if (error.code === 4001 || error.code === 'ACTION_REJECTED') return 'You cancelled in your wallet. Nothing else was sent.';
  return error.shortMessage || error.message || 'The table couldn’t confirm that move.';
}

export function useWhotTable(id, wallet) {
  const router = useRouter();
  const [info, setInfo] = useState(null), [room, setRoom] = useState(null), [hand, setHand] = useState([]);
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [receipt, setReceipt] = useState(null);
  const lifetime = useRef(null), reader = useRef(null), lock = useRef(false), refresh = useRef(null), sent = useRef(null);
  const pendingKey = `whot:pending:${wallet.address?.toLowerCase()}`;
  useEffect(() => {
    const controller = new AbortController(), { signal } = controller;
    lifetime.current = signal; let timer;
    async function poll(force) {
      clearTimeout(timer);
      try {
        if (document.hidden || (lock.current && force !== true)) return;
        const table = await whotRead('', signal); if (signal.aborted) return; setInfo(table);
        if (!table.playable) return;
        let pending = sent.current;
        try { pending ??= JSON.parse(localStorage.getItem(pendingKey)); } catch {}
        if (wallet.address && wallet.chainId === table.chainId && /^0x[0-9a-f]{64}$/i.test(pending?.hash) && pending.address === table.address) {
          const { provider, contract } = await walletAtTable(table, wallet.session);
          const confirmed = await provider.getTransactionReceipt(pending.hash);
          if (signal.aborted) return;
          setReceipt(pending.hash);
          if (!confirmed) {
            const move = await checkMove(pending,{provider,address:wallet.address}); if (signal.aborted) return;
            if (!move.finished) { setBusy(true); setNotice('Waiting for the Sepolia receipt.'); return; }
            sent.current = null; try { localStorage.removeItem(pendingKey); } catch {} setBusy(false); setNotice(move.note); return;
          }
          sent.current = null;
          try { localStorage.removeItem(pendingKey); } catch {}
          setBusy(false);
          if (confirmed.status === 1 && pending.open) { router.replace(`/arena?game=whot&room=${openedRoom(contract, confirmed)}`); return; }
          setNotice(confirmed.status === 1 ? '' : 'That transaction didn’t go through.');
        }
        if (id) {
          const state = await whotRead(`/${id}`, signal);
          if (!signal.aborted) setRoom(previous => !previous || state.block >= previous.block ? state : previous);
        }
      } catch (error) { if (!signal.aborted) setNotice(explain(error)); }
      finally { if (!signal.aborted) { clearTimeout(timer); timer = setTimeout(poll, 6500); } }
    }
    refresh.current = poll; void poll(); document.addEventListener('visibilitychange', poll);
    return () => { controller.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', poll); reader.current?.terminate(); reader.current = null; };
  }, [id, wallet.address, wallet.chainId, wallet.selected, pendingKey, router]);

  async function act(kind, ...args) {
    if (!wallet.address || wallet.chainId !== 11155111) { wallet.openWallet(); return; }
    if (!info?.playable) { setNotice(info?.reason || 'Checking the Whot deployment.'); return; }
    if (lock.current || busy) return;
    lock.current = true; setBusy(true); setNotice('');
    const signal = lifetime.current;
    let submitted = false;
    try {
      let proof;
      if (kind === 'settle') { setNotice('Checking the public move with Zama.'); proof = await whotRead(`/${id}/proof`, signal, true); }
      const contract = await signedTable(info, wallet, signal);
      if (kind === 'play') {
        const handles = await contract.myHand(id); signal.throwIfAborted();
        if (handles[args[0]] !== hand[args[0]]?.handle) { setHand([]); throw new Error('Your hand has changed. Turn it up again before playing.'); }
      }
      if (kind === 'hand') {
        setNotice('Only your wallet can turn these cards over.');
        const block = await contract.runner.provider.getBlockNumber();
        const handles = Array.from(await contract.myHand(id, { blockTag: block }));
        if (!reader.current) { const sdk = await handReader(wallet.selected.provider); if (signal.aborted) { sdk.terminate(); return; } reader.current = sdk; }
        await reader.current.permits.grantPermit([info.address]); signal.throwIfAborted();
        const values = handles.length ? await reader.current.decryption.decryptValues(handles.map(encryptedValue => ({ encryptedValue, contractAddress: info.address })), { signal }) : {};
        if (!signal.aborted) { setHand(handles.map((handle, slot) => ({ slot, handle, face: Number(values[handle]) }))); setNotice(''); }
        return;
      }
      const methods = { open: () => contract.open(...args), join: () => contract.join(id), deal: () => contract.deal(id, args[0] ?? 1), play: () => contract.play(id, ...args), draw: () => contract.draw(id), dealer: () => contract.dealer(id), settle: () => contract.settle(id, proof.clear, proof.proof) };
      const transaction = await methods[kind](); submitted = true;
      const record = { hash: transaction.hash, nonce: transaction.nonce, submittedAt: Date.now(), address: info.address, open: kind === 'open' };
      sent.current = record;
      try { localStorage.setItem(pendingKey, JSON.stringify(record)); } catch {}
      if (!signal.aborted) { setReceipt(transaction.hash); setNotice('Waiting for the Sepolia receipt.'); }
      const result = await transaction.wait(1, 90000);
      if (signal.aborted) return;
      try { localStorage.removeItem(pendingKey); } catch {}
      sent.current = null; submitted = false; setNotice('');
      if (kind === 'open') router.replace(`/arena?game=whot&room=${openedRoom(contract, result)}`);
      else { if (kind === 'settle' || kind === 'draw') setHand([]); await refresh.current?.(true); }
    } catch (error) { if (!signal.aborted) setNotice(explain(error)); }
    finally { lock.current = false; if (!signal.aborted) setBusy(submitted); }
  }
  return { info, room, hand, busy, notice, receipt, act };
}
