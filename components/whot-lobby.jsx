'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useWallet } from './wallet';
import { Face } from './whot-cards';
import { Icon } from './ui';
import { chime } from '../lib/arcade-sound';
import { wildFace } from '../lib/whot-pack';

const preview = [7, 19, 42, wildFace];

export function WhotLobby() {
  const wallet = useWallet();
  const [table, setTable] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/whot', { cache: 'no-store', signal: controller.signal })
      .then(response => response.json())
      .then(setTable)
      .catch(() => { if (!controller.signal.aborted) setTable({ playable: false, reason: 'The table reader is offline.' }); });
    return () => controller.abort();
  }, []);

  function sit() {
    chime('desk');
    if (!wallet.address) { wallet.openWallet(); return; }
  }

  return <div className="relative flex min-h-[calc(100svh_-_var(--mast-height,72px))] flex-1 flex-col overflow-hidden bg-[radial-gradient(ellipse_at_56%_34%,#2425a8_0%,#191a8e_46%,#10106c_100%)] text-white">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#ffffff06_1px,transparent_1px),linear-gradient(0deg,#ffffff06_1px,transparent_1px)] bg-[size:148px_148px] opacity-60" />
    <div className="relative mx-auto grid w-full max-w-[1240px] flex-1 items-center gap-6 px-[clamp(1.1rem,4vw,4rem)] py-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-14">
      <section className="table-arrive">
        <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[.22em] text-[#9cf8ff] uppercase"><span className="size-1.5 rounded-full bg-[#70efff] shadow-[0_0_12px_#70efff]" />One table · Sepolia</p>
        <h1 className="mt-3 font-display text-[clamp(76px,12vw,164px)] leading-[.82] font-semibold tracking-[-.075em] text-white [text-shadow:0_4px_0_#0d0d58,0_18px_42px_#06063b80]">Whot<span className="text-gold">.</span></h1>
        <p className="mt-5 max-w-[35ch] text-[clamp(15px,1.7vw,19px)] leading-relaxed text-[#d7d8ff]">A five-card duel with a sealed shoe. Your hand stays encrypted until your wallet asks for it; the table only shows what the rules need.</p>
        <div className="mt-7 flex flex-wrap items-center gap-2.5">
          {wallet.address ? <Link href="/arena?game=whot" onClick={() => chime('portal')} className="primary group min-h-12 rounded-xl px-6 text-sm">Sit at the table <Icon name="arrow-right" className="transition-transform motion-safe:group-hover:translate-x-1" /></Link> : <button type="button" onClick={sit} className="primary min-h-12 rounded-xl px-6 text-sm">Connect to sit <Icon name="wallet" /></button>}
          <Link href="/fairness" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#6b6df0] bg-[#17178dcc] px-4 text-xs font-semibold text-[#d7d8ff] transition-colors hover:border-[#9cf8ff] hover:text-white"><Icon name="lock-key" className="text-[#9cf8ff]" />How the table hides a hand</Link>
        </div>
        <div role="status" className="mt-4 flex min-h-6 items-center gap-2 text-[11px] text-[#a9aaf0]">
          <span className={`size-1.5 rounded-full ${table?.playable ? 'bg-[#70ffb4]' : 'bg-[#ffbb5c]'}`} />
          {!table ? 'Checking the table…' : table.playable ? 'The Sepolia table is live.' : table.reason}
        </div>
      </section>

      <section aria-label="Whot table preview" className="table-arrive relative mx-auto w-full max-w-[560px] [animation-delay:120ms]">
        <div className="relative aspect-[1.16/1] overflow-hidden rounded-[1.7rem] border border-[#6b6df0] bg-[radial-gradient(ellipse_at_48%_40%,#2223a5,#17188b_65%,#111173)] p-5 shadow-[0_3px_0_#0a0a52,0_18px_0_#0b0b5d,0_42px_80px_#05052b99] sm:p-8">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#70efff,#ffe000,#ff5b72)]" />
          <div aria-hidden="true" className="absolute top-5 right-5 size-9 rounded-lg border border-[#70efff4d] bg-[#0d0d60] shadow-[inset_0_1px_0_#ffffff1c]" />
          <div className="absolute top-1/2 left-[13%] flex -translate-y-1/2 -rotate-[72deg]">
            {[0, 1, 2].map(index => <span key={index} className="whot-back -ml-7 aspect-[2/3] w-[clamp(54px,9vw,76px)] first:ml-0" style={{ transform: `translateY(${index * 7}px) rotate(${index * 3}deg)` }} />)}
          </div>
          <div className="absolute top-[30%] left-1/2 w-[clamp(72px,12vw,104px)] -translate-x-1/2 -translate-y-1/2 rotate-[-2deg]"><Face code={7} /></div>
          <div className="absolute top-[66%] left-1/2 h-[clamp(62px,10vw,88px)] w-[clamp(41px,6.8vw,58px)] -translate-x-1/2 -translate-y-1/2"><span className="market-pack block size-full" /></div>
          <div className="absolute top-1/2 right-[4%] flex -translate-y-1/2 flex-col">
            {preview.map((face, index) => <span key={face} className="-mt-6 aspect-[2/3] w-[clamp(48px,7.6vw,68px)] first:mt-0" style={{ transform: `translateX(${index * 4}px) rotate(${(index - 1.5) * 5}deg)` }}><Face code={face} tone="hand" /></span>)}
          </div>
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#70efff55] bg-[#0d0d60d9] px-3 py-1.5 text-[9px] font-semibold tracking-[.12em] text-[#9cf8ff] uppercase backdrop-blur">Your turn <span className="size-1.5 rounded-full bg-[#70efff] shadow-[0_0_8px_#70efff]" /></div>
        </div>
      </section>
    </div>

    <section aria-label="How the table works" className="relative mx-auto grid w-full max-w-[1240px] gap-px overflow-hidden rounded-t-2xl border border-b-0 border-[#6b6df066] bg-[#6b6df033] px-[clamp(1.1rem,4vw,4rem)] sm:grid-cols-3">
      {[
        ['Sealed first', 'The shoe is locked before the first card is dealt. A move cannot quietly change the pack.'],
        ['Your eyes only', 'A wallet signature turns up your cards. Seat counts and the discard stay readable.'],
        ['Checked at the table', 'A played card is revealed with a signed answer. The contract checks it against the sealed card.'],
      ].map(([title, copy], index) => <div key={title} className="bg-[#111173ef] px-[clamp(1rem,2.4vw,1.7rem)] py-4 backdrop-blur sm:py-5"><div className="flex items-center gap-2 text-[10px] font-semibold tracking-[.16em] text-[#9cf8ff] uppercase"><span className="grid size-5 place-items-center rounded-full border border-[#70efff55] text-[9px] text-gold">0{index + 1}</span>{title}</div><p className="mt-2 max-w-[34ch] text-[11px] leading-relaxed text-[#b9baff]">{copy}</p></div>)}
    </section>
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/2 h-48 w-[72vw] -translate-x-1/2 rounded-[50%] bg-[#70efff14] blur-3xl" />
  </div>;
}
