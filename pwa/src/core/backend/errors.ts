import { BackendError, type AuthErrorCode } from './types';

const NETWORK = /failed to fetch|network|load failed|fetch failed|timed? ?out|aborted|offline|unreachable/i;

interface Rawish {
  message?: string;
  code?: string;
  status?: number;
  details?: string;
}

/** Turns whatever supabase-js returned into one of our four error kinds. */
export function classify(e: Rawish | null | undefined, status?: number): BackendError {
  const message = e?.message ?? 'Unknown error';
  const code = e?.code || undefined;
  const st = status ?? e?.status;
  if (st === 0 || (!st && NETWORK.test(message)) || (typeof navigator !== 'undefined' && navigator.onLine === false && !st)) {
    return new BackendError('network', message, code, st);
  }
  if (st === 401 || code === 'PGRST301' || /jwt|not authenticated|invalid token/i.test(message)) return new BackendError('auth', message, code, st);
  if (st === 408 || st === 429 || (st !== undefined && st >= 500)) return new BackendError('server', message, code, st);
  if ((code && /^(23|42|PGRST1|PGRST2)/.test(code)) || (st !== undefined && [400, 403, 404, 409, 422].includes(st))) {
    return new BackendError('permanent', message, code, st);
  }
  return new BackendError('server', message, code, st);
}

export function authErrorCode(message: string, status?: number): AuthErrorCode {
  if (/invalid login credentials/i.test(message)) return 'credentials';
  if (/already registered|already exists/i.test(message)) return 'exists';
  if (/password should be|at least \d+ char|weak/i.test(message)) return 'weak';
  if (/not confirmed/i.test(message)) return 'unconfirmed';
  if (status === 429 || /rate limit|too many/i.test(message)) return 'rate';
  if (status === 0 || NETWORK.test(message)) return 'network';
  return 'unknown';
}
