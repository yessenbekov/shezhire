/** Small things that live in localStorage: they are per device and need no sync. */
const get = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
const json = <T,>(k: string, d: T): T => { try { return JSON.parse(get(k) ?? 'null') ?? d; } catch { return d; } };

export const prefs = {
  get, set,
  recent: {
    list: (): string[] => json<string[]>('sh.recent', []),
    add(q: string) {
      const v = q.trim();
      if (v.length < 2) return;
      set('sh.recent', JSON.stringify([v, ...json<string[]>('sh.recent', []).filter(x => x.toLowerCase() !== v.toLowerCase())].slice(0, 6)));
    },
    clear: () => set('sh.recent', null),
  },
  lastHerd: { get: () => get('sh.lastHerd'), set: (id: string) => set('sh.lastHerd', id) },
};
