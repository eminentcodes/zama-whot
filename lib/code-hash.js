import { keccak256 } from 'ethers';

export function immutableRanges(artifact) {
  return Object.values(artifact.immutableReferences ?? {})
    .flatMap((entries) => entries.map(({ start, length }) => [start, length]));
}

export function codeHash(code, ranges = []) {
  const hex = code.startsWith('0x') ? code.slice(2) : code;
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  for (const [start, length] of ranges) bytes.fill(0, start, start + length);
  return keccak256(bytes);
}
