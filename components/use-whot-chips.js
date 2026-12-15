'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { chipBalance, handReader } from '../lib/whot-client';
import { walletAtTable } from '../lib/evm-client';

const explain = error => {
  if (error.code === 4001 || error.code === 'ACTION_REJECTED') return 'You cancelled that signature.';
  const message = error.shortMessage || error.message || '';
  if (/AlreadyTaken/i.test(message)) return 'Today’s 1,000 has already been claimed for this wallet. The next claim opens at 00:00 UTC, and practice stays free.';
  if (/insufficient funds/i.test(message)) return 'This wallet needs a little Sepolia gas before it can claim. Use the guest gas drip or top up the wallet.';
  return message || 'The chip contract did not answer.';
};

export function useWhotChips(info, wallet) {
  const [balance, setBalance] = useState(null), [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(''), [operator, setOperator] = useState(false);
  const [fetched, setFetched] = useState(null);
  const reader = useRef(null);
  const chip = (info ?? fetched)?.chip;
  const ready = Boolean(chip && wallet.address && wallet.chainId === 11155111);

  useEffect(() => {
    if (info) return;
    const signal = new AbortController();
    fetch('/api/whot', { cache: 'no-store', signal: signal.signal })
      .then(response => response.json())
      .then(table => { if (table?.chip) setFetched(table); })
      .catch(() => {});
    return () => signal.abort();
  }, [info]);

  useEffect(() => {
    setBalance(null); setOperator(false); setNotice('');
  }, [wallet.address, chip?.address]);

  useEffect(() => () => { reader.current?.terminate(); reader.current = null; }, []);

  const signer = useCallback(async () => {
    const { provider, contract, address, selected } = await walletAtTable(chip, wallet.session);
    const current = wallet.session.getSnapshot();
    if (current.address !== address || current.selected !== selected || current.chainId !== 11155111)
      throw new Error('Your wallet changed. Check the network and try again.');
    return { contract: contract.connect(await provider.getSigner(address)), address };
  }, [chip, wallet.session]);

  async function readBalance() {
    if (!ready) return null;
    setBusy(true); setNotice('');
    try {
      if (!reader.current) reader.current = await handReader(wallet.selected.provider);
      const value = await chipBalance(reader.current, chip.address, wallet.address);
      setBalance(value); return value;
    } catch (error) { setNotice(explain(error)); return null; }
    finally { setBusy(false); }
  }

  async function checkOperator() {
    if (!ready) return false;
    try {
      const { contract, address } = await signer();
      const value = Boolean(await contract.isOperator(address, (info ?? fetched).address));
      setOperator(value); return value;
    } catch (error) { setNotice(explain(error)); return false; }
  }

  async function faucet() {
    if (!ready || busy) return;
    setBusy(true); setNotice('Minting your sealed chips.');
    try {
      const { contract } = await signer();
      const transaction = await contract.faucet();
      const receipt = await transaction.wait();
      if (receipt.status !== 1) throw new Error('The faucet transaction did not go through.');
      setNotice('Chips minted. They are yours alone.');
      await readBalance();
    } catch (error) { setNotice(explain(error)); }
    finally { setBusy(false); }
  }

  async function allow() {
    if (!ready || busy) return false;
    setBusy(true); setNotice('Opening a chip window for this table.');
    try {
      const { contract } = await signer();
      const transaction = await contract.allowTable((info ?? fetched).address);
      const receipt = await transaction.wait();
      if (receipt.status !== 1) throw new Error('The approval did not go through.');
      setOperator(true); setNotice('This table can take a stake for 30 days.'); return true;
    } catch (error) { setNotice(explain(error)); return false; }
    finally { setBusy(false); }
  }

  const display = balance === null ? null : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(balance / 1_000_000n);
  return { ready, balance, display, busy, notice, operator, readBalance, checkOperator, faucet, allow };
}
