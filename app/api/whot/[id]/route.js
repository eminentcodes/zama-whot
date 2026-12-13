import { roomResponse } from '../../../../lib/whot-table.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request, { params }) { return roomResponse((await params).id); }
