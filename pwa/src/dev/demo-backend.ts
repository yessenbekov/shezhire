/* Development only: a complete in-memory stand-in for Supabase, with switches to simulate bad networks. */
import { sanitizeForFilter, type Horse, type Settings, type Snapshot } from '@/core/domain';
import { applyOne } from '@/core/sync/overlay';
import { AuthError, BackendError, type AuthUser, type Backend, type Op, type RunResult } from '@/core/backend/types';
import { DEMO_USER, OTHER_OWNER, demoOthers, demoSeed } from './demo-seed';

export interface DemoControls {
  offline: boolean;
  latency: number;
  /** Errors thrown by the next calls to `run`, one per call. */
  failNext: BackendError[];
  /** Every change the "server" has accepted, in order. */
  log: Op[];
  settings: Settings | null;
  setOffline(v: boolean): void;
  reset(): void;
  server(): Snapshot;
}

const LS = 'demo.db';
const SS_AUTH = 'demo.signedIn';
const SS_OFF = 'demo.offline';

export function createDemoBackend(): Backend & { controls: DemoControls } {
  const load = (): Snapshot => {
    try { const raw = localStorage.getItem(LS); if (raw) return JSON.parse(raw) as Snapshot; } catch { /* start fresh */ }
    return demoSeed();
  };
  let db = load();
  const others = demoOthers();
  const listeners = new Set<(u: AuthUser | null) => void>();
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(db)); } catch { /* demo only */ } };
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

  const controls: DemoControls = {
    offline: sessionStorage.getItem(SS_OFF) === '1', latency: 120, failNext: [], log: [], settings: null,
    setOffline(v) { controls.offline = v; sessionStorage.setItem(SS_OFF, v ? '1' : '0'); window.dispatchEvent(new Event(v ? 'offline' : 'online')); },
    reset() { localStorage.removeItem(LS); db = demoSeed(); controls.log = []; controls.settings = null; },
    server: () => db,
  };
  const gate = async () => {
    await wait(controls.latency);
    if (controls.offline) throw new BackendError('network', 'Failed to fetch');
  };
  const signedIn = () => sessionStorage.getItem(SS_AUTH) === '1';
  const emit = () => listeners.forEach(f => f(signedIn() ? DEMO_USER : null));
  const everyone = (): Horse[] => [...db.horses, ...others];

  return {
    kind: 'demo',
    photosEnabled: true,
    controls,
    auth: {
      getUser: async () => ({ user: signedIn() ? DEMO_USER : null, restored: false }),
      onChange: cb => { listeners.add(cb); return () => { listeners.delete(cb); }; },
      async signInWithPassword(email, password) {
        await gate();
        if (!email || password === 'wrong') throw new AuthError('credentials', 'Invalid login credentials');
        sessionStorage.setItem(SS_AUTH, '1'); emit();
      },
      async signUp(name, email) {
        await gate();
        if (email.startsWith('taken')) throw new AuthError('exists', 'User already registered');
        void name;
        sessionStorage.setItem(SS_AUTH, '1'); emit();
        return { needsConfirm: false };
      },
      async signInWithGoogle() { await gate(); sessionStorage.setItem(SS_AUTH, '1'); emit(); },
      async signOut() { sessionStorage.removeItem(SS_AUTH); emit(); },
      refresh: async () => !controls.offline,
    },
    data: {
      async pull() { await gate(); return structuredClone(db); },
      async run(_userId, op, blob): Promise<RunResult | void> {
        await gate();
        const injected = controls.failNext.shift();
        if (injected) throw injected;
        if (op.table === 'shezhire_user_settings') {
          if (op.type === 'upsert') controls.settings = { ...(controls.settings ?? { theme: null, age_names: null, language: null }), ...(op.row as Partial<Settings>) };
          controls.log.push(op);
          return;
        }
        const maps = { herds: new Map(db.herds.map(h => [h.id, h])), horses: new Map(db.horses.map(h => [h.id, h])) };
        if (op.type === 'insert' && op.table === 'shezhire_horses' && [...maps.horses.values()].some(h => h.brand === op.row.brand && h.id !== op.id)) {
          throw new BackendError('permanent', 'duplicate key value violates unique constraint "shezhire_horses_brand_key"', '23505', 409);
        }
        if (op.type === 'photo') {
          if (!blob) throw new BackendError('permanent', 'Photo data is missing');
          const photo_url = URL.createObjectURL(blob);
          const h = maps.horses.get(op.id);
          if (h) maps.horses.set(op.id, { ...h, photo_url });
          db = { herds: [...maps.herds.values()], horses: [...maps.horses.values()] };
          controls.log.push(op); save();
          return { photo_url };
        }
        applyOne(maps, op, Date.now());
        db = { herds: [...maps.herds.values()], horses: [...maps.horses.values()] };
        controls.log.push(op); save();
      },
      async searchPublic(query, limit, excludeOwner) {
        await gate();
        const q = sanitizeForFilter(query).toLowerCase();
        if (q.length < 2) return [];
        return everyone().filter(h => h.is_public && h.owner_id !== excludeOwner && [h.brand, h.name, h.breed].some(v => v?.toLowerCase().includes(q))).slice(0, limit);
      },
      async horsesByIds(ids) { await gate(); return everyone().filter(h => ids.includes(h.id)); },
      async childrenOf(id) { await gate(); return everyone().filter(h => h.sire_id === id || h.dam_id === id); },
      async loadSettings() { await gate(); return controls.settings; },
    },
  };
}

declare global { interface Window { __demo?: DemoControls } }
export { OTHER_OWNER };
