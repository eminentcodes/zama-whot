import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { ContractFactory, JsonRpcProvider, Wallet, keccak256 } from 'ethers';

const root = new URL('../', import.meta.url);
const notes = process.argv.includes('--house-notes');
const name = notes ? 'HouseNotes' : 'WhotTable';
const manifest = new URL(notes ? 'deployments/house-notes.json' : 'deployments/whot.json', root);
const existing = await access(manifest).then(
  () => true,
  (error) => {
    if (error.code !== 'ENOENT') throw error;
    return false;
  },
);
if (existing) throw new Error('A Sepolia deployment is already recorded. No transaction was sent.');
const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY } = process.env;
if (!SEPOLIA_RPC_URL || !DEPLOYER_PRIVATE_KEY)
  throw new Error(
    'Set SEPOLIA_RPC_URL and the funded deployer key locally. No transaction was sent.',
  );
const artifact = JSON.parse(await readFile(new URL(`artifacts/${name}.json`, root), 'utf8'));
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
try {
  if ((await provider.getNetwork()).chainId !== 11155111n)
    throw new Error('Refusing to deploy outside Ethereum Sepolia.');
  const signer = new Wallet(DEPLOYER_PRIVATE_KEY, provider);
  if ((await provider.getBalance(signer.address)) === 0n)
    throw new Error('The deployer has no Sepolia ETH for gas.');
  const contract = await new ContractFactory(artifact.abi, artifact.bytecode, signer).deploy();
  const transaction = contract.deploymentTransaction();
  console.log(`Submitted https://sepolia.etherscan.io/tx/${transaction.hash}`);
  const receipt = await transaction.wait();
  const address = await contract.getAddress();
  const runtimeHash = keccak256(await provider.getCode(address));
  if (receipt.status !== 1 || runtimeHash !== keccak256(artifact.runtime))
    throw new Error('The receipt or deployed bytecode did not match this build.');
  await mkdir(new URL('deployments/', root), { recursive: true });
  await writeFile(
    manifest,
    JSON.stringify(
      {
        chainId: 11155111,
        address,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        runtimeHash,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  console.log(`${name}: https://sepolia.etherscan.io/address/${address}`);
} finally {
  provider.destroy();
}
