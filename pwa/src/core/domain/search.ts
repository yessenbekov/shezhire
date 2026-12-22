import { isGone } from './horse';
import type { Herd, Horse } from './types';

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[ʼ’']/g, '').trim();

/** "26 35", "26-35" and "26.35" all mean the brand 26/35. */
export function brandQuery(q: string): string | null {
  const m = q.trim().match(/^(\d{1,2})\s*[/.\-\s]\s*(\d{1,4})$/);
  return m ? `${m[1]!.padStart(2, '0')}/${parseInt(m[2]!, 10)}` : null;
}

function tokenScore(h: Horse, tok: string): number {
  const brand = h.brand.toLowerCase();
  const name = norm(h.name ?? '');
  if (brand === tok) return 100;
  if (brand.startsWith(tok)) return 80;
  if (name.startsWith(tok)) return 70;
  if (brand.includes(tok)) return 60;
  if (name.includes(tok)) return 50;
  if (norm(h.breed ?? '').includes(tok) || norm(h.color ?? '').includes(tok)) return 30;
  if (norm(h.notes ?? '').includes(tok)) return 10;
  return 0;
}

export function searchHorses(horses: Horse[], query: string, limit = 200): Horse[] {
  const bq = brandQuery(query);
  const toks = bq ? [bq] : norm(query).split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const scored: { h: Horse; score: number }[] = [];
  for (const h of horses) {
    let score = 0;
    for (const t of toks) {
      const s = tokenScore(h, t);
      if (!s) { score = 0; break; }
      score += s;
    }
    if (score) scored.push({ h, score });
  }
  scored.sort((a, b) => b.score - a.score || Number(isGone(a.h)) - Number(isGone(b.h)) || b.h.birth_year - a.h.birth_year);
  return scored.slice(0, limit).map(x => x.h);
}

export function searchHerds(herds: Herd[], query: string): Herd[] {
  const q = norm(query);
  if (q.length < 2) return [];
  return herds.filter(h => norm(h.name).includes(q) || norm(h.location ?? '').includes(q));
}

/** Splits text around the first match so the UI can wrap it in a highlight. */
export function splitMatch(text: string, query: string): [string, string, string] {
  const i = query ? text.toLowerCase().indexOf(query.trim().toLowerCase()) : -1;
  return i < 0 ? [text, '', ''] : [text.slice(0, i), text.slice(i, i + query.trim().length), text.slice(i + query.trim().length)];
}

/** Characters that would break a PostgREST `or=(...)` filter. */
export const sanitizeForFilter = (q: string) => q.replace(/[%_\\,()"*]/g, ' ').replace(/\s+/g, ' ').trim();
