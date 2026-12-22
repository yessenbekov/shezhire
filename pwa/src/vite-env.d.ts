/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_PHOTOS_BUCKET?: string;
  readonly VITE_BACKEND?: 'supabase' | 'demo';
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
