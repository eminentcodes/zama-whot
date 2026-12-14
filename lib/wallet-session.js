export const SEPOLIA = 11155111;
const choiceKey = 'arena:wallet-choice';
const initial = { choices: [], selected: null, address: null, chainId: null };
const validAddress = value => typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value);

export function createWalletSession() {
  const subscribers = new Set();
  let state = initial;
  let attempt = 0;
  let detach = () => {};
  function update(fields) {
    state = { ...state, ...fields };
    subscribers.forEach(notify => notify());
  }
  function forget() {
    const leaving = state.selected;
    attempt++;
    detach();
    try { localStorage.removeItem(choiceKey); } catch {}
    if (leaving?.guest) import('./guest-wallet.js').then(module => module.forgetGuest()).catch(() => {});
    update({ selected: null, address: null, chainId: null });
  }
  async function choose(record, prompt = true) {
    const ticket = ++attempt;
    const { provider } = record;
    const accounts = await provider.request({ method: prompt ? 'eth_requestAccounts' : 'eth_accounts' });
    if (ticket !== attempt) return;
    if (!validAddress(accounts?.[0])) {
      if (prompt) throw new Error('No account was shared. You can still browse the arena.');
      return;
    }
    const chainId = Number(await provider.request({ method: 'eth_chainId' }));
    if (ticket !== attempt) return;
    detach();
    const handlers = {
      accountsChanged: values => validAddress(values?.[0]) ? update({ address: values[0] }) : forget(),
      chainChanged: chain => update({ chainId: Number(chain) }),
      disconnect: forget,
    };
    Object.entries(handlers).forEach(([event, handle]) => provider.on?.(event, handle));
    detach = () => { Object.entries(handlers).forEach(([event, handle]) => provider.removeListener?.(event, handle)); detach = () => {}; };
    try { localStorage.setItem(choiceKey, record.hint); } catch {}
    update({ selected: record, address: accounts[0], chainId });
  }
  function discover() {
    let listening = true;
    function restoreGuest() {
      let remembered;
      try { remembered = localStorage.getItem(choiceKey); } catch {}
      if (remembered !== 'guest' || state.selected) return;
      const ticket = attempt;
      import('./guest-wallet.js').then(module => module.openGuest()).then(guest => {
        if (!listening || state.selected || ticket !== attempt) return;
        const record = { key: 'guest', hint: 'guest', name: 'Guest wallet', provider: guest.provider, guest: true };
        update({ selected: record, address: guest.address, chainId: SEPOLIA });
      }).catch(() => {});
    }
    function add(record) {
      if (typeof record.provider?.request !== 'function' || state.choices.some(item => item.provider === record.provider || item.key === record.key)) return;
      update({ choices: [...state.choices, record] });
      let remembered;
      try { remembered = localStorage.getItem(choiceKey); } catch {}
      if (record.hint === remembered) {
        const ticket = attempt;
        queueMicrotask(() => {
          if (listening && !state.selected && ticket === attempt) choose(record, false).catch(() => {});
        });
      }
    }
    function announce(event) {
      const { info, provider } = event.detail ?? {};
      if (typeof info?.uuid !== 'string' || typeof info?.name !== 'string') return;
      add({ key: info.uuid, hint: info.rdns || info.uuid, name: info.name.slice(0, 52), provider });
    }
    window.addEventListener('eip6963:announceProvider', announce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    if (!state.choices.length && window.ethereum) add({ key: 'injected', hint: 'injected', name: 'Browser wallet', provider: window.ethereum });
    restoreGuest();
    return () => { listening = false; window.removeEventListener('eip6963:announceProvider', announce); attempt++; detach(); state = initial; };
  }
  async function createGuest() {
    const ticket = ++attempt;
    const { openGuest } = await import('./guest-wallet.js');
    const guest = await openGuest();
    if (ticket !== attempt) return null;
    detach();
    const record = { key: 'guest', hint: 'guest', name: 'Guest wallet', provider: guest.provider, guest: true };
    try { localStorage.setItem(choiceKey, record.hint); } catch {}
    update({ selected: record, address: guest.address, chainId: SEPOLIA });
    return guest.address;
  }
  async function switchNetwork() {
    const record = state.selected;
    if (!record) throw new Error('Connect a wallet before switching networks.');
    await record.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0xaa36a7' }] });
    const chainId = Number(await record.provider.request({ method: 'eth_chainId' }));
    if (state.selected !== record) return;
    update({ chainId });
    if (chainId !== SEPOLIA) throw new Error('Select Ethereum Sepolia in your wallet.');
  }
  return {
    subscribe: notify => { subscribers.add(notify); return () => subscribers.delete(notify); },
    getSnapshot: () => state, serverSnapshot: () => initial,
    discover, choose, createGuest, forget, switchNetwork,
  };
}
