import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_AGE_NAMES, type Lang, type Settings, type ThemePref } from './domain';
import { I18nProvider } from './i18n';
import { prefs } from './prefs';
import { useAuth } from './auth';
import { useServices } from './services';

export interface SettingsApi {
  lang: Lang;
  pref: ThemePref;
  /** Theme actually shown: the preference, or the system's choice. */
  theme: 'dark' | 'light';
  /** Age names with the user's own wording on top of the defaults. */
  ageNames: Record<string, string>;
  /** Only the user's own overrides (what is saved). */
  ageOverrides: Record<string, string>;
  setLang(l: Lang): void;
  setPref(p: ThemePref): void;
  setAgeNames(n: Record<string, string>): void;
}
const Ctx = createContext<SettingsApi | null>(null);
const THEME_COLOR = { dark: '#0B1113', light: '#F2F5F3' } as const;

const initialLang = (): Lang => {
  const v = prefs.get('sh.lang');
  if (v === 'kk' || v === 'ru') return v;
  return typeof navigator !== 'undefined' && /^ru\b/i.test(navigator.language) ? 'ru' : 'kk';
};
const initialPref = (): ThemePref => {
  const v = prefs.get('sh.pref');
  return v === 'dark' || v === 'light' || v === 'system' ? v : 'system';
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { store, kv, backend } = useServices();
  const { user } = useAuth();
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [pref, setPrefState] = useState<ThemePref>(initialPref);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [systemDark, setSystemDark] = useState(() => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)').matches : true));
  const explicitLang = useRef(prefs.get('sh.lang') !== null);

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const theme: 'dark' | 'light' = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.lang = lang;
    document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.removeAttribute('media'); m.setAttribute('content', THEME_COLOR[theme]); });
  }, [theme, lang]);

  // Bring this person's saved settings onto the device: the copy kept here first (works offline), then the server's.
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    const apply = (s: Partial<Settings> | null | undefined) => {
      if (!alive || !s) return;
      if (s.age_names) setOverrides(s.age_names);
      if (!explicitLang.current && (s.language === 'kk' || s.language === 'ru')) setLangState(s.language);
    };
    void kv.get<Partial<Settings>>(`u:${uid}:settings`).then(apply);
    if (backend.kind === 'demo' || navigator.onLine !== false) {
      backend.data.loadSettings(uid).then(s => {
        // Never overwrite a change that is still waiting to be sent.
        if (!alive || !s || store.hasPendingSettings()) return;
        apply(s);
        void kv.set(`u:${uid}:settings`, s);
      }).catch(() => undefined);
    }
    return () => { alive = false; };
  }, [uid, kv, backend, store]);

  const persist = useCallback((patch: Partial<Settings>) => {
    if (!uid) return;
    void kv.get<Partial<Settings>>(`u:${uid}:settings`).then(cur => kv.set(`u:${uid}:settings`, { ...(cur ?? {}), ...patch }));
    void store.saveSettings(patch).catch(() => undefined);
  }, [uid, kv, store]);

  const setLang = useCallback((l: Lang) => { explicitLang.current = true; prefs.set('sh.lang', l); setLangState(l); persist({ language: l }); }, [persist]);
  const setPref = useCallback((p: ThemePref) => { prefs.set('sh.pref', p); setPrefState(p); if (p !== 'system') persist({ theme: p }); }, [persist]);
  const setAgeNames = useCallback((n: Record<string, string>) => { setOverrides(n); persist({ age_names: n }); }, [persist]);

  const value = useMemo<SettingsApi>(() => ({
    lang, pref, theme, ageOverrides: overrides, ageNames: { ...DEFAULT_AGE_NAMES, ...overrides }, setLang, setPref, setAgeNames,
  }), [lang, pref, theme, overrides, setLang, setPref, setAgeNames]);

  return <Ctx.Provider value={value}><I18nProvider lang={lang}>{children}</I18nProvider></Ctx.Provider>;
}

export function useSettings(): SettingsApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('SettingsProvider is missing');
  return v;
}
