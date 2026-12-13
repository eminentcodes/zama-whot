import { Back, Eyeline } from '../../components/ui';

export const metadata = { title: 'Whot field guide' };
const pages = [
  ['Take a look first.', 'The floor is open to visitors. Connect only when you want to take a seat. Sharing your address does not grant a token allowance or sign a move.'],
  ['Play on Sepolia.', 'Check the network before you confirm a move. The table costs no chips, but a transaction still uses Sepolia ETH for gas.'],
  ['Turn up your own hand.', 'The shoe deals encrypted cards. Your wallet signs a permit so only your browser can read the cards owned by your seat. The dealer cannot borrow that permission.'],
  ['Read the evidence.', 'A move that leaves the table becomes publicly decryptable. Its handle points to the sealed card; the transaction shows when the contract checked the signed answer. A handle alone is not a receipt.'],
  ['Know what’s public.', 'Anyone can see your address, transaction times, seat counts, the discard and the called shape. The chip faucet and confidential wagers are not open.'],
];

export default function FieldGuide() {
  return <main id="main" className="wrapper page-in py-[clamp(20px,3vw,48px)]">
    <Back />
    <div className="mt-3 grid gap-6 border-t border-line pt-[clamp(26px,4vw,64px)] md:grid-cols-[1fr_1.45fr] md:gap-16">
      <div><Eyeline>At the rail</Eyeline><h1 className="mt-3 font-display text-[clamp(54px,6vw,88px)] leading-none tracking-tight">Field <em className="text-gold">guide.</em></h1><p className="mt-4 max-w-[32ch] leading-relaxed text-muted">What your wallet signs, what the Whot table keeps hidden, and where to check a move for yourself.</p></div>
      <ol className="divide-y divide-line">{pages.map(([heading, note], index) => <li key={heading} className="field-note py-5 first:pt-0"><span className="chapter mt-1.5 text-gold">0{index + 1}</span><div><h2 className="font-display text-2xl">{heading}</h2><p className="max-w-[59ch]">{note}</p></div></li>)}</ol>
    </div>
  </main>;
}
