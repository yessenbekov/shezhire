import type { Op } from '../backend/types';

export type Entity = 'horse' | 'herd' | 'settings';
export interface ItemMeta {
  entity: Entity;
  /** Brand, name or herd title at the time of the change, so the list stays readable after the row is gone. */
  title: string;
}

export interface QueueItem {
  qid: string;
  at: number;
  /** Counts answers from the server only. A missing connection is not a failed attempt. */
  retries: number;
  op: Op;
  meta: ItemMeta;
}

export interface FailedItem extends QueueItem {
  failedAt: number;
  error: string;
  code?: string;
}
