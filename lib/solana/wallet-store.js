import { Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import bs58 from 'bs58';
import { connection, lamports } from './chain';

const CHOICE = 'whot:solana-wallet';
const BURNER = 'whot:burner-key';

const initial = { wallets: [], selected: null, address: null, connecting: false, error: '' };

function readKey() {
  try {
    const stored = localStorage.getItem(BURNER);
    if (!stored) return null;
    const bytes = bs58.decode(stored);
    return bytes.length === 64 ? Keypair.fromSecretKey(bytes) : null;
  } catch {
    return null;
  }
}

function writeKey(keypair) {
  try { localStorage.setItem(BURNER, bs58.encode(keypair.secretKey)); } catch {}
}

export function forgetBurner() {
  try { localStorage.removeItem(BURNER); } catch {}
}

export function burnerKeypair() {
  let keypair = readKey();
  if (!keypair) {
    keypair = Keypair.generate();
    writeKey(keypair);
  }
  return keypair;
}

// Both Phantom and Solflare expose the same three calls. Backpack answers
// connect() with either a key or an object, so the adapter normalises both.
function injected(id, name, wallet) {
  const wrap = {
    id,
    name,
    guest: false,
    provider: wallet,
    async connect() {
      const answer = await wallet.connect();
      const key = answer?.publicKey ?? answer;
      if (!key) throw new Error(`${name} did not share an account.`);
      return new PublicKey(key);
    },
    async disconnect() {
      await wallet.disconnect?.();
    },
    async signTransaction(transaction) {
      return wallet.signTransaction(transaction);
    },
    async signAllTransactions(transactions) {
      if (wallet.signAllTransactions) return wallet.signAllTransactions(transactions);
      return Promise.all(transactions.map(tx => wallet.signTransaction(tx)));
    },
    async signMessage(message) {
      const answer = await wallet.signMessage(message, 'utf8');
      return answer?.signature ?? answer;
    },
  };
  return wrap;
}

export function discover() {
  if (typeof window === 'undefined') return [];
  const found = [];
  const phantom = window.phantom?.solana ?? (window.solana?.isPhantom ? window.solana : null);
  if (phantom?.isPhantom || phantom?.connect) found.push(injected('phantom', 'Phantom', phantom));
  if (window.solflare?.isSolflare || window.solflare?.connect) found.push(injected('solflare', 'Solflare', window.solflare));
  const backpack = window.backpack ?? (window.solana?.isBackpack ? window.solana : null);
  if (backpack) found.push(injected('backpack', 'Backpack', backpack));
  return found;
}

export function createWalletStore() {
  const subscribers = new Set();
  let state = initial;
  let live = null;

  function update(fields) {
    state = { ...state, ...fields };
    subscribers.forEach(notify => notify());
  }

  function guestAdapter() {
    const keypair = burnerKeypair();
    return {
      id: 'guest',
      name: 'Guest key',
      guest: true,
      provider: null,
      publicKey: keypair.publicKey,
      async connect() { return keypair.publicKey; },
      async disconnect() {},
      async signTransaction(transaction) {
        transaction.partialSign(keypair);
        return transaction;
      },
      async signAllTransactions(transactions) {
        transactions.forEach(tx => tx.partialSign(keypair));
        return transactions;
      },
      async signMessage(message) {
        const nacl = (await import('tweetnacl')).default;
        return nacl.sign.detached(message, keypair.secretKey);
      },
    };
  }

  async function choose(adapter) {
    update({ connecting: true, error: '' });
    try {
      const address = await adapter.connect();
      live = adapter;
      try { localStorage.setItem(CHOICE, adapter.id); } catch {}
      update({ selected: adapter, address, connecting: false });
      return address;
    } catch (error) {
      update({ connecting: false, error: error.message || 'That wallet did not answer.' });
      throw error;
    }
  }

  async function useGuest() {
    const adapter = guestAdapter();
    await choose(adapter);
    try { localStorage.setItem(CHOICE, 'guest'); } catch {}
    return adapter.publicKey;
  }

  function forget() {
    live?.disconnect?.().catch(() => {});
    live = null;
    try { localStorage.removeItem(CHOICE); } catch {}
    update({ selected: null, address: null, error: '' });
  }

  async function restore() {
    const wallets = discover();
    update({ wallets });
    let remembered;
    try { remembered = localStorage.getItem(CHOICE); } catch {}
    if (!remembered) return;
    if (remembered === 'guest') {
      try { await choose(guestAdapter()); } catch {}
      return;
    }
    const match = wallets.find(wallet => wallet.id === remembered);
    if (!match) return;
    try {
      const answer = await match.provider.connect({ onlyIfTrusted: true });
      const key = answer?.publicKey ?? answer;
      if (!key) return;
      live = match;
      update({ selected: match, address: new PublicKey(key) });
    } catch {}
  }

  function subscribe(notify) {
    subscribers.add(notify);
    return () => subscribers.delete(notify);
  }

  return {
    subscribe,
    getSnapshot: () => state,
    serverSnapshot: initial,
    restore,
    choose,
    useGuest,
    forget,
    signer: () => live,
  };
}

// Devnet gives the burner enough to open a table and pay rent. The client
// waits for the balance to land so the first click after this is not a race.
export async function fundBurner(address, amount = 0.05) {
  const rpc = connection();
  const current = await rpc.getBalance(address);
  if (current >= lamports(amount) / 4) return current;
  const signature = await rpc.requestAirdrop(address, lamports(amount));
  const latest = await rpc.getLatestBlockhash();
  await rpc.confirmTransaction({ signature, ...latest }, 'confirmed');
  return rpc.getBalance(address);
}

export async function moveSol(from, to, amount) {
  const transaction = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports: lamports(amount) }),
  );
  const latest = await connection().getLatestBlockhash();
  transaction.feePayer = from;
  transaction.recentBlockhash = latest.blockhash;
  return transaction;
}
