import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { compareInHerd, isFoal, isGone, type Herd, type Horse } from './domain';
import { remote, useRemoteVersion } from './remote';
import { useServices } from './services';
import type { StoreState } from './sync/store';

export function useStoreState(): StoreState {
  const { store } = useServices();
  return useSyncExternalStore(store.subscribe, store.getState);
}
export const useStore = () => useServices().store;

export interface HerdInfo {
  herd: Herd;
  /** Every horse of the herd: lead first, then those still in the herd, then newest first. */
  horses: Horse[];
  alive: number;
  total: number;
  male: number;
  female: number;
  foals: number;
  gone: number;
  lead: Horse | null;
}
export interface Index {
  herds: Herd[];
  herdInfo: Map<string, HerdInfo>;
  horsesById: Map<string, Horse>;
  /** Offspring by parent id (sire or dam). */
  children: Map<string, Horse[]>;
  alive: number;
  foals: number;
}

export function buildIndex(herds: Herd[], horses: Horse[]): Index {
  const horsesById = new Map<string, Horse>();
  const byHerd = new Map<string, Horse[]>();
  const children = new Map<string, Horse[]>();
  let alive = 0, foals = 0;
  for (const h of horses) {
    horsesById.set(h.id, h);
    if (h.herd_id) { const l = byHerd.get(h.herd_id); l ? l.push(h) : byHerd.set(h.herd_id, [h]); }
    for (const p of [h.sire_id, h.dam_id]) {
      if (!p) continue;
      const l = children.get(p);
      l ? l.push(h) : children.set(p, [h]);
    }
  }
  const herdInfo = new Map<string, HerdInfo>();
  for (const herd of herds) {
    const list = (byHerd.get(herd.id) ?? []).sort(compareInHerd);
    const info: HerdInfo = { herd, horses: list, alive: 0, total: list.length, male: 0, female: 0, foals: 0, gone: 0, lead: null };
    for (const h of list) {
      if (isGone(h)) { info.gone++; continue; }
      info.alive++;
      if (h.sex === 'м') info.male++; else info.female++;
      if (isFoal(h)) info.foals++;
      if (!info.lead && h.is_lead) info.lead = h;
    }
    alive += info.alive;
    foals += info.foals;
    herdInfo.set(herd.id, info);
  }
  const sorted = [...herds].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return { herds: sorted, herdInfo, horsesById, children, alive, foals };
}

const IndexCtx = createContext<Index | null>(null);
export function IndexProvider({ children }: { children: ReactNode }) {
  const s = useStoreState();
  const idx = useMemo(() => buildIndex(s.herds, s.horses), [s.herds, s.horses]);
  return <IndexCtx.Provider value={idx}>{children}</IndexCtx.Provider>;
}
export function useIndex(): Index {
  const v = useContext(IndexCtx);
  if (!v) throw new Error('IndexProvider is missing');
  return v;
}

export type Load = 'loading' | 'ready' | 'error' | 'nodata';
/** What a data screen should show: skeletons, the content, a first-load error, or "offline and nothing cached yet". */
export function useLoad(): Load {
  const s = useStoreState();
  if (s.phase !== 'ready') return 'loading';
  if (s.hasSnapshot) return 'ready';
  if (s.pullError) return 'error';
  if (!s.online) return 'nodata';
  return 'loading';
}

/** Finds a horse in the user's own data first, then among horses fetched from other people. */
export function useLookup(): (id: string | null | undefined) => Horse | undefined {
  const idx = useIndex();
  const rv = useRemoteVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((id: string | null | undefined) => (id ? idx.horsesById.get(id) ?? remote.get(id) : undefined), [idx, rv]);
}

/** Fetches horses that are referenced but not in the user's own data (parents owned by someone else). Once per id. */
export function useEnsureHorses(ids: readonly (string | null | undefined)[]): void {
  const { backend } = useServices();
  const idx = useIndex();
  const { online } = useStoreState();
  const key = ids.filter(Boolean).join(',');
  useEffect(() => {
    if (!online || !key) return;
    const missing = [...new Set(key.split(','))].filter(id => !idx.horsesById.has(id) && !remote.get(id) && !remote.wasAsked(id));
    if (!missing.length) return;
    remote.begin(missing);
    backend.data.horsesByIds(missing)
      .then(list => { remote.put(list); remote.end(missing, true); })
      .catch(() => remote.end(missing, false));
  }, [key, online, idx, backend]);
}

/** True while a horse that is not in the user's own data is still being looked up. */
export function useResolving(id: string | null | undefined): boolean {
  const { online } = useStoreState();
  useRemoteVersion();
  if (!id || remote.get(id)) return false;
  return remote.isLoading(id) || (online && !remote.wasAsked(id));
}
