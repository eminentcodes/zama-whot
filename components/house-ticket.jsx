'use client';

import { useEffect, useState } from 'react';
import { notes, pocketNote, utcDay } from '../lib/house-notes.mjs';
import { Icon } from './ui';

export function HouseTicket({ edition, pocket = false }) {
  const [game, headline, detail] = notes[edition.index];
  return <div data-house-ticket={pocket ? 'pocket' : 'stamp'} className={`flex w-full min-w-0 items-stretch rounded-lg border border-[#fce4a9] bg-[#fff0ca] text-[#23322b] shadow-[0_3px_0_#af864a,0_8px_24px_#06160f55] ${pocket ? 'max-w-xl' : 'motion-safe:animate-stamp'}`}>
    <div aria-hidden="true" className="flex w-9 shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed border-[#b2996a] text-[#426450] sm:w-12"><Icon name="ticket" /><span className="font-display text-sm font-medium tabular-nums">{String(edition.index + 1).padStart(2,'0')}</span></div>
    <div className="min-w-0 px-3 py-2.5 text-left sm:px-4"><p className="text-[10px] font-extrabold tracking-[.1em] text-[#4a5c4f] uppercase">House note · {game}</p><p className="font-display text-[clamp(16px,2.5vw,21px)] leading-tight font-medium">{headline}</p>
      {pocket && <><p className="mt-1 text-sm leading-snug">{detail}</p>{edition.receipt && <a href={`https://sepolia.etherscan.io/tx/${edition.receipt}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-8 items-center gap-1 text-xs font-bold underline">Zama draw receipt <Icon name="arrow-up-right" /></a>}</>}
    </div>
  </div>;
}

export function PocketTicket() {
  const [edition, setEdition] = useState(null);
  useEffect(() => {
    let timer;
    function refresh() {
      setEdition(pocketNote()); clearTimeout(timer);
      timer = setTimeout(refresh, (utcDay() + 1) * 86_400_000 - Date.now() + 10);
    }
    refresh(); window.addEventListener('storage', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); window.removeEventListener('storage', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return edition && <aside aria-label="Today's house note" className="mt-3"><HouseTicket edition={edition} pocket /></aside>;
}
