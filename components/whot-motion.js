'use client';

import { useCallback, useEffect, useRef } from 'react';
import { cardSound } from '../lib/arcade-sound';
import { seatEdge } from '../lib/whot-pack';

function facing(node) {
  return node.hasAttribute('data-deck') ? '-3deg' : getComputedStyle(node).getPropertyValue('--facing').trim() || '0deg';
}

export function useCardMotion(stage, room, observer) {
  const previous = useRef(null), running = useRef(new Set());
  const animate = useCallback((node, frames, options, done) => {
    const motion = node.animate(frames,options); running.current.add(motion);
    const end = () => { running.current.delete(motion); done?.(); };
    motion.onfinish = end; motion.oncancel = end;
  }, []);
  const shuffle = useCallback(() => {
    if (!stage.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    cardSound('shuffle');
    for (const [index, packet] of stage.current.querySelectorAll('[data-packet]').entries()) {
      const side = index ? 1 : -1;
      animate(packet,[{ transform:'none' },{ transform:`translate(${side*49}%,-16%) rotate(${side*19}deg)`,offset:.36 },{ transform:`translate(${side*13}%,-5%) rotate(${side*5}deg)`,offset:.72 },{ transform:'none' }],{ duration:520, easing:'cubic-bezier(.22,.7,.35,1)' });
    }
  }, [stage,animate]);
  useEffect(() => {
    if (!room || !stage.current) return;
    const last = previous.current; previous.current = room;
    if (room.phase === 'dealing' && room.dealt === 0 && last?.phase !== 'dealing') shuffle();
    if (!last || last.id !== room.id || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
    const floor = stage.current, bounds = floor.getBoundingClientRect();
    function slide(from, to, delay) {
      if (!from || !to) return;
      const start = from.getBoundingClientRect(), finish = to.getBoundingClientRect();
      const slip = document.createElement('span'); slip.className = 'flying-card'; slip.setAttribute('aria-hidden','true');
      slip.style.left = `${start.left+start.width/2-bounds.left}px`; slip.style.top = `${start.top+start.height/2-bounds.top}px`; floor.append(slip);
      const east = finish.left+finish.width/2-start.left-start.width/2, down = finish.top+finish.height/2-start.top-start.height/2;
      animate(slip,[{ transform:`translate(-50%,-50%) rotate(${facing(from)}) scale(.8)`,opacity:0 },{opacity:1,offset:.15},{transform:`translate(calc(-50% + ${east}px),calc(-50% + ${down}px)) rotate(${facing(to)}) scale(.64)`,opacity:0}],{duration:360,delay,easing:'cubic-bezier(.16,.7,.25,1)',fill:'both'},() => slip.remove());
    }
    const deck = floor.querySelector('[data-deck]'), seat = index => floor.querySelector(`[data-seat="${seatEdge(index,observer,room.seats)}"] [data-card-target]`);
    if (room.dealt>last.dealt) {
      cardSound('deal'); for (let index=last.dealt; index<room.dealt; ++index) slide(deck,seat(index%room.seats),(index-last.dealt)*75);
    } else if (room.top && (!last.top || room.counts.some((count,index) => count<last.counts[index]))) {
      const played = room.counts.findIndex((count,index) => count<last.counts[index]); cardSound('place'); slide(played<0 ? deck : seat(played),floor.querySelector('[data-discard]'),0);
    } else if (room.stock < last.stock) { const drew = room.counts.findIndex((count,index) => count>last.counts[index]); if (drew>=0) { cardSound('deal'); slide(deck,seat(drew),0); } }
  }, [stage,room,observer,animate,shuffle]);
  useEffect(() => () => { for (const motion of running.current) motion.cancel(); }, []);
  return shuffle;
}
