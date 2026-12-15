import { readFace } from '../lib/whot-pack';

const paths = {
  Circle: 'M32 7a25 25 0 1 1 0 50 25 25 0 1 1 0-50Z',
  Triangle: 'M32 5 61 56H3Z',
  Cross: 'M22 4h20v18h18v20H42v18H22V42H4V22h18Z',
  Square: 'M7 7h50v50H7Z',
  Star: 'm32 2 8.8 18.4 20 3-14.4 14.1 3.4 20L32 48.1l-17.8 9.4 3.4-20L3.2 23.4l20-3Z',
};
const calls = new Map([[1, 'Hold on'], [2, 'Pick 2'], [5, 'Pick 3'], [8, 'Suspend'], [14, 'Market'], [20, 'Wild']]);

export function Pip({ suit }) {
  return paths[suit] ? <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full fill-current"><path d={paths[suit]} /></svg> : <span className="font-display text-[1.15em] leading-none font-bold">W</span>;
}

export function Face({ code, tone = 'table' }) {
  const { suit, rank } = readFace(code), wild = suit === 'Whot', action = calls.get(rank);
  return <span data-tone={tone} className="whot-face">
    <span className="whot-corner top-[6%] left-[8%]"><span>{rank}</span><span className="whot-pip size-[.7em]"><Pip suit={suit} /></span></span>
    <span className="whot-pip grid aspect-square w-[52%] place-items-center"><Pip suit={suit} /></span>
    <span className="whot-corner right-[8%] bottom-[6%] rotate-180"><span>{rank}</span><span className="whot-pip size-[.7em]"><Pip suit={suit} /></span></span>
    {action && rank < 20 && <span className="whot-action">{action}</span>}
  </span>;
}

export function HandFan({ cards, selected, select, activePage, pageTo, label }) {
  const pages = Math.max(1, Math.ceil(cards.length / 5)), page = Math.min(activePage, pages - 1);
  const visible = cards.slice(page * 5, page * 5 + 5), middle = (visible.length - 1) / 2;
  return <div data-seat="south" className="hand-stack">
    <div data-card-target="" role="group" aria-label={label} className="relative" style={{ width: `calc(var(--face-w) + ${Math.max(0, visible.length - 1)} * var(--hand-step))`, height: 'calc(var(--face-w) * 1.5)' }}>{visible.map((card, index) => {
      const known = Number.isInteger(card.face), face = known && readFace(card.face), chosen = selected === card.slot, offset = index - middle, angle = offset * 8.5;
      return <button key={card.handle ?? card.slot} type="button" data-hand-card="" aria-label={known ? `${face.suit} ${face.rank}` : `Sealed card ${card.slot + 1}`} aria-pressed={chosen} onClick={event => select(card, event.currentTarget)} style={{ '--card-left': `calc(${index} * var(--hand-step))`, '--card-angle': `${angle}deg`, '--card-lift': `${offset * offset * 3.2}px`, '--card-z': 20 - Math.abs(offset), '--card-order': index }} className="hand-card group"><span className={`block h-full w-full rounded-[3.5%] transition-[translate,filter] duration-200 ease-out ${chosen ? '-translate-y-5 brightness-105 outline-2 outline-offset-2 outline-[#9cf8ff]' : 'motion-safe:group-hover:-translate-y-5 motion-safe:group-hover:brightness-105'}`}>{known ? <Face code={card.face} tone="hand" /> : <span className="whot-back" />}</span></button>;
    })}</div>
    {pages > 1 && <div className="absolute -top-9 left-1/2 flex -translate-x-1/2 items-center gap-1 text-[10px] font-semibold text-white"><button aria-label="Previous cards" disabled={!page} onClick={() => pageTo(page - 1)} className="grid size-7 place-items-center rounded-full bg-[#101169cc] disabled:opacity-35">‹</button>{page + 1}/{pages}<button aria-label="Next cards" disabled={page + 1 >= pages} onClick={() => pageTo(page + 1)} className="grid size-7 place-items-center rounded-full bg-[#101169cc] disabled:opacity-35">›</button></div>}
  </div>;
}
