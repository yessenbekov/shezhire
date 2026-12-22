import type { Herd, Horse, Snapshot } from '../domain';
import type { Op } from '../backend/types';
import type { QueueItem } from './types';

const horseDefaults = (at: number): Omit<Horse, 'id'> => ({
  owner_id: '', herd_id: null, brand: '', sequence_no: 0, birth_year: new Date(at).getFullYear(), sex: 'м',
  name: null, breed: null, color: null, sire_id: null, dam_id: null, photo_url: null, notes: null,
  is_public: true, is_lead: false, died_at: null, disposition: 'alive', disposition_notes: null, disposed_at: null,
  created_at: new Date(at).toISOString(),
});
const herdDefaults = (at: number): Omit<Herd, 'id'> => ({ owner_id: '', name: '', location: null, notes: null, created_at: new Date(at).toISOString() });

/**
 * What the screens show: the last known server state with every waiting change applied on top.
 * Pure on purpose, so it can be checked without a browser. Returns `base` untouched when nothing is waiting.
 */
export function applyQueue(base: Snapshot, queue: readonly QueueItem[], photoUrls: ReadonlyMap<string, string> = new Map()): Snapshot {
  if (!queue.length) return base;
  const herds = new Map(base.herds.map(h => [h.id, h]));
  const horses = new Map(base.horses.map(h => [h.id, h]));
  for (const item of queue) applyOne({ herds, horses }, item.op, item.at, photoUrls);
  return { herds: [...herds.values()], horses: [...horses.values()] };
}

type Maps = { herds: Map<string, Herd>; horses: Map<string, Horse> };

export function applyOne(m: Maps, op: Op, at: number, photoUrls: ReadonlyMap<string, string> = new Map()): void {
  if (op.table === 'shezhire_user_settings') return;
  const isHerd = op.table === 'shezhire_herds';
  switch (op.type) {
    case 'insert':
      if (isHerd) { if (!m.herds.has(op.id)) m.herds.set(op.id, { ...herdDefaults(at), ...op.row, id: op.id } as Herd); }
      else if (!m.horses.has(op.id)) m.horses.set(op.id, { ...horseDefaults(at), ...op.row, id: op.id } as Horse);
      break;
    case 'update': {
      if (isHerd) { const h = m.herds.get(op.id); if (h) m.herds.set(op.id, { ...h, ...op.patch } as Herd); }
      else { const h = m.horses.get(op.id); if (h) m.horses.set(op.id, { ...h, ...op.patch } as Horse); }
      break;
    }
    case 'photo': {
      const h = m.horses.get(op.id), url = photoUrls.get(op.id);
      if (h && url) m.horses.set(op.id, { ...h, photo_url: url });
      break;
    }
    case 'delete':
      if (isHerd) {
        // Deleting a herd deletes its horses too (the app has always said so in its confirmation).
        m.herds.delete(op.id);
        const gone = new Set<string>();
        for (const h of m.horses.values()) if (h.herd_id === op.id) { gone.add(h.id); m.horses.delete(h.id); }
        detach(m.horses, gone);
      } else {
        m.horses.delete(op.id);
        detach(m.horses, new Set([op.id]));
      }
      break;
    default:
      break;
  }
}

/** Parents that no longer exist are simply unknown, as the database does with "on delete set null". */
function detach(horses: Map<string, Horse>, gone: Set<string>): void {
  if (!gone.size) return;
  for (const h of horses.values()) {
    if ((h.sire_id && gone.has(h.sire_id)) || (h.dam_id && gone.has(h.dam_id))) {
      horses.set(h.id, { ...h, sire_id: h.sire_id && gone.has(h.sire_id) ? null : h.sire_id, dam_id: h.dam_id && gone.has(h.dam_id) ? null : h.dam_id });
    }
  }
}
