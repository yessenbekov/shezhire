import type { Horse, Settings, Snapshot } from '../domain';

export type Table = 'shezhire_herds' | 'shezhire_horses' | 'shezhire_user_settings';
export type Row = Record<string, unknown>;

/** One change that has to reach the server. Every row is addressed by its id. */
export type Op =
  | { type: 'insert'; table: 'shezhire_herds' | 'shezhire_horses'; id: string; row: Row }
  | { type: 'update'; table: 'shezhire_herds' | 'shezhire_horses'; id: string; patch: Row }
  | { type: 'delete'; table: 'shezhire_herds' | 'shezhire_horses'; id: string }
  | { type: 'upsert'; table: 'shezhire_user_settings'; id: string; row: Row }
  /** Upload a photo that is waiting on the device, then point the horse at it. */
  | { type: 'photo'; table: 'shezhire_horses'; id: string; path: string };

export type ErrorKind =
  /** No connection or the request never got an answer. Never counts as a failed attempt. */
  | 'network'
  /** The session is missing or expired. */
  | 'auth'
  /** The server understood and said no (constraint, permission, bad request). Retrying will not help. */
  | 'permanent'
  /** Server trouble or throttling. Worth retrying a few times. */
  | 'server';

export class BackendError extends Error {
  constructor(public kind: ErrorKind, message: string, public code?: string, public status?: number) {
    super(message);
    this.name = 'BackendError';
  }
}

export type AuthErrorCode = 'credentials' | 'exists' | 'weak' | 'unconfirmed' | 'network' | 'rate' | 'unknown';
export class AuthError extends Error {
  constructor(public code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface RunResult {
  photo_url?: string;
}

export interface Backend {
  readonly kind: 'supabase' | 'demo';
  /** Null when the storage bucket for photos is not configured. */
  readonly photosEnabled: boolean;
  auth: {
    /** `restored` is true when the user comes from the device and the server could not be asked (offline). */
    getUser(): Promise<{ user: AuthUser | null; restored: boolean }>;
    onChange(cb: (user: AuthUser | null) => void): () => void;
    signInWithPassword(email: string, password: string): Promise<void>;
    signUp(name: string, email: string, password: string): Promise<{ needsConfirm: boolean }>;
    signInWithGoogle(): Promise<void>;
    signOut(): Promise<void>;
    refresh(): Promise<boolean>;
  };
  data: {
    pull(userId: string): Promise<Snapshot>;
    run(userId: string, op: Op, blob?: Blob): Promise<RunResult | void>;
    /** Other people's public horses. Own horses are excluded here, or they would use up the whole limit. */
    searchPublic(query: string, limit: number, excludeOwner: string): Promise<Horse[]>;
    horsesByIds(ids: string[]): Promise<Horse[]>;
    childrenOf(id: string): Promise<Horse[]>;
    loadSettings(userId: string): Promise<Settings | null>;
  };
}

export const toBackendError = (e: unknown): BackendError =>
  e instanceof BackendError ? e : new BackendError('server', e instanceof Error ? e.message : String(e));
