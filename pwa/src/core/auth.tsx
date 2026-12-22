import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser } from './backend/types';
import { useServices } from './services';

export interface Auth {
  status: 'booting' | 'out' | 'in';
  user: AuthUser | null;
  /** The person was signed in from the copy kept on this device, because the server could not be asked. */
  restored: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<{ needsConfirm: boolean }>;
  google(): Promise<void>;
  /** `wipe` also forgets everything cached on this device for this person. */
  signOut(wipe: boolean): Promise<void>;
}
type State = Pick<Auth, 'status' | 'user' | 'restored'>;
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { backend, store } = useServices();
  const [st, setSt] = useState<State>({ status: 'booting', user: null, restored: false });

  useEffect(() => {
    let alive = true;
    backend.auth.getUser().then(({ user, restored }) => {
      if (alive) setSt({ status: user ? 'in' : 'out', user, restored });
    }).catch(() => { if (alive) setSt({ status: 'out', user: null, restored: false }); });
    const off = backend.auth.onChange(user => {
      if (!alive) return;
      setSt(prev => {
        if (user) return prev.status === 'in' && prev.user?.id === user.id && !prev.restored ? prev : { status: 'in', user, restored: false };
        return prev.status === 'out' ? prev : { status: 'out', user: null, restored: false };
      });
    });
    return () => { alive = false; off(); };
  }, [backend]);

  const uid = st.status === 'in' ? st.user?.id ?? null : null;
  useEffect(() => {
    if (!uid) return;
    void store.attach(uid);
    // Ask the browser not to evict the offline data when storage runs low (best effort, may be refused).
    void navigator.storage?.persist?.().catch(() => undefined);
    return () => store.detach();
  }, [uid, store]);

  const signIn = useCallback((email: string, password: string) => backend.auth.signInWithPassword(email, password), [backend]);
  const signUp = useCallback((name: string, email: string, password: string) => backend.auth.signUp(name, email, password), [backend]);
  const google = useCallback(() => backend.auth.signInWithGoogle(), [backend]);
  const signOut = useCallback(async (wipe: boolean) => {
    const id = uid;
    store.detach();
    if (wipe && id) await store.wipe(id);
    await backend.auth.signOut();
  }, [backend, store, uid]);

  const value = useMemo<Auth>(() => ({ ...st, signIn, signUp, google, signOut }), [st, signIn, signUp, google, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Auth {
  const v = useContext(Ctx);
  if (!v) throw new Error('AuthProvider is missing');
  return v;
}
