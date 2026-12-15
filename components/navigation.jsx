'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { chime, isMuted, setMuted } from '../lib/arcade-sound';
import { Icon } from './ui';
import { useWallet } from './wallet';
import { BrandMark } from './brand';

export function Navigation() {
  const { address, openWallet } = useWallet();
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    const sync = () => setQuiet(isMuted());
    sync(); window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return (
    <header className="relative z-10">
      <div className="wrapper flex min-h-[var(--mast-height,4rem)] items-center gap-1 sm:min-h-[var(--mast-height,72px)] sm:gap-2">
        <Link href="/" aria-label="Whot entrance" className="mr-auto inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-cream sm:gap-2.5">
          <BrandMark />
        </Link>
        <button type="button" data-sound="" aria-pressed={quiet} aria-label={quiet ? 'Enable sound' : 'Mute sound'} title={quiet ? 'Enable sound' : 'Mute sound'} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[11px] border border-[#6f70e8] bg-[#2526a7] text-cream shadow-[inset_0_1px_0_#5153d5] hover:border-sea hover:text-sea" onClick={() => { const next = !isMuted(); setMuted(next); setQuiet(next); if (!next) chime('score'); }}><Icon name={quiet ? 'speaker-slash' : 'speaker-high'} /></button>
        <button type="button" data-wallet="" aria-haspopup="dialog" aria-label={address ? 'Open your player profile' : 'Connect a wallet or sign in as a guest'} onClick={openWallet} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[11px] border border-[#6f70e8] bg-[#2526a7] py-1 pr-2.5 pl-1 text-xs font-semibold text-cream shadow-[inset_0_1px_0_#5153d5] transition-[border-color] hover:border-gold sm:pr-3 sm:text-sm">
          {address
            ? <><span className="grid size-9 place-items-center rounded-[8px] border border-gold/50 bg-[linear-gradient(160deg,#3a3bd2,#1a1a8f)] text-[11px] font-semibold text-gold">{address.slice(2, 4).toUpperCase()}</span><span className="hidden font-mono text-[11px] sm:inline">{address.slice(0, 5) + '\u2026' + address.slice(-4)}</span><span className="size-1.5 rounded-full bg-[#5df2a8] shadow-[0_0_8px_#5df2a8]" /></>
            : <><Icon name="wallet" className="ml-1.5 text-gold" /><span data-wallet-label="">Connect wallet</span></>}
        </button>
      </div>
    </header>
  );
}
