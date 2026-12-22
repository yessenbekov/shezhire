import { useMemo, type ReactNode } from 'react';
import { useI18n, type Key } from '@/core/i18n';
import { useStoreState, useStore } from '@/core/data';
import { useInstall } from '@/core/pwa';
import { Btn } from './bits';
import { Sheet } from './Sheet';
import { ArrowClockwise, CaretDown, CloudCheck, CloudSlash, Ic, Lightning, DeviceMobile, WifiSlash, Warning, SpinnerGap, Clock, Trash, Export, PlusCircle, CheckCircle } from './icons';
import { classifyFailure, describeItem } from './queue-text';

export function Skeleton({ w, h, r, mt }: { w?: number | string; h: number | string; r?: number | string; mt?: number | string }) {
  return <div className="sk" style={{ width: w ?? '100%', height: h, borderRadius: r, marginTop: mt }} />;
}

export function Empty({ icon, title, text, children, bad }: { icon: ReactNode; title: string; text?: string; children?: ReactNode; bad?: boolean }) {
  return (
    <div className="empty">
      <div className={`ring ${bad ? 'bad' : ''}`.trim()}>{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function SyncChip({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  const s = useStoreState();
  const failed = s.failed.length, pending = s.queue.length;
  let cls = '', icon = <Ic i={CloudCheck} w="fill" size={20} />, label = t('sync_ok');
  if (failed) { cls = 'bad'; icon = <Ic i={Warning} w="fill" size={20} />; label = t('sync_failed', { n: failed }); }
  else if (!s.online) { cls = 'off'; icon = <Ic i={CloudSlash} w="fill" size={20} />; label = t('sync_off'); }
  else if (s.syncing && pending) { cls = 'busy'; icon = <Ic i={SpinnerGap} w="bold" size={20} className="spin" />; label = t('sync_busy'); }
  else if (pending) { cls = 'busy'; icon = <Ic i={Clock} w="fill" size={20} />; label = t('sync_pending', { n: pending }); }
  else if (s.pullError) { cls = 'off'; icon = <Ic i={CloudSlash} w="fill" size={20} />; label = t('sync_err'); }
  return <button className={`syncchip ${cls}`.trim()} onClick={onClick}>{icon}{label}</button>;
}

export function OfflineBanner({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  const s = useStoreState();
  if (s.online) return null;
  return (
    <button className="banner" onClick={onClick} style={{ marginTop: 16, marginBottom: 0 }}>
      <Ic i={WifiSlash} w="fill" size={22} />
      <span className="t">{t('off_b')}</span>
      {s.queue.length > 0 && <span className="n">{t('off_n', { n: s.queue.length })}</span>}
    </button>
  );
}

export function QueueSheet({ onClose }: { onClose: () => void }) {
  const { t, date } = useI18n();
  const s = useStoreState();
  const store = useStore();
  const items = useMemo(() => s.queue, [s.queue]);
  const nothing = !items.length && !s.failed.length;
  return (
    <Sheet title={t('q_t')} onClose={onClose} tall={!nothing && items.length + s.failed.length > 4}>
      <div className="body">
        {nothing ? (
          <div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center', gap: 6, padding: '26px 0 16px' }}>
            <div className="ring" style={{ width: 72, height: 72, borderRadius: '50%', background: 'color-mix(in srgb,var(--ok) 14%,transparent)', color: 'var(--ok)', display: 'grid', placeItems: 'center', marginBottom: 6 }}><Ic i={CheckCircle} w="fill" size={38} /></div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{t('q_empty')}</div>
            <div className="sub2" style={{ fontSize: 14.5 }}>{t('q_empty_d')}</div>
            {s.lastPullAt && <div className="mut" style={{ fontSize: 13.5, marginTop: 4 }}>{t('p_synced', { time: date(s.lastPullAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) })}</div>}
          </div>
        ) : (
          <div style={{ margin: '4px 0 6px' }}>
            {s.failed.map(f => (
              <div className="q fail" key={f.qid}>
                <span className="qi"><Ic i={Warning} w="fill" size={22} /></span>
                <span><div className="t">{describeItem(f, t)}</div><div className="d">{t('q_fail')}: {classifyFailure(f, t)}</div></span><span />
                <div className="qa">
                  <Btn kind="alt" size="xs" onClick={() => void store.retryFailed(f.qid)} icon={<Ic i={ArrowClockwise} w="bold" size={18} />}>{t('q_retry')}</Btn>
                  <Btn kind="ghost" size="xs" className="danger" onClick={() => void store.dropFailed(f.qid)} icon={<Ic i={Trash} size={18} />}>{t('q_drop')}</Btn>
                </div>
              </div>
            ))}
            {items.map(i => {
              const busy = s.inFlight === i.qid;
              return (
                <div className={`q ${busy ? 'sync' : ''}`.trim()} key={i.qid}>
                  <span className="qi">{busy ? <Ic i={SpinnerGap} w="bold" size={22} className="spin" /> : <Ic i={Clock} size={22} />}</span>
                  <span><div className="t">{describeItem(i, t)}</div><div className="d">{busy ? t('q_sync') : i.retries > 0 ? `${t('q_pending')} (${i.retries})` : t('q_pending')}</div></span><span />
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
        <Btn block disabled={!s.online || s.syncing} onClick={() => void store.syncNow()} icon={!s.online ? <Ic i={WifiSlash} w="bold" size={20} /> : s.syncing ? <Ic i={SpinnerGap} w="bold" size={20} className="spin" /> : undefined}>
          {!s.online ? t('q_nonet') : items.length ? t('q_now') : t('q_refresh')}
        </Btn>
      </div>
    </Sheet>
  );
}

export function InstallSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const install = useInstall();
  const iosOnly = install.ios && !install.canPrompt;
  const manual = !install.ios && !install.canPrompt;
  const close = () => { install.dismiss(); onClose(); };
  return (
    <Sheet onClose={close} label={t(iosOnly ? 'ios_t' : 'ins_t')}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}><div className="appicon">Ш</div><h3>{t(iosOnly ? 'ios_t' : 'ins_t')}</h3></div>
      {iosOnly ? (
        <>
          <div className="steps">
            {([[Export, 'ios_1'], [PlusCircle, 'ios_2'], [CheckCircle, 'ios_3']] as const).map(([I, k]) => <div key={k}><Ic i={I} w="bold" size={26} /><span>{t(k as Key)}</span></div>)}
          </div>
          <div className="pointer"><Ic i={CaretDown} w="bold" size={30} /></div>
          <Btn block kind="alt" style={{ marginTop: 8 }} onClick={close}>{t('ios_ok')}</Btn>
        </>
      ) : manual ? (
        <>
          <p className="sub2" style={{ margin: '16px 0 22px' }}>{t('ins_manual')}</p>
          <Btn block kind="alt" onClick={close}>{t('ios_ok')}</Btn>
        </>
      ) : (
        <>
          <p className="sub2" style={{ marginTop: 16 }}>{t('ins_s')}</p>
          <div className="benefits">
            {([[WifiSlash, 'ins_1'], [Lightning, 'ins_2'], [DeviceMobile, 'ins_3']] as const).map(([I, k]) => <div key={k}><Ic i={I} w="bold" size={24} />{t(k as Key)}</div>)}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <Btn block onClick={() => { void install.prompt().then(() => onClose()); }}>{t('ins_go')}</Btn>
            <Btn block kind="ghost" onClick={close}>{t('ins_later')}</Btn>
          </div>
        </>
      )}
    </Sheet>
  );
}

export function ConfirmSheet({ title, text, confirm, onConfirm, onClose, busy }: { title: string; text: string; confirm: string; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
  const { t } = useI18n();
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="sub2" style={{ margin: '0 0 22px' }}>{text}</p>
      <div style={{ display: 'grid', gap: 8 }}>
        <Btn block kind="danger" className="fill" disabled={busy} onClick={onConfirm}>{confirm}</Btn>
        <Btn block kind="alt" onClick={onClose}>{t('cancel')}</Btn>
      </div>
    </Sheet>
  );
}
