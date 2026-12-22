import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Lang } from '../domain';
import { kazakhDate } from './dates';
import { kk, type Key } from './kk';
import { ru } from './ru';

export type { Key };
const dicts: Record<Lang, Record<Key, string>> = { kk, ru };

const fill = (s: string, p?: Record<string, string | number>) => (p ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in p ? String(p[k]) : m)) : s);

/** Russian plural category: 0 one, 1 few, 2 many. Kazakh has no plural forms. */
export function pluralIndex(lang: Lang, n: number): 0 | 1 | 2 {
  if (lang !== 'ru') return 0;
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return 2;
  if (b > 1 && b < 5) return 1;
  return b === 1 ? 0 : 2;
}

export interface I18n {
  lang: Lang;
  t: (key: Key, p?: Record<string, string | number>) => string;
  /** Translation whose wording depends on a count (forms in the dictionary are separated by "|"). */
  tp: (key: Key, n: number, p?: Record<string, string | number>) => string;
  num: (n: number) => string;
  date: (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => string;
}

export function makeI18n(lang: Lang): I18n {
  const dict = dicts[lang];
  const nf = new Intl.NumberFormat('ru-RU');
  return {
    lang,
    t: (key, p) => fill(dict[key] ?? kk[key] ?? key, p),
    tp: (key, n, p) => {
      const forms = (dict[key] ?? kk[key] ?? key).split('|');
      return fill(forms[Math.min(pluralIndex(lang, n), forms.length - 1)]!, { n, ...p });
    },
    num: n => nf.format(n),
    date: (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => (lang === 'kk' ? kazakhDate(new Date(d), o) : new Intl.DateTimeFormat('ru-RU', o).format(new Date(d))),
  };
}

const Ctx = createContext<I18n>(makeI18n('kk'));
export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const v = useMemo(() => makeI18n(lang), [lang]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
