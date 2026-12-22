import { AGE_SLOTS, ageSlot, type AgeSlot } from './age';
import { statusOf } from './horse';
import type { Disposition, Horse } from './types';

export interface Stats {
  total: number;
  alive: number;
  gone: number;
  byStatus: Record<Exclude<Disposition, 'alive'>, number>;
  /** Horses still in the herd, by sex. */
  male: number;
  female: number;
  foals: number;
  /** Horses still in the herd, by age name. */
  ages: Record<AgeSlot, number>;
  births: { year: number; total: number; male: number; female: number }[];
  deaths: { year: number; count: number }[];
  sales: { year: number; count: number }[];
}

const yearOf = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const y = new Date(iso).getFullYear();
  return Number.isFinite(y) ? y : null;
};

export function computeStats(horses: Horse[], foaled: (id: string) => boolean = () => false, now = new Date()): Stats {
  const year = now.getFullYear();
  const s: Stats = {
    total: horses.length, alive: 0, gone: 0,
    byStatus: { dead: 0, sold: 0, slaughtered: 0, other: 0 },
    male: 0, female: 0, foals: 0,
    ages: Object.fromEntries(AGE_SLOTS.map(k => [k, 0])) as Record<AgeSlot, number>,
    births: [], deaths: [], sales: [],
  };
  const births = new Map<number, { total: number; male: number; female: number }>();
  const deaths = new Map<number, number>();
  const sales = new Map<number, number>();

  for (const h of horses) {
    const st = statusOf(h);
    const b = births.get(h.birth_year) ?? { total: 0, male: 0, female: 0 };
    b.total++;
    if (h.sex === 'м') b.male++; else b.female++;
    births.set(h.birth_year, b);

    if (st === 'alive') {
      s.alive++;
      if (h.sex === 'м') s.male++; else s.female++;
      s.ages[ageSlot(h, foaled(h.id), now)]++;
      if (h.birth_year === year) s.foals++;
    } else {
      s.gone++;
      s.byStatus[st]++;
      const y = yearOf(h.disposed_at) ?? yearOf(h.died_at);
      if (y !== null && st === 'dead') deaths.set(y, (deaths.get(y) ?? 0) + 1);
      if (y !== null && st === 'sold') sales.set(y, (sales.get(y) ?? 0) + 1);
    }
  }
  s.births = [...births].map(([y, v]) => ({ year: y, ...v })).sort((a, b) => a.year - b.year);
  s.deaths = [...deaths].map(([y, count]) => ({ year: y, count })).sort((a, b) => a.year - b.year);
  s.sales = [...sales].map(([y, count]) => ({ year: y, count })).sort((a, b) => a.year - b.year);
  return s;
}
