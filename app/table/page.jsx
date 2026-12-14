import { Suspense } from 'react';
import { WhotRoom } from '../../components/whot-room';

export const metadata = { title: 'The Whot table' };

function TableFallback() {
  return <div className="grid min-h-[calc(100svh_-_var(--mast-height,72px))] place-items-center bg-[#17188c] text-sm text-[#c8c9ff]">Setting the table…</div>;
}

export default function TablePage() {
  return <main id="main" className="flex flex-1 flex-col"><Suspense fallback={<TableFallback />}><WhotRoom /></Suspense></main>;
}
