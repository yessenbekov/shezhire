import type { Horse, Lang, Sex } from './types';

/** A parent is born at least this many years before its foal. */
export const MIN_PARENT_AGE = 2;

/** Only the birth year is recorded. Foals come in spring, so April stands in for every birthday. */
const FOALING_MONTH = 3;

/** Names by age and sex. The keys are what the settings store; older numeric keys in the database are ignored. */
export const AGE_SLOTS = ['qulyn', 'zhabagy', 'tai', 'kunan', 'donen', 'besti', 'baital', 'bie', 'aigyr', 'saqa'] as const;
export type AgeSlot = (typeof AGE_SLOTS)[number];

export const DEFAULT_AGE_NAMES: Record<AgeSlot, string> = {
  qulyn: 'Құлын', zhabagy: 'Жабағы', tai: 'Тай', kunan: 'Құнан', donen: 'Дөнен', besti: 'Бесті',
  baital: 'Байтал', bie: 'Бие', aigyr: 'Айғыр', saqa: 'Сақа айғыр',
};

export const currentYear = () => new Date().getFullYear();

/** Months since April of the birth year; negative for a foal that arrived before April. */
const ageMonths = (birthYear: number, now: Date) => (now.getFullYear() - birthYear) * 12 + now.getMonth() - FOALING_MONTH;

/** Full years lived. */
export const ageOf = (birthYear: number, now = new Date()) => Math.max(0, Math.floor(ageMonths(birthYear, now) / 12));

/** Which name a horse goes by. A mare with a foal on record is a "bie" whatever her age. */
export function ageSlot(h: Pick<Horse, 'birth_year' | 'sex'>, foaled = false, now = new Date()): AgeSlot {
  const months = ageMonths(h.birth_year, now);
  if (months < 6) return 'qulyn';
  if (months < 12) return 'zhabagy';
  const years = Math.floor(months / 12);
  if (years === 1) return 'tai';
  if (h.sex === 'ж') return foaled || years >= 5 ? 'bie' : 'baital';
  if (years === 2) return 'kunan';
  if (years === 3) return 'donen';
  if (years === 4) return 'besti';
  return years >= 11 ? 'saqa' : 'aigyr';
}

/** The Kazakh name of the age group, with the user's own wording on top of the defaults. */
export function ageName(h: Pick<Horse, 'birth_year' | 'sex'>, names: Record<string, string> | null, foaled = false, now = new Date()): string {
  const slot = ageSlot(h, foaled, now);
  return names?.[slot] || DEFAULT_AGE_NAMES[slot];
}

export function ageText(birthYear: number, lang: Lang, now = new Date()): string {
  if (birthYear >= now.getFullYear()) return lang === 'kk' ? 'биыл' : 'сеголеток';
  const a = ageOf(birthYear, now);
  if (a <= 0) return lang === 'kk' ? '1 жасқа толмаған' : 'меньше года';
  if (lang === 'kk') return `${a} жас`;
  const w = a % 10 === 1 && a % 100 !== 11 ? 'год' : a % 10 >= 2 && a % 10 <= 4 && (a % 100 < 10 || a % 100 >= 20) ? 'года' : 'лет';
  return `${a} ${w}`;
}

export type SexKey = 'm' | 'f';
export const sexKey = (s: Sex): SexKey => (s === 'ж' ? 'f' : 'm');
