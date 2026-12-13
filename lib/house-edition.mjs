import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Contract, JsonRpcProvider } from 'ethers';
import { currentEdition, houseEdition, utcDay } from './house-notes.mjs';
import { matchesDeployment } from './sepolia.mjs';

export async function noteContract(provider) {
  const [manifest, artifact] = await Promise.all([readFile(join(process.cwd(),'deployments','house-notes.json'),'utf8'), readFile(join(process.cwd(),'artifacts','HouseNotes.json'),'utf8')]).then(files => files.map(source => JSON.parse(source)));
  if (!await matchesDeployment(provider, manifest, artifact)) throw new Error('The House Notes deployment does not match the Sepolia build.');
  return new Contract(manifest.address, artifact.abi, provider);
}

export async function finalizedEdition(contract, day) {
  const edition = await contract.editions(day, { blockTag: 'finalized' });
  if (!edition.publishedBlock) return null;
  const block = Number(edition.publishedBlock);
  const [event] = await contract.queryFilter(contract.filters.Published(day), block, block);
  const result = { day, index: Number(edition.index), receipt: event?.transactionHash };
  return event?.args.index === edition.index && currentEdition(result, day) ? result : null;
}

async function readEdition(day) {
  if (!process.env.SEPOLIA_RPC_URL) return houseEdition(day);
  const provider = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
  try { return await finalizedEdition(await noteContract(provider), day) ?? houseEdition(day); }
  catch { return houseEdition(day); }
  finally { provider.destroy(); }
}

let cached;
export function todayEdition() {
  const day = utcDay();
  if (cached?.day !== day || Date.now() >= cached.until) cached = { day, until: Date.now() + 60_000, request: readEdition(day) };
  return cached.request;
}
