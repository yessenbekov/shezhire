import { useDeferredValue, useMemo, useState } from 'react';
import { useIndex } from '@/core/data';
import { compareInHerd, MIN_PARENT_AGE, searchHorses, type Horse } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { Avatar, Plate } from './bits';
import { Check, Ic, MagnifyingGlass, Minus, Plus } from './icons';
import { Sheet } from './Sheet';

const LIMIT = 60;

/** Everything below a horse in the family tree, so nobody can be made their own ancestor. */
function descendants(id: string, children: Map<string, Horse[]>): Set<string> {
  const out = new Set<string>([id]);
  const stack = [id];
  while (stack.length) {
    for (const c of children.get(stack.pop()!) ?? []) if (!out.has(c.id)) { out.add(c.id); stack.push(c.id); }
  }
  return out;
}

/** Choose a father or a mother among the user's own horses, or clear the choice. */
export function ParentPicker({ role, current, forHorse, childYear, herdId, onCreate, onPick, onClose }: {
  role: 'father' | 'mother';
  current: string | null;
  /** The horse whose parent is being chosen (it and its offspring are not offered). */
  forHorse?: string;
  /** Birth year and herd of a horse that is not saved yet. Taken from `forHorse` otherwise. */
  childYear?: number;
  herdId?: string | null;
  /** Offers to enter a parent who is not in the records yet. */
  onCreate?: () => void;
  onPick: (id: string | null) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const idx = useIndex();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const sex = role === 'father' ? 'м' : 'ж';

  const child = forHorse ? idx.horsesById.get(forHorse) : undefined;
  const bornIn = childYear ?? child?.birth_year;
  const home = herdId ?? child?.herd_id;

  // The herd's own lead stallion is the likeliest father, so the child's herd comes first.
  const pool = useMemo(() => {
    const skip = forHorse ? descendants(forHorse, idx.children) : new Set<string>();
    const rank = (h: Horse) => (home && h.herd_id === home ? 0 : 1);
    return [...idx.horsesById.values()]
      .filter(h => h.sex === sex && !skip.has(h.id) && (h.id === current || bornIn === undefined || h.birth_year <= bornIn - MIN_PARENT_AGE))
      .sort((a, b) => rank(a) - rank(b) || compareInHerd(a, b));
  }, [idx, sex, forHorse, current, bornIn, home]);
  const rows = useMemo(() => (dq.trim() ? searchHorses(pool, dq, LIMIT + 1) : pool.slice(0, LIMIT + 1)), [pool, dq]);
  const shown = rows.slice(0, LIMIT);

  return (
    <Sheet title={t(role === 'father' ? 'pk_father' : 'pk_mother')} onClose={onClose} tall>
      <div className="sfield" style={{ marginBottom: 6 }}>
        <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={t('pk_ph')} aria-label={t('pk_ph')}
          autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="search" enterKeyHint="search" />
        <Ic i={MagnifyingGlass} w="bold" size={22} />
      </div>
      <div className="body">
        {onCreate && (
          <button type="button" className="pk-row" onClick={onCreate}>
            <span className="av sm acc"><Ic i={Plus} w="bold" size={20} /></span>
            <span className="nm acc">{t('pk_new')}</span>
            <span />
          </button>
        )}
        {/* An empty slot has nothing to clear, so "unknown" is only offered where it changes something. */}
        {!(onCreate && current === null) && (
          <button type="button" className="pk-row" onClick={() => onPick(null)}>
            <span className="av sm"><Ic i={Minus} w="bold" size={20} /></span>
            <span className="nm mut">{t('pk_none')}</span>
            {current === null ? <Ic i={Check} w="bold" size={22} className="acc" /> : <span />}
          </button>
        )}
        {shown.map(h => (
          <button type="button" key={h.id} className="pk-row" onClick={() => onPick(h.id)}>
            <Avatar horse={h} small />
            <span style={{ minWidth: 0 }}>
              <span className="nm" style={{ display: 'block' }}>{h.name?.trim() || t('unnamed')}</span>
              <span className="d"><Plate horse={h} xs /></span>
            </span>
            {current === h.id ? <Ic i={Check} w="bold" size={22} className="acc" /> : <span />}
          </button>
        ))}
        {shown.length === 0 && <p className="sub2" style={{ padding: '26px 4px', textAlign: 'center' }}>{t('pk_empty')}</p>}
        {rows.length > LIMIT && <p className="help" style={{ padding: '12px 4px 4px', textAlign: 'center' }}>{t('pk_more')}</p>}
      </div>
    </Sheet>
  );
}
