import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useIndex, useLoad, useLookup, useStore } from '@/core/data';
import { ageName, ageText, isFoal, isGone, type Horse } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { prefs } from '@/core/prefs';
import { useSettings } from '@/core/settings';
import { useToast } from '@/core/toast';
import { Btn, Hero, HorseRow, Photo, Plate } from '@/ui/bits';
import { HerdFormSheet } from '@/ui/HerdForm';
import { CaretLeft, CaretRight, CrownSimple, DotsThreeVertical, Horse as HorseIcon, Ic, MapPin, PencilSimple, Plus, Trash } from '@/ui/icons';
import { recallScroll, rememberScroll, Screen, useBack, useScrollMemory, useStuck } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { ConfirmSheet, Empty, Skeleton } from '@/ui/shared';

type Filter = 'all' | 'm' | 'f' | 'foal' | 'other';
const INITIAL = 40, CHUNK = 60;
const PASS: Record<Filter, (h: Horse) => boolean> = {
  all: () => true,
  m: h => h.sex === 'м' && !isGone(h),
  f: h => h.sex === 'ж' && !isGone(h),
  foal: h => !isGone(h) && isFoal(h),
  other: h => isGone(h),
};

export default function Herd() {
  const { id = '' } = useParams();
  const { t, tp, lang, num } = useI18n();
  const { ageNames } = useSettings();
  const nav = useNavigate();
  const back = useBack();
  const key = useLocation().key;
  const idx = useIndex();
  const load = useLoad();
  const store = useStore();
  const toast = useToast();
  const lookup = useLookup();
  const info = idx.herdInfo.get(id);
  const mem = useMemo(() => recallScroll(key), [key]);
  const [filter, setFilter] = useState<Filter>((mem?.filter as Filter | undefined) ?? 'all');
  const [extra, setExtra] = useState(mem?.extra ?? 0);
  const [sheet, setSheet] = useState<'menu' | 'rename' | 'delete' | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  useScrollMemory(scroll, load === 'ready');
  const stuck = useStuck(scroll, probe);
  useEffect(() => () => rememberScroll(key, { extra, filter }), [key, extra, filter]);
  useEffect(() => { if (info) prefs.lastHerd.set(info.herd.id); }, [info]);

  const rows = useMemo(() => (info ? info.horses.filter(PASS[filter]) : []), [info, filter]);
  const shown = rows.slice(0, INITIAL + extra);
  const remaining = rows.length - shown.length;

  const chips: [Filter, number][] = info ? [['all', info.total], ['m', info.male], ['f', info.female], ['foal', info.foals], ['other', info.gone]] : [];
  const lead = info?.lead ?? null;

  let body;
  if (load === 'loading') {
    body = <div className="pad" style={{ marginTop: -96, position: 'relative' }}><Skeleton w="62%" h={38} /><Skeleton w="40%" h={18} mt={12} /><Skeleton h={96} r={28} mt={22} />{[0, 1, 2, 3].map(i => <Skeleton key={i} h={60} mt={14} />)}</div>;
  } else if (!info) {
    body = <div className="pad" style={{ paddingTop: 80 }}><Empty bad icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('herd_gone')} text={t('herd_gone_s')}><Btn style={{ marginTop: 14 }} onClick={() => nav('/', { replace: true })}>{t('tab_herds')}</Btn></Empty></div>;
  } else {
    body = (
      <div className="pad" style={{ marginTop: -96, position: 'relative', zIndex: 3 }}>
        <div className="stag">
          <h1 className="h1" style={{ fontSize: 37, ['--i' as string]: 0, overflowWrap: 'anywhere' }}>{info.herd.name}</h1>
          <div className="herd-meta" style={{ ['--i' as string]: 0 }}>
            {info.herd.location && <span><Ic i={MapPin} w="fill" size={17} />{info.herd.location}</span>}
            <span><span className="num" style={{ fontSize: 26, color: 'var(--tx)' }}>{num(info.alive)}</span>{tp('head', info.alive)}</span>
          </div>
          {lead && (
            <button className="card leadcard" style={{ ['--i' as string]: 1 }} onClick={() => nav(`/horse/${lead.id}`)}>
              <span className="av" style={{ width: 68, height: 68 }}><Photo src={lead.photo_url} fallback={<Ic i={HorseIcon} w="fill" size={30} />} /></span>
              <span style={{ minWidth: 0 }}>
                <div className="k"><Ic i={CrownSimple} w="fill" size={15} />{t('lead_k')}</div>
                <div className="nm">{lead.name?.trim() || lead.brand}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                  <Plate horse={lead} xs /><span className="tag">{ageName(lead, ageNames, idx.children.has(lead.id))}</span><span className="sub2" style={{ fontSize: 14 }}>{ageText(lead.birth_year, lang)}</span>
                </div>
              </span>
              <Ic i={CaretRight} size={20} className="mut" />
            </button>
          )}
          {info.total > 0 && (
            <div className="chips" style={{ marginTop: 22, ['--i' as string]: 2 }} role="group">
              {chips.map(([k, n]) => (
                <button key={k} className="chip" aria-pressed={filter === k} onClick={() => { setFilter(k); setExtra(0); }}>
                  {t(`f_${k}` as 'f_all')} <b>{num(n)}</b>
                </button>
              ))}
            </div>
          )}
          {info.total === 0 ? (
            <Empty icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('herd_empty_t')} text={t('herd_empty_s')}>
              <Btn style={{ marginTop: 14 }} onClick={() => nav(`/horse/new?herd=${info.herd.id}`)} icon={<Ic i={Plus} w="bold" size={22} />}>{t('add_horse')}</Btn>
            </Empty>
          ) : (
            <div style={{ marginTop: 8, ['--i' as string]: 3 }}>
              {shown.length === 0 && <p className="sub2" style={{ padding: '28px 4px', textAlign: 'center' }}>{t('f_none')}</p>}
              {shown.map(h => <HorseRow key={h.id} horse={h} onOpen={() => nav(`/horse/${h.id}`)} sireDam={[lookup(h.sire_id), lookup(h.dam_id)]} />)}
              {remaining > 0 && <Btn block kind="alt" style={{ marginTop: 14 }} onClick={() => setExtra(e => e + CHUNK)}>{t('more_n', { n: Math.min(CHUNK, remaining) })}</Btn>}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <Screen stuck={stuck}>
      <div className="topbtns">
        <button className="gbtn" onClick={back} aria-label={t('a_back')}><Ic i={CaretLeft} w="bold" size={22} /></button>
        <div className="g">{info && <button className="gbtn" onClick={() => setSheet('menu')} aria-label={t('a_more')}><Ic i={DotsThreeVertical} w="bold" size={22} /></button>}</div>
      </div>
      <div className="scroll flush" ref={scroll}>
        <span className="probe" ref={probe} aria-hidden="true" style={lead?.photo_url ? undefined : { height: 60 }} />
        <Hero photo={lead?.photo_url} sex="м" height={380} pos="50% 24%" />
        {body}
      </div>

      {sheet === 'menu' && info && (
        <Sheet title={info.herd.name} onClose={() => setSheet(null)}>
          <div className="list" style={{ marginTop: 6 }}>
            <button className="li" onClick={() => nav(`/horse/new?herd=${info.herd.id}`)}><span className="ico"><Ic i={Plus} w="bold" size={22} /></span><span className="grow lt">{t('add_horse')}</span></button>
            <button className="li" onClick={() => setSheet('rename')}><span className="ico"><Ic i={PencilSimple} size={22} /></span><span className="grow lt">{t('herd_rename')}</span></button>
            <button className="li" onClick={() => setSheet('delete')}><span className="ico" style={{ color: 'var(--bad)' }}><Ic i={Trash} size={22} /></span><span className="grow lt" style={{ color: 'var(--bad)' }}>{t('herd_delete')}</span></button>
          </div>
        </Sheet>
      )}
      {sheet === 'rename' && info && <HerdFormSheet herd={info.herd} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && info && (
        <ConfirmSheet
          title={t('herd_del_t')} confirm={t('yes_sure')}
          text={info.total ? tp('herd_del_d', info.total) : t('herd_del_d0')}
          onClose={() => setSheet(null)}
          onConfirm={() => { void store.deleteHerd(info.herd.id); toast.show(t('deleted'), { pos: 'bottom' }); nav('/', { replace: true }); }}
        />
      )}
    </Screen>
  );
}

