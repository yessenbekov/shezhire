import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import meadow from '@/assets/img/meadow.jpg';
import { useAuth } from '@/core/auth';
import { useIndex, useLoad, useStore, type HerdInfo } from '@/core/data';
import { useI18n } from '@/core/i18n';
import { useInstall } from '@/core/pwa';
import { prefs } from '@/core/prefs';
import { Btn, Photo } from '@/ui/bits';
import { HerdFormSheet } from '@/ui/HerdForm';
import { ArrowClockwise, CloudSlash, Horse, Ic, MapPin, Plus } from '@/ui/icons';
import { Screen, useScrollMemory } from '@/ui/Screen';
import { Empty, InstallSheet, OfflineBanner, QueueSheet, Skeleton, SyncChip } from '@/ui/shared';

let nudged = false;

export default function Herds() {
  const { t, tp, num } = useI18n();
  const nav = useNavigate();
  const { user } = useAuth();
  const idx = useIndex();
  const load = useLoad();
  const store = useStore();
  const install = useInstall();
  const [sheet, setSheet] = useState<'queue' | 'new' | 'install' | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useScrollMemory(scroll, load === 'ready');

  // Offer the install sheet once per session, after the person has seen their herds and only on a calm screen.
  useEffect(() => {
    if (load !== 'ready' || !install.nudge || nudged) return;
    const id = setTimeout(() => { nudged = true; setSheet(s => s ?? 'install'); }, 2200);
    return () => clearTimeout(id);
  }, [load, install.nudge]);

  const featured = useMemo<HerdInfo | null>(() => {
    const all = [...idx.herdInfo.values()];
    if (!all.length) return null;
    return idx.herdInfo.get(prefs.lastHerd.get() ?? '') ?? all.reduce((a, b) => (b.alive > a.alive ? b : a));
  }, [idx]);
  const others = useMemo(() => idx.herds.filter(h => h.id !== featured?.herd.id).map(h => idx.herdInfo.get(h.id)!), [idx, featured]);

  const first = user?.name?.trim().split(/\s+/)[0] ?? '';
  const header = (
    <div className="top" style={{ ['--i' as string]: 0 }}>
      <div style={{ minWidth: 0 }}>
        <div className="sub2">{first ? t('hello', { name: first }) : t('hello0')}</div>
        <h1 className="h1" style={{ marginTop: 2 }}>{t('tab_herds')}</h1>
      </div>
      <SyncChip onClick={() => setSheet('queue')} />
    </div>
  );
  const open = (id: string) => { prefs.lastHerd.set(id); nav(`/herd/${id}`); };

  let body;
  if (load === 'loading') {
    body = (
      <>
        <div className="top"><div><Skeleton w={120} h={16} /><Skeleton w={170} h={34} mt={10} /></div><Skeleton w={128} h={38} r={99} /></div>
        <div className="stats"><Skeleton w={150} h={62} /><Skeleton w={92} h={62} /></div>
        <Skeleton h={232} r={28} mt={22} />
        <Skeleton w={170} h={22} mt={30} />
        {[0, 1, 2, 3].map(i => <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '12px 0' }}><Skeleton w={56} h={56} r={20} /><div style={{ flex: 1 }}><Skeleton w="60%" h={18} /><Skeleton w="40%" h={14} mt={9} /></div><Skeleton w={40} h={30} /></div>)}
      </>
    );
  } else if (load === 'error' || load === 'nodata') {
    body = (
      <>
        {header}
        <Empty bad={load === 'error'} icon={<Ic i={CloudSlash} w="fill" size={46} />} title={t(load === 'error' ? 'err_t' : 'nc_t')} text={t(load === 'error' ? 'err_s' : 'nc_s')}>
          <Btn style={{ marginTop: 14 }} onClick={() => void store.syncNow()} icon={<Ic i={ArrowClockwise} w="bold" size={22} />}>{t('err_retry')}</Btn>
        </Empty>
      </>
    );
  } else if (!idx.herds.length) {
    body = (
      <>
        {header}
        <OfflineBanner onClick={() => setSheet('queue')} />
        <div style={{ marginTop: 24 }}>
          <Empty icon={<Ic i={Horse} w="fill" size={46} />} title={t('em_t')} text={t('em_s')}>
            <Btn style={{ marginTop: 14 }} onClick={() => setSheet('new')} icon={<Ic i={Plus} w="bold" size={22} />}>{t('em_btn')}</Btn>
          </Empty>
        </div>
      </>
    );
  } else {
    body = (
      <>
        {header}
        <OfflineBanner onClick={() => setSheet('queue')} />
        <div className="stats" style={{ ['--i' as string]: 1 }}>
          <div><div className="num big">{num(idx.alive)}</div><div className="lbl">{tp('st_horses', idx.alive)}</div></div>
          <div className="side">
            <div><span className="num">{num(idx.herds.length)}</span><div className="lbl">{tp('st_herds', idx.herds.length)}</div></div>
            <div><span className="num">{num(idx.foals)}</span><div className="lbl">{tp('st_foals', idx.foals, { year: new Date().getFullYear() })}</div></div>
          </div>
        </div>
        {featured && (
          <button className="feat" style={{ ['--i' as string]: 2 }} onClick={() => open(featured.herd.id)}>
            <Photo src={featured.lead?.photo_url} fallback={<img src={meadow} alt="" decoding="async" />} />
            <span className="in">
              <span style={{ minWidth: 0 }}>
                <span className="nm">{featured.herd.name}</span>
                {featured.herd.location && <span className="lc"><Ic i={MapPin} w="fill" size={16} />{featured.herd.location}</span>}
              </span>
              <span className="cnt"><span className="num">{num(featured.alive)}</span><small>{tp('head', featured.alive)}</small></span>
            </span>
          </button>
        )}
        <div className="sec" style={{ ['--i' as string]: 3 }}>
          <h2 className="h2">{t('all_herds')}&nbsp;&nbsp;<span className="num mut" style={{ fontSize: 23 }}>{num(idx.herds.length)}</span></h2>
          <button className="link" onClick={() => setSheet('new')}><Ic i={Plus} w="bold" size={16} />{t('herd_add')}</button>
        </div>
        {others.length > 0 && (
          <div className="list" style={{ ['--i' as string]: 4 }}>
            {others.map(info => (
              <button key={info.herd.id} className="herd-row" onClick={() => open(info.herd.id)}>
                <span className={`av ${info.lead?.photo_url ? '' : 'm'}`.trim()}>
                  <Photo src={info.lead?.photo_url} fallback={<Ic i={Horse} w="fill" size={26} />} />
                </span>
                <span style={{ minWidth: 0 }}>
                  <div className="nm">{info.herd.name}</div>
                  {info.herd.location && <div className="lc"><Ic i={MapPin} size={15} />{info.herd.location}</div>}
                </span>
                <span className="cn"><span className="num">{num(info.alive)}</span><small>{tp('head', info.alive)}</small></span>
              </button>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <Screen>
      <div className="scroll" ref={scroll}><div className="stag">{body}</div></div>
      {sheet === 'queue' && <QueueSheet onClose={() => setSheet(null)} />}
      {sheet === 'new' && <HerdFormSheet onClose={() => setSheet(null)} onSaved={id => open(id)} />}
      {sheet === 'install' && <InstallSheet onClose={() => setSheet(null)} />}
    </Screen>
  );
}
