import { JsonRpcProvider, Wallet, ZeroHash } from 'ethers';
import { utcDay } from '../lib/house-notes.mjs';
import { noteContract } from '../lib/house-edition.mjs';
import { publicRelayer } from '../lib/sepolia.mjs';

const { SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, RELAYER_API_KEY } = process.env;
if (!SEPOLIA_RPC_URL || !DEPLOYER_PRIVATE_KEY || !RELAYER_API_KEY) throw new Error('Set the Sepolia RPC, publisher key and relayer API key locally. No transaction was sent.');
const provider = new JsonRpcProvider(SEPOLIA_RPC_URL);
try {
  const contract = (await noteContract(provider)).connect(new Wallet(DEPLOYER_PRIVATE_KEY, provider));
  const latest = await provider.getBlock('latest');
  const day = utcDay(latest.timestamp * 1000) + (process.argv.includes('--tomorrow') ? 1 : 0);
  let edition = await contract.editions(day);
  if (edition.publishedBlock) console.log(`Edition ${day} already has a receipt at block ${edition.publishedBlock}.`);
  else {
    if (edition.handle === ZeroHash) {
      const draw = await contract.draw(day);
      console.log(`Draw: https://sepolia.etherscan.io/tx/${draw.hash}`);
      await draw.wait();
      edition = await contract.editions(day);
    }
    const { abiEncodedClearValues, decryptionProof } = await publicRelayer(provider, process.env).decryption.decryptPublicValues([edition.handle]);
    const publication = await contract.publish(day, abiEncodedClearValues, decryptionProof);
    console.log(`Publication: https://sepolia.etherscan.io/tx/${publication.hash}`);
    await publication.wait();
  }
} finally { provider.destroy(); }
