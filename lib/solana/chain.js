import {
  Connection,
  PublicKey,
  clusterApiUrl,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';

export const CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER || 'devnet';
export const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || clusterApiUrl(CLUSTER === 'mainnet-beta' ? 'mainnet-beta' : CLUSTER);
// The Asia rollup is the one MagicBlock runs devnet sessions on by default.
export const ER_RPC = process.env.NEXT_PUBLIC_ER_RPC || 'https://devnet-as.magicblock.app';
// Private Ephemeral Rollups only exist on the TEE validator.
export const TEE_RPC = process.env.NEXT_PUBLIC_TEE_RPC || 'https://devnet-tee.magicblock.app';
export const ROUTER = process.env.NEXT_PUBLIC_ROUTER || 'https://devnet-router.magicblock.app';

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_WHOT_PROGRAM_ID || '8oCqZHycYoGWkPnh42s8tpPYC5VXugpU18x6ZQbbmqmv',
);
export const CHIP_MINT = process.env.NEXT_PUBLIC_CHIP_MINT
  ? new PublicKey(process.env.NEXT_PUBLIC_CHIP_MINT)
  : null;

export const TABLE_SEED = Buffer.from('table');
export const HAND_SEED = Buffer.from('hand');
export const SHOE_SEED = Buffer.from('shoe');

export const OPEN = 0;
export const READY = 1;
export const DEALING = 2;
export const ACTIVE = 3;
export const FINISHED = 4;
export const CANCELLED = 5;

const cache = new Map();
export function connection(endpoint = RPC) {
  let live = cache.get(endpoint);
  if (!live) {
    live = new Connection(endpoint, { commitment: 'confirmed' });
    cache.set(endpoint, live);
  }
  return live;
}

export const lamports = sol => Math.round(sol * LAMPORTS_PER_SOL);
export const sol = value => value / LAMPORTS_PER_SOL;

export function tablePda(host) {
  return PublicKey.findProgramAddressSync([TABLE_SEED, host.toBuffer()], PROGRAM_ID);
}

export function handPda(table, seat) {
  return PublicKey.findProgramAddressSync(
    [HAND_SEED, table.toBuffer(), Uint8Array.of(seat)],
    PROGRAM_ID,
  );
}

export function shoePda(table) {
  return PublicKey.findProgramAddressSync([SHOE_SEED, table.toBuffer()], PROGRAM_ID);
}

export function explorerTx(signature) {
  return `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
}

export function explorerAddress(address) {
  return `https://explorer.solana.com/address/${address}?cluster=${CLUSTER}`;
}

// The table account is 168 bytes: a discriminator, four keys, three numbers,
// five flags and the two hand counts. Decoding it by hand keeps the read path
// independent of a generated IDL; writes still go through Anchor.
const TABLE_DISCRIMINATOR = '22648a61ec81e670';

export function decodeTable(data) {
  if (!data || data.length < 168) return null;
  if (data.subarray(0, 8).toString('hex') !== TABLE_DISCRIMINATOR) return null;
  let at = 8;
  const key = () => {
    const value = new PublicKey(data.subarray(at, at + 32));
    at += 32;
    return value;
  };
  const host = key();
  const guest = key();
  const mint = key();
  const vault = key();
  const stake = data.readBigUInt64LE(at); at += 8;
  const pot = data.readBigUInt64LE(at); at += 8;
  const round = data.readBigUInt64LE(at); at += 8;
  const state = data[at]; at += 1;
  const turn = data[at]; at += 1;
  const top = data[at]; at += 1;
  const demand = data[at]; at += 1;
  const winner = data[at]; at += 1;
  const counts = [data[at], data[at + 1]]; at += 2;
  const bump = data[at];
  return { host, guest, mint, vault, stake, pot, round, state, turn, top, demand, winner, counts, bump };
}

export async function readTable(host, endpoint = RPC) {
  const [address] = tablePda(host);
  const info = await connection(endpoint).getAccountInfo(address, 'confirmed');
  if (!info) return null;
  return { address, ...decodeTable(info.data) };
}

export async function delegationStatus(address) {
  const response = await fetch(ROUTER, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getDelegationStatus', params: [address.toBase58()] }),
  });
  const body = await response.json();
  if (body.error) throw new Error(body.error.message);
  return body.result;
}
