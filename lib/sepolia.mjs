import { getAddress } from 'ethers';
import { createConfig, ZamaSDK } from '@zama-fhe/sdk';
import { EthersProvider } from '@zama-fhe/sdk/ethers';
import { node, sepolia } from '@zama-fhe/sdk/node';
import { codeHash, immutableRanges } from './code-hash.js';

export { codeHash, immutableRanges };

export async function matchesDeployment(provider, manifest, artifact) {
  const [network, code, receipt] = await Promise.all([
    provider.getNetwork(), provider.getCode(manifest.address), provider.getTransactionReceipt(manifest.transactionHash),
  ]);
  const ranges = immutableRanges(artifact);
  const live = codeHash(code, ranges);
  return Number(network.chainId) === sepolia.id && manifest.chainId === sepolia.id && receipt?.status === 1 && receipt.contractAddress &&
    getAddress(receipt.contractAddress) === getAddress(manifest.address) && receipt.blockNumber === manifest.blockNumber &&
    live === codeHash(artifact.runtime, ranges) && manifest.runtimeHash === live;
}

export function publicRelayer(provider, env) {
  const chain = { ...sepolia, network: env.SEPOLIA_RPC_URL };
  if (env.RELAYER_API_KEY) chain.auth = { __type: 'ApiKeyHeader', value: env.RELAYER_API_KEY };
  return new ZamaSDK(createConfig({ provider: new EthersProvider({ provider }), chains: [chain], relayers: { [chain.id]: node({ timeout: 45000 }) }, telemetry: false }));
}
