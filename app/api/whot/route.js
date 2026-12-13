import { reply, whotTable } from '../../../lib/whot-table.mjs';
export const dynamic = 'force-dynamic';
export async function GET() { return reply((await whotTable()).info); }
