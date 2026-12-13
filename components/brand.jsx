export function BrandMark({ label = true }) {
  return <>
    <span aria-hidden="true" className="relative block h-8 w-9 shrink-0 sm:h-9 sm:w-10">
      <span className="absolute inset-x-[3px] top-1.5 h-6 rotate-[-14deg] rounded-[5px] border border-[#ff9eaa] bg-[#f23852] shadow-[0_2px_0_#8e1631] sm:h-7" />
      <span className="absolute inset-x-0 top-0.5 grid h-6 place-items-center rotate-[7deg] rounded-[5px] border border-[#fff6a1] bg-gold font-display text-[10px] font-bold text-night shadow-[0_2px_0_#b5a000] sm:h-7 sm:text-xs">W</span>
      <span className="absolute right-0 bottom-0 size-1.5 rounded-full bg-sea shadow-[0_0_10px_#70efff]" />
    </span>
    {label && <span className="font-display text-[clamp(18px,2vw,25px)] leading-none font-semibold tracking-[-.055em] uppercase">Whot</span>}
  </>;
}
