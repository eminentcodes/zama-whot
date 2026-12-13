export const notes = [
  ['Whot', 'A different shape can still match.', 'Look at the number before you draw. A Triangle 7 can follow a Circle 7.'],
  ['Whot', 'Save a 20 for a change of shape.', 'A Whot 20 lets you call the shape that comes next. Check which shape you still hold.'],
  ['Whot', 'Count the stars.', 'The pack has seven Star cards, compared with twelve Circles. Not every shape turns up equally often.'],
  ['Whot', 'Watch the market, not the shuffle.', 'The shoe is encrypted before the deal. The order of the pack tells you nothing you can read onchain.'],
  ['Whot', 'The first discard is the table’s.', 'Five cards each, then one card turns face up. Match its shape or its number before the dealer empties a hand.'],
  ['Whot', 'A 1 keeps the turn.', 'Hold On means the same seat plays again. It is the only card that does not pass the table.'],
  ['Whot', 'A 2 passes the debt.', 'Pick Two makes the next seat draw twice and miss a turn. A 5 does the same with three cards.'],
  ['Whot', 'Five cards is a short hand.', 'Keep the called shape in mind. The discard can change the shape before your next turn arrives.'],
];

export const utcDay = (now = Date.now()) => Math.floor(now / 86_400_000);
export const houseEdition = day => ({ day, index: day % notes.length, receipt: null });
export const currentEdition = (edition, day) => edition?.day === day && Number.isInteger(edition.index) && edition.index >= 0 && edition.index < notes.length && (edition.receipt === null || /^0x[0-9a-f]{64}$/i.test(edition.receipt));

const storageKey = 'arcade:house-note:v1';
let pocket = null;

export function pocketNote(day = utcDay()) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (currentEdition(stored, day)) return stored;
  } catch {}
  return currentEdition(pocket, day) ? pocket : null;
}

export function firstVisit(edition, day = utcDay()) {
  const take = () => {
    if (pocketNote(day)) return null;
    pocket = currentEdition(edition, day) ? edition : houseEdition(day);
    try { localStorage.setItem(storageKey, JSON.stringify(pocket)); } catch {}
    return pocket;
  };
  return globalThis.navigator?.locks ? navigator.locks.request(storageKey, take).catch(take) : Promise.resolve(take());
}
