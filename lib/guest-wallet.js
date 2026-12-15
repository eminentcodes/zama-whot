// A throwaway Sepolia key kept in this browser. It is for test chips only,
// never for funds anyone cares about. The provider below is the small slice of
// EIP-1193 that wagmi-style libraries and the Zama SDK actually call.

const KEY = 'whot:guest-key';
const RPC = process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';

let live = null;

export function forgetGuest() {
  live = null;
  try { localStorage.removeItem(KEY); } catch {}
}

export async function openGuest() {
  if (live) return live;
  const { Wallet, JsonRpcProvider, getBytes } = await import('ethers');
  let key;
  try { key = localStorage.getItem(KEY); } catch {}
  if (!key || !/^0x[0-9a-f]{64}$/i.test(key)) {
    key = Wallet.createRandom().privateKey;
    try { localStorage.setItem(KEY, key); } catch {}
  }
  const wallet = new Wallet(key);
  let rpc, signer;
  function chain() { return rpc ??= new JsonRpcProvider(RPC, 11155111, { staticNetwork: true }); }
  function signerWithChain() { return signer ??= wallet.connect(chain()); }

  const provider = {
    guest: true,
    async request({ method, params = [] }) {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'net_version') return '11155111';
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [wallet.address];
      if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') return null;
      if (method === 'wallet_getPermissions' || method === 'wallet_requestPermissions') return [{ parentCapability: 'eth_accounts' }];
      if (method === 'eth_signTypedData_v4') {
        const raw = params[1] ?? params[0];
        const payload = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const types = { ...payload.types };
        delete types.EIP712Domain;
        return wallet.signTypedData(payload.domain, types, payload.message);
      }
      if (method === 'personal_sign') {
        const data = String(params[0]).toLowerCase() === wallet.address.toLowerCase() ? params[1] : params[0];
        return wallet.signMessage(typeof data === 'string' && data.startsWith('0x') ? getBytes(data) : data);
      }
      if (method === 'eth_sendTransaction') {
        const input = params[0] || {};
        const sent = await signerWithChain().sendTransaction({
          to: input.to,
          data: input.data,
          value: input.value ? BigInt(input.value) : undefined,
          gasLimit: input.gas ? BigInt(input.gas) : undefined,
          gasPrice: input.gasPrice ? BigInt(input.gasPrice) : undefined,
          maxFeePerGas: input.maxFeePerGas ? BigInt(input.maxFeePerGas) : undefined,
          maxPriorityFeePerGas: input.maxPriorityFeePerGas ? BigInt(input.maxPriorityFeePerGas) : undefined,
          nonce: input.nonce ? Number(BigInt(input.nonce)) : undefined,
        });
        return sent.hash;
      }
      return chain().send(method, params);
    },
    on() {},
    removeListener() {},
  };

  live = { address: wallet.address, provider, key };
  return live;
}
