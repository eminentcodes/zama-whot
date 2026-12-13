import { todayEdition } from '../../../lib/house-edition.mjs';

export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json(await todayEdition(), { headers: { 'Cache-Control': 'no-store' } });
}
