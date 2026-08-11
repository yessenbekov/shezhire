import { useState, useEffect } from 'react';
import {
  addNetworkListener, addSyncListener, addFailedListener,
  isOnline, isSyncing, getFailedCountCached,
} from '../lib/network';

export function useNetworkStatus() {
  const [online, setOnline] = useState(isOnline());
  const [syncing, setSyncing] = useState(isSyncing());
  const [failedCount, setFailedCount] = useState(getFailedCountCached());

  useEffect(() => {
    const unsub1 = addNetworkListener(setOnline);
    const unsub2 = addSyncListener(setSyncing);
    const unsub3 = addFailedListener(setFailedCount);
    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  return { online, syncing, failedCount };
}
