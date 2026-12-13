'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useWallet } from './wallet';
import { useWhotTable } from './use-whot-table';
import { WhotFelt } from './whot-felt';
import { OpponentSeat } from './whot-seat';
import { Face, HandFan, Pip } from './whot-cards';
import { useCardMotion } from './whot-motion';
import { BrandMark } from './brand';
import { Icon } from './ui';
import { cardSound, isMuted, setMuted, wakeAudio } from '../lib/arcade-sound';
import { canMatch, readFace, seatEdge, whotPack, wildFace } from '../lib/whot-pack';

const guide = [7, 19, 42, 69, wildFace].map((face, slot) => ({ face, slot }));
const trim = address => `${address.slice(0, 4)}…${address.slice(-3)}`;

function seatName(room, seat, solo) {
  if (solo && seat === 1) return 'House dealer';
  const member = room?.players[seat];
  return member && !/^0x0+$/.test(member) ? trim(member) : `Seat ${seat + 1}`;
}

function Gear() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem] fill-current"><path d="M10.6 2h2.8l.5 2.1c.6.2 1.2.5 1.7.9l2-.7 1.4 2.4-1.5 1.5c.1.6.1 1.2 0 1.8l1.5 1.5-1.4 2.4-2-.7c-.5.4-1.1.7-1.7.9l-.5 2.1h-2.8l-.5-2.1c-.6-.2-1.2-.5-1.7-.9l-2 .7-1.4-2.4 1.5-1.5a7.6 7.6 0 0 1 0-1.8L3.9 6.7l1.4-2.4 2 .7c.5-.4 1.1-.7 1.7-.9L10.6 2Zm1.4 5.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/></svg>;
}
function Exit() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.1rem] fill-current"><path d="M5 4h7v2H7v12h5v2H5V4Zm10.3 3.3 1.4-1.4L22 11l-5.3 5.1-1.4-1.4 2.7-2.7H10V10h8l-2.7-2.7Z"/></svg>;
}
function Note() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[1.15rem] fill-current"><path d="M4 3h16v2H4V3Zm0 4h11v2H4V7Zm0 4h16v2H4v-2Zm0 4h9v2H4v-2Zm0 4h16v2H4v-2Z"/></svg>;
}
function Table({ id, wallet }) {
  const { info, room, hand, busy, notice, receipt, act } = useWhotTable(id, wallet);
  const [mode, setMode] = useState('solo'), [selected, setSelected] = useState(null), [page, setPage] = useState(0), [call, setCall] = useState(0);
  const [copied, setCopied] = useState(''), [settings, setSettings] = useState(false), [notesOpen, setNotesOpen] = useState(false), [quiet, setQuiet] = useState(isMuted()), [modeOpen, setModeOpen] = useState(false);
  const stage = useRef(null);
  const solo = room?.solo ?? mode === 'solo';
  const seats = room?.seats ?? 2;
  const observer = room?.players.findIndex(member => member.toLowerCase() === wallet.address?.toLowerCase()) ?? -1;
  const watching = Boolean(room && observer < 0);
  const shuffle = useCardMotion(stage, room, observer);
  const count = observer >= 0 ? room.counts[observer] : 0;
  const knownHand = count > 0 && hand.length === count;
  const cards = !id ? guide : knownHand ? hand : Array.from({ length: count }, (_, slot) => ({ slot }));
  const pick = cards.find(card => card.slot === selected), face = pick?.face;
  const myTurn = observer >= 0 && room?.phase === 'playing' && room.turn === observer;
  const legal = myTurn && !room.debt && Number.isInteger(face) && canMatch(face, room.top, room.suit);
  const choice = Number.isInteger(face) ? readFace(face) : null;
  const preview = !id;
  const handCount = preview ? cards.length : count;
  const discard = room?.top ?? guide[0].face;
  const stock = room?.stock ?? 54;
  const turnLabel = myTurn ? 'Your Turn' : room ? seatName(room, room.turn, solo) : 'Your Turn';
  const tableReason = info?.reason && !info.playable ? info.reason : '';

  function take(kind, ...args) { wakeAudio(); void act(kind, ...args); }
  function select(card) {
    wakeAudio(); cardSound('deal');
    if (id && !knownHand) { take('hand'); return; }
    setSelected(card.slot);
  }
  function sit() {
    wakeAudio();
    if (!wallet.address) { wallet.openWallet(); setCopied('Connect a wallet to take a seat.'); return; }
    setModeOpen(true);
  }
  function start(dealer) {
    wakeAudio(); setMode(dealer ? 'solo' : 'friends'); setModeOpen(false);
    take('open', dealer, 2);
  }
  function leave() { setSettings(false); }
  async function invite() {
    const link = `${location.origin}/arena?game=whot&room=${id}`;
    try { await navigator.clipboard.writeText(link); setCopied('Table link copied.'); } catch { setCopied(link); }
  }
  function toggleSound() {
    const next = !isMuted(); setMuted(next); setQuiet(next);
    if (!next) { wakeAudio(); cardSound('shuffle'); }
  }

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
        <button type="button" aria-label="Table settings" aria-expanded={settings} onClick={() => { setSettings(value => !value); setNotesOpen(false); }} className="grid size-10 place-items-center rounded-[10px] border border-[#6b6df0] bg-[#2425a8] text-[#d7d8ff] shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-[transform,color] hover:text-white motion-safe:hover:-translate-y-0.5 sm:size-11"><Gear /></button>
      </div>
      <div className="pointer-events-auto flex items-center gap-2">
        <button type="button" data-wallet="" onClick={wallet.openWallet} className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#6b6df0] bg-[#2425a8] px-3 text-[11px] font-semibold text-[#eeeefe] shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-[transform,border-color] hover:border-gold motion-safe:hover:-translate-y-0.5 sm:h-11 sm:text-xs"><Icon name="wallet" className="text-gold" />{wallet.address ? `${wallet.address.slice(0, 5)}…${wallet.address.slice(-4)}` : 'Connect'}</button>
        <Link href="/arena" aria-label="Leave the table" onClick={leave} className="grid size-10 place-items-center rounded-[10px] border border-[#6b6df0] bg-[#2425a8] text-[#d7d8ff] shadow-[0_3px_0_#0c0d5b,0_8px_20px_#07073e66] transition-[transform,color] hover:text-white motion-safe:hover:-translate-y-0.5 sm:size-11"><Exit /></Link>
      </div>
    </header>

    <div className="relative min-h-0 flex-1">
      <div ref={stage} data-whot-world="" className="whot-stage table-arrive !h-full !min-h-0">
        <WhotFelt />

        <div className="absolute inset-0 z-10">
          {Array.from({ length: seats }, (_, seat) => {
            const edge = seatEdge(seat, observer, seats);
            return edge === 'south' && !watching ? null : <OpponentSeat key={seat} edge={edge} study={preview} name={seatName(room, seat, solo)} count={room?.counts[seat] ?? 0} current={room?.phase === 'playing' && room.turn === seat} />;
          })}

          <div data-piles="" className="absolute inset-x-0 top-[43%] z-10 flex -translate-y-1/2 items-center justify-center gap-[clamp(18px,3vw,52px)]">
            <div className="relative flex flex-col items-center">
              <button type="button" data-deck="" disabled={!myTurn || Boolean(room?.debt) || busy} onClick={() => take('draw')} aria-label={`Market deck, ${stock} cards left. Draw a card`} className="market-pack group relative grid place-items-center transition-transform motion-safe:enabled:hover:-translate-y-1 disabled:cursor-default">
                <span className="relative z-10 grid size-[42%] place-items-center rounded-full border border-white/45 bg-[#c9274d]/55 text-[clamp(11px,1.35vw,17px)] font-semibold tabular-nums text-white shadow-[inset_0_1px_0_#ff9bad]">{stock}</span>
              </button>
              <span className="felt-letter absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap">Market</span>
            </div>

            <div className="turn-cluster" role="status" aria-label={`${turnLabel}. ${caption}`}>
              <span className="turn-copy">{turnLabel}</span>
              <span className="turn-row">
                <span className="turn-meter" aria-hidden="true" />
                <span className="turn-note">{room?.phase === 'playing' ? whotPack[room.suit]?.name ?? 'Open' : room ? 'Sealed' : 'Ready'}</span>
              </span>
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

          <button type="button" aria-label="Open table notes" aria-expanded={notesOpen} onClick={() => { setNotesOpen(value => !value); setSettings(false); }} className="absolute bottom-[5.2rem] left-[3%] z-20 grid size-10 place-items-center rounded-[.7rem] border border-[#7f83ff] bg-[#2129a8] text-[#c8caff] shadow-[0_3px_0_#12126a,0_10px_22px_#07073e66] transition-transform hover:text-white motion-safe:hover:-translate-y-0.5"><Note /></button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 z-30 flex flex-col items-center gap-1.5 px-4" style={{ bottom: 'calc(5.4rem + var(--face-w) * 1.5 + 1.6rem)' }}>
          {legal && face === wildFace && <div role="group" aria-label="Call a shape" className="pointer-events-auto flex flex-wrap justify-center gap-1 rounded-xl border border-[#6b6df0] bg-[#101169e6] p-1 shadow-[0_10px_30px_#07073e80] backdrop-blur">{whotPack.map((item, index) => <button key={item.name} aria-label={`Call ${item.name}`} aria-pressed={call === index} onClick={() => setCall(index)} className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[10px] font-semibold text-[#cfd0ff] transition-colors aria-pressed:bg-gold aria-pressed:text-night"><span className="block size-3.5"><Pip suit={item.name} /></span>{item.name}</button>)}</div>}
          {notice || copied ? <p role="status" className="pointer-events-auto max-w-[min(90vw,34rem)] rounded-full border border-[#6b6df0] bg-[#101169e8] px-3 py-1.5 text-center text-[11px] leading-snug text-[#e4e4ff] shadow-[0_8px_24px_#07073e73] backdrop-blur">{notice || copied}</p> : tableReason ? <p className="pointer-events-auto rounded-full border border-[#ff7c9273] bg-[#3b0d2be8] px-3 py-1.5 text-[11px] text-[#ffd8df]">{tableReason}</p> : null}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-1.5 px-4">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5">
            {preview ? <>
              <button type="button" disabled={busy} onClick={sit} className="primary min-h-11 rounded-xl px-6 text-sm shadow-[0_3px_0_#b7a200]">Take a seat <Icon name="arrow-right" /></button>
            </> : <>
              {room?.phase === 'seating' && observer < 0 && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" onClick={() => take('join')} disabled={busy}>Join this table</button>}
              {room?.phase === 'dealing' && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('deal', 1)}>Deal next card</button>}
              {myTurn && knownHand && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy || !legal} onClick={() => take('play', pick.slot, face, call)}>{choice ? `Play ${choice.suit} ${choice.rank}` : 'Pick a card'}</button>}
              {room?.phase === 'playing' && solo && room.turn === 1 && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('dealer')}>Dealer’s move</button>}
              {room?.phase === 'revealing' && <button className="primary min-h-9 rounded-lg px-3 py-1 text-xs" disabled={busy} onClick={() => take('settle')}>Check the reveal</button>}
              {['finished', 'void'].includes(room?.phase) && <a className="primary min-h-9 rounded-lg px-3 py-1 text-xs" href="/arena?game=whot">New table</a>}
              {count > 0 && !knownHand && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy} onClick={() => take('hand')}>Turn up my hand</button>}
              {myTurn && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy || Boolean(room?.debt)} onClick={() => take('draw')}>Draw</button>}
              {room?.phase === 'dealing' && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff] disabled:opacity-50" disabled={busy} onClick={() => take('deal', 3)}>Deal a packet</button>}
              {room && !solo && <button className="rounded-lg border border-[#6b6df0] bg-[#101169d9] px-3 py-1.5 text-[11px] font-semibold text-[#d7d8ff]" onClick={invite}>Copy invite <Icon name="copy" /></button>}
            </>}
          </div>
        </div>

        {modeOpen && <div role="dialog" aria-modal="true" aria-label="Choose a table" className="fixed inset-0 z-[80] grid place-items-center bg-[#05052bcc] p-4 backdrop-blur-[3px]" onClick={() => setModeOpen(false)}>
          <div onClick={event => event.stopPropagation()} className="table-arrive w-[min(31rem,94vw)] rounded-[1.4rem] border border-[#7d80ff] bg-[linear-gradient(160deg,#1d1e9e,#121270)] p-5 text-white shadow-[0_30px_90px_#03031fcc,inset_0_1px_0_#ffffff26]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold tracking-[.2em] text-[#9cf8ff] uppercase">Whot · Sepolia</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">Choose a table</h2>
              </div>
              <button type="button" onClick={() => setModeOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#c9caff] hover:text-white"><Icon name="x" /></button>
            </div>
            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <button type="button" onClick={() => start(true)} className="group rounded-xl border border-[#8f92ff] bg-[#2425a8] p-4 text-left transition-[transform,border-color] hover:-translate-y-0.5 hover:border-gold">
                <span className="grid size-9 place-items-center rounded-lg bg-[#0f6a9e] text-sm font-semibold">D</span>
                <span className="mt-3 block text-sm font-semibold">Against the dealer</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-[#b9baff]">Five cards each. The dealer plays the hand it was dealt.</span>
              </button>
              <button type="button" onClick={() => start(false)} className="group rounded-xl border border-[#8f92ff] bg-[#2425a8] p-4 text-left transition-[transform,border-color] hover:-translate-y-0.5 hover:border-gold">
                <span className="grid size-9 place-items-center rounded-lg bg-[#a02c62] text-sm font-semibold">2</span>
                <span className="mt-3 block text-sm font-semibold">Two seats</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-[#b9baff]">Open the table, then send the link to the other player.</span>
              </button>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-[#9b9de8]">Both seats play from the same sealed shoe. Nobody sees a hand until its owner signs for it.</p>
          </div>
        </div>}

        {settings && <aside role="dialog" aria-label="Table settings" className="absolute top-[4.6rem] left-3 z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-[#6b6df0] bg-[#101069f2] p-3 text-xs text-[#d7d8ff] shadow-[0_20px_60px_#05053b99] backdrop-blur-xl sm:left-5 sm:top-[5.8rem]">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Table settings</h2><button onClick={() => setSettings(false)} aria-label="Close table settings" className="grid size-8 place-items-center rounded-md hover:bg-white/10"><Icon name="x" /></button></div>
          <button type="button" onClick={toggleSound} className="mt-3 flex min-h-10 w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 text-left"><span>Sound</span><span className="font-semibold text-gold">{quiet ? 'Off' : 'On'}</span></button>
          <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 leading-relaxed"><p className="font-semibold text-white">What stays sealed</p><p className="mt-1 text-[#b9baff]">Your hand and the market are encrypted onchain. Your wallet signs to turn up only your own cards. The discard, seat counts and called shape are public.</p>{room?.reveal && <p className="mt-2 break-all text-[10px] text-[#8f91e8]">Reveal handle {room.reveal}</p>}{receipt && <a className="mt-2 inline-flex items-center gap-1 font-semibold text-[#9cf8ff]" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/tx/${receipt}`}>Sepolia receipt <Icon name="arrow-up-right" /></a>}</div>
          <Link href="/fairness" className="mt-3 flex min-h-10 items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3"><span>How the encryption works</span><Icon name="arrow-up-right" /></Link>
        </aside>}

        {notesOpen && <aside role="dialog" aria-label="Table notes" className="absolute bottom-[5.3rem] left-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] rounded-xl border border-[#6b6df0] bg-[#101069f2] p-3 text-xs text-[#d7d8ff] shadow-[0_20px_60px_#05053b99] backdrop-blur-xl">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Table notes</h2><button onClick={() => setNotesOpen(false)} aria-label="Close table notes" className="grid size-8 place-items-center rounded-md hover:bg-white/10"><Icon name="x" /></button></div>
          <p className="mt-2 leading-relaxed text-[#c4c5ff]">{caption}</p>
          <p className="mt-2 border-t border-white/10 pt-2 leading-relaxed text-[#a9aaf0]">A 1 keeps the turn; a 2 makes the next seat draw twice. A 20 calls a shape. Empty your hand to win. No chips are at stake in this table.</p>
        </aside>}
      </div>
    </div>
  </div>;
}

export function WhotRoom() {
  const wallet = useWallet(), params = useSearchParams(), id = params.get('room');
  return <Table key={[id, wallet.selected?.key, wallet.address, wallet.chainId].join(':')} id={id} wallet={wallet} />;
}
