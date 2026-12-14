import { sepolia } from '@zama-fhe/sdk/chains';
import { reply, whotTable } from '../../../../../lib/whot-table.mjs';

export const dynamic = 'force-dynamic';
async function forward(request, { params }) {
  const path = (await params).path.join('/'), post = request.method === 'POST';
  if (!(post ? /^v[23]\/user-decrypt$/ : /^(v2\/keyurl|v[23]\/user-decrypt\/[a-zA-Z0-9_-]{1,128})$/).test(path)) return reply({ error: 'Not a hand-read endpoint.' }, 404);
  const { info } = await whotTable();
  if (!info.playable) return reply({ error: info.reason }, 503);
  const headers = { 'content-type': 'application/json' };
  if (process.env.RELAYER_API_KEY) headers['x-api-key'] = process.env.RELAYER_API_KEY;
  let body;
  if (post) {
    if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json')) return reply({ error: 'Use the Whot table to turn up a hand.' }, 403);
    const chunks = []; let size = 0;
    for await (const chunk of request.body ?? []) { size += chunk.length; if (size > 32768) return reply({ error: 'Hand request too large.' }, 413); chunks.push(chunk); }
    body = Buffer.concat(chunks).toString('utf8');
    let payload; try { payload = JSON.parse(body); } catch { return reply({ error: 'Invalid hand request.' }, 400); }
    const handles = payload?.attestedPayload?.handles ?? payload?.handleContractPairs;
    const contracts = payload?.attestedPayload?.allowedContracts ?? payload?.contractAddresses;
    const ours = address => typeof address === 'string' && [info.address, info.chip?.address].filter(Boolean).some(contract => contract.toLowerCase() === address.toLowerCase());
    if (!Array.isArray(handles) || !handles.length || handles.length > 54 || !handles.every(item => ours(item?.contractAddress)) || !Array.isArray(contracts) || contracts.length !== 1 || !ours(contracts[0])) return reply({ error: 'Only this table’s card handles are accepted.' }, 400);
  }
  try {
    const upstream = await fetch(`${sepolia.relayerUrl}/${path}`, { method: request.method, body, headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000) });
    const outgoing = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
    if (upstream.headers.has('retry-after')) outgoing.set('retry-after', upstream.headers.get('retry-after'));
    return new Response(upstream.body, { status: upstream.status, headers: outgoing });
  } catch { return reply({ error: 'The hand reader is unavailable.' }, 503); }
}
export { forward as GET, forward as POST };
