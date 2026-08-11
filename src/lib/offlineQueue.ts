import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const QUEUE_KEY = '@shezhire/offline_queue';
const FAILED_KEY = '@shezhire/offline_failed';
const MAX_RETRIES = 3;

// Errors starting with these codes are permanent (constraint/schema violations).
// No point retrying — they will always fail.
const PERMANENT_ERROR_PREFIXES = ['23', '42'];
function isPermanent(code?: string): boolean {
  if (!code) return false;
  return PERMANENT_ERROR_PREFIXES.some(p => code.startsWith(p));
}

export type QueueOperation = 'insert' | 'update' | 'delete';

export interface QueueItem {
  id: string;
  timestamp: number;
  retries: number;
  table: string;
  operation: QueueOperation;
  payload?: Record<string, unknown>;
  match?: Record<string, unknown>;
}

export interface FailedItem extends QueueItem {
  failedAt: number;
  lastError: string;
}

// ─── Queue helpers ──────────────────────────────────────────────────────────

export async function enqueue(item: Omit<QueueItem, 'id' | 'timestamp' | 'retries'>): Promise<void> {
  const queue = await getQueue();
  queue.push({ ...item, id: Math.random().toString(36).slice(2), timestamp: Date.now(), retries: 0 });
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function getQueue(): Promise<QueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function getQueueLength(): Promise<number> {
  return (await getQueue()).length;
}

async function saveQueue(queue: QueueItem[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

// ─── Failed items ────────────────────────────────────────────────────────────

export async function getFailedItems(): Promise<FailedItem[]> {
  try {
    const raw = await AsyncStorage.getItem(FAILED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function getFailedCount(): Promise<number> {
  return (await getFailedItems()).length;
}

export async function clearFailed(): Promise<void> {
  await AsyncStorage.removeItem(FAILED_KEY);
}

async function moveToDead(item: QueueItem, errorMsg: string): Promise<void> {
  const failed = await getFailedItems();
  failed.push({ ...item, failedAt: Date.now(), lastError: errorMsg });
  await AsyncStorage.setItem(FAILED_KEY, JSON.stringify(failed));
}

// ─── Execute one item ────────────────────────────────────────────────────────

async function executeItem(item: QueueItem): Promise<void> {
  if (item.operation === 'insert') {
    const { error } = await supabase.from(item.table).insert(item.payload as Record<string, unknown>);
    if (error) throw error;
  } else if (item.operation === 'update') {
    let q = supabase.from(item.table).update(item.payload as Record<string, unknown>);
    for (const [k, v] of Object.entries(item.match ?? {})) q = (q as any).eq(k, v);
    const { error } = await q;
    if (error) throw error;
  } else if (item.operation === 'delete') {
    let q = supabase.from(item.table).delete();
    for (const [k, v] of Object.entries(item.match ?? {})) q = (q as any).eq(k, v);
    const { error } = await q;
    if (error) throw error;
  }
}

// ─── Flush ───────────────────────────────────────────────────────────────────

export type FlushResult = { flushed: number; failed: number };

export async function flushQueue(
  onProgress?: (done: number, total: number) => void,
): Promise<FlushResult> {
  let queue = await getQueue();
  if (queue.length === 0) return { flushed: 0, failed: 0 };

  let flushed = 0;
  let failed = 0;
  const total = queue.length;

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await executeItem(item);
      // Success — remove from queue
      queue = queue.filter(q => q.id !== item.id);
      await saveQueue(queue);
      i--; // index shifted after removal
      flushed++;
      onProgress?.(flushed, total);
    } catch (err: any) {
      const errorMsg: string = err?.message ?? String(err);
      const errorCode: string | undefined = err?.code;
      const permanent = isPermanent(errorCode) || item.retries + 1 >= MAX_RETRIES;

      if (permanent) {
        // Dead letter — remove from queue, store for user notification
        await moveToDead({ ...item, retries: item.retries + 1 }, errorMsg);
        queue = queue.filter(q => q.id !== item.id);
        await saveQueue(queue);
        i--;
        failed++;
        // Continue — don't block the rest of the queue over a dead item
      } else {
        // Transient failure — increment retries and stop this flush.
        // Preserves ordering: items after this one must not run before this one retries.
        queue[i] = { ...item, retries: item.retries + 1 };
        await saveQueue(queue);
        break;
      }
    }
  }

  return { flushed, failed };
}
