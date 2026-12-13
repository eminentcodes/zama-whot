'use client';

import { useEffect, useRef } from 'react';
import { Icon } from './ui';

export function Panel({ title, close, wide = false, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} aria-label={title} onCancel={event => { event.preventDefault(); close(); }} onClick={event => {
    if (event.target !== dialog.current) return;
    const rect = dialog.current.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  }} className={`sheet ${wide ? 'w-[1020px]' : 'w-[455px]'}`}>
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/10 bg-[#101a18] py-1.5 pr-2 pl-5">
      <span className="flex items-center gap-2 text-sm font-extrabold"><Icon name={wide ? 'joystick' : 'map-pin'} className="text-sea" />{title}</span>
      <button type="button" className="map-key" aria-label={`Close ${title}`} onClick={close}><Icon name="x" /></button>
    </div>
    {children}
  </dialog>;
}
