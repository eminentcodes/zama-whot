import { reply, roomResponse } from '../../../../../lib/whot-table.mjs';
export async function POST(request, { params }) {
  if (request.headers.get('content-type') !== 'application/json') return reply({ error: 'Use JSON to check a public move.' }, 415);
  return roomResponse((await params).id, true);
}
