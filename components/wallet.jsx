'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createWalletSession, SEPOLIA } from '../lib/wallet-session';
import { Icon } from './ui';

const Wallet = createContext(null);
export const useWallet = () => useContext(Wallet);

export function WalletProvider({ children }) {
  const [session] = useState(createWalletSession);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.serverSnapshot);
  const dialog = useRef(null);
  const working = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const [status, setStatus] = useState('');
  const { address, choices, selected, chainId } = snapshot;
  useEffect(() => session.discover(), [session]);
  function openWallet() {
    if (!working.current) setStatus('');
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    if (!dialog.current.open) dialog.current.showModal();
  }
  async function ask(action, message) {
    if (working.current) return;
    working.current = true;
    setWaiting(true); setStatus('Check your wallet.');
    try { await action(); setStatus(message); }
    catch (error) {
      setStatus(error.code === 4001 ? 'Request cancelled. Nothing was signed.' : error.code === 4902 ? 'Enable Ethereum Sepolia in your wallet, then try again.' : 'Your wallet did not finish the request. Open it and try again.');
    } finally { working.current = false; setWaiting(false); }
  }
  async function copyAddress() {
    try { await navigator.clipboard.writeText(address); setStatus('Address copied.'); } catch { setStatus(address); }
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
      } catch {
        setStatus('Guest wallet ready. The gas sponsor is offline, so a practice hand is the way in for now.');
      }
    } catch {
      setStatus('The guest wallet could not be created. Try again.');
    } finally { working.current = false; setWaiting(false); }
  }
  const help = address ? `${selected.name} · ${chainId === SEPOLIA ? 'Ethereum Sepolia' : 'Switch to Sepolia before playing.'}` : choices.length ? 'Choose a wallet to share your public address. This costs no gas.' : 'No Ethereum wallet was found. Open this site in your wallet’s browser, or enable a wallet extension.';
  return <Wallet.Provider value={{ ...snapshot, session, openWallet }}>
    {children}
    <dialog ref={dialog} aria-labelledby="wallet-title" aria-describedby="wallet-help" className="sheet w-[400px] overflow-y-auto p-6" onClick={event => {
      if (event.target !== dialog.current) return;
      const bounds = dialog.current.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current.close();
    }}>
      <div className="flex items-center justify-between"><i className="note-icon text-gold"><Icon name="wallet" /></i><button className="map-key" aria-label="Close wallet panel" onClick={() => dialog.current.close()}><Icon name="x" /></button></div>
      <h2 id="wallet-title" className="mt-3 font-display text-3xl font-medium">Player wallet</h2><p id="wallet-help" className="mt-2 text-sm leading-relaxed text-muted">{help}</p>
      <div className="mt-4 grid gap-2">
        {address ? <>
          {chainId !== SEPOLIA && <button disabled={waiting} className="sheet-action" onClick={() => ask(session.switchNetwork, 'Connected to Sepolia.')}>Switch to Sepolia <Icon name="arrows-clockwise" /></button>}
          <button className="sheet-action" onClick={copyAddress}>Copy address <Icon name="copy" /></button>
          <button className="sheet-action" disabled={waiting} onClick={() => { session.forget(); setStatus(selected?.guest ? 'Guest wallet deleted from this browser.' : 'Disconnected here. You can manage site permissions in your wallet.'); }}>{selected?.guest ? 'Delete guest wallet' : 'Disconnect from this site'} <Icon name="plug" /></button>
        </> : <>
          {choices.map(record => <button key={record.key} className="sheet-action" disabled={waiting} onClick={() => ask(() => session.choose(record), 'Wallet connected. You can close this panel.')}>{record.name} <Icon name="arrow-right" /></button>)}
          <button className="sheet-action" disabled={waiting} onClick={createGuest}>Create a Sepolia guest wallet <Icon name="joystick" /></button>
          <p className="text-[11px] leading-relaxed text-muted">A test key that stays in this browser. No seed phrase, no real funds. The house sends a little Sepolia gas so you can claim chips.</p>
          {!choices.length && <a className="sheet-action" href="https://ethereum.org/wallets/find-wallet/" target="_blank" rel="noreferrer">Find an Ethereum wallet <Icon name="arrow-up-right" /></a>}
        </>}
      </div>
      <p role="status" className="mt-3 break-all text-sm text-sea">{status}</p>
      <p className="mt-5 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted"><Icon name="shield-check" /> Connecting never asks for your seed phrase.</p>
    </dialog>
  </Wallet.Provider>;
}

