import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sanitizeForFilter, type Herd, type Horse, type Settings, type Snapshot } from '../domain';
import { authErrorCode, classify } from './errors';
import { AuthError, BackendError, type AuthUser, type Backend, type Op, type RunResult } from './types';

const PAGE = 1000; // Supabase answers at most 1000 rows per request.

export function createSupabaseBackend(url: string, anonKey: string, photosBucket?: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });

  const manual = new Set<(u: AuthUser | null) => void>();
  const toUser = (u: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null | undefined): AuthUser | null =>
    u ? { id: u.id, email: u.email ?? '', name: String(u.user_metadata?.full_name ?? u.user_metadata?.name ?? '') } : null;

  /** The last signed-in user is kept on the device so the app can open offline even when the access token has expired. */
  const CACHE = 'sh.user';
  const remember = (u: AuthUser | null) => {
    try { u ? localStorage.setItem(CACHE, JSON.stringify(u)) : localStorage.removeItem(CACHE); } catch { /* storage unavailable */ }
  };
  const remembered = (): AuthUser | null => {
    try { return JSON.parse(localStorage.getItem(CACHE) ?? 'null') as AuthUser | null; } catch { return null; }
  };

  async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string; code?: string } | null; status: number }>): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error, status } = await page(from, from + PAGE - 1);
      if (error) throw classify(error, status);
      out.push(...(data ?? []));
      if (!data || data.length < PAGE) return out;
    }
  }

  return {
    kind: 'supabase',
    photosEnabled: !!photosBucket,
    auth: {
      async getUser() {
        const { data, error } = await sb.auth.getSession();
        const user = toUser(data.session?.user);
        if (user) { remember(user); return { user, restored: false }; }
        // Offline with an expired access token: the session is still on the device, so keep the person signed in.
        if (error && classify(error).kind === 'network') {
          const cached = remembered();
          if (cached) return { user: cached, restored: true };
        }
        remember(null);
        return { user: null, restored: false };
      },
      onChange(cb) {
        manual.add(cb);
        const { data } = sb.auth.onAuthStateChange((event, session) => {
          const user = toUser(session?.user);
          if (event === 'SIGNED_OUT') remember(null);
          else if (user) remember(user);
          // Never call back into supabase from inside this handler (it can deadlock), so defer.
          setTimeout(() => cb(user), 0);
        });
        return () => { manual.delete(cb); data.subscription.unsubscribe(); };
      },
      async signInWithPassword(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new AuthError(authErrorCode(error.message, error.status), error.message);
      },
      async signUp(name, email, password) {
        // Without emailRedirectTo the confirmation link goes to the project's Site URL, and this project is
        // shared with another app. The origin must be listed under Redirect URLs in the Supabase dashboard.
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } });
        if (error) throw new AuthError(authErrorCode(error.message, error.status), error.message);
        return { needsConfirm: !data.session };
      },
      async signInWithGoogle() {
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
        if (error) throw new AuthError(authErrorCode(error.message, error.status), error.message);
      },
      async signOut() {
        remember(null);
        const { error } = await sb.auth.signOut();
        if (error) {
          // No connection: the server cannot be told, but this device must still forget the session.
          try { for (const k of Object.keys(localStorage)) if (/^sb-.+-auth-token/.test(k)) localStorage.removeItem(k); } catch { /* storage unavailable */ }
          manual.forEach(f => f(null));
        }
      },
      async refresh() {
        const { data, error } = await sb.auth.refreshSession();
        return !error && !!data.session;
      },
    },
    data: {
      async pull(userId): Promise<Snapshot> {
        const [herds, horses] = await Promise.all([
          all<Herd>((a, b) => sb.from('shezhire_herds').select('*').eq('owner_id', userId).order('created_at', { ascending: false }).order('id').range(a, b)),
          all<Horse>((a, b) => sb.from('shezhire_horses').select('*').eq('owner_id', userId).order('id').range(a, b)),
        ]);
        return { herds, horses };
      },

      async run(userId, op: Op, blob?: Blob): Promise<RunResult | void> {
        const t = op.table;
        if (op.type === 'insert') {
          // Safe to repeat: a retry after a lost answer finds the row and does nothing.
          const { error, status } = await sb.from(t).upsert(op.row, { onConflict: 'id', ignoreDuplicates: true });
          if (error) throw classify(error, status);
        } else if (op.type === 'update') {
          const { error, status } = await sb.from(t).update(op.patch).eq('id', op.id);
          if (error) throw classify(error, status);
        } else if (op.type === 'delete') {
          const { error, status } = await sb.from(t).delete().eq('id', op.id);
          if (error) throw classify(error, status);
        } else if (op.type === 'upsert') {
          const { error, status } = await sb.from(t).upsert(op.row, { onConflict: 'id' });
          if (error) throw classify(error, status);
        } else if (op.type === 'photo') {
          if (!photosBucket) throw new BackendError('permanent', 'Photo storage is not configured');
          if (!blob) throw new BackendError('permanent', 'Photo data is missing on the device');
          const up = await sb.storage.from(photosBucket).upload(op.path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
          if (up.error) {
            const e = up.error as { message: string; statusCode?: string | number; status?: number };
            throw classify({ message: e.message }, Number(e.statusCode ?? e.status) || undefined);
          }
          const photo_url = sb.storage.from(photosBucket).getPublicUrl(op.path).data.publicUrl;
          const { error, status } = await sb.from(t).update({ photo_url }).eq('id', op.id);
          if (error) throw classify(error, status);
          return { photo_url };
        }
        void userId;
      },

      async searchPublic(query, limit, excludeOwner) {
        const s = sanitizeForFilter(query);
        if (s.length < 2) return [];
        const p = `%${s}%`;
        const { data, error, status } = await sb
          .from('shezhire_horses').select('*').eq('is_public', true).neq('owner_id', excludeOwner)
          .or(`brand.ilike."${p}",name.ilike."${p}",breed.ilike."${p}"`)
          .order('brand').limit(limit);
        if (error) throw classify(error, status);
        return (data ?? []) as Horse[];
      },

      async horsesByIds(ids) {
        if (!ids.length) return [];
        const { data, error, status } = await sb.from('shezhire_horses').select('*').in('id', ids);
        if (error) throw classify(error, status);
        return (data ?? []) as Horse[];
      },

      async childrenOf(id) {
        const { data, error, status } = await sb.from('shezhire_horses').select('*').or(`sire_id.eq.${id},dam_id.eq.${id}`).order('birth_year');
        if (error) throw classify(error, status);
        return (data ?? []) as Horse[];
      },

      async loadSettings(userId): Promise<Settings | null> {
        const { data, error, status } = await sb.from('shezhire_user_settings').select('theme, age_names, language').eq('id', userId).maybeSingle();
        if (error) throw classify(error, status);
        return (data as Settings | null) ?? null;
      },
    },
  };
}
