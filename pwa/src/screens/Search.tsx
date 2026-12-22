import { useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/core/auth';
import { useIndex, useLookup, useStoreState } from '@/core/data';
import { searchHerds, searchHorses, type Horse } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { prefs } from '@/core/prefs';
import { remote } from '@/core/remote';
import { useServices } from '@/core/services';
import { Btn, Highlight, HorseRow } from '@/ui/bits';
import { ArrowUpRight, CaretRight, ClockCounterClockwise, Horse as HorseIcon, Ic, MagnifyingGlass, MapPin, Plus, SpinnerGap, WifiSlash, X } from '@/ui/icons';
import { Screen, useScrollMemory } from '@/ui/Screen';

const MIN_REMOTE = 2;
/** Own matches are shown a page at a time, so other people's horses stay within reach underneath. */
const PAGE = 20;

export default function Search() {
  const { t, num } = useI18n();
  const userId = useAuth().user?.id ?? '';
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const idx = useIndex();
  const lookup = useLookup();
  const { online } = useStoreState();
  const { backend } = useServices();

  const [q, setQ] = useState(params.get('q') ?? '');
  const dq = useDeferredValue(q.trim());
  const [recent, setRecent] = useState(() => prefs.recent.list());
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useScrollMemory(scroll, true);

  // Keep the query in the address, so Back from a result lands on the same search.
  useEffect(() => {
    const id = setTimeout(() => {
      const cur = params.get('q') ?? '';
      if (cur !== q.trim()) setParams(q.trim() ? { q: q.trim() } : {}, { replace: true });
    }, 350);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => [...idx.horsesById.values()], [idx]);
  const mine = useMemo(() => (dq ? searchHorses(all, dq, all.length) : []), [all, dq]);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [dq]);
  const herds = useMemo(() => (dq ? searchHerds(idx.herds, dq) : []), [idx, dq]);

  // Public horses of other owners come from the server, a moment after typing stops.
  const [others, setOthers] = useState<{ q: string; list: Horse[] } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (dq.length < MIN_REMOTE || !online) { setOthers(null); setBusy(false); return; }
    let alive = true;
    setBusy(true);
    const id = setTimeout(() => {
      backend.data.searchPublic(dq, 30, userId)
        .then(list => { if (alive) { remote.put(list); setOthers({ q: dq, list }); } })
        .catch(() => { if (alive) setOthers({ q: dq, list: [] }); })
        .finally(() => { if (alive) setBusy(false); });
    }, 300);
    return () => { alive = false; clearTimeout(id); };
  }, [dq, online, backend, userId]);
  const theirs = useMemo(() => (others && others.q === dq ? others.list.filter(h => !idx.horsesById.has(h.id)) : []), [others, dq, idx]);

  const remember = () => { if (dq) { prefs.recent.add(dq); setRecent(prefs.recent.list()); } };
  const open = (path: string) => { remember(); nav(path); };
  const submit = (e: FormEvent) => { e.preventDefault(); remember(); input.current?.blur(); };
  const nothing = !!dq && !mine.length && !herds.length && !theirs.length && !busy;

  return (
    <Screen>
      <div className="scroll" ref={scroll}>
        <div className="stag">
          <h1 className="h1" style={{ ['--i' as string]: 0 }}>{t('tab_search')}</h1>
          <form className="sfield" style={{ marginTop: 16, ['--i' as string]: 1 }} onSubmit={submit} role="search">
            <input ref={input} className="input" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('s_ph')} aria-label={t('s_ph')}
              autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="search" enterKeyHint="search" />
            <Ic i={MagnifyingGlass} w="bold" size={22} />
            {q && <button type="button" className="clr" aria-label={t('a_clear')} onClick={() => { setQ(''); input.current?.focus(); }}><Ic i={X} w="bold" size={20} /></button>}
          </form>

          <div style={{ ['--i' as string]: 2 }}>
            {!dq && (
              recent.length ? (
                <>
                  <div className="sec"><h2 className="h2">{t('s_recent')}</h2><button className="link" onClick={() => { prefs.recent.clear(); setRecent([]); }}>{t('s_forget')}</button></div>
                  <div className="list">
                    {recent.map(r => (
                      <button key={r} className="li" onClick={() => setQ(r)}>
                        <span className="ico"><Ic i={ClockCounterClockwise} size={22} /></span><span className="grow lt">{r}</span><Ic i={ArrowUpRight} size={20} className="mut" />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="empty" style={{ paddingTop: 40 }}>
                  <div className="ring"><Ic i={MagnifyingGlass} w="bold" size={40} /></div>
                  <p>{t('s_hint')}</p>
                </div>
              )
            )}

            {herds.length > 0 && (
              <>
                <div className="sec"><h2 className="h2">{t('s_herds')}&nbsp;&nbsp;<span className="num mut" style={{ fontSize: 23 }}>{num(herds.length)}</span></h2></div>
                <div className="list">
                  {herds.map(h => (
                    <button key={h.id} className="li" onClick={() => { prefs.lastHerd.set(h.id); open(`/herd/${h.id}`); }}>
                      <span className="ico"><Ic i={MapPin} w="fill" size={22} /></span>
                      <span className="grow"><div className="lt"><Highlight text={h.name} q={dq} /></div>{h.location && <div className="ld"><Highlight text={h.location} q={dq} /></div>}</span>
                      <span className="num mut" style={{ fontSize: 22 }}>{num(idx.herdInfo.get(h.id)?.alive ?? 0)}</span><Ic i={CaretRight} size={20} className="mut" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {mine.length > 0 && (
              <>
                <div className="sec"><h2 className="h2">{t('s_found')}&nbsp;&nbsp;<span className="num mut" style={{ fontSize: 23 }}>{num(mine.length)}</span></h2></div>
                <div>{mine.slice(0, limit).map(h => <HorseRow key={h.id} horse={h} q={dq} onOpen={() => open(`/horse/${h.id}`)} sireDam={[lookup(h.sire_id), lookup(h.dam_id)]} />)}</div>
                {mine.length > limit && <Btn block kind="alt" style={{ marginTop: 14 }} onClick={() => setLimit(l => l + PAGE * 3)}>{t('more_n', { n: Math.min(PAGE * 3, mine.length - limit) })}</Btn>}
              </>
            )}

            {theirs.length > 0 && (
              <>
                <div className="sec"><h2 className="h2">{t('s_public')}&nbsp;&nbsp;<span className="num mut" style={{ fontSize: 23 }}>{num(theirs.length)}</span></h2></div>
                <div>{theirs.map(h => <HorseRow key={h.id} horse={h} q={dq} onOpen={() => open(`/horse/${h.id}`)} />)}</div>
              </>
            )}

            {dq && busy && <p className="help" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '18px 4px' }}><Ic i={SpinnerGap} w="bold" size={18} className="spin" />{t('s_searching')}</p>}
            {dq && !online && <p className="help" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '18px 4px' }}><Ic i={WifiSlash} w="bold" size={18} />{t('s_nonet')}</p>}

            {nothing && (
              <div className="empty" style={{ marginTop: 10 }}>
                <div className="ring"><Ic i={HorseIcon} w="fill" size={40} /></div>
                <h3>{t('s_empty_t')}</h3>
                <p>{t('s_empty_d', { q: dq })}</p>
                <Btn kind="alt" style={{ marginTop: 12 }} onClick={() => nav('/horse/new')} icon={<Ic i={Plus} w="bold" size={20} />}>{t('s_add')}</Btn>
              </div>
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}
