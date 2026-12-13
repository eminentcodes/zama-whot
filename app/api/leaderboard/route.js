export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(
    {
      status: 'unavailable',
      reason: 'Ranked hands are not open yet. The Sepolia table is running unranked.',
      entries: [],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
