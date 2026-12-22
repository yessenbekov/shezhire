import { uuid, type Disposition, type Herd, type Horse, type HorseInput, type Settings, type Snapshot } from '../domain';
import { toBackendError, type Backend, type Op, type RunResult } from '../backend/types';
import type { KV } from './kv';
import { applyOne, applyQueue } from './overlay';
import { enqueue } from './queue';
import type { FailedItem, ItemMeta, QueueItem } from './types';

export const MAX_RETRIES = 5;
const SETTINGS = 'shezhire_user_settings';

export interface StoreState {
  phase: 'idle' | 'loading' | 'ready';
  userId: string | null;
  /** What the screens show: server state plus every waiting change. */
  herds: Herd[];
  horses: Horse[];
  queue: QueueItem[];
  failed: FailedItem[];
  inFlight: string | null;
  syncing: boolean;
  /** Whether the server answered last time. Combined with the browser's own online flag. */
  online: boolean;
  /** True once herds have been loaded from the server at least once on this device. */
  hasSnapshot: boolean;
  pullError: string | null;
  lastPullAt: number | null;
}

export interface Deps {
  backend: Backend;
  kv: KV;
  now?: () => number;
  /** Test hook: report the browser's connection state. */
  browserOnline?: () => boolean;
}

const INITIAL: StoreState = {
  phase: 'idle', userId: null, herds: [], horses: [], queue: [], failed: [], inFlight: null,
  syncing: false, online: true, hasSnapshot: false, pullError: null, lastPullAt: null,
};

export class DataStore {
  private state: StoreState = INITIAL;
  private snap: Snapshot = { herds: [], horses: [] };
  private photoUrls = new Map<string, string>();
  private listeners = new Set<() => void>();
  private gen = 0;
  private syncPromise: Promise<void> | null = null;
  private syncAgain = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private snapTimer: ReturnType<typeof setTimeout> | null = null;
  private netFails = 0;
  private cleanup: (() => void)[] = [];
  private readonly now: () => number;

  constructor(private deps: Deps) {
    this.now = deps.now ?? Date.now;
  }

  /* ───────── subscription ───────── */
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private patch(p: Partial<StoreState>) { this.state = { ...this.state, ...p }; this.listeners.forEach(f => f()); }

  private key = (k: string) => `u:${this.state.userId}:${k}`;
  private kvKey = (uid: string, k: string) => `u:${uid}:${k}`;

  /* ───────── lifecycle ───────── */
  async attach(userId: string): Promise<void> {
    const gen = ++this.gen;
    this.stop();
    this.photoUrls.forEach(u => revoke(u)); this.photoUrls.clear();
    this.snap = { herds: [], horses: [] };
    this.state = { ...INITIAL, phase: 'loading', userId, online: this.browserOnline() };
    this.listeners.forEach(f => f());

    const { kv } = this.deps;
    const [snap, queue, failed] = await Promise.all([
      kv.get<Snapshot & { at: number }>(this.kvKey(userId, 'snap')),
      kv.get<QueueItem[]>(this.kvKey(userId, 'queue')),
      kv.get<FailedItem[]>(this.kvKey(userId, 'failed')),
    ]);
    // Photos waiting to be uploaded are shown straight away from the device.
    for (const it of queue ?? []) {
      if (it.op.type !== 'photo') continue;
      const blob = await kv.get<Blob>(this.kvKey(userId, `blob:${it.qid}`));
      if (blob) this.photoUrls.set(it.op.id, URL.createObjectURL(blob));
    }
    if (gen !== this.gen) return;

    if (snap) this.snap = { herds: snap.herds, horses: snap.horses };
    const q = queue ?? [];
    const view = applyQueue(this.snap, q, this.photoUrls);
    this.patch({ phase: 'ready', ...view, queue: q, failed: failed ?? [], hasSnapshot: !!snap, lastPullAt: snap?.at ?? null });
    this.listen();
    void this.syncNow();
  }

  /** Stops syncing but keeps everything on the device: the person may sign in again later. */
  detach(): void {
    this.gen++;
    this.stop();
    this.state = INITIAL;
    this.snap = { herds: [], horses: [] };
    this.photoUrls.forEach(u => revoke(u)); this.photoUrls.clear();
    this.listeners.forEach(f => f());
  }

  /** Signing out on purpose: forget this person's data on this device. */
  async wipe(userId: string): Promise<void> {
    const { kv } = this.deps;
    const prefix = `u:${userId}:`;
    await Promise.all((await kv.keys()).filter(k => k.startsWith(prefix)).map(k => kv.del(k)));
  }

  private stop() {
    this.cleanup.forEach(f => f()); this.cleanup = [];
    if (this.timer) clearTimeout(this.timer);
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.timer = this.snapTimer = null;
  }

  private browserOnline = () => this.deps.browserOnline?.() ?? (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

  private listen() {
    if (typeof window === 'undefined') return;
    const on = () => { this.netFails = 0; this.patch({ online: true }); void this.syncNow(); };
    const off = () => this.patch({ online: false });
    const vis = () => { if (document.visibilityState === 'visible' && this.browserOnline()) void this.syncNow(); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    document.addEventListener('visibilitychange', vis);
    const every = setInterval(() => { if (document.visibilityState === 'visible' && this.browserOnline()) void this.syncNow(); }, 120_000);
    this.cleanup.push(() => { window.removeEventListener('online', on); window.removeEventListener('offline', off); document.removeEventListener('visibilitychange', vis); clearInterval(every); });
  }

  /* ───────── persistence ───────── */
  private rebuild() {
    const view = applyQueue(this.snap, this.state.queue, this.photoUrls);
    this.patch({ herds: view.herds, horses: view.horses });
  }
  private persistQueue() { return this.state.userId ? this.deps.kv.set(this.key('queue'), this.state.queue) : Promise.resolve(); }
  private persistFailed() { return this.state.userId ? this.deps.kv.set(this.key('failed'), this.state.failed) : Promise.resolve(); }
  private persistSnapSoon() {
    if (this.snapTimer) return;
    const uid = this.state.userId, gen = this.gen;
    this.snapTimer = setTimeout(() => {
      this.snapTimer = null;
      if (gen === this.gen && uid) void this.deps.kv.set(this.kvKey(uid, 'snap'), { ...this.snap, at: this.state.lastPullAt ?? this.now() });
    }, 800);
  }

  /* ───────── changes ───────── */
  private async push(op: Op, meta: ItemMeta, qid: string = uuid()): Promise<void> {
    if (!this.state.userId) throw new Error('Not signed in');
    const item: QueueItem = { qid, at: this.now(), retries: 0, op, meta };
    const { queue, replaced } = enqueue(this.state.queue, item, this.state.inFlight);
    this.patch({ queue });
    for (const r of replaced) { this.dropBlob(r); }
    this.rebuild();
    await this.persistQueue(); // "saved" means the change is on this device
    this.scheduleSync(350);
  }

  private dropBlob(item: QueueItem) {
    if (item.op.type !== 'photo') return;
    void this.deps.kv.del(this.key(`blob:${item.qid}`));
    const horseId = item.op.id;
    const stillWaiting = this.state.queue.some(q => q.qid !== item.qid && q.op.type === 'photo' && q.op.id === horseId);
    const url = this.photoUrls.get(horseId);
    if (!stillWaiting && url) { revoke(url); this.photoUrls.delete(horseId); }
  }

  private horseTitle(id: string): string {
    const h = this.state.horses.find(x => x.id === id);
    return h ? (h.name?.trim() || h.brand) : id.slice(0, 8);
  }

  async createHerd(input: { name: string; location: string | null }): Promise<string> {
    const id = uuid();
    await this.push({ type: 'insert', table: 'shezhire_herds', id, row: { owner_id: this.state.userId, name: input.name, location: input.location } }, { entity: 'herd', title: input.name });
    return id;
  }
  async updateHerd(id: string, patch: { name?: string; location?: string | null }): Promise<void> {
    const h = this.state.herds.find(x => x.id === id);
    await this.push({ type: 'update', table: 'shezhire_herds', id, patch }, { entity: 'herd', title: patch.name ?? h?.name ?? '' });
  }
  async deleteHerd(id: string): Promise<void> {
    const h = this.state.herds.find(x => x.id === id);
    await this.push({ type: 'delete', table: 'shezhire_herds', id }, { entity: 'herd', title: h?.name ?? '' });
  }

  async createHorse(input: HorseInput, photo?: Blob): Promise<string> {
    const id = uuid();
    await this.push({ type: 'insert', table: 'shezhire_horses', id, row: { ...input, owner_id: this.state.userId } }, { entity: 'horse', title: input.name?.trim() || input.brand });
    if (photo) await this.setPhoto(id, photo);
    return id;
  }
  async updateHorse(id: string, patch: Partial<HorseInput>): Promise<void> {
    await this.push({ type: 'update', table: 'shezhire_horses', id, patch }, { entity: 'horse', title: this.horseTitle(id) });
  }
  async deleteHorse(id: string): Promise<void> {
    await this.push({ type: 'delete', table: 'shezhire_horses', id }, { entity: 'horse', title: this.horseTitle(id) });
  }
  async setDisposition(id: string, status: Exclude<Disposition, 'alive'>, notes: string | null, atIso?: string): Promise<void> {
    const at = atIso ?? new Date(this.now()).toISOString();
    await this.updateHorse(id, { disposition: status, disposition_notes: notes, disposed_at: at, died_at: status === 'dead' ? at : null });
  }
  async restoreHorse(id: string): Promise<void> {
    await this.updateHorse(id, { disposition: 'alive', disposition_notes: null, disposed_at: null, died_at: null });
  }

  async setPhoto(horseId: string, blob: Blob): Promise<void> {
    const uid = this.state.userId;
    if (!uid) throw new Error('Not signed in');
    const qid = uuid();
    await this.deps.kv.set(this.key(`blob:${qid}`), blob);
    const prev = this.photoUrls.get(horseId);
    if (prev) revoke(prev);
    this.photoUrls.set(horseId, URL.createObjectURL(blob));
    await this.push({ type: 'photo', table: 'shezhire_horses', id: horseId, path: `${uid}/${horseId}/${this.now()}.jpg` }, { entity: 'horse', title: this.horseTitle(horseId) }, qid);
  }

  async saveSettings(patch: Partial<Settings>): Promise<void> {
    const uid = this.state.userId;
    if (!uid) return;
    await this.push({ type: 'upsert', table: SETTINGS, id: uid, row: { id: uid, ...patch, updated_at: new Date(this.now()).toISOString() } }, { entity: 'settings', title: '' });
  }
  hasPendingSettings = () => this.state.queue.some(i => i.op.table === SETTINGS);

  /* ───────── failed changes ───────── */
  async retryFailed(qid: string): Promise<void> {
    const item = this.state.failed.find(f => f.qid === qid);
    if (!item) return;
    const { failedAt, error, code, ...rest } = item; void failedAt; void error; void code;
    if (rest.op.type === 'photo') {
      const blob = await this.deps.kv.get<Blob>(this.key(`blob:${rest.qid}`));
      if (blob) this.photoUrls.set(rest.op.id, URL.createObjectURL(blob));
    }
    this.patch({ failed: this.state.failed.filter(f => f.qid !== qid), queue: [...this.state.queue, { ...rest, retries: 0 }] });
    this.rebuild();
    await Promise.all([this.persistQueue(), this.persistFailed()]);
    void this.syncNow();
  }
  async dropFailed(qid?: string): Promise<void> {
    const drop = this.state.failed.filter(f => !qid || f.qid === qid);
    drop.forEach(f => this.dropBlob(f));
    this.patch({ failed: this.state.failed.filter(f => !drop.includes(f)) });
    await this.persistFailed();
  }

  /* ───────── sync ───────── */
  syncNow(): Promise<void> {
    if (!this.state.userId) return Promise.resolve();
    if (this.syncPromise) { this.syncAgain = true; return this.syncPromise; }
    this.syncPromise = this.cycle().finally(() => {
      this.syncPromise = null;
      if (this.syncAgain) { this.syncAgain = false; void this.syncNow(); }
    });
    return this.syncPromise;
  }

  private scheduleSync(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    const gen = this.gen;
    this.timer = setTimeout(() => { this.timer = null; if (gen === this.gen) void this.syncNow(); }, ms);
  }

  private async cycle(): Promise<void> {
    const gen = this.gen;
    if (!this.browserOnline()) { this.patch({ online: false, syncing: false }); return; }
    this.patch({ syncing: true });
    try {
      const r = await this.flush(gen);
      if (gen !== this.gen) return;
      if (r === 'network') return this.afterNetworkFailure();
      if (r === 'blocked') return;
      await this.pull(gen);
    } finally {
      if (gen === this.gen) this.patch({ syncing: false, inFlight: null });
    }
  }

  private afterNetworkFailure() {
    this.netFails++;
    this.patch({ online: false });
    this.scheduleSync(Math.min(60_000, 3_000 * 2 ** Math.min(this.netFails, 5)) * (0.8 + Math.random() * 0.4));
  }

  private async flush(gen: number): Promise<'empty' | 'done' | 'blocked' | 'network'> {
    const { backend, kv } = this.deps;
    const uid = this.state.userId!;
    let did = false;
    const refreshed = new Set<string>();
    while (gen === this.gen) {
      const item = this.state.queue[0];
      if (!item) return did ? 'done' : 'empty';
      this.patch({ inFlight: item.qid });
      try {
        const blob = item.op.type === 'photo' ? await kv.get<Blob>(this.key(`blob:${item.qid}`)) : undefined;
        const res = await backend.data.run(uid, item.op, blob);
        if (gen !== this.gen) return 'blocked';
        await this.complete(item, res);
        this.netFails = 0;
        if (!this.state.online) this.patch({ online: true });
        did = true;
      } catch (e) {
        if (gen !== this.gen) return 'blocked';
        const err = toBackendError(e);
        if (err.kind === 'network') return 'network';
        if (err.kind === 'auth' && !refreshed.has(item.qid)) {
          refreshed.add(item.qid);
          if (await backend.auth.refresh().catch(() => false)) continue;
          return 'blocked';
        }
        if (err.kind === 'auth') return 'blocked';
        if (err.kind === 'permanent' || item.retries + 1 >= MAX_RETRIES) { await this.fail(item, err.message, err.code); did = true; continue; }
        const queue = this.state.queue.map(q => (q.qid === item.qid ? { ...q, retries: q.retries + 1 } : q));
        this.patch({ queue });
        await this.persistQueue();
        this.scheduleSync(Math.min(60_000, 2_000 * 2 ** item.retries));
        return 'blocked';
      } finally {
        if (gen === this.gen) this.patch({ inFlight: null });
      }
    }
    return 'blocked';
  }

  /** The server has this change: fold it into the cached server state and drop it from the waiting list, so nothing blinks. */
  private async complete(item: QueueItem, res: RunResult | void) {
    const maps = { herds: new Map(this.snap.herds.map(h => [h.id, h])), horses: new Map(this.snap.horses.map(h => [h.id, h])) };
    if (item.op.type === 'photo') {
      const h = maps.horses.get(item.op.id);
      if (h && res && res.photo_url) maps.horses.set(h.id, { ...h, photo_url: res.photo_url });
    } else {
      applyOne(maps, item.op, item.at);
    }
    this.snap = { herds: [...maps.herds.values()], horses: [...maps.horses.values()] };
    this.dropBlob(item);
    this.patch({ queue: this.state.queue.filter(q => q.qid !== item.qid) });
    this.rebuild();
    this.persistSnapSoon();
    await this.persistQueue();
  }

  private async fail(item: QueueItem, error: string, code?: string) {
    this.patch({
      queue: this.state.queue.filter(q => q.qid !== item.qid),
      failed: [...this.state.failed, { ...item, retries: item.retries + 1, failedAt: this.now(), error, code }],
    });
    if (item.op.type === 'photo') {
      // Keep the picture on the device for a retry, but stop showing it as if it had been saved.
      const url = this.photoUrls.get(item.op.id);
      if (url && !this.state.queue.some(q => q.op.type === 'photo' && q.op.id === item.op.id)) { revoke(url); this.photoUrls.delete(item.op.id); }
    }
    this.rebuild();
    await Promise.all([this.persistQueue(), this.persistFailed()]);
  }

  private async pull(gen: number) {
    const uid = this.state.userId!;
    try {
      const snap = await this.deps.backend.data.pull(uid);
      if (gen !== this.gen) return;
      this.snap = snap;
      const at = this.now();
      this.patch({ online: true, hasSnapshot: true, pullError: null, lastPullAt: at });
      this.netFails = 0;
      this.rebuild();
      await this.deps.kv.set(this.kvKey(uid, 'snap'), { ...snap, at });
    } catch (e) {
      if (gen !== this.gen) return;
      const err = toBackendError(e);
      if (err.kind === 'network') return this.afterNetworkFailure();
      this.patch({ pullError: err.message });
    }
  }
}

const revoke = (u: string) => { try { URL.revokeObjectURL(u); } catch { /* not a blob url */ } };
