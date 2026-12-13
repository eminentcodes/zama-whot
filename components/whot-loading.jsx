'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { cardSound, wakeAudio } from '../lib/arcade-sound';

export function WhotLoading() {
  const router = useRouter();
  useEffect(() => {
    wakeAudio();
    cardSound('shuffle');
    const paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => router.replace('/arena?game=whot'), paused ? 700 : 2300);
    return () => clearTimeout(timer);
  }, [router]);

  return <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_42%,#2425aa_0%,#18198d_44%,#0d0d60_100%)] text-white">
    <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#ffffff06_1px,transparent_1px),linear-gradient(0deg,#ffffff06_1px,transparent_1px)] bg-[size:120px_120px] opacity-50" />
    <div className="relative flex w-[min(88vw,30rem)] flex-col items-center text-center">
      <div className="loader-deck relative h-[clamp(150px,26vw,210px)] w-full">
        <span className="loader-card loader-card-a"><span className="whot-back block size-full" /></span>
        <span className="loader-card loader-card-b"><span className="whot-back block size-full" /></span>
        <span className="loader-card loader-card-c"><span className="whot-back block size-full" /></span>
      </div>
      <p className="mt-7 text-[10px] font-semibold tracking-[.22em] text-[#9cf8ff] uppercase">Whot · Sepolia</p>
      <h1 className="mt-2 font-display text-[clamp(30px,5vw,48px)] leading-none font-semibold tracking-[-.04em]">Sealing the shoe</h1>
      <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-[#c5c6ff]">Fifty-four cards go in face down. The deal starts when the pack is locked.</p>
      <div className="mt-6 h-1 w-[min(60vw,18rem)] overflow-hidden rounded-full bg-[#ffffff1c]"><span className="loader-bar block h-full w-1/3 rounded-full bg-[linear-gradient(90deg,#70efff,#ffe000)] shadow-[0_0_16px_#70efff]" /></div>
    </div>
  </div>;
}
