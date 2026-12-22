import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useIndex, useLoad } from '@/core/data';
import { AGE_SLOTS, computeStats, currentYear, type Disposition } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { Btn } from '@/ui/bits';
import { CaretDown, FilePdf, Horse as HorseIcon, Ic, MapPin, Plus } from '@/ui/icons';
import { Screen } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { Empty, Skeleton } from '@/ui/shared';

const YEARS = 8;
const MIN_YEARS = 4;

/** Events by year with the empty years kept, so the gap between two bars is a real gap in time. */
function timeline(data: { year: number; count: number }[], year: number) {
  const recent = data.filter(d => d.year > year - YEARS && d.year <= year);
  if (!recent.length) return [];
  const from = Math.min(recent[0]!.year, year - MIN_YEARS + 1);
  return Array.from({ length: year - from + 1 }, (_, i) => ({ label: String(from + i), value: recent.find(d => d.year === from + i)?.count ?? 0 }));
}

function Bars({ data, current }: { data: { label: string; value: number }[]; current?: string }) {
  const max = Math.max(1, ...data.map(d => d.value));
  return (
    <div className="bars" role="img" aria-label={data.map(d => `${d.label}: ${d.value}`).join(', ')}>
      {data.map((d, k) => (
        <div className={`b ${d.label === current ? 'cur' : ''}`.trim()} key={d.label} aria-hidden="true">
          <span className="num">{d.value}</span>
          <i style={{ ['--h' as string]: `${d.value ? Math.max(6, (d.value / max) * 118) : 3}px`, ['--k' as string]: k }} />
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  );
}

export default function Reports() {
  const { t, num, date } = useI18n();
  const { ageNames } = useSettings();
  const nav = useNavigate();
  const idx = useIndex();
  const load = useLoad();
  const [herdId, setHerdId] = useState('all');
  const [sheet, setSheet] = useState(false);

  const herd = herdId === 'all' ? null : idx.herdInfo.get(herdId)?.herd ?? null;
  const horses = useMemo(() => (herd ? idx.herdInfo.get(herd.id)!.horses : [...idx.horsesById.values()]), [idx, herd]);
  const stats = useMemo(() => computeStats(horses, id => idx.children.has(id)), [horses, idx]);
  // Kazakh writes decimals with a comma too, and Chromium has no Kazakh number data, so both languages use ru-RU.
  const pct = useMemo(() => { const f = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 }); return (n: number, tot: number) => f.format(tot ? n / tot : 0); }, []);

  const year = currentYear();
  const years = Array.from({ length: YEARS }, (_, i) => year - YEARS + 1 + i);
  const births = years.map(y => ({ label: String(y), value: stats.births.find(b => b.year === y)?.total ?? 0 }));
  const deaths = timeline(stats.deaths, year);
  const sales = timeline(stats.sales, year);
  // Only the groups that have horses, with the shades spread evenly over however many there are.
  const ageRows = AGE_SLOTS.filter(k => stats.ages[k] > 0).map((k, i, all) => ({ n: stats.ages[k], name: ageNames[k]!, o: 1 - (i * 0.74) / Math.max(1, all.length - 1) }));
  const statusRows = (['dead', 'sold', 'slaughtered', 'other'] as Exclude<Disposition, 'alive'>[]).filter(k => stats.byStatus[k] > 0);

  let body;
  if (load === 'loading') {
    body = <><Skeleton h={250} r={28} mt={20} /><Skeleton h={230} r={28} mt={14} /></>;
  } else if (!horses.length) {
    body = herd
      ? <Empty icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('herd_empty_t')} text={t('herd_empty_s')}><Btn style={{ marginTop: 14 }} onClick={() => nav(`/horse/new?herd=${herd.id}`)} icon={<Ic i={Plus} w="bold" size={22} />}>{t('add_horse')}</Btn></Empty>
      : <Empty icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('r_empty_t')} text={t('r_empty_s')} />;
  } else {
    body = (
      <>
        <div className="card" style={{ padding: '22px 20px 20px', marginTop: 20, ['--i' as string]: 1 }}>
          <h2 className="h2">{t('r_head')}</h2>
          <div className="facts2">
            <div><span className="num" style={{ color: 'var(--accent-tx)' }}>{num(stats.alive)}</span><small>{t('r_total')}</small></div>
            <div><span className="num">{num(stats.gone)}</span><small>{t('r_gone')}</small></div>
            <div><span className="num" style={{ color: 'var(--male)' }}>{num(stats.male)}</span><small>{t('r_male')}</small></div>
            <div><span className="num" style={{ color: 'var(--female)' }}>{num(stats.female)}</span><small>{t('r_female')}</small></div>
          </div>
        </div>

        {stats.alive > 0 && (
          <div className="card" style={{ padding: '22px 20px 14px', marginTop: 14, ['--i' as string]: 2 }}>
            <h2 className="h2">{t('r_age')}</h2>
            <div className="stackbar" aria-hidden="true">
              {ageRows.map((r, i) => <i key={i} style={{ ['--f' as string]: r.n, ['--o' as string]: r.o }} />)}
            </div>
            <div className="leg">
              {ageRows.map((r, i) => (
                <div key={i}><i style={{ ['--o' as string]: r.o }} /><span>{r.name}</span><span className="num">{num(r.n)}</span><small>{pct(r.n, stats.alive)}</small></div>
              ))}
            </div>
          </div>
        )}

        {statusRows.length > 0 && (
          <div className="card" style={{ padding: '22px 20px 12px', marginTop: 14, ['--i' as string]: 3 }}>
            <h2 className="h2">{t('r_status')}</h2>
            <div className="leg" style={{ marginTop: 10 }}>
              {statusRows.map(k => (
                <div key={k} style={{ gridTemplateColumns: '1fr auto 58px' }}><span>{t(`st_${k}` as 'st_dead')}</span><span className="num">{num(stats.byStatus[k])}</span><small>{pct(stats.byStatus[k], stats.gone)}</small></div>
              ))}
            </div>
          </div>
        )}

        <div className="card" style={{ padding: '22px 20px 18px', marginTop: 14, ['--i' as string]: 4 }}>
          <h2 className="h2">{t('r_births')}</h2>
          <Bars data={births} current={String(year)} />
        </div>

        {deaths.length > 0 && (
          <div className="card" style={{ padding: '22px 20px 18px', marginTop: 14 }}>
            <h2 className="h2">{t('r_deaths')}</h2>
            <Bars data={deaths} />
          </div>
        )}
        {sales.length > 0 && (
          <div className="card" style={{ padding: '22px 20px 18px', marginTop: 14 }}>
            <h2 className="h2">{t('r_sales')}</h2>
            <Bars data={sales} />
          </div>
        )}

        <Btn kind="alt" block className="noprint" style={{ marginTop: 16 }} onClick={() => window.print()} icon={<Ic i={FilePdf} size={22} />}>{t('r_pdf')}</Btn>
      </>
    );
  }

  return (
    <Screen>
      <div className="scroll">
        <div className="stag">
          <h1 className="h1" style={{ ['--i' as string]: 0 }}>{t('r_t')}</h1>
          <div className="print-only"><p style={{ margin: '4px 0' }}>{herd ? herd.name : t('r_all')}, {t('r_date', { date: date(new Date()) })}</p></div>
          <div className="noprint" style={{ marginTop: 14, ['--i' as string]: 0 }}>
            <button className="chip" onClick={() => setSheet(true)} aria-haspopup="dialog">{herd ? herd.name : t('r_all')}<Ic i={CaretDown} w="bold" size={16} /></button>
          </div>
          {body}
        </div>
      </div>

      {sheet && (
        <Sheet title={t('r_pick')} onClose={() => setSheet(false)} tall={idx.herds.length > 5}>
          <div className="body">
            <div className="opts" role="radiogroup" aria-label={t('r_pick')}>
              <button type="button" className="opt" role="radio" aria-checked={herdId === 'all'} onClick={() => { setHerdId('all'); setSheet(false); }}>
                <Ic i={HorseIcon} w={herdId === 'all' ? 'fill' : 'regular'} size={22} />{t('r_all')}
                <span className="num mut" style={{ marginLeft: 'auto', fontSize: 22 }}>{num(idx.alive)}</span>
              </button>
              {idx.herds.map(h => (
                <button key={h.id} type="button" className="opt" role="radio" aria-checked={herdId === h.id} onClick={() => { setHerdId(h.id); setSheet(false); }}>
                  <Ic i={MapPin} w={herdId === h.id ? 'fill' : 'regular'} size={22} /><span style={{ textAlign: 'left', minWidth: 0 }}>{h.name}</span>
                  <span className="num mut" style={{ marginLeft: 'auto', fontSize: 22 }}>{num(idx.herdInfo.get(h.id)?.alive ?? 0)}</span>
                </button>
              ))}
            </div>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
