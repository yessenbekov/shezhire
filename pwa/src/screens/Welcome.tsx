import { useState } from 'react';
import { useNavigate } from 'react-router';
import steppe from '@/assets/img/steppe.jpg';
import { useAuth } from '@/core/auth';
import { useI18n } from '@/core/i18n';
import { Btn } from '@/ui/bits';
import { ArrowRight, GoogleLogo, Ic, WarningCircle } from '@/ui/icons';
import { Screen } from '@/ui/Screen';

export default function Welcome() {
  const { t } = useI18n();
  const nav = useNavigate();
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const google = async () => {
    setBusy(true); setErr('');
    try { await auth.google(); } catch { setErr(t('e_google')); setBusy(false); }
  };

  return (
    <Screen className="welcome">
      <div className="photo"><img src={steppe} alt="" decoding="async" fetchPriority="high" /></div>
      <div className="brand"><span className="mark" aria-hidden="true">Ш</span>{t('app_name')}</div>
      <div className="panel stag">
        <h1 style={{ ['--i' as string]: 0 }}>{t('w_title')}</h1>
        <p className="lead" style={{ ['--i' as string]: 1 }}>{t('w_sub')}</p>
        <div className="stack" style={{ ['--i' as string]: 2 }}>
          {err && <div className="formerr" role="alert"><Ic i={WarningCircle} w="fill" size={20} />{err}</div>}
          <Btn block onClick={() => nav('/register')} icon={undefined}>{t('w_start')}<Ic i={ArrowRight} w="bold" size={22} /></Btn>
          <Btn block kind="alt" disabled={busy} onClick={() => void google()} icon={<Ic i={GoogleLogo} w="bold" size={22} />}>{t('w_google')}</Btn>
          <Btn block kind="ghost" onClick={() => nav('/login')}>{t('w_have')}</Btn>
        </div>
      </div>
    </Screen>
  );
}
