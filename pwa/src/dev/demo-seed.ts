/* Development only. Every name, brand and number here is made up. This file is never part of the production build. */
import { formatBrand, sexFromSeq, type Herd, type Horse, type Snapshot } from '@/core/domain';
import tarlan from './img/tarlan.jpg';
import aisulu from './img/aisulu.jpg';
import karager from './img/karager.jpg';
import zhalyn from './img/zhalyn.jpg';
import karakat from './img/karakat.jpg';
import foal from './img/foal.jpg';

export const DEMO_USER = { id: 'demo-user', email: 'nurlan@example.com', name: 'Нұрлан Оспанов' };
export const OTHER_OWNER = 'someone-else';

const sid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const base = (id: string, brand: string, over: Partial<Horse>): Horse => {
  const [yy, seq] = brand.split('/').map(Number) as [number, number];
  return {
    id, owner_id: DEMO_USER.id, herd_id: null, brand, sequence_no: seq, birth_year: 2000 + yy, sex: sexFromSeq(seq),
    name: null, breed: 'Жабы', color: null, sire_id: null, dam_id: null, photo_url: null, notes: null,
    is_public: true, is_lead: false, died_at: null, disposition: 'alive', disposition_notes: null, disposed_at: null,
    created_at: new Date(Date.UTC(2000 + yy, 5, 1)).toISOString(), ...over,
  };
};

const HERD_NAMES: [string, string | null][] = [
  ['Солтүстік үйір', 'Нұра бойы'], ['Көктөбе', 'Қарағанды облысы'], ['Сарыарқа', 'Ақмола облысы'], ['Ақсу жайлауы', 'Жетісу'], ['Теріскей', 'Нұра бойы'],
  ['Жұлдыз', 'Қостанай облысы'], ['Таңшолпан', 'Ақмола облысы'], ['Қаракөл', 'Павлодар облысы'], ['Желтау', 'Алматы облысы'], ['Баянауыл', 'Павлодар облысы'],
  ['Ақбота', 'Қарағанды облысы'], ['Алтынсай', 'Қостанай облысы'], ['Дала', null], ['Көкше', 'Ақмола облысы'], ['Нарын', 'Атырау облысы'],
  ['Сарыөзек', 'Алматы облысы'], ['Шалқар', 'Ақтөбе облысы'], ['Ертіс', 'Павлодар облысы'], ['Тұмаша', null], ['Қызылжар', 'Солтүстік Қазақстан'],
  ['Бозой', 'Маңғыстау облысы'], ['Айдын', 'Қызылорда облысы'], ['Жайық', 'Батыс Қазақстан'], ['Қарқаралы', 'Қарағанды облысы'],
];
const NAMES = ['Бұлан', 'Ақбөкен', 'Дала', 'Самұрық', 'Желаяқ', 'Тұлпар', 'Қанат', 'Көкпар', 'Ақбас', 'Шұбар', 'Алмас', 'Дүлдүл', 'Бозторғай', 'Сарытау', 'Жолбарыс', 'Арлан', 'Қызылқұм', 'Нарқыз'];
const COLORS = ['Торы', 'Боз', 'Қара', 'Жирен', 'Құла', 'Кер', 'Шабдар'];

export function demoSeed(): Snapshot {
  const herds: Herd[] = HERD_NAMES.map(([name, location], i) => ({
    id: sid(9000 + i), owner_id: DEMO_USER.id, name, location, notes: null, created_at: new Date(Date.UTC(2023, 0, 1 + i)).toISOString(),
  }));
  const north = herds[0]!.id;
  const H = (n: number, brand: string, over: Partial<Horse>) => base(sid(n), brand, over);
  const horses: Horse[] = [
    H(1, '19/7', { name: 'Тарлан', color: 'Торы', herd_id: north, is_lead: true, sire_id: sid(9), dam_id: sid(8), photo_url: tarlan }),
    H(2, '20/22', { name: 'Айсұлу', color: 'Боз', herd_id: north, dam_id: sid(11), photo_url: aisulu, notes: 'Тыныш мінезді, құлынын жақсы бағады.' }),
    H(3, '23/19', { name: 'Қарагер', color: 'Қара', herd_id: north, sire_id: sid(1), dam_id: sid(2), photo_url: karager }),
    H(4, '24/31', { name: 'Жалын', color: 'Жирен', herd_id: north, sire_id: sid(1), dam_id: sid(8), photo_url: zhalyn }),
    H(5, '25/14', { name: 'Нұрай', color: 'Боз', herd_id: north, sire_id: sid(1), dam_id: sid(2) }),
    H(6, '26/35', { color: 'Торы', herd_id: north, sire_id: sid(1), dam_id: sid(8), photo_url: foal }),
    H(7, '26/18', { color: 'Боз', herd_id: north, sire_id: sid(1), dam_id: sid(2) }),
    H(8, '16/8', { name: 'Қарақат', color: 'Жирен', herd_id: north, sire_id: sid(13), dam_id: sid(14), photo_url: karakat }),
    H(9, '15/3', { name: 'Бораш', color: 'Торы', herd_id: north, sire_id: sid(12), disposition: 'sold', disposed_at: '2024-03-12T00:00:00Z', disposition_notes: 'Көктөбеге сатылды' }),
    H(10, '14/5', { name: 'Сұңқар', color: 'Құла', herd_id: north, disposition: 'dead', died_at: '2022-01-20T00:00:00Z', disposed_at: '2022-01-20T00:00:00Z' }),
    H(11, '15/14', { name: 'Ақжелең', color: 'Боз', herd_id: north, sire_id: sid(15) }),
    H(12, '10/1', { name: 'Көкжал' }), H(13, '11/9', { name: 'Дәурен' }), H(14, '12/10', { name: 'Қаракөз' }), H(15, '08/3', { name: 'Ақсұңқар' }),
  ];

  // Fill the herds up to realistic sizes so lists and reports have something to chew on.
  const want = [112, 87, 143, 64, 98, ...Array.from({ length: 19 }, (_, i) => 18 + ((i * 7) % 26))];
  const rand = rng(42);
  const counters = new Map<number, number>();
  const next = (yy: number) => { const n = (counters.get(yy) ?? 100) + 1; counters.set(yy, n); return n; };
  let id = 100;
  herds.forEach((herd, hi) => {
    let have = horses.filter(h => h.herd_id === herd.id).length;
    while (have < want[hi]!) {
      const yy = 14 + Math.floor(rand() * 13);
      const seq = next(yy);
      const gone = rand() < 0.1;
      horses.push(base(sid(id++), formatBrand(yy, seq), {
        herd_id: herd.id,
        name: rand() < 0.55 ? NAMES[Math.floor(rand() * NAMES.length)]! : null,
        color: COLORS[Math.floor(rand() * COLORS.length)]!,
        disposition: gone ? (rand() < 0.5 ? 'sold' : 'dead') : 'alive',
        disposed_at: gone ? '2025-06-01T00:00:00Z' : null,
        died_at: null,
      }));
      have++;
    }
  });
  return { herds, horses };
}

/** Horses of other people that are visible to everyone through search. */
export function demoOthers(): Horse[] {
  const o = (n: number, brand: string, name: string, over: Partial<Horse> = {}) => base(sid(8000 + n), brand, { owner_id: OTHER_OWNER, name, color: 'Торы', ...over });
  return [
    o(1, '18/11', 'Бурабай', { sex: 'м', breed: 'Жабы' }),
    o(2, '21/4', 'Қарашаш', { breed: 'Жабы' }),
    o(3, '19/27', 'Арғымақ', { breed: 'Ахалтеке', sire_id: sid(8001) }),
    o(4, '22/9', 'Тарпаң', { breed: 'Жабы', color: 'Бозбай' }),
  ];
}
