import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { flushQueue, getQueueLength, getFailedCount } from './offlineQueue';

type NetworkListener = (online: boolean) => void;
type SyncListener = (syncing: boolean) => void;
type FailedListener = (count: number) => void;

const _networkListeners = new Set<NetworkListener>();
const _syncListeners = new Set<SyncListener>();
const _failedListeners = new Set<FailedListener>();

let _isOnline = true;
let _syncing = false;
let _flushing = false; // mutex: prevents concurrent flushes on network flicker
let _failedCount = 0;

export function isOnline() { return _isOnline; }
export function isSyncing() { return _syncing; }
export function getFailedCountCached() { return _failedCount; }

export function addNetworkListener(fn: NetworkListener) {
  _networkListeners.add(fn);
  return () => _networkListeners.delete(fn);
}

export function addSyncListener(fn: SyncListener) {
  _syncListeners.add(fn);
  return () => _syncListeners.delete(fn);
}

export function addFailedListener(fn: FailedListener) {
  _failedListeners.add(fn);
  return () => _failedListeners.delete(fn);
}

function broadcastFailed(count: number) {
  _failedCount = count;
  _failedListeners.forEach(fn => fn(count));
}

async function handleStateChange(state: NetInfoState) {
  const online = !!(state.isConnected && state.isInternetReachable !== false);
  const wasOffline = !_isOnline;
  _isOnline = online;
  _networkListeners.forEach(fn => fn(online));

  if (!online || !wasOffline) return;

  // Back online — flush if there's a pending queue and no flush already running
  if (_flushing) return;
  const pending = await getQueueLength();
  if (pending === 0) return;

  _flushing = true;
  _syncing = true;
  _syncListeners.forEach(fn => fn(true));

  try {
    await flushQueue();
  } finally {
    _flushing = false;
    _syncing = false;
    _syncListeners.forEach(fn => fn(false));
    // Always refresh failed count after a flush attempt
    const failedTotal = await getFailedCount();
    broadcastFailed(failedTotal);
  }
}

export function notifyFailedCleared() {
  broadcastFailed(0);
}

export function initNetwork() {
  // Load existing failed count from storage so banner shows on cold start
  getFailedCount().then(n => broadcastFailed(n));
  NetInfo.fetch().then(handleStateChange);
  return NetInfo.addEventListener(handleStateChange);
}
