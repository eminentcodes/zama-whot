'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createWalletSession, SEPOLIA } from '../lib/wallet-session';
import { useWhotChips } from './use-whot-chips';
import { Icon } from './ui';

const Wallet = createContext(null);
export const useWallet = () => useContext(Wallet);

const short = address => address ? address.slice(0, 6) + '\u2026' + address.slice(-4) : '';
const shapes = ['circle', 'triangle', 'cross', 'square', 'star'];
const glyphs = {
  circle: <circle cx="12" cy="12" r="7" />,
  triangle: <path d="M12 4.5 20 19H4Z" />,
  cross: <path d="M12 4v16M4 12h16" />,
  square: <rect x="5" y="5" width="14" height="14" rx="2.5" />,
  star: <path d="M12 3.2l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17.4l-5.6 2.9 1.2-6.2L3 9.8l6.3-.8z" />,
};
export function PlayerMark({ address = '0x0', size = 'size-14', radius = 'rounded-[30%]' }) {
  const seed = parseInt(address.slice(2, 6), 16) || 7;
  const shape = shapes[seed % 5];
  const tilt = (seed % 9) - 4;
  return <span className={`relative grid ${size} ${radius} shrink-0 place-items-center overflow-hidden`} style={{ background: 'radial-gradient(120% 120% at 28% 18%, #2b2cc0, #0e0e55 70%, #08082e)' }}>
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[56%] fill-none" strokeWidth="2.1" strokeLinejoin="round" style={{ stroke: '#ffe000', transform: `rotate(${tilt}deg)` }}>{glyphs[shape]}</svg>
    <span className={`pointer-events-none absolute inset-0 ${radius} ring-1 ring-white/20`} />
  </span>;
}

const rankOf = chips => {
  if (chips === null) return 'Unrevealed';
  if (chips === 0n) return 'Empty seat';
  if (chips < 1_000_000_000n) return 'Ante';
  if (chips < 5_000_000_000n) return 'Regular';
  if (chips < 25_000_000_000n) return 'Sharp';
  return 'Table captain';
};

function useSepoliaGas(wallet) {
  const [gas, setGas] = useState(null);
  useEffect(() => {
    if (!wallet.address || !wallet.selected) { setGas(null); return; }
    let live = true, timer;
    async function read() {
      try {
        const raw = await wallet.selected.provider.request({ method: 'eth_getBalance', params: [wallet.address, 'latest'] });
        if (live) setGas(BigInt(raw));
      } catch { if (live) setGas(null); }
      if (live) timer = setTimeout(read, 20_000);
    }
    void read();
    return () => { live = false; clearTimeout(timer); };
  }, [wallet.address, wallet.selected]);
  return gas;
}

export function WalletProvider({ children }) {
  const [session] = useState(createWalletSession);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.serverSnapshot);
  const dialog = useRef(null);
  const working = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const [status, setStatus] = useState('');
  const [step, setStep] = useState('choice');
  const [panel, setPanel] = useState(false);
  const { address, choices, selected, chainId } = snapshot;
  useEffect(() => session.discover(), [session]);
  const gas = useSepoliaGas({ address, selected });
  const chips = useWhotChips(null, { address, chainId, selected, session });
  const rank = rankOf(chips.balance);
  const shown = useRef(''), fresh = useRef('');
  useEffect(() => {
    if (!panel || !address || !chips.ready || chips.balance !== null) return;
    if (shown.current === address) return;
    shown.current = address;
    void chips.readBalance();
  }, [panel, address, chips.ready, chips.balance]);
  useEffect(() => {
    if (!fresh.current || !address || !chips.ready || chips.busy) return;
    if (fresh.current.toLowerCase() !== address.toLowerCase()) return;
    fresh.current = '';
    void chips.faucet();
  }, [address, chips.ready, chips.busy]);
  function openWallet() {
    if (!working.current) setStatus('');
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    if (address) { setPanel(true); return; }
    setStep('choice');
    if (!dialog.current.open) dialog.current.showModal();
  }
  function close() { dialog.current?.close(); setStatus(''); }
  useEffect(() => {
    if (!panel) return;
    const away = event => { if (event.type === 'keydown' && event.key !== 'Escape') return; setPanel(false); };
    window.addEventListener('keydown', away);
    return () => window.removeEventListener('keydown', away);
  }, [panel]);
  async function ask(action, message) {
    if (working.current) return;
    working.current = true;
    setWaiting(true); setStatus('Check your wallet.');
    try { await action(); setStatus(message); setStep('choice'); }
    catch (error) {
      setStatus(error.code === 4001 ? 'Cancelled. Nothing was signed.' : error.code === 4902 ? 'Turn on Ethereum Sepolia, then try again.' : 'Your wallet did not finish that request.');
    } finally { working.current = false; setWaiting(false); }
  }
  async function copyAddress() {
    try { await navigator.clipboard.writeText(address); setStatus('Address copied.'); } catch { setStatus(short(address)); }
  }
  async function createGuest() {
    if (working.current) return;
    working.current = true; setWaiting(true); setStatus('Making a Sepolia guest wallet.');
    try {
      const fund = await session.createGuest();
      if (!fund) throw new Error('No guest address.');
      setStatus('Guest wallet ready. Asking the house for gas.');
      try {
        const response = await fetch('/api/sponsor-guest', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: fund }),
        });
        const answer = await response.json().catch(() => ({}));
        setStatus(answer.message || 'Guest wallet ready.');
      } catch { setStatus('Guest wallet ready. The gas sponsor is offline for now.'); }
      close();
      setPanel(true);
      fresh.current = fund;
    } catch { setStatus('The guest wallet could not be created. Try again.'); }
    finally { working.current = false; setWaiting(false); }
  }
  const gasText = gas === null ? '\u2014' : (Number(gas) / 1e18).toFixed(4);
  return <Wallet.Provider value={{ ...snapshot, session, openWallet, gas }}>
    {children}

    {address && panel && <>
      <aside aria-label="Player profile" className="profile-panel fixed top-[calc(var(--mast-height,4rem)+8px)] right-2 z-[80] w-[min(20rem,calc(100vw-1rem))] overflow-hidden rounded-[1.25rem] border-2 border-[#ffe000] bg-[#14157b] text-white shadow-[0_24px_60px_#05052bcc] sm:top-[calc(var(--mast-height,72px)+8px)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <p className="font-display text-[10px] font-semibold tracking-[.22em] text-[#ffe000] uppercase">Player</p>
          <button className="grid size-8 place-items-center rounded-lg text-[#c9caff] hover:bg-white/10 hover:text-white" aria-label="Close profile" onClick={() => setPanel(false)}><Icon name="x" /></button>
        </div>

        <div className="flex items-center gap-3 px-4 py-4">
          <span className="shrink-0 rounded-[30%] ring-2 ring-[#ffe000] ring-offset-2 ring-offset-[#14157b]">
            <PlayerMark address={address} size="size-14" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[16px] leading-tight font-semibold">{selected?.guest ? 'A User' : selected?.name || 'A User'}</p>
            <p className="mt-1.5 text-[10px] font-semibold tracking-[.16em] text-[#c9caff] uppercase">{rank}</p>
          </div>
        </div>

        <dl className="mx-4 grid grid-cols-2 divide-x divide-white/10 overflow-hidden rounded-xl border border-white/15">
          <div className="px-3 py-2.5">
            <dt className="text-[9px] font-semibold tracking-[.16em] text-[#c9caff] uppercase">Sepolia</dt>
            <dd className="mt-1 font-display text-[15px] leading-none font-semibold tabular-nums">{gasText}<span className="ml-1 text-[9px] font-normal text-[#9b9de8]">ETH</span></dd>
          </div>
          <div className="px-3 py-2.5">
            <dt className="text-[9px] font-semibold tracking-[.16em] text-[#ffe000] uppercase">cWHOT</dt>
            <dd className="mt-1 font-display text-[15px] leading-none font-semibold tabular-nums text-[#ffe000]">{chips.display ?? (chips.busy ? '…' : '—')}</dd>
          </div>
        </dl>

        {chips.notice && <p role="status" className="mx-4 mt-2 text-[10px] leading-relaxed text-[#c9caff]">{chips.notice}</p>}

        <button type="button" onClick={copyAddress} className="mx-4 mt-1 flex w-[calc(100%-2rem)] items-center justify-between gap-2 rounded-lg py-2 text-left hover:text-white">
          <span className="truncate font-mono text-[11px] text-[#c9caff]">{address.slice(0, 10) + '…' + address.slice(-6)}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[9px] font-semibold tracking-[.14em] text-[#ffe000] uppercase">Copy <Icon name="copy" className="text-[10px]" /></span>
        </button>

        <div className="mt-1 flex items-center justify-between border-t border-white/10 px-4 py-2.5">
          <span className="text-[9px] font-semibold tracking-[.14em] text-[#9b9de8] uppercase">{selected?.guest ? 'Guest key' : 'Wallet'}</span>
          <button type="button" disabled={waiting} onClick={() => { session.forget(); setPanel(false); }} className="inline-flex items-center gap-1 rounded-lg px-1 py-1 text-[10px] font-semibold text-[#ff96a8] hover:text-white">{selected?.guest ? 'Delete key' : 'Disconnect'} <Icon name="plug" /></button>
        </div>
      </aside>

    </>}
    <dialog ref={dialog} aria-labelledby="wallet-title" aria-describedby="wallet-help" className="sheet w-[min(27rem,94vw)] overflow-y-auto rounded-[1.4rem] border border-[#7d80ff] bg-[linear-gradient(165deg,#20219d,#101064)] p-6 text-white shadow-[0_34px_100px_#020220cc,inset_0_1px_0_#ffffff26]" onClick={event => {
      if (event.target !== dialog.current) return;
      const bounds = dialog.current.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
    }}>
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold tracking-[.22em] text-gold uppercase">Player wallet</p>
        <button className="grid size-9 place-items-center rounded-lg text-[#c9caff] hover:bg-white/10" aria-label="Close wallet panel" onClick={close}><Icon name="x" /></button>
      </div>
      <h2 id="wallet-title" className="mt-1 font-display text-[clamp(1.6rem,4vw,2.1rem)] leading-tight font-semibold">{step === 'choice' ? 'How do you want in?' : 'Pick a wallet'}</h2>
      <p id="wallet-help" className="mt-1.5 text-[12px] leading-relaxed text-[#c3c4ff]">{step === 'choice' ? 'Both seats get the same table and the same sealed hand.' : 'Only this wallet can turn up your cards.'}</p>
      {step === 'choice'
        ? <div className="mt-6 grid gap-3">
            <button type="button" disabled={waiting} onClick={() => { window.dispatchEvent(new Event('eip6963:requestProvider')); setStep('wallets'); }} className="play-choice group">
              <span className="grid size-12 place-items-center rounded-xl bg-[#2425a8] text-white shadow-[inset_0_1px_0_#ffffff33]"><Icon name="wallet" /></span>
              <span className="min-w-0 flex-1 text-left"><span className="block text-sm font-semibold text-white">Connect wallet</span><span className="mt-0.5 block text-[11px] leading-relaxed text-[#b9baff]">Use an extension you already have.</span></span>
              <Icon name="arrow-right" className="text-gold transition-transform group-hover:translate-x-0.5" />
            </button>
            <button type="button" disabled={waiting} onClick={createGuest} className="play-choice group">
              <span className="grid size-12 place-items-center rounded-xl bg-[#e92b4f] text-white shadow-[inset_0_1px_0_#ffffff33]"><Icon name="joystick" /></span>
              <span className="min-w-0 flex-1 text-left"><span className="block text-sm font-semibold text-white">Sign in as guest</span><span className="mt-0.5 block text-[11px] leading-relaxed text-[#b9baff]">A Sepolia key made here. The house sends gas.</span></span>
              <Icon name="arrow-right" className="text-gold transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        : <div className="mt-5">
            <button type="button" onClick={() => setStep('choice')} className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold"><Icon name="arrow-left" /> Back</button>
            <div className="mt-3 grid gap-2">
              {choices.length ? choices.map(record => <button key={record.key} className="sheet-action" disabled={waiting} onClick={() => ask(() => session.choose(record), 'Wallet connected.')}><span className="truncate">{record.name}</span><Icon name="arrow-right" /></button>)
                : <p className="rounded-lg border border-white/10 bg-white/5 px-4 py-6 text-center text-xs leading-relaxed text-[#b9baff]">No extension answered. Install one, or take the guest seat.</p>}
            </div>
            {!choices.length && <a className="mt-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#6b6df0] bg-white/5 text-xs font-semibold text-[#d7d8ff]" href="https://ethereum.org/wallets/find-wallet/" target="_blank" rel="noreferrer">Find an Ethereum wallet <Icon name="arrow-up-right" /></a>}
          </div>}
      <p role="status" className="mt-3 break-all text-[11px] leading-relaxed text-gold">{status}</p>
      <p className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-[11px] text-[#9b9de8]"><Icon name="shield-check" className="text-gold" /> Connecting never asks for your seed phrase.</p>
    </dialog>
  </Wallet.Provider>;
}

