import type { Disposition, Horse } from './types';

export const statusOf = (h: Pick<Horse, 'disposition' | 'died_at'>): Disposition =>
  h.disposition && h.disposition !== 'alive' ? h.disposition : h.died_at ? 'dead' : 'alive';

/** Dead, sold, slaughtered or otherwise gone from the herd. */
export const isGone = (h: Pick<Horse, 'disposition' | 'died_at'>) => statusOf(h) !== 'alive';

export const isFoal = (h: Pick<Horse, 'birth_year'>, year = new Date().getFullYear()) => year - h.birth_year <= 0;

/** Lead stallion first, then horses still in the herd, then newest first. */
export function compareInHerd(a: Horse, b: Horse): number {
  return (
    Number(b.is_lead) - Number(a.is_lead) ||
    Number(isGone(a)) - Number(isGone(b)) ||
    b.birth_year - a.birth_year ||
    a.sequence_no - b.sequence_no ||
    a.brand.localeCompare(b.brand)
  );
}

export const horseTitle = (h: Pick<Horse, 'name' | 'brand'>) => h.name?.trim() || h.brand;
