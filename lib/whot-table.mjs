import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Contract, JsonRpcProvider } from 'ethers';
import { immutableRanges } from './code-hash.js';
import { matchesDeployment, publicRelayer } from './sepolia.mjs';

export const roomNumber = value => typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value);
const phases = ['missing', 'seating', 'dealing', 'playing', 'revealing', 'finished', 'void'];
const closed = reason => ({ info: { playable: false, chainId: 11155111, reason } });

async function loadWhot() {
  let manifest, chipManifest;
  try {
    manifest = JSON.parse(await readFile(join(process.cwd(),'deployments','whot.json'),'utf8'));
    chipManifest = JSON.parse(await readFile(join(process.cwd(),'deployments','whot-chip.json'),'utf8'));
  }
  catch { return closed('The Whot contract isn’t connected to this table yet.'); }
  if (!process.env.SEPOLIA_RPC_URL) return closed('The Sepolia reader is offline.');
  const artifact = JSON.parse(await readFile(join(process.cwd(),'artifacts','WhotTable.json'),'utf8'));
  const chipArtifact = JSON.parse(await readFile(join(process.cwd(),'artifacts','WhotChip.json'),'utf8'));
  const provider = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
  try {
    if (!await matchesDeployment(provider, manifest, artifact)) throw new Error();
    if (!await matchesDeployment(provider, chipManifest, chipArtifact)) throw new Error();
  }
  catch { provider.destroy(); return closed('Sepolia couldn’t verify this Whot contract.'); }
  const contract = new Contract(manifest.address, artifact.abi, provider), sdk = publicRelayer(provider, process.env);
  const pending = new Map();
  async function room(id) {
    const block = await provider.getBlockNumber();
    const [board, stock, counts, reveal] = await contract.table(id, { blockTag: block });
    if (!board.phase) return null;
    return { id, block, phase: phases[Number(board.phase)], solo: board.solo, paid: board.paid, seats: Number(board.seats), joined: Number(board.joined), dealt: Number(board.dealt), turn: Number(board.turn), top: Number(board.top), suit: Number(board.suit), winner: Number(board.winner), debt: Number(board.debt), movedAt: Number(board.movedAt), players: Array.from(board.players).slice(0,Number(board.seats)), counts: Array.from(counts, Number).slice(0,Number(board.seats)), stock: Number(stock), reveal: Number(board.phase) === 4 ? reveal : null };
  }
  return {
    info: {
      playable: true, chainId: 11155111, address: manifest.address, runtimeHash: manifest.runtimeHash, immutable: immutableRanges(artifact), abi: artifact.abi,
      chip: { chainId: 11155111, address: chipManifest.address, runtimeHash: chipManifest.runtimeHash, abi: chipArtifact.abi },
    }, room,
    async proof(handle) {
      if (!pending.has(handle)) {
        if (pending.size >= 4) throw new Error('Reveal queue full');
        const request = sdk.decryption.decryptPublicValues([handle]).then(({ abiEncodedClearValues, decryptionProof }) => ({ clear: abiEncodedClearValues, proof: decryptionProof })).finally(() => pending.delete(handle));
        pending.set(handle, request);
      }
      return pending.get(handle);
    },
  };
}

let current;
export const whotTable = () => current ??= loadWhot().catch(error => { current = null; throw error; });
export const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function roomResponse(id, proof = false) {
  if (!roomNumber(id)) return reply({ error: 'That room number isn’t valid.' }, 404);
  try {
    const table = await whotTable();
    if (!table.room) return reply({ error: table.info.reason }, 503);
    const room = await table.room(id);
    if (!room) return reply({ error: 'There’s no Whot table with that number.' }, 404);
    if (!proof) return reply(room);
    return room.reveal ? reply(await table.proof(room.reveal)) : reply({ error: 'There’s no public move to check.' }, 409);
  } catch { return reply({ error: 'Sepolia hasn’t returned a confirmed answer. Try again.' }, 503); }
}
