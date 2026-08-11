import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

const QUEUE_KEY = '@shezhire/offline_queue';

export type QueueOperation = 'insert' | 'update' | 'delete';

export interface QueueItem {
  id: string;
  timestamp: number;
  table: string;
  operation: QueueOperation;
  payload?: Record<string, unknown>;   // for insert / update body
  match?: Record<string, unknown>;     // for update / delete filter (e.g. { id: '...' })
}

export async function enqueue(item: Omit<QueueItem, 'id' | 'timestamp'>): Promise<void> {
  const queue = await getQueue();
  queue.push({
    ...item,
    id: Math.random().toString(36).slice(2),
    timestamp: Date.now(),
  });
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function getQueue(): Promise<QueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function getQueueLength(): Promise<number> {
  return (await getQueue()).length;
}

async function removeFromQueue(id: string): Promise<void> {
  const queue = await getQueue();
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.filter(q => q.id !== id)));
}

// Returns number of successfully flushed items
export async function flushQueue(onProgress?: (done: number, total: number) => void): Promise<number> {
  const queue = await getQueue();
  if (queue.length === 0) return 0;

  let flushed = 0;
  for (const item of queue) {
    try {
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
      await removeFromQueue(item.id);
      flushed++;
      onProgress?.(flushed, queue.length);
    } catch {
      // Leave failed items in queue; they'll retry next sync
      break;
    }
  }
  return flushed;
}
