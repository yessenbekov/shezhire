import { useSyncExternalStore } from 'react';
import type { Horse } from './domain';

/** Horses that belong to other people (public ones found through search, or ancestors outside the user's herds). Memory only. */
const cache = new Map<string, Horse>();
const asked = new Set<string>();
const busy = new Set<string>();
const subs = new Set<() => void>();
let version = 0;
const bump = () => { version++; subs.forEach(f => f()); };

export const remote = {
  get: (id: string) => cache.get(id),
  put(list: Horse[]) {
    if (!list.length) return;
    for (const h of list) cache.set(h.id, h);
    bump();
  },
  wasAsked: (id: string) => asked.has(id),
  isLoading: (id: string) => busy.has(id),
  /** Remember that these ids are being fetched, so screens can tell "not found" from "not here yet". */
  begin(ids: string[]) { ids.forEach(i => { asked.add(i); busy.add(i); }); bump(); },
  end(ids: string[], found: boolean) { ids.forEach(i => { busy.delete(i); if (!found) asked.delete(i); }); bump(); },
  clear() { cache.clear(); asked.clear(); busy.clear(); bump(); },
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  version: () => version,
};

export const useRemoteVersion = () => useSyncExternalStore(remote.subscribe, remote.version);
