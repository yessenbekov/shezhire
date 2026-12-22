import { createStore, del, get, keys, set, type UseStore } from 'idb-keyval';

export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export function memoryKV(): KV {
  const m = new Map<string, unknown>();
  return {
    get: async <T>(k: string) => m.get(k) as T | undefined,
    set: async (k, v) => { m.set(k, v); },
    del: async k => { m.delete(k); },
    keys: async () => [...m.keys()],
  };
}

/** IndexedDB holds the cached herds, the waiting changes and photos. Falls back to memory where it is unavailable. */
export function createKV(): KV & { persistent: boolean } {
  if (typeof indexedDB === 'undefined') return Object.assign(memoryKV(), { persistent: false });
  const store: UseStore = createStore('shezhire', 'kv');
  return {
    persistent: true,
    get: k => get(k, store),
    set: (k, v) => set(k, v, store),
    del: k => del(k, store),
    keys: async () => (await keys(store)).map(String),
  };
}
