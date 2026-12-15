'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import initialPins from '../lib/scene/pins.json';
import { currentEdition, firstVisit, utcDay } from '../lib/house-notes.mjs';
import { chime } from '../lib/arcade-sound';
import { HouseTicket } from './house-ticket';
import { StationPanel } from './house-stations';
import { useWallet } from './wallet';
import { Icon } from './ui';

const destination = '/table/loading';
const clamp = value => Math.max(0, Math.min(1, value));
const ease = value => value * value * (3 - 2 * value);
const stationLabels = { faq: 'Open arcade FAQ', scores: 'Open leaderboard' };

export function Portal() {
  const router = useRouter();
  const host = useRef(null), scene = useRef(null), poster = useRef(null), veil = useRef(null), pins = useRef({});
  const frame = useRef(0), entering = useRef(false), mounted = useRef(false), paused = useRef(false), edition = useRef(null);
  const [ready, setReady] = useState(false);
  const { address, openWallet } = useWallet();
  const [station, setStation] = useState(null), [ticket, setTicket] = useState(null), [busy, setBusy] = useState(false);

  const enter = useCallback(async () => {
    if (entering.current) return;
    entering.current = true; setBusy(true); chime('portal');
    const note = await firstVisit(edition.current);
    if (!mounted.current) return;
    const skipMotion = () => paused.current || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (skipMotion()) { router.push(destination); return; }
    const start = performance.now();
    let stamped = false;
    function tick(now) {
      const elapsed = now - start;
      if (skipMotion()) { router.push(destination); return; }
      const rotation = note ? ease(clamp(elapsed / 480)) : 0;
      const travel = clamp((elapsed - (note ? 1090 : 0)) / 620);
      if (note && !stamped && elapsed >= 410) { stamped = true; setTicket(note); chime('stamp'); }
      scene.current?.enter(travel, rotation);
      if (!scene.current && poster.current) poster.current.style.transform = `perspective(700px) rotateY(${360 * rotation}deg) scale(${1 + 1.9 * travel ** 2})`;
      if (veil.current) veil.current.style.opacity = String(clamp((travel - .27) / .73));
      if (travel < 1) frame.current = requestAnimationFrame(tick);
      else router.push(destination);
    }
    frame.current = requestAnimationFrame(tick);
  }, [router]);

  const pending = useRef(false);
  useEffect(() => {
    if (!address || !pending.current) return;
    pending.current = false;
    void enter();
  }, [address, enter]);
  const play = useCallback(() => {
    if (!address) { pending.current = true; openWallet(); return; }
    void enter();
  }, [address, enter, openWallet]);

  const visit = useCallback(name => {
    if (entering.current) return;
    if (name === 'door') { void enter(); return; }
    if (Object.hasOwn(stationLabels, name)) { chime(name === 'faq' ? 'desk' : 'score'); setStation(name); }
  }, [enter]);

  useEffect(() => {
    mounted.current = true;
    const node = host.current, media = matchMedia('(prefers-reduced-motion: reduce)'), signal = new AbortController();
    function align(points) {
      for (const [name, point] of Object.entries(points)) {
        const anchor = pins.current[name];
        anchor?.style.setProperty('--pin-x', `${point[0]}%`); anchor?.style.setProperty('--pin-y', `${point[1]}%`);
      }
    }
    function preference() { paused.current = media.matches; scene.current?.pause(media.matches); }
    function lost(event) { event.preventDefault(); scene.current?.dispose(); scene.current = null; align(initialPins); setReady(false); }
    async function readNote() {
      if (document.hidden) return;
      try {
        const response = await fetch('/api/house-note', { signal: signal.signal, cache: 'no-store' });
        const result = response.ok && await response.json();
        if (!signal.signal.aborted && currentEdition(result, utcDay())) edition.current = result;
      } catch {}
    }
    async function start() {
      if (navigator.connection?.saveData) return;
      const [{ studio }, { loadPortalArt }] = await Promise.all([import('../lib/scene/studio'), import('../lib/scene/portal-art')]);
      if (signal.signal.aborted || entering.current) return;
      const [art] = await Promise.all([loadPortalArt(), document.fonts.ready]);
      if (signal.signal.aborted || entering.current) return;
      scene.current = studio(node, { art, paused: paused.current, onPins: align, onStop: visit }); setReady(true);
    }
    preference(); router.prefetch(destination); void readNote();
    media.addEventListener('change', preference); document.addEventListener('visibilitychange', readNote); node.addEventListener('webglcontextlost', lost, true);
    start().catch(() => { if (!signal.signal.aborted) { setReady(false); align(initialPins); } });
    return () => {
      signal.abort(); mounted.current = false; cancelAnimationFrame(frame.current);
      media.removeEventListener('change', preference); document.removeEventListener('visibilitychange', readNote); node.removeEventListener('webglcontextlost', lost, true);
      scene.current?.dispose(); scene.current = null;
    };
  }, [visit, router]);

  function closeStation() {
    const trigger = pins.current[station]; setStation(null);
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
  }
  function over(name) {
    const light = () => scene.current?.hover(name), clear = () => scene.current?.hover(null);
    return { onPointerEnter: light, onPointerLeave: clear, onFocus: light, onBlur: clear };
  }
  function pin(name) {
    const [horizontal, vertical] = initialPins[name];
    return { ...over(name), ref: node => { pins.current[name] = node; }, style: { '--pin-x': `${horizontal}%`, '--pin-y': `${vertical}%` } };
  }
  function through(event) { event.preventDefault(); void enter(); }

  return <>
    <div className="mx-auto grid w-full flex-1 px-[max(.5rem,env(safe-area-inset-left),env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto grid w-full max-w-[1120px] min-w-0 content-center justify-items-center gap-6">
        <div className="grid w-full justify-items-center gap-1">
        <div data-portal="" data-ready={ready} data-busy={busy} className="group/stage relative isolate aspect-[26/23] w-[min(100%,calc((100svh_-_198px)*26/23),680px)] short-wide:w-[min(52vw,calc((100svh_-_96px)*26/23),390px)]">
          <div className="absolute inset-0 overflow-clip">
            <div ref={poster} aria-hidden="true" className={`absolute inset-0 grid place-items-center ${ready ? 'invisible' : ''}`}>
              <div className="relative w-[66%] translate-y-[7%]">
                <div className="absolute -top-[12%] left-1/2 h-[16%] w-[36%] -translate-x-1/2 rounded-t-[38%] bg-[#70efff] shadow-[inset_0_-8px_0_#168aa8,0_8px_16px_#07073e55]"><span className="absolute top-[32%] left-[27%] size-[11%] rounded-full bg-[#07114d] shadow-[0_0_8px_#70efff]" /><span className="absolute top-[32%] right-[27%] size-[11%] rounded-full bg-[#07114d] shadow-[0_0_8px_#70efff]" /></div>
                <div className="relative aspect-[.78] rounded-[9%] border-[clamp(5px,1.2vw,10px)] border-[#ffe000] bg-[linear-gradient(155deg,#3033c7,#17188d_58%,#0d0d60)] p-[8%] shadow-[0_6px_0_#0a0a52,0_18px_0_#11116d,0_34px_50px_#05052b99]">
                  <div className="grid h-full place-items-center rounded-[6%] border border-[#70efff55] bg-[#0d0d60] shadow-[inset_0_0_28px_#00000066]">
                    <span className="grid aspect-[2/3] w-[52%] -rotate-6 place-items-center rounded-[9%] bg-[#fffdf7] font-display text-[clamp(46px,7vw,78px)] font-semibold text-[#1b1c78] shadow-[0_4px_0_#c9c5df,0_18px_28px_#05052b99]">W</span>
                  </div>
                  <div className="absolute inset-x-[12%] bottom-[7%] flex items-center justify-between text-[8px] font-semibold tracking-[.18em] text-[#9cf8ff] uppercase"><span>Sealed shoe</span><span>Whot</span></div>
                </div>
                <div className="absolute -right-[12%] bottom-[4%] h-[22%] w-[16%] rounded-[18%] bg-[#ffe000] shadow-[0_4px_0_#b7a200]" />
              </div>
            </div>
            <div ref={host} className="absolute inset-0 [&_canvas]:block [&_canvas]:size-full" />
          </div>
          <Link {...pin('door')} data-stop="door" href={destination} aria-label="Enter the Whot table" onNavigate={through} className="portal-pin h-[48%] rounded-[12%] [--pin-w:55%] focus-visible:bg-sea/10" />
          {Object.entries(stationLabels).map(([name, label]) => <button {...pin(name)} key={name} data-stop={name} onClick={() => visit(name)} aria-haspopup="dialog" aria-label={label} className={`portal-pin group min-h-11 cursor-pointer rounded-lg ${name === 'faq' ? 'h-[24%] [--pin-w:clamp(66px,28%,150px)]' : 'h-[24%] [--pin-w:clamp(52px,18%,110px)]'}`}>
            <span className={`absolute rounded-full border border-[#b99a53] bg-[#111e17] px-2 py-0.5 text-[10px] font-extrabold text-[#ffe3a0] transition-[color,background-color,translate] group-hover:bg-[#354234] group-focus-visible:bg-[#354234] motion-safe:group-hover:-translate-y-0.5 sm:text-xs ${name === 'faq' ? 'top-[12%] right-[62%]' : 'inset-x-0 bottom-0 mx-auto w-fit'}`}>
              {name === 'faq' ? 'FAQ' : <><span className="sm:hidden short-wide:!inline">Scores</span><span className="hidden sm:inline short-wide:!hidden">Leaderboard</span></>}
            </span>
          </button>)}
          <div role="status" aria-atomic="true" className="pointer-events-none absolute inset-x-1 top-[62%] z-10 mx-auto max-w-80 -translate-y-1/2 sm:inset-x-4">{ticket && <HouseTicket edition={ticket} />}</div>
        </div>
        <div className="flex flex-col items-center gap-1 pt-1 sm:pt-2">
          <button type="button" onClick={play} className="primary group relative min-w-44 rounded-xl px-7 py-3 font-display text-base font-semibold sm:text-lg">Play game <Icon name="arrow-right" className="transition-transform motion-safe:group-hover:translate-x-1" /></button>
          <Link data-credit="" href="/fairness" className="quiet-link min-h-10 gap-1.5 text-xs text-[#d3e2d7]"><Icon name="lock-key" className="text-gold" />Built with <strong className="text-[#ffe2a1]">Zama FHE</strong></Link>
        </div>
        </div>
      </div>
    </div>
    <div ref={veil} aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 bg-[radial-gradient(ellipse_at_50%_52%,#b3ffdc_0%,#178f77_32%,#052a26_67%,#05120e)] opacity-0" />
    {station && <StationPanel stop={station} close={closeStation} />}
  </>;
}

