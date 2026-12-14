'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useWallet } from './wallet';
import { useWhotTable } from './use-whot-table';
import { useWhotChips } from './use-whot-chips';
import { useWhotPractice } from './use-whot-practice';
import { WhotFelt } from './whot-felt';
import { OpponentSeat } from './whot-seat';
import { Face, HandFan, Pip } from './whot-cards';
import { useCardMotion } from './whot-motion';
import { BrandMark } from './brand';
import { Icon } from './ui';
import { cardSound, chime, isMuted, setMuted, wakeAudio } from '../lib/arcade-sound';
import { canMatch, readFace, seatEdge, whotPack, wildFace } from '../lib/whot-pack';

const guide = [7, 19, 42, 69, wildFace].map((face, slot) => ({ face, slot }));
const trim = address => `${address.slice(0, 4)}…${address.slice(-3)}`;

function seatName(room, seat, solo) {
  if (solo && seat === 1) return 'House dealer';
  const member = room?.players[seat];
  if (!member) return `Seat ${seat + 1}`;
  return /^0x[0-9a-f]{40}$/i.test(member) ? trim(member) : member;
}

function Gear() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem] fill-current"><path d="M10.6 2h2.8l.5 2.1c.6.2 1.2.5 1.7.9l2-.7 1.4 2.4-1.5 1.5c.1.6.1 1.2 0 1.8l1.5 1.5-1.4 2.4-2-.7c-.5.4-1.1.7-1.7.9l-.5 2.1h-2.8l-.5-2.1c-.6-.2-1.2-.5-1.7-.9l-2 .7-1.4-2.4 1.5-1.5a7.6 7.6 0 0 1 0-1.8L3.9 6.7l1.4-2.4 2 .7c.5-.4 1.1-.7 1.7-.9L10.6 2Zm1.4 5.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>;
}
function Info() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem] fill-current"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-1 6h2v7h-2v-7Zm0-3h2v2h-2V7Z"/></svg>;
}
function Note() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem] fill-current"><path d="M4 3h16v2H4V3Zm0 4h11v2H4V7Zm0 4h16v2H4v-2Zm0 4h9v2H4v-2Zm0 4h16v2H4v-2Z"/></svg>;
}
function Table({ id, wallet, initialStake = 100 }) {
  const chain = useWhotTable(id, wallet);
  const practice = useWhotPractice(wallet.address);
  const local = practice.active;
  const { info, receipt } = chain;
  const room = local ? practice.room : chain.room;
  const hand = local ? practice.hand : chain.hand;
  const busy = local ? practice.busy : chain.busy;
  const notice = local ? practice.notice : chain.notice;
  const act = local ? practice.act : chain.act;
  const chips = useWhotChips(info, wallet);
  const [mode, setMode] = useState('solo'), [selected, setSelected] = useState(null), [page, setPage] = useState(0), [call, setCall] = useState(0);
  const [copied, setCopied] = useState(''), [settings, setSettings] = useState(false), [notesOpen, setNotesOpen] = useState(false), [quiet, setQuiet] = useState(isMuted());
  const [seatChoice, setSeatChoice] = useState(2), [setup, setSetup] = useState(!id), [dealer, setDealer] = useState(true);
  const [paid, setPaid] = useState(false), [stake, setStake] = useState(initialStake), [autoResolve, setAutoResolve] = useState(true);
  const [setupNotice, setSetupNotice] = useState('');
  const [hint, setHint] = useState('');
  const [clock, setClock] = useState(0);
  const stage = useRef(null);
  const settleGuard = useRef(''), dealGuard = useRef(''), dealerGuard = useRef('');
  const solo = room?.solo ?? mode === 'solo';
  const seats = room?.seats ?? 2;
  const observer = local ? 0 : room?.players.findIndex(member => member.toLowerCase() === wallet.address?.toLowerCase()) ?? -1;
  const watching = Boolean(room && observer < 0);
  const shuffle = useCardMotion(stage, room, observer);
  const count = observer >= 0 ? room.counts[observer] : 0;
  const knownHand = count > 0 && hand.length === count;
  const cards = !id && !local ? guide : knownHand ? hand : Array.from({ length: count }, (_, slot) => ({ slot }));
  const pick = cards.find(card => card.slot === selected), face = pick?.face;
  const myTurn = observer >= 0 && room?.phase === 'playing' && room.turn === observer;
  const legal = myTurn && !room.debt && Number.isInteger(face) && canMatch(face, room.top, room.suit);
  const noMatch = myTurn && !room.debt && knownHand && !hand.some(card => canMatch(card.face, room.top, room.suit));
  const choice = Number.isInteger(face) ? readFace(face) : null;
  const preview = !id && !local;
  const handCount = preview ? cards.length : count;
  const discard = room?.top ?? guide[0].face;
  const stock = room?.stock ?? 54;
  const turnLabel = myTurn ? 'Your Turn' : room ? seatName(room, room.turn, solo) : 'Your Turn';
  const tableReason = !local && info?.reason && !info.playable ? info.reason : '';
  const elapsed = room?.movedAt ? Math.max(0, clock - room.movedAt) : 0;

  function take(kind, ...args) {
    wakeAudio(); setHint('');
    const result = act(kind, ...args);
    if (local && ['play', 'draw', 'deal'].includes(kind)) setSelected(null);
    return result;
  }
  function select(card) {
    wakeAudio(); cardSound('deal');
    if (room?.phase !== 'playing') return;
    if (!local && id && !knownHand) { take('hand'); return; }
    setSelected(card.slot);
    if (knownHand) setHint(room.debt ? `Pick ${room.debt} from the market first.` : canMatch(card.face, room.top, room.suit) ? '' : 'That card does not match the shape or number on the table.');
  }
  async function chipsReady() {
    if (wallet.chainId !== 11155111) {
      try { await wallet.session.switchNetwork(); }
      catch { setSetupNotice('Select Ethereum Sepolia in your wallet first.'); return false; }
    }
    let allowed = chips.operator || await chips.checkOperator();
    if (!allowed) allowed = await chips.allow();
    if (!allowed) { setSetupNotice(chips.notice || 'Chip approval did not finish.'); return false; }
    const balance = chips.balance ?? await chips.readBalance();
    if (balance !== null && balance < BigInt(stake) * 1_000_000n) {
      setSetupNotice('That stake is above your sealed balance. Claim today’s 1,000, or play a free practice hand until the claim resets at 00:00 UTC.');
      return false;
    }
    setSetupNotice('');
    return true;
  }
  async function start(dealer) {
    wakeAudio();
    if (!wallet.address && !(dealer && info && !info.playable)) { wallet.openWallet(); return; }
    if (!info) { setSetupNotice('Still checking the table. Give it a second, then try again.'); return; }
    if (dealer && !info.playable) {
      practice.begin(); setMode('solo'); setSetup(false); setSetupNotice('');
      return;
    }
    if (!dealer && !info.playable) {
      setSetupNotice('Friends tables need the Sepolia contract. Solo deals right now.');
      return;
    }
    if (!dealer && paid && !(await chipsReady())) return;
    setMode(dealer ? 'solo' : 'friends');
    const opened = dealer ? await take('open', true, 2) : paid ? await take('openPaid', seatChoice, stake) : await take('open', false, seatChoice);
    if (opened) setSetup(false);
  }
  async function joinSeat() {
    wakeAudio();
    if (!room.paid) { take('join'); return; }
    if (!(await chipsReady())) return;
    take('joinPaid', stake);
  }
  async function invite() {
    const link = `${location.origin}/table?room=${id}${room?.paid ? `&stake=${stake}` : ''}`;
    try { await navigator.clipboard.writeText(link); setCopied('Table link copied.'); } catch { setCopied(link); }
  }
  function newTable() {
    setSelected(null); setHint(''); setCall(0);
    if (local) { practice.reset(); setSetup(true); return; }
    window.location.assign('/table');
  }
  function toggleSound() {
    const next = !isMuted(); setMuted(next); setQuiet(next);
    if (!next) { wakeAudio(); cardSound('shuffle'); }
  }

  useEffect(() => {
    const tick = () => setClock(Math.floor(Date.now() / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (local && info?.playable) {
      practice.reset(); setSetup(true); setSelected(null); setHint('');
    }
  }, [local, info?.playable, practice.reset]);

  useEffect(() => {
    if (!autoResolve || !room || busy || (observer !== 0 && observer !== room.turn)) return;
    if (room.phase === 'revealing') {
      const key = String(room.reveal ?? room.id);
      if (settleGuard.current === key) return;
      settleGuard.current = key;
      take('settle');
    }
  }, [autoResolve, room?.phase, room?.reveal, room?.id, room?.turn, observer, busy]);

  useEffect(() => {
    if (!autoResolve || !room || busy || observer !== 0 || room.phase !== 'dealing') return;
    const key = `${room.id}:${room.dealt}`;
    if (dealGuard.current === key) return;
    dealGuard.current = key;
    const timer = setTimeout(() => take('deal', 6), 350);
    return () => clearTimeout(timer);
  }, [autoResolve, room?.phase, room?.dealt, room?.id, observer, busy]);

  useEffect(() => {
    if (!autoResolve || !room || busy || observer !== 0 || room.phase !== 'playing' || !room.solo || room.turn !== 1) return;
    const key = `${room.id}:${room.dealt}:${room.turn}:${room.top}:${room.counts.join('.')}`;
    if (dealerGuard.current === key) return;
    dealerGuard.current = key;
    const timer = setTimeout(() => take('dealer'), 800);
    return () => clearTimeout(timer);
  }, [autoResolve, room?.phase, room?.dealt, room?.turn, room?.top, room?.counts, room?.solo, room?.id, observer, busy]);

  let caption = 'Five cards each. Match the shape or number.';
  if (room) {
    if (room.phase === 'seating') caption = `${room.joined} of ${seats} seats filled. Share the table link.`;
    else if (room.phase === 'dealing') caption = `${room.dealt} of ${seats * 5} cards dealt. The first discard comes last.`;
    else if (room.phase === 'revealing') caption = 'The move is locked. Check its signed reveal.';
    else if (room.phase === 'void') caption = 'Void draw. No winner and no chips at stake.';
    else if (room.phase === 'finished') caption = room.winner === 255 ? 'Empty market. The table ends in a draw.' : `${room.winner === observer ? 'You win' : `${seatName(room, room.winner, solo)} wins`} with an empty hand.`;
    else caption = `${myTurn ? 'Your turn' : `${seatName(room, room.turn, solo)} to play`}. ${room.debt ? `Pick ${room.debt} from the market.` : `Called shape: ${whotPack[room.suit]?.name}.`}`;
  }

  return <div data-whot-app className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#17188c] text-white [padding-top:env(safe-area-inset-top)] [padding-bottom:env(safe-area-inset-bottom)]">
    <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between px-3 pt-[max(.8rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5">
      <div className="pointer-events-auto flex items-center gap-2">
        <Link href="/" aria-label="Back to the entrance" className="grid size-10 place-items-center rounded-[10px] border border-[#6b6df0] bg-[#2425a8] text-white shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-transform motion-safe:hover:-translate-y-0.5 sm:size-11"><span className="scale-[.78]"><BrandMark label={false} /></span></Link>
      </div>
      <div className="pointer-events-auto flex items-center gap-2">
        <button type="button" data-wallet="" onClick={wallet.openWallet} className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#6b6df0] bg-[#2425a8] px-3 text-[11px] font-semibold text-[#eeeefe] shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-[transform,border-color] hover:border-gold motion-safe:hover:-translate-y-0.5 sm:h-11 sm:text-xs"><Icon name="wallet" className="text-gold" />{wallet.address ? `${wallet.address.slice(0, 5)}…${wallet.address.slice(-4)}` : 'Connect'}</button>
        <button type="button" aria-label="Table settings" aria-expanded={settings} onClick={() => { setSettings(value => !value); setNotesOpen(false); }} className="grid size-10 place-items-center rounded-[10px] border border-[#6b6df0] bg-[#2425a8] text-[#d7d8ff] shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-[transform,color] hover:text-white motion-safe:hover:-translate-y-0.5 sm:size-11"><Gear /></button>
      </div>
    </header>

    <div className="relative min-h-0 flex-1">
      <div ref={stage} data-whot-world="" data-live={room ? 'true' : undefined} className="whot-stage table-arrive !h-full !min-h-0">
        <WhotFelt />
        <span aria-hidden="true" className="table-seam-x" />
        <span aria-hidden="true" className="table-seam-y" />
        {local && <span className="pointer-events-none absolute top-1 left-1/2 z-30 hidden -translate-x-1/2 rounded-full border border-[#9cf8ff4d] bg-[#101169d9] px-2.5 py-1 text-[9px] font-semibold tracking-[.18em] text-[#9cf8ff] uppercase backdrop-blur md:block">Practice table</span>}

        <div className="absolute inset-0 z-10">
          {Array.from({ length: seats }, (_, seat) => {
            const edge = seatEdge(seat, observer, seats);
            return edge === 'south' && !watching ? null : <OpponentSeat key={seat} edge={edge} study={preview} name={seatName(room, seat, solo)} count={room?.counts[seat] ?? 0} current={room?.phase === 'playing' && room.turn === seat} />;
          })}

          <div data-piles="" className="absolute inset-x-0 top-[43%] z-10 flex -translate-y-1/2 items-center justify-center gap-[clamp(18px,3vw,52px)]">
            <div className="relative flex flex-col items-center">
              <button type="button" data-deck="" data-packet="" disabled={!myTurn || busy} onClick={() => take('draw')} aria-label={`Market deck, ${stock} cards left. ${room?.debt ? `Pick ${room.debt}` : 'Draw a card'}`} className="market-pack group relative grid place-items-center transition-transform motion-safe:enabled:hover:-translate-y-1 disabled:cursor-default">
                <span className="relative z-10 grid size-[42%] place-items-center rounded-full border border-white/45 bg-[#c9274d]/55 text-[clamp(11px,1.35vw,17px)] font-semibold tabular-nums text-white shadow-[inset_0_1px_0_#ff9bad]">{stock}</span>
              </button>
              <span className="felt-letter absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap">Market</span>
            </div>

            <div className="turn-cluster" role="status" aria-label={`${turnLabel}. ${caption}`}>
              <span className="turn-copy">{turnLabel}</span>
              <span className="turn-meter" aria-hidden="true" />
              <span className="turn-time">{room ? `${elapsed}s` : 'Ready'}</span>
            </div>

            <div className="relative flex flex-col items-center">
              <div data-discard="" aria-label={room?.top ? `Discard ${readFace(room.top).suit} ${readFace(room.top).rank}` : 'Discard preview'} className="aspect-[2/3] w-(--discard-w) rotate-[-1.5deg] rounded-[3.5%] bg-white p-0 shadow-[0_3px_0_#e2dfee,0_18px_34px_#08083d6b]">
                <Face code={discard} />
              </div>
              <span className="felt-letter absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap">{room?.top ? 'Discard' : 'Pack preview'}</span>
            </div>
          </div>

          {!watching && <HandFan cards={cards} selected={selected} select={select} activePage={page} pageTo={setPage} label={preview ? 'Pack preview · not a dealt hand' : count ? `Your hand · ${count} cards` : 'Your seat'} />}

          <div className="player-plate flex items-center gap-2 rounded-[.7rem] border border-[#7fe6ff66] bg-[#0f6a9ef2] py-1.5 pr-3 pl-1.5 shadow-[0_10px_26px_#07073e73,inset_0_1px_0_#ffffff33] backdrop-blur-md">
            <span className="seat-avatar !size-8 !rounded-[.4rem] !bg-[linear-gradient(150deg,#63e8f2,#0d7fa8)] !text-[11px] !text-[#062f49]">{(wallet.address ? wallet.address.slice(2, 3) : 'Y').toUpperCase()}</span>
            <span className="flex flex-col text-left">
              <span className="text-[9px] leading-none font-semibold tracking-[.12em] text-[#bdf6ff] uppercase">Me</span>
              <span className="mt-1 text-[11px] leading-none font-semibold tabular-nums text-white">{handCount} {handCount === 1 ? 'Card' : 'Cards'}</span>
            </span>
          </div>

          <button type="button" aria-label="Open table notes" aria-expanded={notesOpen} onClick={() => { setNotesOpen(value => !value); setSettings(false); }} className="absolute bottom-[2.4rem] left-[2%] z-20 grid size-10 place-items-center rounded-[.7rem] border border-[#7f83ff] bg-[#2129a8] text-[#c8caff] shadow-[0_3px_0_#12126a,0_10px_22px_#07073e66] transition-transform hover:text-white motion-safe:hover:-translate-y-0.5"><Note /></button>

          <Link href="/fairness" aria-label="How the encryption works" className="absolute right-[2%] bottom-[2.4rem] z-20 grid size-10 place-items-center rounded-[.7rem] border border-[#7f83ff] bg-[#2129a8] text-[#c8caff] shadow-[0_3px_0_#12126a,0_10px_22px_#07073e66] transition-transform hover:text-white motion-safe:hover:-translate-y-0.5"><Info /></Link>
        </div>

        <div className="pointer-events-none absolute inset-x-0 z-30 flex flex-col items-center gap-1.5 px-4" style={{ bottom: 'calc(5.4rem + var(--face-w) * 1.5 + 1.6rem)' }}>
          {legal && face === wildFace && <div role="group" aria-label="Call a shape" className="pointer-events-auto flex flex-wrap justify-center gap-1 rounded-xl border border-[#6b6df0] bg-[#101169e6] p-1 shadow-[0_10px_30px_#07073e80] backdrop-blur">{whotPack.map((item, index) => <button key={item.name} aria-label={`Call ${item.name}`} aria-pressed={call === index} onClick={() => setCall(index)} className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[10px] font-semibold text-[#cfd0ff] transition-colors aria-pressed:bg-gold aria-pressed:text-night"><span className="block size-3.5"><Pip suit={item.name} /></span>{item.name}</button>)}</div>}
          {notice || copied || hint || noMatch ? <p role="status" className="pointer-events-auto max-w-[min(90vw,34rem)] rounded-full border border-[#6b6df0] bg-[#101169e8] px-3 py-1.5 text-center text-[11px] leading-snug text-[#e4e4ff] shadow-[0_8px_24px_#07073e73] backdrop-blur">{notice || copied || hint || 'No card matches. Draw from the market.'}</p> : tableReason ? <p className="pointer-events-auto rounded-full border border-[#ff7c9273] bg-[#3b0d2be8] px-3 py-1.5 text-[11px] text-[#ffd8df]">{tableReason}</p> : null}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-1.5 px-4">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5">
            {!preview && <>
              {room?.phase === 'seating' && observer < 0 && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" onClick={joinSeat} disabled={busy}>{room.paid ? `Join for ${stake} cWHOT` : 'Join this table'}</button>}
              {room?.phase === 'dealing' && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('deal', 1)}>Deal next card</button>}
              {myTurn && knownHand && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy || !legal} onClick={() => take('play', pick.slot, face, call)}>{choice ? `Play ${choice.suit} ${choice.rank}` : 'Pick a card'}</button>}
              {room?.phase === 'playing' && solo && room.turn === 1 && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('dealer')}>Dealer’s move</button>}
              {room?.phase === 'revealing' && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('settle')}>Check the reveal</button>}
              {['finished', 'void'].includes(room?.phase) && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" onClick={newTable}>New table</button>}
              {count > 0 && !knownHand && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy} onClick={() => take('hand')}>Turn up my hand</button>}
              {myTurn && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy} onClick={() => take('draw')}>{room?.debt ? `Pick ${room.debt}` : 'Draw'}</button>}
              {room?.phase === 'dealing' && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy} onClick={() => take('deal', 3)}>Deal a packet</button>}
              {room && !solo && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff]" onClick={invite}>Copy invite <Icon name="copy" /></button>}
            </>}
          </div>
        </div>

        {setup && <div role="dialog" aria-modal="true" aria-label="Set up a table" className="absolute inset-0 z-[70] grid place-items-center overflow-y-auto bg-[#0a0a48d9] p-4 backdrop-blur-[6px]">
          <div className="table-arrive w-[min(38rem,94vw)] rounded-[1.6rem] border border-[#7d80ff] bg-[linear-gradient(160deg,#1e1fa0,#121270)] p-6 text-white shadow-[0_34px_100px_#020220cc,inset_0_1px_0_#ffffff26] sm:p-8">
            <p className="text-[10px] font-semibold tracking-[.22em] text-[#9cf8ff] uppercase">Whot · {info === null ? 'Checking the table' : info.playable ? 'Sepolia' : 'Practice'}</p>
            <h2 className="mt-3 font-display text-[clamp(2rem,5vw,3rem)] leading-[.95] font-semibold tracking-[-.03em]">Set the table</h2>
            <p className="mt-3 max-w-[42ch] text-[13px] leading-relaxed text-[#c3c4ff]">{info && !info.playable ? 'Five cards each, dealt from a freshly shuffled pack. Practice hands run on this device with the full rules.' : 'Five cards each, dealt from a sealed shoe. Pick who sits across from you.'}</p>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <button type="button" aria-pressed={dealer} onClick={() => { setDealer(true); setSeatChoice(2); }} className="group rounded-xl border-2 border-[#8f92ff] bg-[#2425a8] p-4 text-left transition-[transform,border-color] hover:-translate-y-0.5 hover:border-gold aria-pressed:border-gold aria-pressed:bg-[#2f30be]">
                <span className="grid size-10 place-items-center rounded-lg bg-[#0f6a9e] text-base font-semibold">D</span>
                <span className="mt-3 block text-sm font-semibold">Solo</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-[#bfc0ff]">You and the dealer. It plays the hand it was dealt.</span>
              </button>
              <button type="button" aria-pressed={!dealer} onClick={() => setDealer(false)} className="group rounded-xl border-2 border-[#8f92ff] bg-[#2425a8] p-4 text-left transition-[transform,border-color] hover:-translate-y-0.5 hover:border-gold aria-pressed:border-gold aria-pressed:bg-[#2f30be]">
                <span className="grid size-10 place-items-center rounded-lg bg-[#a02c62] text-base font-semibold">2</span>
                <span className="mt-3 block text-sm font-semibold">With friends</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-[#bfc0ff]">Open a seat and send the link to everyone else.</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <span className="text-[11px] font-semibold tracking-[.14em] text-[#9cf8ff] uppercase">Seats</span>
              <div role="group" aria-label="Seat count" className="flex rounded-lg border border-[#6b6df0] bg-[#14157b] p-0.5">
                {[2, 4].map(value => <button key={value} type="button" disabled={dealer && value === 4} aria-pressed={(dealer ? 2 : seatChoice) === value} onClick={() => setSeatChoice(value)} className="min-h-8 rounded-md px-4 text-xs font-semibold text-[#c9caff] transition-colors aria-pressed:bg-gold aria-pressed:text-night disabled:opacity-35">{value}</button>)}
              </div>
            </div>

            {info && !info.playable && <p className="mt-2.5 rounded-xl border border-[#ffd1664d] bg-[#3b2a0d59] px-4 py-3 text-[11px] leading-relaxed text-[#ffe4a3]">
              The Sepolia contract is not connected to this build yet, so Solo deals a practice hand here. Same rules, no chips. Friends tables and cWHOT wake up once the table is deployed.
            </p>}

            <div className={`mt-2.5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-opacity ${dealer ? 'opacity-45' : ''}`}>
              <button type="button" disabled={dealer} onClick={() => { const next = !paid; setPaid(next); setSetupNotice(''); if (next) void chips.checkOperator(); }} className="flex w-full items-center justify-between text-left">
                <span><span className="block text-sm font-semibold text-white">Chips on the table</span><span className="mt-0.5 block text-[11px] text-[#bfc0ff]">Friends only. Both seats put in the same stake.</span></span>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${paid ? 'border-gold bg-gold text-night' : 'border-white/20 text-[#c9caff]'}`}>{paid ? 'On' : 'Off'}</span>
              </button>
              {!dealer && paid && <>
                <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Stake">
                  {[25, 100, 250, 500].map(value => <button key={value} type="button" aria-pressed={stake === value} onClick={() => setStake(value)} className="min-h-8 rounded-md border border-[#6b6df0] px-3 text-[11px] font-semibold text-[#d7d8ff] aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:text-night">{value}</button>)}
                  <span className="ml-auto text-[10px] text-[#9b9de8]">cWHOT</span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-gold">{chips.display ?? 'Hidden'}</span>
                  <button type="button" disabled={chips.busy} onClick={chips.readBalance} className="min-h-7 rounded-md border border-[#6b6df0] px-2 font-semibold text-[#d7d8ff] disabled:opacity-50">Reveal</button>
                  <button type="button" disabled={chips.busy} onClick={chips.faucet} className="min-h-7 rounded-md bg-gold px-2 font-semibold text-night disabled:opacity-50">Claim 1,000</button>
                  <span className={`ml-auto ${chips.operator ? 'text-[#9cf8ff]' : 'text-[#c9caff]'}`}>{chips.operator ? 'Table approved' : 'Approval needed'}</span>
                </div>
                {chips.notice && <p role="status" className="mt-2 text-[11px] leading-snug text-[#9cf8ff]">{chips.notice}</p>}
              </>}
            </div>

            {info?.chip && wallet.address && !paid && <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <span className="min-w-40 flex-1"><span className="block text-xs font-semibold text-white">First seat?</span><span className="mt-0.5 block text-[11px] leading-relaxed text-[#bfc0ff]">One claim of 1,000 cWHOT per wallet per UTC day. If today’s claim is gone, practice stays free.</span></span>
              <span className="text-[11px] font-semibold text-gold">{chips.display ?? 'Hidden'}</span>
              <button type="button" disabled={chips.busy} onClick={chips.faucet} className="min-h-8 rounded-md bg-gold px-2.5 text-[11px] font-semibold text-night disabled:opacity-50">Claim 1,000</button>
              <button type="button" disabled={chips.busy} onClick={chips.readBalance} className="min-h-8 rounded-md border border-[#6b6df0] px-2.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50">Reveal</button>
            </div>}
            {!paid && chips.notice && <p role="status" className="mt-2 text-[11px] leading-snug text-[#9cf8ff]">{chips.notice}</p>}

            <p className="mt-4 text-[11px] leading-relaxed text-[#9b9de8]">{info && !info.playable ? 'Practice deals locally. No wallet, no gas, no chips.' : wallet.address ? 'Your wallet holds the only key to your hand.' : 'Connect a wallet and it signs for your cards. Nothing about your hand is public.'}</p>
            {setupNotice && <p role="status" className="mt-2 text-[11px] leading-snug text-[#ffd8df]">{setupNotice}</p>}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={() => start(dealer)} className="primary min-h-11 rounded-xl px-5 text-sm">{dealer && info && !info.playable ? (wallet.address ? 'Practice at this table' : 'Practice now') : wallet.address ? 'Take a seat' : 'Connect to sit'} <Icon name="arrow-right" /></button>
              {!wallet.address && info?.playable && <button type="button" onClick={wallet.openWallet} className="min-h-11 rounded-xl border border-[#6b6df0] bg-[#17178d] px-4 text-xs font-semibold text-[#d7d8ff] hover:border-[#9cf8ff] hover:text-white">Use a guest wallet</button>}
              <Link href="/" onClick={() => chime('desk')} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#6b6df0] bg-[#17178d] px-4 text-xs font-semibold text-[#d7d8ff] hover:border-[#9cf8ff] hover:text-white">Back to the arcade</Link>
            </div>
          </div>
        </div>}

        {local && room && ['finished', 'void'].includes(room.phase) && <div className="absolute inset-0 z-[65] grid place-items-center bg-[#07073e73] p-4 backdrop-blur-[2px]">
          <div className="table-arrive w-[min(26rem,92vw)] rounded-[1.4rem] border border-[#7d80ff] bg-[linear-gradient(160deg,#1e1fa0,#121270)] p-6 text-center shadow-[0_28px_80px_#020220cc,inset_0_1px_0_#ffffff26]">
            <p className="text-[10px] font-semibold tracking-[.22em] text-[#9cf8ff] uppercase">{room.phase === 'void' ? 'Market empty' : 'Hand finished'}</p>
            <h2 className="mt-2 font-display text-[clamp(1.7rem,4vw,2.4rem)] leading-tight font-semibold">{room.phase === 'void' ? 'Nobody takes this one' : room.winner === 0 ? 'You emptied your hand' : 'The dealer got there first'}</h2>
            <p className="mt-2 text-[12px] leading-relaxed text-[#c3c4ff]">{room.phase === 'void' ? 'The market ran dry before either hand was cleared. The cards go back in the pack.' : room.winner === 0 ? 'Five cards down and the table is yours. Take the next hand while the pack is warm.' : 'The dealer laid its last card first. Shuffle up and take another run at it.'}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => { practice.begin(); setSelected(null); setHint(''); setCall(0); }} className="primary min-h-10 rounded-xl px-4 text-xs">Deal again</button>
              <button type="button" onClick={() => { practice.reset(); setSetup(true); }} className="min-h-10 rounded-xl border border-[#6b6df0] bg-[#17178d] px-4 text-xs font-semibold text-[#d7d8ff] hover:border-[#9cf8ff] hover:text-white">Leave table</button>
            </div>
          </div>
        </div>}

        {settings && <aside role="dialog" aria-label="Table settings" className="absolute top-[4.6rem] right-3 z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-[#6b6df0] bg-[#101069f2] p-3 text-xs text-[#d7d8ff] shadow-[0_20px_60px_#05053b99] backdrop-blur-xl sm:top-[5.8rem] sm:right-5">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Table settings</h2><button onClick={() => setSettings(false)} aria-label="Close table settings" className="grid size-8 place-items-center rounded-md hover:bg-white/10"><Icon name="x" /></button></div>
          <button type="button" onClick={toggleSound} className="mt-3 flex min-h-10 w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 text-left"><span>Sound</span><span className="font-semibold text-gold">{quiet ? 'Off' : 'On'}</span></button>
          <button type="button" onClick={() => setAutoResolve(value => !value)} className="mt-2 flex min-h-10 w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 text-left"><span>Resolve moves automatically</span><span className="font-semibold text-gold">{autoResolve ? 'On' : 'Off'}</span></button>
          {info?.chip && <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between gap-2"><p className="font-semibold text-white">Sealed chips</p><span className="text-gold">{chips.display ?? 'Hidden'}</span></div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#b9baff]">Your cWHOT balance stays encrypted until your wallet asks to read it.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" disabled={chips.busy} onClick={chips.readBalance} className="min-h-8 rounded-md border border-[#6b6df0] px-2.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50">Reveal balance</button>
              <button type="button" disabled={chips.busy} onClick={chips.faucet} className="min-h-8 rounded-md bg-gold px-2.5 text-[11px] font-semibold text-night disabled:opacity-50">Claim 1,000</button>
            </div>
            {chips.notice && <p role="status" className="mt-2 text-[11px] leading-snug text-[#9cf8ff]">{chips.notice}</p>}
          </div>}
          <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 leading-relaxed"><p className="font-semibold text-white">What stays sealed</p><p className="mt-1 text-[#b9baff]">Your hand and the market are encrypted onchain. Your wallet signs to turn up only your own cards. The discard, seat counts and called shape are public.</p>{room?.reveal && <p className="mt-2 break-all text-[10px] text-[#8f91e8]">Reveal handle {room.reveal}</p>}{receipt && <a className="mt-2 inline-flex items-center gap-1 font-semibold text-[#9cf8ff]" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/tx/${receipt}`}>Sepolia receipt <Icon name="arrow-up-right" /></a>}</div>
          <Link href="/fairness" className="mt-3 flex min-h-10 items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3"><span>How the encryption works</span><Icon name="arrow-up-right" /></Link>
          <Link href="/" className="mt-2 flex min-h-10 items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3"><span>Leave the table</span><Icon name="arrow-up-right" /></Link>
        </aside>}

        {notesOpen && <aside role="dialog" aria-label="Table notes" className="absolute bottom-[5.3rem] left-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] rounded-xl border border-[#6b6df0] bg-[#101069f2] p-3 text-xs text-[#d7d8ff] shadow-[0_20px_60px_#05053b99] backdrop-blur-xl">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Table notes</h2><button onClick={() => setNotesOpen(false)} aria-label="Close table notes" className="grid size-8 place-items-center rounded-md hover:bg-white/10"><Icon name="x" /></button></div>
          <p className="mt-2 leading-relaxed text-[#c4c5ff]">{caption}</p>
          <p className="mt-2 border-t border-white/10 pt-2 leading-relaxed text-[#a9aaf0]">1 holds the turn, 2 picks two, 5 picks three, 8 suspends the next seat, 14 sends one to the next seat, and 20 calls a shape. Empty your hand to win. {room?.paid ? 'The pot stays sealed until the hand ends.' : 'No chips are at stake at this table.'}</p>
        </aside>}
      </div>
    </div>
  </div>;
}

export function WhotRoom() {
  const wallet = useWallet(), params = useSearchParams(), id = params.get('room');
  const stake = Math.min(1000, Math.max(10, Number(params.get('stake')) || 100));
  return <Table key={[id, wallet.selected?.key, wallet.address, wallet.chainId].join(':')} id={id} wallet={wallet} initialStake={stake} />;
}
