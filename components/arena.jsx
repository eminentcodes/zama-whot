'use client';

import { useSearchParams } from 'next/navigation';
import { WhotLobby } from './whot-lobby';
import { WhotRoom } from './whot-room';

export function Arena() {
  const params = useSearchParams();
  return params.get('game') === 'whot' ? <WhotRoom /> : <WhotLobby />;
}
