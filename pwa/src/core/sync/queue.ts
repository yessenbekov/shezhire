import type { QueueItem } from './types';

/**
 * Adds a change to the waiting list. Repeated edits of the same row collapse into one request,
 * but only against the very last waiting change, so the order of everything else never moves
 * (a row can never end up referring to something that is created after it).
 */
export function enqueue(queue: readonly QueueItem[], item: QueueItem, inFlight: string | null): { queue: QueueItem[]; replaced: QueueItem[] } {
  const tail = queue[queue.length - 1];
  if (tail && tail.qid !== inFlight && tail.op.table === item.op.table && tail.op.id === item.op.id) {
    const a = tail.op, b = item.op;
    if (b.type === 'update' && a.type === 'insert') {
      return { queue: [...queue.slice(0, -1), { ...tail, op: { ...a, row: { ...a.row, ...b.patch } } }], replaced: [] };
    }
    if (b.type === 'update' && a.type === 'update') {
      return { queue: [...queue.slice(0, -1), { ...tail, op: { ...a, patch: { ...a.patch, ...b.patch } } }], replaced: [] };
    }
    if (b.type === 'upsert' && a.type === 'upsert') {
      return { queue: [...queue.slice(0, -1), { ...tail, op: { ...a, row: { ...a.row, ...b.row } } }], replaced: [] };
    }
    if (b.type === 'photo' && a.type === 'photo') {
      return { queue: [...queue.slice(0, -1), item], replaced: [tail] };
    }
  }
  return { queue: [...queue, item], replaced: [] };
}
