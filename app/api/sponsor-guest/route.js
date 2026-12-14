import { JsonRpcProvider, Wallet, formatEther, isAddress, parseEther } from 'ethers';

export const dynamic = 'force-dynamic';

const seen = new Map();
const DRIP = parseEther('0.005');
const ENOUGH = parseEther('0.002');
const DAY_CAP = parseEther(process.env.SPONSOR_DAILY_CAP || '0.2');
let spentOn = '';
let spent = 0n;

const answer = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  let address;
  try { address = (await request.json()).address; } catch {}
  if (!isAddress(address)) return answer({ message: 'That guest address is not valid.' }, 400);

  const rpc = process.env.SEPOLIA_RPC_URL;
  const key = process.env.SPONSOR_PRIVATE_KEY;
  if (!rpc || !key) {
    return answer({ message: 'Gas sponsorship is not switched on for this build. Practice is open now; the chip table needs the sponsor key.' }, 503);
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const stamp = Math.max(seen.get(`a:${address.toLowerCase()}`) ?? 0, seen.get(`i:${ip}`) ?? 0);
  if (Date.now() - stamp < 60_000) {
    return answer({ message: 'That guest was funded a moment ago. Give the Sepolia receipt a few seconds.' });
  }

  const today = new Date().toISOString().slice(0, 10);
  if (spentOn !== today) { spentOn = today; spent = 0n; }
  if (spent + DRIP > DAY_CAP) {
    return answer({ message: 'The guest gas pot for today is empty. Practice is open, and the pot refills at 00:00 UTC.' }, 503);
  }

  const provider = new JsonRpcProvider(rpc);
  try {
    const balance = await provider.getBalance(address);
    if (balance >= ENOUGH) return answer({ funded: false, message: `This guest already has ${Number(formatEther(balance)).toFixed(4)} Sepolia ETH.` });

    const wallet = new Wallet(key, provider);
    const house = await provider.getBalance(wallet.address);
    if (house < DRIP) return answer({ message: 'The gas sponsor is low on Sepolia ETH. Top it up, or play a practice hand while it refills.' }, 503);

    const sent = await wallet.sendTransaction({ to: address, value: DRIP });
    spent += DRIP;
    seen.set(`a:${address.toLowerCase()}`, Date.now());
    seen.set(`i:${ip}`, Date.now());
    if (seen.size > 5000) seen.clear();
    await sent.wait(1);
    return answer({ funded: true, hash: sent.hash, message: 'Sepolia gas landed. The table can mint your first chips now.' });
  } catch (error) {
    return answer({ message: error.shortMessage || 'The gas sponsor could not finish that transfer. Try once more in a minute.' }, 502);
  } finally {
    provider.destroy();
  }
}
