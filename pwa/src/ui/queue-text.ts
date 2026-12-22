import type { Key } from '@/core/i18n';
import type { FailedItem, QueueItem } from '@/core/sync/types';

type T = (k: Key, p?: Record<string, string | number>) => string;

export function describeItem(i: QueueItem, t: T): string {
  const { entity, title } = i.meta;
  if (entity === 'settings') return t('qi_settings');
  const kind = i.op.type === 'photo' ? 'photo' : `${entity}_${i.op.type === 'upsert' ? 'update' : i.op.type}`;
  return t(`qi_${kind}` as Key, { title: title || '?' });
}

/** Turns a server error into something a person can act on. */
export function classifyFailure(f: FailedItem, t: T): string {
  switch (f.code) {
    case '23505': return t('qe_dup');
    case '23503': return t('qe_ref');
    case '42501': return t('qe_perm');
    default: return f.code ? t('qe_other') : t('qe_busy');
  }
}
