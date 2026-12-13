'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './ui';
import { Panel } from './panel';

export const stations = {
  door: { label: 'Whot table', icon: 'door-open', art: 'whot' },
  scores: { label: 'Standings', icon: 'trophy', art: 'trophy' },
  workshop: { label: 'Zama workshop', icon: 'lock-key', art: 'lock' },
  faq: { label: 'Help desk', icon: 'question', art: 'host' },
};

function Standings() {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/leaderboard', { cache: 'no-store', signal: controller.signal })
      .then(response => response.json())
      .then(board => { if (!controller.signal.aborted) setResult(board); })
      .catch(() => { if (!controller.signal.aborted) setResult({ status: 'error', reason: 'The scoreboard could not reach Sepolia.' }); });
    return () => controller.abort();
  }, [attempt]);

  return <>
    <h2 className="font-display text-3xl font-medium">Whot standings</h2>
    <p className="mt-2 text-sm text-muted">Ranked hands will list here when the table opens its first scored season.</p>
    <div role="status" className="my-4 rounded-xl border border-line bg-black/20 p-4 text-sm">
      {!result ? 'Reading the scoreboard…' : result.status !== 'verified' ? <><strong>No ranked hands yet.</strong><p className="mt-1 text-muted">{result.reason}</p></> : result.entries.length ? <ol>{result.entries.map(row => <li key={row.player} className="flex items-center justify-between border-b border-line py-2"><span className="text-sea">{row.player.slice(0, 6)}…{row.player.slice(-4)}</span><b>{row.wins} {row.wins === 1 ? 'win' : 'wins'}</b></li>)}</ol> : 'No winning reveals in this window.'}
    </div>
    <button className="sheet-action" onClick={() => { setResult(null); setAttempt(value => value + 1); }} disabled={!result}>Check again <Icon name="arrows-clockwise" /></button>
  </>;
}

const questions = [
  ['What did the cabinet give me?', 'A house note, not chips or a clue to a hidden hand. Your first visit each UTC day stamps a tip on this browser. It stays on the floor until the day changes.'],
  ['Do I need a wallet to come in?', 'No. You can look around the floor and read how the table works. Connect when you want to take a seat or turn up a hand.'],
  ['Can I play for chips?', 'Not yet. The Whot table runs without a wager, and the chip faucet stays closed until the token and treasury are funded and verified.'],
  ['Where do I check a reveal?', 'Open Table settings while a hand is live. A confirmed move has a public handle and a link to the Sepolia transaction that checked it.'],
];

export function StationPanel({ stop, close }) {
  const station = stations[stop];
  return <Panel title={station.label} close={close}><div className="p-5 sm:p-7">
    <img src={`/arcade/${station.art}.webp`} alt="" width="76" height="76" className="mb-3" />
    {stop === 'scores' ? <Standings /> : stop === 'faq' ? <><h2 className="font-display text-3xl font-medium">Ask the attendant</h2><div className="mt-4 divide-y divide-line">{questions.map(([question, answer]) => <details key={question} className="group"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 font-bold">{question}<Icon name="caret-down" className="group-open:rotate-180" /></summary><p className="pb-4 text-sm leading-relaxed text-muted">{answer}</p></details>)}</div></> : <>
      <h2 className="font-display text-3xl font-medium">Inside the sealed shoe</h2><p className="my-3 text-sm leading-relaxed text-muted">Whot deals from an encrypted shoe. Your wallet owns the permission for its own cards. When a card is played, only that card becomes public so the table can name the discard.</p>
      <Link className="primary" href="/fairness">Read the Zama guide <Icon name="arrow-right" /></Link>
    </>}
  </div></Panel>;
}
