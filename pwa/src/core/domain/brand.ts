import { currentYear } from './age';
import type { Sex } from './types';

/** Odd sequence number is a stallion, even is a mare. */
export const sexFromSeq = (seq: number): Sex => (seq % 2 === 0 ? 'ж' : 'м');

export const formatBrand = (yy: number, seq: number): string => `${String(yy).padStart(2, '0')}/${seq}`;

export function parseBrand(brand: string): { sequenceNo: number; birthYear: number; sex: Sex } | null {
  const m = brand.match(/^(\d{2})\/(\d+)$/);
  if (!m) return null;
  const sequenceNo = parseInt(m[2]!, 10);
  return { birthYear: 2000 + parseInt(m[1]!, 10), sequenceNo, sex: sexFromSeq(sequenceNo) };
}

/**
 * How small the type on a narrow brand plate has to be. Digits are narrow in the number face,
 * while Cyrillic letters come from a wider fallback face, so they count for more.
 */
export function brandSize(brand: string): '' | 'mid' | 'long' {
  let width = 0;
  for (const c of brand) width += /\p{Script=Cyrillic}/u.test(c) ? 1.5 : 1;
  return width <= 6 ? '' : width <= 8.5 ? 'mid' : 'long';
}

export type BrandInput =
  | { mode: 'std'; yy: number; seq: number }
  | { mode: 'custom'; text: string; year: number };

export type BrandError = 'year' | 'seq' | 'text' | 'fullYear' | 'future';

export function validateBrand(b: BrandInput, thisYear: number = currentYear()): BrandError | null {
  if (b.mode === 'std') {
    if (!Number.isInteger(b.yy) || b.yy < 0 || b.yy > 99) return 'year';
    if (2000 + b.yy > thisYear) return 'future';
    if (!Number.isInteger(b.seq) || b.seq < 1) return 'seq';
    return null;
  }
  if (!b.text.trim()) return 'text';
  if (!Number.isInteger(b.year) || b.year < 1900 || b.year > 2100) return 'fullYear';
  if (b.year > thisYear) return 'future';
  return null;
}

export function buildBrand(b: BrandInput): { brand: string; birth_year: number; sequence_no: number } {
  if (b.mode === 'std') return { brand: formatBrand(b.yy, b.seq), birth_year: 2000 + b.yy, sequence_no: b.seq };
  return { brand: b.text.trim(), birth_year: b.year, sequence_no: 0 };
}

/** Next unused number for a year, so adding a series of foals needs no typing. */
export function nextSeq(brands: Iterable<{ brand: string }>, yy: number): number {
  let max = 0;
  for (const { brand } of brands) {
    const p = parseBrand(brand);
    if (p && p.birthYear === 2000 + yy && p.sequenceNo > max) max = p.sequenceNo;
  }
  return max + 1;
}
