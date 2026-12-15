import { codeHash } from './code-hash.js';

export const explorer = 'https://sepolia.etherscan.io';

export async function walletAtTable(table, session) {
  const { BrowserProvider, Contract } = await import('ethers');
  const { selected, address } = session.getSnapshot();
  if (!selected || !address) throw new Error('Connect your wallet before playing.');
  if (Number(await selected.provider.request({ method: 'eth_chainId' })) !== table.chainId) throw new Error('Switch your wallet to Sepolia before playing.');
  const provider = new BrowserProvider(selected.provider);
  if (codeHash(await provider.getCode(table.address), table.immutable) !== table.runtimeHash) throw new Error('The contract code in your wallet does not match this table. Check the network.');
  const contract = new Contract(table.address, table.abi, provider);
  return { provider, contract, address, selected };
}

export async function checkMove(move, { provider, address }) {
  const receipt = await provider.getTransactionReceipt(move.hash);
  if (receipt) return { finished: true, latest: receipt.status === 1 && move.open === true, note: receipt.status === 1 ? '' : 'That transaction did not go through. The confirmed table is unchanged.' };
  if ((await provider.getTransactionCount(address, 'latest')) > move.nonce) return { finished: true, latest: move.open === true, note: 'Your wallet used that nonce. Check the confirmed table.' };
  if (Date.now() - move.submittedAt > 180000 && !(await provider.getTransaction(move.hash))) return { finished: true, note: 'Your wallet no longer sees that transaction. Check the explorer before submitting again.' };
  return { finished: false, note: 'Transaction sent. Refresh to check for a receipt.' };
}
