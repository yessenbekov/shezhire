import { useState, useEffect } from 'react';
import { addNetworkListener, addSyncListener, isOnline, isSyncing } from '../lib/network';

export function useNetworkStatus() {
  const [online, setOnline] = useState(isOnline());
  const [syncing, setSyncing] = useState(isSyncing());

  useEffect(() => {
    const unsub1 = addNetworkListener(setOnline);
    const unsub2 = addSyncListener(setSyncing);
    return () => { unsub1(); unsub2(); };
  }, []);

  return { online, syncing };
}
