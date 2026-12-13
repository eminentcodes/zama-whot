'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

export function ScrollMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const notes = document.querySelectorAll('.field-note');
    if (!notes.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let active = true;
    let media;
    import('gsap').then(({ gsap }) => {
      if (!active) return;
      media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', context => {
        context.add('arrive', element => gsap.from(element, { y: 10, duration: .45, ease: 'power2.out', clearProps: 'transform' }));
        const observer = new IntersectionObserver(entries => {
          for (const entry of entries) if (entry.isIntersecting) { context.arrive(entry.target); observer.unobserve(entry.target); }
        });
        notes.forEach(note => observer.observe(note));
        return () => observer.disconnect();
      });
    });
    return () => { active = false; media?.revert(); };
  }, [pathname]);
  return null;
}
