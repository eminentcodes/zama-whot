'use client';

import { useEffect, useRef, useState } from 'react';

export function WhotFelt() {
  const host = useRef(null), [live, setLive] = useState(false);
  useEffect(() => {
    const surface = host.current; let active = true, dispose;
    const lost = event => { event.preventDefault(); dispose?.(); dispose = null; setLive(false); };
    surface.addEventListener('webglcontextlost', lost, true);
    if (!navigator.connection?.saveData) import('../lib/scene/whot-table').then(({ whotWorld }) => {
      if (active) { dispose = whotWorld(surface); setLive(true); }
    }).catch(() => { if (active) setLive(false); });
    return () => { active = false; surface.removeEventListener('webglcontextlost', lost, true); dispose?.(); };
  }, []);
  return <>
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_72%_62%_at_50%_42%,#20209f_0%,#1a1a91_36%,#171784_66%,#121268_100%)] ${live ? 'opacity-0' : 'opacity-100'}`} />
    <div ref={host} data-felt={live ? 'webgl' : 'poster'} aria-hidden="true" className="pointer-events-none absolute inset-0 [&_canvas]:block [&_canvas]:size-full" />
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#09094a26_0%,transparent_16%,transparent_86%,#06063b4d_100%)]" />
  </>;
}
