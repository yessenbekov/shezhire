import { AuthError } from '@/core/backend/types';
import type { Key } from '@/core/i18n';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MAP = {
  credentials: 'e_credentials', exists: 'e_exists', weak: 'e_weak', unconfirmed: 'e_unconfirmed',
  network: 'e_network', rate: 'e_rate', unknown: 'e_unknown',
} as const satisfies Record<AuthError['code'], Key>;

export const authMessageKey = (e: unknown): Key => (e instanceof AuthError ? MAP[e.code] : 'e_unknown');
