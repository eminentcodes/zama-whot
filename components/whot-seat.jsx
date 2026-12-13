const positions = {
  north: 'top-[clamp(4px,1vh,10px)] left-1/2 -translate-x-1/2 items-center',
  west: 'top-1/2 left-[2.2%] -translate-y-1/2 items-start',
  east: 'top-1/2 right-[2.2%] -translate-y-1/2 items-end',
};

function CardBacks({ count, study, sideways, turned }) {
  const visible = study ? 3 : Math.min(5, count);
  const outer = (visible - 1) / 2;
  const span = Math.max(0, visible - 1);
  const width = sideways
    ? 'calc(var(--back-w) * 1.55 + 20px)'
    : `calc(var(--back-w) * ${turned ? 1.5 : 1} + ${span} * var(--fan-step))`;
  const height = sideways
    ? `calc(var(--back-w) * 1.5 + ${span} * var(--fan-step) + 20px)`
    : turned ? 'calc(var(--back-w))' : 'calc(var(--back-w) * 1.5)';

  return <div data-card-target="" data-fan={sideways ? 'y' : 'x'} role="img" aria-label={study ? 'Card-back design, no hand dealt' : `${count} face-down ${count === 1 ? 'card' : 'cards'}`} style={{ width, height }} className="relative grid place-items-center">
    {Array.from({ length: visible }, (_, index) => {
      const slot = index - outer;
      const angle = turned ? 90 + slot * 4 : sideways ? 74 + slot * 5 : slot * 5;
      return <span key={index} data-hidden-card="" className="opponent-back" style={{ '--slot': slot, '--angle': `${angle}deg`, '--rise': turned ? '0px' : `${Math.abs(slot) * 3}px` }} />;
    })}
  </div>;
}

export function OpponentSeat({ edge, name, count, current, study }) {
  const sideways = edge === 'west' || edge === 'east';
  const plateSide = edge === 'west' ? 'left-full ml-3' : edge === 'east' ? 'right-full mr-3' : 'top-full mt-2';
  return <div data-seat={edge} className={`absolute flex flex-col gap-1 ${positions[edge]}`}>
    <div className={`relative transition-transform duration-300 ${current ? 'motion-safe:-translate-y-1' : ''}`}>
      {study || count > 0 ? <CardBacks count={count} study={study} sideways={sideways} turned={edge === 'north'} /> : <span data-card-target="" aria-hidden="true" className="grid size-12 place-items-center rounded-xl border border-[#70efff66] bg-[#101169] text-lg font-semibold text-gold shadow-[0_8px_24px_#09093d66]">W</span>}
      <span aria-hidden="true" className={`absolute top-1/2 hidden -translate-y-1/2 whitespace-nowrap sm:block ${plateSide}`} style={edge === 'north' ? { top: '100%', transform: 'translate(-50%, -.55rem)', left: '50%' } : undefined}>
        <span className={`seat-plate ${current ? 'ring-2 ring-sea/70' : ''}`}>
          <span className="seat-avatar">{name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 text-left"><span className="block max-w-24 truncate text-[11px] leading-tight font-semibold">{name}</span><span className="block text-[9px] leading-tight text-[#aeb0ff]">{study ? 'Open seat' : `${count} ${count === 1 ? 'card' : 'cards'}`}</span></span>
        </span>
      </span>
    </div>
    <span className="sm:hidden"><span className={`seat-plate ${current ? 'ring-2 ring-sea/70' : ''}`}><span className="seat-avatar">{name.slice(0, 1).toUpperCase()}</span><span className="text-left"><span className="block max-w-20 truncate text-[10px] font-semibold">{name}</span><span className="block text-[9px] text-[#aeb0ff]">{study ? 'Open seat' : `${count} cards`}</span></span></span></span>
  </div>;
}
