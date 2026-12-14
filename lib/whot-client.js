import { walletAtTable } from './evm-client.js';

export async function whotRead(path, signal, post = false) {
  const response = await fetch(`/api/whot${path}`, { cache: 'no-store', signal, ...(post && { method: 'POST', headers: { 'content-type': 'application/json' } }) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'The table did not answer.');
  return body;
}

export async function handReader(ethereum) {
  const [{ ZamaSDK }, { createConfig }, { web }, { sepolia }] = await Promise.all([import('@zama-fhe/sdk'), import('@zama-fhe/sdk/ethers'), import('@zama-fhe/sdk/web'), import('@zama-fhe/sdk/chains')]);
  const chain = { ...sepolia, network: ethereum, relayerUrl: `${location.origin}/api/whot/relayer` };
  return new ZamaSDK(createConfig({ ethereum, chains: [chain], relayers: { [chain.id]: web({ offloadEncrypt: false, timeout: 45000 }) }, telemetry: false }));
}

export async function encryptedStake(sdk, table, user, amount) {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ type: 'euint64', value: BigInt(amount) * 1_000_000n }],
    contractAddress: table,
    userAddress: user,
  });
  return { amount: encryptedValues[0], proof: inputProof };
}

export async function chipBalance(sdk, chip, owner) {
  return sdk.createToken(chip).balanceOf(owner);
}

export async function signedTable(info, wallet, signal) {
  const { provider, contract, address, selected } = await walletAtTable(info, wallet.session);
  const signer = await provider.getSigner(address);
  signal.throwIfAborted();
  const current = wallet.session.getSnapshot();
  if (current.address !== address || current.selected !== selected || current.chainId !== info.chainId) throw new Error('Your wallet changed. Check your seat and try again.');
  return contract.connect(signer);
}

export function openedRoom(contract, receipt) {
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== contract.target.toLowerCase()) continue;
    const event = contract.interface.parseLog(log);
    if (event?.name === 'RoomOpened') return event.args.roomId.toString();
  }
  throw new Error('No table number in this opening receipt.');
}
