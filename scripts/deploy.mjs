import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { ContractFactory, JsonRpcProvider, Wallet, keccak256 } from 'ethers';

const root = new URL('../', import.meta.url);
const notes = process.argv.includes('--house-notes');
const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY } = process.env;

if (!SEPOLIA_RPC_URL || !DEPLOYER_PRIVATE_KEY)
  throw new Error('Set SEPOLIA_RPC_URL and the funded deployer key locally. No transaction was sent.');

const exists = async url => access(url).then(() => true, error => {
  if (error.code !== 'ENOENT') throw error;
  return false;
});

async function artifact(name) {
  return JSON.parse(await readFile(new URL(`artifacts/${name}.json`, root), 'utf8'));
}

async function record(name, body) {
  await mkdir(new URL('deployments/', root), { recursive: true });
  await writeFile(new URL(`deployments/${name}.json`, root), JSON.stringify(body, null, 2) + '\n', { flag: 'wx' });
}

async function confirm(name, artifactBody, address, provider) {
  const runtimeHash = keccak256(await provider.getCode(address));
  if (runtimeHash !== keccak256(artifactBody.runtime))
    throw new Error(`${name} is recorded but the Sepolia code does not match this build. No transaction was sent.`);
  return runtimeHash;
}

const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
try {
  if ((await provider.getNetwork()).chainId !== 11155111n)
    throw new Error('Refusing to deploy outside Ethereum Sepolia.');
  const signer = new Wallet(DEPLOYER_PRIVATE_KEY, provider);
  if ((await provider.getBalance(signer.address)) === 0n)
    throw new Error('The deployer has no Sepolia ETH for gas.');

  async function send(name, args = []) {
    const body = await artifact(name);
    const contract = await new ContractFactory(body.abi, body.bytecode, signer).deploy(...args);
    const transaction = contract.deploymentTransaction();
    console.log(`${name} submitted https://sepolia.etherscan.io/tx/${transaction.hash}`);
    const receipt = await transaction.wait();
    const address = await contract.getAddress();
    const runtimeHash = keccak256(await provider.getCode(address));
    if (receipt.status !== 1 || runtimeHash !== keccak256(body.runtime))
      throw new Error(`${name} receipt or deployed bytecode did not match this build.`);
    return { chainId: 11155111, address, transactionHash: receipt.hash, blockNumber: receipt.blockNumber, runtimeHash };
  }

  if (notes) {
    const manifest = new URL('deployments/house-notes.json', root);
    if (await exists(manifest)) throw new Error('A House Notes deployment is already recorded. No transaction was sent.');
    const body = await send('HouseNotes');
    await record('house-notes', body);
    console.log(`HouseNotes: https://sepolia.etherscan.io/address/${body.address}`);
  } else {
    const tableManifest = new URL('deployments/whot.json', root);
    if (await exists(tableManifest)) throw new Error('A Whot deployment is already recorded. No transaction was sent.');

    const chipArtifact = await artifact('WhotChip');
    const chipManifest = new URL('deployments/whot-chip.json', root);
    let chip;
    if (await exists(chipManifest)) {
      const saved = JSON.parse(await readFile(chipManifest, 'utf8'));
      const runtimeHash = await confirm('WhotChip', chipArtifact, saved.address, provider);
      chip = { ...saved, runtimeHash };
      console.log(`WhotChip reused at ${saved.address}`);
    } else {
      chip = await send('WhotChip');
      await record('whot-chip', chip);
      console.log(`WhotChip: https://sepolia.etherscan.io/address/${chip.address}`);
    }

    const table = await send('WhotTable', [chip.address]);
    await record('whot', { ...table, chipAddress: chip.address, chipRuntimeHash: chip.runtimeHash });
    console.log(`WhotTable: https://sepolia.etherscan.io/address/${table.address}`);
  }
} finally {
  provider.destroy();
}
