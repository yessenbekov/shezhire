import { afterEach, describe, expect, it } from 'vitest';
import type { Herd, Horse, HorseInput } from '../domain';
import { BackendError, type Backend, type Op } from '../backend/types';
import { memoryKV, type KV } from './kv';
import { applyOne, applyQueue } from './overlay';
import { enqueue } from './queue';
import { DataStore, MAX_RETRIES } from './store';
import type { QueueItem } from './types';

const USER = 'u1';

function fakeBackend() {
  const server = { herds: new Map<string, Herd>(), horses: new Map<string, Horse>() };
  const ctl = { offline: false, fail: [] as BackendError[], calls: [] as Op[], refreshes: 0, refreshOk: true };
  const data: Backend['data'] = {
    async pull() {
      if (ctl.offline) throw new BackendError('network', 'Failed to fetch');
      return { herds: [...server.herds.values()], horses: [...server.horses.values()] };
    },
    async run(_user, op) {
      if (ctl.offline) throw new BackendError('network', 'Failed to fetch');
      const failure = ctl.fail.shift();
      if (failure) throw failure;
      ctl.calls.push(op);
      applyOne(server, op, Date.now());
      if (op.type === 'photo') {
        const url = `https://cdn.example/${op.path}`;
        const h = server.horses.get(op.id);
        if (h) server.horses.set(op.id, { ...h, photo_url: url });
        return { photo_url: url };
      }
    },
    searchPublic: async () => [], horsesByIds: async () => [], childrenOf: async () => [], loadSettings: async () => null,
  };
  const backend = {
    kind: 'demo', photosEnabled: true, data,
    auth: {
      getUser: async () => ({ user: null, restored: false }), onChange: () => () => {}, signInWithPassword: async () => {},
      signUp: async () => ({ needsConfirm: false }), signInWithGoogle: async () => {}, signOut: async () => {},
      refresh: async () => { ctl.refreshes++; return ctl.refreshOk; },
    },
  } satisfies Backend;
  return { backend, ctl, server };
}

const input = (over: Partial<HorseInput> = {}): HorseInput => ({
  herd_id: null, brand: '26/1', sequence_no: 1, birth_year: 2026, sex: 'м', name: null, breed: null, color: null,
  sire_id: null, dam_id: null, photo_url: null, notes: null, is_public: true, is_lead: false, died_at: null,
  disposition: 'alive', disposition_notes: null, disposed_at: null, ...over,
});

const stores: DataStore[] = [];
const net = { online: true };
afterEach(() => { stores.splice(0).forEach(s => s.detach()); net.online = true; });

const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
/** Waits until no sync is running. */
async function settle(s: DataStore) {
  for (let i = 0; i < 400; i++) {
    await tick();
    if (!s.getState().syncing && (s as unknown as { syncPromise: unknown }).syncPromise === null) return;
  }
  throw new Error('sync never settled');
}
async function start(kv: KV = memoryKV(), b = fakeBackend()) {
  const store = new DataStore({ backend: b.backend, kv, browserOnline: () => net.online });
  stores.push(store);
  await store.attach(USER);
  await settle(store);
  return { store, kv, ...b };
}
const sync = async (s: DataStore) => { await s.syncNow(); await settle(s); };

describe('overlay', () => {
  const herd = (id: string): Herd => ({ id, owner_id: USER, name: id, location: null, notes: null, created_at: '' });
  const horseRow = (id: string, over: Partial<Horse> = {}): Horse => ({ id, owner_id: USER, created_at: '', ...input(), ...over });
  const item = (op: Op): QueueItem => ({ qid: 'q', at: 1, retries: 0, op, meta: { entity: 'herd', title: '' } });

  it('removing a herd removes its horses and forgets them as parents', () => {
    const base = { herds: [herd('h1')], horses: [horseRow('sire', { herd_id: 'h1' }), horseRow('foal', { sire_id: 'sire' })] };
    const view = applyQueue(base, [item({ type: 'delete', table: 'shezhire_herds', id: 'h1' })]);
    expect(view.herds).toEqual([]);
    expect(view.horses.map(h => [h.id, h.sire_id])).toEqual([['foal', null]]);
  });
  it('returns the very same object when nothing is waiting', () => {
    const base = { herds: [], horses: [] };
    expect(applyQueue(base, [])).toBe(base);
  });
});

describe('queue compaction', () => {
  const q = (op: Op, qid: string): QueueItem => ({ qid, at: 1, retries: 0, op, meta: { entity: 'horse', title: '' } });
  const insert = q({ type: 'insert', table: 'shezhire_horses', id: 'a', row: { brand: '26/1' } }, '1');
  const update = q({ type: 'update', table: 'shezhire_horses', id: 'a', patch: { name: 'Тарлан' } }, '2');

  it('folds an edit into the not yet sent insert', () => {
    const r = enqueue([insert], update, null);
    expect(r.queue).toHaveLength(1);
    expect(r.queue[0]!.op).toMatchObject({ type: 'insert', row: { brand: '26/1', name: 'Тарлан' } });
  });
  it('never touches the request that is being sent right now', () => {
    expect(enqueue([insert], update, '1').queue).toHaveLength(2);
  });
  it('only merges with the last item, so order is never changed', () => {
    const other = q({ type: 'delete', table: 'shezhire_horses', id: 'b' }, '3');
    expect(enqueue([insert, other], update, null).queue).toHaveLength(3);
  });
});

describe('sync engine', () => {
  it('keeps a change on the device while offline and sends it when the network is back', async () => {
    const { store, server, ctl } = await start();
    net.online = false;
    const id = await store.createHorse(input());
    expect(store.getState().horses.map(h => h.id)).toEqual([id]);
    await sync(store);
    expect(ctl.calls).toHaveLength(0);
    expect(store.getState().queue).toHaveLength(1);

    net.online = true;
    await sync(store);
    expect(server.horses.has(id)).toBe(true);
    expect(store.getState().queue).toHaveLength(0);
    expect(store.getState().horses.map(h => h.id)).toEqual([id]);
  });

  it('a lost connection does not count as a failed attempt', async () => {
    const { store, ctl } = await start();
    ctl.offline = true;
    await store.createHerd({ name: 'Үйір', location: null });
    await sync(store);
    const s = store.getState();
    expect(s.queue).toHaveLength(1);
    expect(s.queue[0]!.retries).toBe(0);
    expect(s.online).toBe(false);
    expect(s.failed).toHaveLength(0);
  });

  it('survives a restart: the queue is read back and shown', async () => {
    const kv = memoryKV();
    const first = await start(kv);
    first.ctl.offline = true;
    const id = await first.store.createHorse(input({ name: 'Қарагер' }));
    await sync(first.store);
    first.store.detach();

    const b = fakeBackend();
    b.ctl.offline = true;
    const second = await start(kv, b);
    expect(second.store.getState().horses.map(h => h.id)).toEqual([id]);
    b.ctl.offline = false;
    await sync(second.store);
    expect(b.server.horses.has(id)).toBe(true);
  });

  it('a rejected change is set aside and can be retried or dropped', async () => {
    const { store, ctl, server } = await start();
    ctl.fail.push(new BackendError('permanent', 'duplicate key', '23505', 409));
    const id = await store.createHorse(input());
    await sync(store);
    let s = store.getState();
    expect(s.queue).toHaveLength(0);
    expect(s.failed.map(f => f.code)).toEqual(['23505']);
    expect(s.horses).toHaveLength(0);

    await store.retryFailed(s.failed[0]!.qid);
    await settle(store);
    s = store.getState();
    expect(s.failed).toHaveLength(0);
    expect(server.horses.has(id)).toBe(true);
  });

  it('gives up on server errors only after the retry limit, and keeps the rest of the queue moving', async () => {
    const { store, ctl, server } = await start();
    for (let i = 0; i < MAX_RETRIES; i++) ctl.fail.push(new BackendError('server', 'boom', undefined, 500));
    await store.createHorse(input({ brand: '26/1' }));
    const second = await store.createHorse(input({ brand: '26/3', sequence_no: 3 }));
    for (let i = 0; i < MAX_RETRIES; i++) await sync(store);
    const s = store.getState();
    expect(s.failed).toHaveLength(1);
    expect(s.queue).toHaveLength(0);
    expect([...server.horses.keys()]).toEqual([second]);
  });

  it('refreshes an expired session once and carries on', async () => {
    const { store, ctl, server } = await start();
    ctl.fail.push(new BackendError('auth', 'jwt expired', 'PGRST301', 401));
    const id = await store.createHorse(input());
    await sync(store);
    expect(ctl.refreshes).toBe(1);
    expect(server.horses.has(id)).toBe(true);
  });

  it('stops, keeping everything, when the session cannot be refreshed', async () => {
    const { store, ctl } = await start();
    ctl.refreshOk = false;
    ctl.fail.push(new BackendError('auth', 'jwt expired', 'PGRST301', 401));
    await store.createHorse(input());
    await sync(store);
    expect(store.getState().queue).toHaveLength(1);
    expect(store.getState().failed).toHaveLength(0);
  });

  it('shows a waiting photo from the device and swaps in the server address after upload', async () => {
    const { store, kv } = await start();
    net.online = false;
    const id = await store.createHorse(input(), new Blob(['x'], { type: 'image/jpeg' }));
    expect(store.getState().horses[0]!.photo_url).toMatch(/^blob:/);
    expect((await kv.keys()).filter(k => k.includes(':blob:'))).toHaveLength(1);

    net.online = true;
    await sync(store);
    expect(store.getState().horses.find(h => h.id === id)!.photo_url).toMatch(/^https:\/\/cdn\.example\//);
    expect((await kv.keys()).filter(k => k.includes(':blob:'))).toHaveLength(0);
  });

  it('signing out wipes only that person’s data', async () => {
    const kv = memoryKV();
    await kv.set('u:other:snap', { herds: [], horses: [] });
    const { store } = await start(kv);
    net.online = false;
    await store.createHerd({ name: 'Үйір', location: null });
    store.detach();
    await store.wipe(USER);
    expect(await kv.keys()).toEqual(['u:other:snap']);
  });
});
