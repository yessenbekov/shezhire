import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { flushQueue, getQueueLength } from './offlineQueue';

type Listener = (online: boolean) => void;
const listeners = new Set<Listener>();
let _isOnline = true;
let _syncing = false;
let _syncListeners = new Set<(syncing: boolean) => void>();

export function isOnline() { return _isOnline; }
export function isSyncing() { return _syncing; }

export function addNetworkListener(fn: Listener) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function addSyncListener(fn: (syncing: boolean) => void) {
  _syncListeners.add(fn);
  return () => _syncListeners.delete(fn);
}

async function handleStateChange(state: NetInfoState) {
  const online = !!(state.isConnected && state.isInternetReachable !== false);
  const wasOffline = !_isOnline;
  _isOnline = online;
  listeners.forEach(fn => fn(online));

  // Came back online — flush pending queue
  if (online && wasOffline) {
    const pending = await getQueueLength();
    if (pending > 0) {
      _syncing = true;
      _syncListeners.forEach(fn => fn(true));
      await flushQueue();
      _syncing = false;
      _syncListeners.forEach(fn => fn(false));
    }
  }
}

export function initNetwork() {
  NetInfo.fetch().then(handleStateChange);
  return NetInfo.addEventListener(handleStateChange);
}
