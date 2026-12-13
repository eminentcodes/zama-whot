import assert from 'node:assert/strict';
import { createJiti } from 'jiti';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const jsx = createJiti(import.meta.url, { extensions: ['.jsx', '.js'], jsx: { runtime: 'automatic' }, fsCache: false });
const { OpponentSeat } = await jsx.import('../components/whot-seat.jsx');
const { HandFan } = await jsx.import('../components/whot-cards.jsx');

export async function playfieldBounds(page) {
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo({ top: 0, behavior: 'instant' }); });
  const failures = await page.evaluate(() => {
    const world = document.querySelector('[data-whot-world]').getBoundingClientRect();
    const rail = document.querySelector('[aria-label="Table controls"]');
    const compact = matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
    const within = (box, frame) => box.width > 0 && box.height > 0 && box.left >= frame.left - 1 && box.right <= frame.right + 1 && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
    const viewport = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const errors = [];
    for (const node of document.querySelectorAll('[data-seat], [data-hand-card] > span, [data-hidden-card], [data-deck], [data-discard]')) {
      const box = node.getBoundingClientRect();
      if (!within(box, world) || !within(box, viewport)) errors.push(`Outside the table or screen: ${node.dataset.seat || node.className}`);
    }
    const piles = document.querySelector('[data-piles]').getBoundingClientRect();
    const handTop = Math.min(...Array.from(document.querySelectorAll('[data-hand-card] > span'), node => node.getBoundingClientRect().top));
    if (piles.bottom > handTop) errors.push(`Piles end at ${piles.bottom}, hand starts at ${handTop}`);
    for (const node of [rail.querySelector('.primary'), document.querySelector('[data-wallet]'), document.querySelector('[data-sound]'), document.querySelector('main button')]) {
      const box = node.getBoundingClientRect();
      if (!within(box, viewport) || !node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) errors.push(`Control not reachable: ${node.textContent || node.getAttribute('aria-label')}`);
    }
    const railBounds = rail.getBoundingClientRect();
    const available = compact ? railBounds.left - world.left : Math.min(innerWidth, 1680);
    if (world.width < available * .9) errors.push('The felt does not fill the play area');
    if (compact && (world.right > railBounds.left || world.width < innerWidth * .6 || document.documentElement.scrollHeight > innerHeight + 1)) errors.push('Landscape table does not share one screen with its controls');
    return errors;
  });
  assert.deepEqual(failures, [], `Whot ${JSON.stringify(page.viewportSize())}: ${failures.join('; ')}`);
}

export async function checkSeatFans(page) {
  const source = await page.evaluate(() => {
    const table = document.querySelector('[data-whot-world]');
    const { width, height } = table.getBoundingClientRect();
    return { width, height, styles: Array.from(document.querySelectorAll('link[rel="stylesheet"],style'), node => node.outerHTML).join(''), fonts: document.documentElement.className, piles: table.querySelector('[data-piles]').outerHTML };
  });
  const specimen = await page.context().newPage();
  try {
    await specimen.setViewportSize(page.viewportSize());
    const cases = [[0,false], [2,false], [5,false], [9,false], [5,true]];
    const tables = cases.map(([count, watching]) => {
      const seats = (watching ? ['north','west','east','south'] : ['north','west','east']).map(edge => renderToStaticMarkup(createElement(OpponentSeat, { edge, name: edge === 'north' ? 'House dealer' : 'Side seat', count })));
      if (!watching) seats.push(renderToStaticMarkup(createElement(HandFan, { cards: Array.from({ length:count }, (_,slot) => ({ slot })), selected:0, activePage:0, label:'Your hand' })));
      return `<section data-count="${count}" class="whot-stage" style="width:${source.width}px;height:${source.height}px">${source.piles}${seats.join('')}</section>`;
    });
    const sheet = new URL('/__review__/seat-fans', page.url()).href;
    await specimen.route(sheet, route => route.fulfill({ contentType:'text/html', body:`<!doctype html><html class="${source.fonts}"><head>${source.styles}</head><body class="font-body">${tables.join('')}</body></html>` }));
    await specimen.goto(sheet);
    const errors = await specimen.evaluate(async () => {
      await document.fonts.ready;
      if (getComputedStyle(document.querySelector('.whot-stage')).containerType !== 'size') return ['The specimen did not load the table stylesheet'];
      const overlaps = (first, second) => first.left < second.right && first.right > second.left && first.top < second.bottom && first.bottom > second.top;
      const failures = [];
      for (const table of document.querySelectorAll('[data-count]')) {
        const frame = table.getBoundingClientRect(), count = Number(table.dataset.count);
        const piles = Array.from(table.querySelectorAll('[data-piles] > div'), node => node.getBoundingClientRect());
        const hand = Array.from(table.querySelectorAll('[data-hand-card] > span'), node => node.getBoundingClientRect());
        if (hand.some(card => piles.some(pile => overlaps(card,pile)))) failures.push(`south/${count}: hand covers a pile`);
        const occupied = [...piles,...hand];
        for (const seat of table.querySelectorAll('[data-seat]:not(:has([data-hand-card]))')) {
          const fan = seat.querySelector('[data-card-target]');
          if (fan.getAttribute('role') === 'group') continue;
          const box = fan.getBoundingClientRect(), label = fan.nextElementSibling.getBoundingClientRect();
          const backs = Array.from(fan.querySelectorAll('[data-hidden-card]'), node => node.getBoundingClientRect());
          const fits = (rect, bounds) => rect.width > 0 && rect.height > 0 && rect.left >= bounds.left - 1 && rect.top >= bounds.top - 1 && rect.right <= bounds.right + 1 && rect.bottom <= bounds.bottom + 1;
          if (backs.length !== Math.min(5,count) || !backs.every(card => fits(card,box))) failures.push(`${seat.dataset.seat}/${count}: card escapes its fan`);
          if (!fits(box,frame) || !fits(label,frame)) failures.push(`${seat.dataset.seat}/${count}: off the felt`);
          if (overlaps(box,label)) failures.push(`${seat.dataset.seat}/${count}: nameplate overlaps its own fan`);
          for (const [part,bounds] of [['fan',box],['nameplate',label]]) {
            const collision = occupied.find(rect => overlaps(bounds,rect));
            if (collision) failures.push(`${seat.dataset.seat}/${count}: ${part} hits ${hand.includes(collision) ? 'hand' : piles.includes(collision) ? 'piles' : 'another seat'} (${Math.round(bounds.right-frame.left)},${Math.round(bounds.bottom-frame.top)} vs ${Math.round(collision.left-frame.left)},${Math.round(collision.top-frame.top)})`);
          }
          occupied.push(box,label);
        }
      }
      return failures;
    });
    assert.deepEqual(errors, [], `Seat geometry at ${JSON.stringify(page.viewportSize())}: ${errors.join('; ')}`);
  } finally { await specimen.close(); }
}
