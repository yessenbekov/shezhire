import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { useI18n } from '@/core/i18n';
import { Btn } from '@/ui/bits';
import { CaretLeft, GoogleLogo, Ic, SpinnerGap, WarningCircle } from '@/ui/icons';
import { Screen } from '@/ui/Screen';
import { authMessageKey, EMAIL_RE } from './authForm';

export default function Login() {
  const { t } = useI18n();
  const nav = useNavigate();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [bad, setBad] = useState<'email' | 'pass' | null>(null);

  const fail = (msg: string, field: 'email' | 'pass' | null) => {
    setErr(msg); setBad(field);
    if (field) document.getElementById(field === 'email' ? 'f-email' : 'f-pass')?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const em = email.trim();
    if (!em || !pass) return fail(t('e_fill'), !em ? 'email' : 'pass');
    if (!EMAIL_RE.test(em)) return fail(t('e_email'), 'email');
    setBusy(true); setErr(null); setBad(null);
    try { await auth.signIn(em, pass); } catch (x) { fail(t(authMessageKey(x)), null); setBusy(false); }
  };

  const google = async () => {
    setBusy(true); setErr(null);
    try { await auth.google(); } catch { fail(t('e_google'), null); setBusy(false); }
  };

  return (
    <Screen>
      <div className="scroll">
        <div className="stag">
          <div className="navbar" style={{ ['--i' as string]: 0 }}>
            <button className="gbtn" onClick={() => nav('/welcome', { replace: true })} aria-label={t('a_back')}><Ic i={CaretLeft} w="bold" size={22} /></button>
            <span /><span style={{ width: 46 }} />
          </div>
          <h1 className="h1" style={{ ['--i' as string]: 1 }}>{t('l_title')}</h1>
          <p className="sub2" style={{ ['--i' as string]: 1, margin: '8px 0 26px' }}>{t('l_sub')}</p>
          <form onSubmit={e => void submit(e)} noValidate style={{ display: 'grid', gap: 18, ['--i' as string]: 2 }}>
            <div className="field">
              <label htmlFor="f-email">{t('l_email')}</label>
              <input id="f-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                value={email} onChange={e => setEmail(e.target.value)} aria-invalid={bad === 'email'} />
            </div>
            <div className="field">
              <label htmlFor="f-pass">{t('l_pass')}</label>
              <input id="f-pass" className="input" type="password" autoComplete="current-password"
                value={pass} onChange={e => setPass(e.target.value)} aria-invalid={bad === 'pass'} />
            </div>
            {err && <div className="formerr" role="alert"><Ic i={WarningCircle} w="fill" size={20} />{err}</div>}
            <Btn block type="submit" disabled={busy} style={{ marginTop: 2 }} icon={busy ? <Ic i={SpinnerGap} w="bold" size={22} className="spin" /> : undefined}>{t('l_btn')}</Btn>
          </form>
          <div className="divider" style={{ ['--i' as string]: 3 }}>{t('l_or')}</div>
          <div style={{ ['--i' as string]: 3 }}>
            <Btn block kind="alt" disabled={busy} onClick={() => void google()} icon={<Ic i={GoogleLogo} w="bold" size={22} />}>{t('w_google')}</Btn>
          </div>
          <p className="sub2" style={{ textAlign: 'center', marginTop: 26, ['--i' as string]: 4 }}>
            {t('l_noacc')} <button className="link" style={{ minHeight: 0 }} onClick={() => nav('/register', { replace: true })}>{t('l_reg')}</button>
          </p>
        </div>
      </div>
    </Screen>
  );
}
