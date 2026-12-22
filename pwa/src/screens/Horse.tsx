import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useEnsureHorses, useIndex, useLoad, useLookup, useResolving, useStore, useStoreState } from '@/core/data';
import { ageName, ageText, DEFAULT_AGE_NAMES, horseTitle, statusOf, type Disposition, type Horse as HorseT } from '@/core/domain';
import { useI18n } from '@/core/i18n';
import { remote } from '@/core/remote';
import { useServices } from '@/core/services';
import { useSettings } from '@/core/settings';
import { useToast } from '@/core/toast';
import { Avatar, BigPlate, Btn, Hero, Photo, Plate, SexTag, sexClass } from '@/ui/bits';
import { DispositionSheet } from '@/ui/DispositionSheet';
import {
  CaretLeft, CaretRight, CheckCircle, CrownSimple, DotsThreeCircle, GenderFemale, GenderMale, Handshake, HeartBreak,
  Horse as HorseIcon, Ic, Knife, PencilSimple, Plus, ShareFat,
} from '@/ui/icons';
import { ParentPicker } from '@/ui/ParentPicker';
import { Screen, useBack, useScrollMemory, useStuck } from '@/ui/Screen';
import { Empty, Skeleton } from '@/ui/shared';

const STATUS_ICON = { dead: HeartBreak, sold: Handshake, slaughtered: Knife, other: DotsThreeCircle } as const;
type Sheet = 'status' | 'sire' | 'dam' | null;

export default function HorseScreen() {
  const { id = '' } = useParams();
  const { t, lang, date, num } = useI18n();
  const { ageNames } = useSettings();
  const nav = useNavigate();
  const back = useBack('/');
  const idx = useIndex();
  const lookup = useLookup();
  const load = useLoad();
  const { backend } = useServices();
  const store = useStore();
  const toast = useToast();
  const { online } = useStoreState();

  const horse = lookup(id);
  const sire = lookup(horse?.sire_id);
  const dam = lookup(horse?.dam_id);
  useEnsureHorses([id, horse?.sire_id, horse?.dam_id, sire?.sire_id, sire?.dam_id, dam?.sire_id, dam?.dam_id]);
  const resolving = useResolving(id);
  const sireLoading = useResolving(horse?.sire_id);
  const damLoading = useResolving(horse?.dam_id);

  const own = !!horse && idx.horsesById.has(horse.id);
  const [sheet, setSheet] = useState<Sheet>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  useScrollMemory(scroll, !!horse);
  const stuck = useStuck(scroll, probe);

  // Offspring of someone else's horse come from the server; for the user's own horses they are already on the device.
  const [theirKids, setTheirKids] = useState<HorseT[]>([]);
  useEffect(() => {
    if (!horse || own || !online) return;
    let alive = true;
    backend.data.childrenOf(horse.id).then(list => { if (alive) { remote.put(list); setTheirKids(list); } }).catch(() => undefined);
    return () => { alive = false; };
  }, [horse?.id, own, online, backend]); // eslint-disable-line react-hooks/exhaustive-deps
  const kids = useMemo(
    () => (own ? idx.children.get(id) ?? [] : theirKids).slice().sort((a, b) => a.birth_year - b.birth_year || a.sequence_no - b.sequence_no),
    [own, idx, id, theirKids],
  );

  const share = async () => {
    if (!horse) return;
    const text = t('share_text', { name: horseTitle(horse), brand: horse.brand });
    try {
      if (navigator.share) { await navigator.share({ title: horseTitle(horse), text, ...(horse.is_public ? { url: location.href } : {}) }); return; }
      await navigator.clipboard.writeText(text);
      toast.show(t('copied'), { pos: 'bottom' });
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') toast.show(t('e_save'), { icon: 'warn', pos: 'bottom' });
    }
  };

  const parentRow = (p: HorseT | undefined, role: 'father' | 'mother', h: HorseT) => {
    const f = role === 'mother';
    const cls = f ? 'f' : 'm';
    const label: ReactNode = <div className="k"><Ic i={f ? GenderFemale : GenderMale} w="bold" size={14} />{t(f ? 'mother' : 'father')}</div>;
    const refId = f ? h.dam_id : h.sire_id;
    if (p) {
      const grand = [p.sire_id, p.dam_id].some(Boolean) ? [p.sire_id, p.dam_id].map(x => { const g = lookup(x); return g ? horseTitle(g) : '?'; }).join(' × ') : null;
      return (
        <button className={`prow ${cls}`} onClick={() => nav(`/horse/${p.id}`)}>
          <Avatar horse={p} />
          <span style={{ minWidth: 0 }}>
            {label}
            <div className="nm">{p.name?.trim() || t('unnamed')}<Plate horse={p} xs /></div>
            {grand && <div className="gp">{grand}</div>}
          </span>
          <Ic i={CaretRight} size={20} className="mut" />
        </button>
      );
    }
    // A parent is recorded but cannot be shown: still loading, belongs to someone who keeps it private, or we are offline.
    if (refId) {
      return (
        <div className={`prow unk ${cls}`}>
          <span className={`av ${cls}`}><Ic i={HorseIcon} w="fill" size={26} /></span>
          <span>{label}<div className="nm mut">{(f ? damLoading : sireLoading) ? '…' : t('pk_none')}</div></span><span />
        </div>
      );
    }
    if (own) {
      return (
        <button className={`prow unk ${cls}`} onClick={() => setSheet(f ? 'dam' : 'sire')}>
          <span className={`av ${cls}`}><Ic i={Plus} w="bold" size={24} /></span>
          <span>{label}<div className="nm mut">{t('add_anc')}</div></span><span />
        </button>
      );
    }
    return (
      <div className={`prow unk ${cls}`}>
        <span className={`av ${cls}`}><Ic i={HorseIcon} w="fill" size={26} /></span>
        <span>{label}<div className="nm mut">{t('pk_none')}</div></span><span />
      </div>
    );
  };

  let body: ReactNode;
  if (!horse) {
    body = resolving || load === 'loading'
      ? (
        <div className="pad" style={{ marginTop: -62, position: 'relative' }}>
          <Skeleton w={150} h={64} r={20} /><Skeleton w="64%" h={38} mt={22} /><Skeleton h={120} r={28} mt={24} />
        </div>
      ) : (
        <div className="pad" style={{ paddingTop: 90 }}>
          <Empty bad icon={<Ic i={HorseIcon} w="fill" size={46} />} title={t('horse_gone')} text={t('horse_gone_s')}>
            <Btn style={{ marginTop: 14 }} onClick={() => nav('/', { replace: true })}>{t('tab_herds')}</Btn>
          </Empty>
        </div>
      );
  } else {
    const herd = horse.herd_id ? idx.herdInfo.get(horse.herd_id)?.herd : undefined;
    const st = statusOf(horse);
    const gone = st !== 'alive';
    const age = ageName(horse, ageNames, kids.length > 0);
    // In Russian the sex tag already says кобыла or жеребец, which is what "Бие" and "Айғыр" mean.
    const showAge = lang === 'kk' || (age !== DEFAULT_AGE_NAMES.bie && age !== DEFAULT_AGE_NAMES.aigyr);
    const since = horse.disposed_at ?? horse.died_at;

    body = (
      <div className="horse-top stag">
        <BigPlate mark={horse.brand} className={sexClass(horse)} style={{ ['--i' as string]: 0 }}>
          <span className="sexdot"><Ic i={horse.sex === 'ж' ? GenderFemale : GenderMale} w="bold" size={18} /></span>
        </BigPlate>
        <h1 className="h1" style={{ marginTop: 18, fontSize: 36, overflowWrap: 'anywhere', ['--i' as string]: 1 }}>
          {horse.name?.trim() || <span className="mut">{t('unnamed')}</span>}
        </h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, flexWrap: 'wrap', ['--i' as string]: 1 }}>
          <SexTag sex={horse.sex} />
          {showAge && <span className="tag">{age}</span>}
          <span className="sub2">{ageText(horse.birth_year, lang)}</span>
          {horse.is_lead && <span className="tag" style={{ background: 'var(--accent-soft)', color: 'var(--accent-tx)' }}><Ic i={CrownSimple} w="fill" size={14} />&nbsp;{t('lead_k')}</span>}
        </div>

        {!own && <p className="sub2" style={{ marginTop: 14, fontSize: 14.5 }}>{t('horse_other')}</p>}

        <dl className="facts" style={{ ['--i' as string]: 2 }}>
          <div><dt>{t('color')}</dt><dd>{horse.color?.trim() || '-'}</dd></div>
          <div><dt>{t('breed')}</dt><dd>{horse.breed?.trim() || '-'}</dd></div>
          <div><dt>{t('born')}</dt><dd className="num" style={{ fontSize: 26 }}>{horse.birth_year}</dd></div>
          {own && herd && (
            <div><dt>{t('herd')}</dt><dd><button className="link" style={{ minHeight: 0, fontSize: 18 }} onClick={() => nav(`/herd/${herd.id}`)}>{herd.name}</button></dd></div>
          )}
        </dl>

        <div className="sec" style={{ ['--i' as string]: 3 }}>
          <h2 className="h2">{t('pedigree')}</h2>
          <button className="link" onClick={() => nav(`/horse/${horse.id}/tree`)}>{t('full_tree')}<Ic i={CaretRight} w="bold" size={16} /></button>
        </div>
        <div className="card" style={{ overflow: 'hidden', ['--i' as string]: 3 }}>
          {parentRow(sire, 'father', horse)}
          {parentRow(dam, 'mother', horse)}
        </div>

        {kids.length > 0 && (
          <>
            <div className="sec" style={{ ['--i' as string]: 4 }}>
              <h2 className="h2">{t('offspring')}&nbsp;&nbsp;<span className="num mut" style={{ fontSize: 23 }}>{num(kids.length)}</span></h2>
            </div>
            <div className="hscroll" style={{ ['--i' as string]: 4 }}>
              {kids.map(k => (
                <button key={k.id} className="oc" onClick={() => nav(`/horse/${k.id}`)}>
                  <div className="ph"><Photo src={k.photo_url} fallback={<Ic i={HorseIcon} w="fill" size={46} />} /></div>
                  <div className="b num">{k.brand}</div>
                  <div className="n">{k.name?.trim() || t('unnamed')}</div>
                  <div className="t">{ageName(k, ageNames, idx.children.has(k.id))}</div>
                </button>
              ))}
            </div>
          </>
        )}

        {horse.notes?.trim() && (
          <>
            <div className="sec" style={{ ['--i' as string]: 5 }}><h2 className="h2">{t('note')}</h2></div>
            <div className="note" style={{ ['--i' as string]: 5 }}>{horse.notes}</div>
          </>
        )}

        {own && (
          <>
            <div className="sec" style={{ ['--i' as string]: 6 }}><h2 className="h2">{t('status')}</h2></div>
            <div className="list" style={{ ['--i' as string]: 6 }}>
              <button className="li" onClick={() => setSheet('status')}>
                <span className="ico" style={{ color: gone ? 'var(--tx2)' : 'var(--ok)' }}>
                  <Ic i={gone ? STATUS_ICON[st as Exclude<Disposition, 'alive'>] : CheckCircle} w="fill" size={22} />
                </span>
                <span className="grow">
                  <div className="lt">{gone ? t(`st_${st}` as 'st_dead') : t('alive')}</div>
                  {gone && since && <div className="ld">{t('disp_since', { date: date(since) })}{horse.disposition_notes ? `, ${horse.disposition_notes}` : ''}</div>}
                </span>
                <Ic i={CaretRight} size={20} className="mut" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <Screen stuck={stuck}>
      <div className="topbtns">
        <button className="gbtn" onClick={back} aria-label={t('a_back')}><Ic i={CaretLeft} w="bold" size={22} /></button>
        {horse && (
          <div className="g">
            <button className="gbtn" onClick={() => void share()} aria-label={t('a_share')}><Ic i={ShareFat} w="bold" size={22} /></button>
            {own && <button className="gbtn" onClick={() => nav(`/horse/${horse.id}/edit`)} aria-label={t('a_edit')}><Ic i={PencilSimple} w="bold" size={22} /></button>}
          </div>
        )}
      </div>
      <div className="scroll flush" ref={scroll}>
        <span className="probe" ref={probe} aria-hidden="true" style={horse?.photo_url ? undefined : { height: 60 }} />
        <Hero photo={horse?.photo_url} sex={horse?.sex ?? 'м'} height={400} pos="50% 26%" />
        {body}
      </div>

      {sheet === 'status' && horse && <DispositionSheet horse={horse} onClose={() => setSheet(null)} />}
      {(sheet === 'sire' || sheet === 'dam') && horse && (
        <ParentPicker
          role={sheet === 'sire' ? 'father' : 'mother'}
          current={sheet === 'sire' ? horse.sire_id : horse.dam_id}
          forHorse={horse.id}
          onClose={() => setSheet(null)}
          onPick={pid => {
            void store.updateHorse(horse.id, sheet === 'sire' ? { sire_id: pid } : { dam_id: pid });
            toast.show(t('parent_set'), { pos: 'bottom' });
            setSheet(null);
          }}
        />
      )}
    </Screen>
  );
}
