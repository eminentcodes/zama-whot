const roundRanks = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14];
const angularRanks = [1, 2, 3, 5, 7, 10, 11, 13, 14];

export const whotPack = [
  { name: 'Circle', ranks: roundRanks },
  { name: 'Triangle', ranks: roundRanks },
  { name: 'Cross', ranks: angularRanks },
  { name: 'Square', ranks: angularRanks },
  { name: 'Star', ranks: [1, 2, 3, 4, 5, 7, 8] },
];
export const wildCards = 5;
export const wildFace = 96;
export const faceCodes = [...whotPack.flatMap((suit, index) => suit.ranks.map(rank => index * 16 + rank)), ...Array(wildCards).fill(wildFace)];
export function readFace(code) {
  return code === wildFace ? { suit: 'Whot', rank: 20 } : { suit: whotPack[Math.floor(code / 16)]?.name, rank: code % 16 };
}
export const canMatch = (face, top, suit) => face === wildFace || Math.floor(face / 16) === suit || (top !== wildFace && face % 16 === top % 16);
export function seatEdge(seat, observer, seats) {
  const relative = (seat - Math.max(0, observer) + seats) % seats;
  return (seats === 4 ? ['south', 'west', 'north', 'east'] : ['south', 'north'])[relative];
}
