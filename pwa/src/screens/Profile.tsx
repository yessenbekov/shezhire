import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { useStoreState } from '@/core/data';
import { AGE_SLOTS, DEFAULT_AGE_NAMES } from '@/core/domain';
import { useI18n, type Key } from '@/core/i18n';
import { useInstall } from '@/core/pwa';
import { useSettings } from '@/core/settings';
import { useToast } from '@/core/toast';
import { Btn } from '@/ui/bits';
import { CaretRight, CloudArrowUp, DeviceMobile, Ic, Scroll, SignOut } from '@/ui/icons';
import { Screen } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { ConfirmSheet, InstallSheet, QueueSheet } from '@/ui/shared';

type Pop = null | 'queue' | 'install' | 'ages' | 'out';

export default function Profile() {
  const { t, tp, date } = useI18n();
  const s = useSettings();
  const auth = useAuth();
  const nav = useNavigate();
  const st = useStoreState();
  const install = useInstall();
  const [pop, setPop] = useState<Pop>(null);
  const [busy, setBusy] = useState(false);

  const pending = st.queue.length + st.failed.length;
  const name = auth.user?.name?.trim() || auth.user?.email || '';
  const showInstall = !install.standalone;

  const signOut = async () => {
    setBusy(true);
    await auth.signOut(true);
    nav('/welcome', { replace: true });
  };

  const seg = <V extends string>(label: string, items: [V, string][], cur: V, on: (v: V) => void) => (
    <div style={{ display: 'grid', gap: 9 }}>
      <span className="sub2" style={{ fontWeight: 650 }}>{label}</span>
      <div className="seg wide" role="group" aria-label={label}>
        {items.map(([v, l]) => <button key={v} type="button" aria-pressed={cur === v} onClick={() => on(v)}>{l}</button>)}
      </div>
    </div>
  );

  return (
    <Screen>
      <div className="scroll">
        <div className="stag">
          <h1 className="h1" style={{ marginBottom: 22, ['--i' as string]: 0 }}>{t('p_t')}</h1>
          <div className="me" style={{ ['--i' as string]: 1 }}>
            <div className="ava" aria-hidden="true">{(name[0] ?? '').toUpperCase()}</div>
            <div style={{ minWidth: 0 }}><div className="nm">{auth.user?.name || auth.user?.email}</div>{auth.user?.name && <div className="em">{auth.user.email}</div>}</div>
          </div>

          <div className="grp" style={{ ['--i' as string]: 2 }}>
            <h4>{t('p_sec1')}</h4>
            <div className="card" style={{ padding: 16, display: 'grid', gap: 16 }}>
              {seg(t('p_lang'), [['kk', 'Қазақша'], ['ru', 'Русский']], s.lang, s.setLang)}
              {seg(t('p_theme'), [['system', t('t_sys')], ['light', t('t_light')], ['dark', t('t_dark')]], s.pref, s.setPref)}
            </div>
          </div>

          <div className="grp" style={{ ['--i' as string]: 3 }}>
            <h4>{t('p_sec2')}</h4>
            <div className="list">
              <button className="li" onClick={() => setPop('ages')}>
                <span className="ico"><Ic i={Scroll} size={22} /></span>
                <span className="grow"><div className="lt">{t('p_ages')}</div><div className="ld">{t('p_ages_d')}</div></span>
                <Ic i={CaretRight} size={20} className="mut" />
              </button>
              <button className="li" onClick={() => setPop('queue')}>
                <span className="ico"><Ic i={CloudArrowUp} size={22} /></span>
                <span className="grow">
                  <div className="lt">{t('p_off')}</div>
                  <div className="ld">{pending ? tp('p_off_d', pending) : t('p_off_ok')}{!pending && st.lastPullAt ? `. ${t('p_synced', { time: date(st.lastPullAt, { hour: '2-digit', minute: '2-digit' }) })}` : ''}</div>
                </span>
                {pending > 0 && <span className="pill-n">{pending}</span>}
                <Ic i={CaretRight} size={20} className="mut" />
              </button>
              {showInstall && (
                <button className="li" onClick={() => setPop('install')}>
                  <span className="ico"><Ic i={DeviceMobile} size={22} /></span>
                  <span className="grow"><div className="lt">{t('p_ins')}</div><div className="ld">{t('p_ins_d')}</div></span>
                  <Ic i={CaretRight} size={20} className="mut" />
                </button>
              )}
            </div>
          </div>

          <Btn kind="danger" block style={{ marginTop: 22, ['--i' as string]: 4 }} onClick={() => setPop('out')} icon={<Ic i={SignOut} size={22} />}>{t('p_out')}</Btn>
        </div>
      </div>

      {pop === 'queue' && <QueueSheet onClose={() => setPop(null)} />}
      {pop === 'install' && <InstallSheet onClose={() => setPop(null)} />}
      {pop === 'ages' && <AgeNamesSheet onClose={() => setPop(null)} />}
      {pop === 'out' && (
        <ConfirmSheet
          title={t('out_t')} confirm={t('out_btn')} busy={busy} onClose={() => setPop(null)} onConfirm={() => void signOut()}
          text={pending ? `${t('out_d')} ${tp('out_dn', pending)}` : t('out_d')}
        />
      )}
    </Screen>
  );
}

function AgeNamesSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const s = useSettings();
  const toast = useToast();
  const [vals, setVals] = useState<Record<string, string>>(() => ({ ...s.ageNames }));

  const save = () => {
    // Only what differs from the defaults is stored, so new default wording reaches everyone else.
    const out: Record<string, string> = {};
    for (const k of AGE_SLOTS) {
      const v = (vals[k] ?? '').trim();
      if (v && v !== DEFAULT_AGE_NAMES[k]) out[k] = v;
    }
    s.setAgeNames(out);
    toast.show(t('ages_saved'), { pos: 'bottom' });
    onClose();
  };

  return (
    <Sheet title={t('ages_t')} onClose={onClose} tall>
      <p className="sub2" style={{ margin: '-6px 0 14px', fontSize: 14.5 }}>{t('ages_d')}</p>
      <div className="body">
        <div style={{ display: 'grid', gap: 12, paddingBottom: 6 }}>
          {AGE_SLOTS.map(k => (
            <div className="agerow" key={k}>
              <label htmlFor={`ag-${k}`}>{t(`age_${k}` as Key)}</label>
              <input id={`ag-${k}`} className="input" value={vals[k] ?? ''} maxLength={24} autoComplete="off"
                placeholder={DEFAULT_AGE_NAMES[k]} onChange={e => setVals(v => ({ ...v, [k]: e.target.value }))} />
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
        <Btn block onClick={save}>{t('save')}</Btn>
        <Btn block kind="ghost" onClick={() => setVals({ ...DEFAULT_AGE_NAMES })}>{t('ages_reset')}</Btn>
      </div>
    </Sheet>
  );
}
