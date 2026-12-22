import { createSupabaseBackend } from './supabase';
import type { Backend } from './types';

/** Returns null when the app has not been configured, so the UI can say so instead of crashing. */
export async function createBackend(): Promise<Backend | null> {
  // The demo backend exists only in development. In a production build this branch is removed together with its code.
  if (import.meta.env.DEV && import.meta.env.VITE_BACKEND === 'demo') {
    const { createDemoBackend } = await import('@/dev/demo-backend');
    const b = createDemoBackend();
    window.__demo = b.controls;
    return b;
  }
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createSupabaseBackend(url, key, import.meta.env.VITE_PHOTOS_BUCKET || undefined);
}
