import { describe, expect, it } from 'vitest';
import {
  ageName, ageText, brandQuery, brandSize, buildBrand, buildTreeNodes, compareInHerd, computeStats, formatBrand, layoutTree,
  nextSeq, parseBrand, sanitizeForFilter, searchHorses, sexFromSeq, statusOf, validateBrand, type Horse,
} from './index';
import { kazakhDate } from '../i18n/dates';

const horse = (over: Partial<Horse> = {}): Horse => ({
  id: 'x', owner_id: 'u', herd_id: null, brand: '20/1', sequence_no: 1, birth_year: 2020, sex: 'м', name: null, breed: null,
  color: null, sire_id: null, dam_id: null, photo_url: null, notes: null, is_public: true, is_lead: false, died_at: null,
  disposition: 'alive', disposition_notes: null, disposed_at: null, created_at: '2020-01-01T00:00:00Z', ...over,
});

describe('brand', () => {
  it('odd number is a stallion, even is a mare', () => {
    expect(sexFromSeq(35)).toBe('м');
    expect(sexFromSeq(36)).toBe('ж');
  });
  it('formats and parses', () => {
    expect(formatBrand(5, 7)).toBe('05/7');
    expect(parseBrand('26/36')).toEqual({ sequenceNo: 36, birthYear: 2026, sex: 'ж' });
    expect(parseBrand('АБ-7')).toBeNull();
  });
  it('asks for smaller type on brands that would not fit a row plate', () => {
    expect(brandSize('26/178')).toBe('');
    expect(brandSize('26/1000')).toBe('mid');
    expect(brandSize('ABC-2015')).toBe('mid');
    expect(brandSize('Тамға 7')).toBe('long');
  });
  it('validates both modes', () => {
    expect(validateBrand({ mode: 'std', yy: 26, seq: 1 }, 2026)).toBeNull();
    expect(validateBrand({ mode: 'std', yy: 62, seq: 1 }, 2026)).toBe('future');
    expect(validateBrand({ mode: 'custom', text: 'АБ-7', year: 2027 }, 2026)).toBe('future');
    expect(validateBrand({ mode: 'std', yy: NaN, seq: 1 })).toBe('year');
    expect(validateBrand({ mode: 'std', yy: 26, seq: 0 })).toBe('seq');
    expect(validateBrand({ mode: 'custom', text: '  ', year: 2020 })).toBe('text');
    expect(validateBrand({ mode: 'custom', text: 'АБ-7', year: 1800 })).toBe('fullYear');
  });
  it('builds the stored fields', () => {
    expect(buildBrand({ mode: 'std', yy: 26, seq: 5 })).toEqual({ brand: '26/5', birth_year: 2026, sequence_no: 5 });
    expect(buildBrand({ mode: 'custom', text: ' АБ-7 ', year: 2019 })).toEqual({ brand: 'АБ-7', birth_year: 2019, sequence_no: 0 });
  });
  it('suggests the next free number of that year only', () => {
    expect(nextSeq([{ brand: '26/4' }, { brand: '26/9' }, { brand: '25/40' }, { brand: 'custom' }], 26)).toBe(10);
    expect(nextSeq([], 26)).toBe(1);
  });
});

describe('age', () => {
  const at = (y: number, month: number) => new Date(y, month - 1, 15);
  const name = (birth_year: number, sex: 'м' | 'ж', now = at(2026, 12), foaled = false) => ageName({ birth_year, sex }, null, foaled, now);

  it('turns a foal of the year into a zhabagy in the autumn', () => {
    expect(name(2026, 'м', at(2026, 9))).toBe('Құлын');
    expect(name(2026, 'м', at(2026, 10))).toBe('Жабағы');
    expect(name(2026, 'ж', at(2027, 3))).toBe('Жабағы');
    expect(name(2026, 'ж', at(2027, 4))).toBe('Тай');
  });
  it('names males and females by age', () => {
    expect([2025, 2024, 2023, 2022, 2021, 2016, 2015].map(y => name(y, 'м'))).toEqual(['Тай', 'Құнан', 'Дөнен', 'Бесті', 'Айғыр', 'Айғыр', 'Сақа айғыр']);
    expect([2025, 2024, 2023, 2022, 2021, 2015].map(y => name(y, 'ж'))).toEqual(['Тай', 'Байтал', 'Байтал', 'Байтал', 'Бие', 'Бие']);
  });
  it('calls a young mare with a foal a bie', () => {
    expect(name(2023, 'ж', at(2026, 12), true)).toBe('Бие');
    expect(name(2023, 'м', at(2026, 12), true)).toBe('Дөнен');
  });
  it('respects the user\'s own wording and ignores old numeric keys', () => {
    expect(ageName({ birth_year: 2019, sex: 'ж' }, { bie: 'Мама бие' }, false, at(2026, 12))).toBe('Мама бие');
    expect(ageName({ birth_year: 2024, sex: 'м' }, { '2': 'Жабағы' }, false, at(2026, 12))).toBe('Құнан');
  });
  it('counts full years in Russian and Kazakh', () => {
    expect(ageText(2025, 'ru', at(2026, 12))).toBe('1 год');
    expect(ageText(2024, 'ru', at(2026, 12))).toBe('2 года');
    expect(ageText(2015, 'ru', at(2026, 12))).toBe('11 лет');
    expect(ageText(2005, 'ru', at(2026, 12))).toBe('21 год');
    expect(ageText(2026, 'kk', at(2026, 12))).toBe('биыл');
    expect(ageText(2026, 'ru', at(2027, 2))).toBe('меньше года');
  });
});

describe('status, order, statistics', () => {
  it('reads death from either column', () => {
    expect(statusOf({ disposition: 'sold', died_at: null })).toBe('sold');
    expect(statusOf({ disposition: 'alive', died_at: '2025-01-01' })).toBe('dead');
    expect(statusOf({ disposition: null, died_at: null })).toBe('alive');
  });
  it('puts the lead first, then horses still in the herd, then the youngest', () => {
    const list = [
      horse({ id: 'old', birth_year: 2015 }),
      horse({ id: 'gone', birth_year: 2026, disposition: 'sold' }),
      horse({ id: 'young', birth_year: 2025 }),
      horse({ id: 'lead', birth_year: 2010, is_lead: true }),
    ].sort(compareInHerd);
    expect(list.map(h => h.id)).toEqual(['lead', 'young', 'old', 'gone']);
  });
  it('counts sexes and ages among horses still in the herd', () => {
    const s = computeStats([
      horse({ id: 'a', birth_year: 2026, sex: 'м' }),
      horse({ id: 'b', birth_year: 2018, sex: 'ж' }),
      horse({ id: 'c', birth_year: 2018, sex: 'ж', disposition: 'dead', disposed_at: '2025-05-05T12:00:00Z' }),
    ], () => false, new Date(2026, 11, 15));
    expect([s.total, s.alive, s.gone, s.male, s.female, s.foals]).toEqual([3, 2, 1, 1, 1, 1]);
    expect(Object.entries(s.ages).filter(([, n]) => n > 0)).toEqual([['zhabagy', 1], ['bie', 1]]);
    expect(s.deaths).toEqual([{ year: 2025, count: 1 }]);
  });
});

describe('tree', () => {
  const sire = horse({ id: 's', sire_id: 'gs' });
  const root = horse({ id: 'r', sire_id: 's' });
  const all = new Map([root, sire].map(h => [h.id, h]));
  it('keeps unknown parents as empty slots and missing ancestors by id', () => {
    const nodes = buildTreeNodes('r', id => all.get(id), 3);
    expect(nodes.map(n => [n.g, n.i, n.id])).toEqual([[0, 0, 'r'], [1, 0, 's'], [2, 0, 'gs'], [2, 1, null], [1, 1, null]]);
    expect(nodes.find(n => n.id === 'gs')!.horse).toBeNull();
  });
  it('lays out one link per child', () => {
    const nodes = buildTreeNodes('r', id => all.get(id), 3);
    const l = layoutTree(nodes, 3);
    expect(l.links).toHaveLength(nodes.length - 1);
    expect(l.width).toBeGreaterThan(0);
  });
});

describe('search', () => {
  const list = [horse({ id: '1', brand: '26/35', name: 'Тарлан' }), horse({ id: '2', brand: '19/7', name: 'Қарагер', color: 'торы' })];
  it('accepts a brand written with a space or dash', () => {
    expect(brandQuery('26 35')).toBe('26/35');
    expect(brandQuery('26-35')).toBe('26/35');
    expect(searchHorses(list, '26 35').map(h => h.id)).toEqual(['1']);
  });
  it('needs every word to match and ignores case', () => {
    expect(searchHorses(list, 'қараг торы').map(h => h.id)).toEqual(['2']);
    expect(searchHorses(list, 'қараг ақ')).toEqual([]);
  });
  it('strips characters that would break a server filter', () => {
    expect(sanitizeForFilter('a,b(c)%_"')).toBe('a b c');
  });
});

describe('Kazakh dates', () => {
  const d = new Date(2026, 11, 22, 10, 5);
  it('spells the month out instead of relying on the browser', () => {
    expect(kazakhDate(d, { day: 'numeric', month: 'long', year: 'numeric' })).toBe('2026 ж. 22 желтоқсан');
    expect(kazakhDate(d, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })).toBe('22 жел., 10:05');
    expect(kazakhDate(d, { hour: '2-digit', minute: '2-digit' })).toBe('10:05');
  });
});
