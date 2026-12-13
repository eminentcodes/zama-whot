import { getAddress, keccak256 } from 'ethers';
import { createConfig, ZamaSDK } from '@zama-fhe/sdk';
import { EthersProvider } from '@zama-fhe/sdk/ethers';
import { node, sepolia } from '@zama-fhe/sdk/node';

export async function matchesDeployment(provider, manifest, artifact) {
  const [network, code, receipt] = await Promise.all([
    provider.getNetwork(), provider.getCode(manifest.address), provider.getTransactionReceipt(manifest.transactionHash),
  ]);
  return Number(network.chainId) === sepolia.id && manifest.chainId === sepolia.id && receipt?.status === 1 && receipt.contractAddress &&
    getAddress(receipt.contractAddress) === getAddress(manifest.address) && receipt.blockNumber === manifest.blockNumber &&
    keccak256(code) === keccak256(artifact.runtime) && manifest.runtimeHash === keccak256(code);
}

export function publicRelayer(provider, env) {
  if (!env.RELAYER_API_KEY) return null;
  const chain = { ...sepolia, network: env.SEPOLIA_RPC_URL, auth: { __type: 'ApiKeyHeader', value: env.RELAYER_API_KEY } };
  return new ZamaSDK(createConfig({ provider: new EthersProvider({ provider }), chains: [chain], relayers: { [chain.id]: node({ timeout: 45000 }) }, telemetry: false }));
}
