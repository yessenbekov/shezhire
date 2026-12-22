import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/core/auth';
import { useI18n } from '@/core/i18n';
import { Btn } from '@/ui/bits';
import { CaretLeft, CheckCircle, Ic, SpinnerGap, WarningCircle } from '@/ui/icons';
import { Screen } from '@/ui/Screen';
import { authMessageKey, EMAIL_RE } from './authForm';

type Field = 'name' | 'email' | 'pass';

export default function Register() {
  const { t } = useI18n();
  const nav = useNavigate();
  const auth = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [bad, setBad] = useState<Field | null>(null);
  const [sent, setSent] = useState(false);

  const fail = (msg: string, field: Field | null) => {
    setErr(msg); setBad(field);
    if (field) document.getElementById(`f-${field}`)?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const n = name.trim(), em = email.trim();
    if (!n) return fail(t('e_name'), 'name');
    if (!em) return fail(t('e_fill'), 'email');
    if (!EMAIL_RE.test(em)) return fail(t('e_email'), 'email');
    if (pass.length < 8) return fail(t('e_pass_len'), 'pass');
    setBusy(true); setErr(null); setBad(null);
    try {
      const r = await auth.signUp(n, em, pass);
      if (r.needsConfirm) { setSent(true); setBusy(false); }
    } catch (x) { fail(t(authMessageKey(x)), null); setBusy(false); }
  };

  if (sent) {
    return (
      <Screen>
        <div className="scroll">
          <div className="empty" style={{ marginTop: 56 }}>
            <div className="ring"><Ic i={CheckCircle} w="fill" size={46} /></div>
            <h3>{t('r_check_t')}</h3>
            <p>{t('r_check_d', { email: email.trim() })}</p>
            <Btn style={{ marginTop: 14 }} onClick={() => nav('/login', { replace: true })}>{t('r_check_btn')}</Btn>
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="scroll">
        <div className="stag">
          <div className="navbar" style={{ ['--i' as string]: 0 }}>
            <button className="gbtn" onClick={() => nav('/welcome', { replace: true })} aria-label={t('a_back')}><Ic i={CaretLeft} w="bold" size={22} /></button>
            <span /><span style={{ width: 46 }} />
          </div>
          <h1 className="h1" style={{ ['--i' as string]: 1 }}>{t('r_title')}</h1>
          <p className="sub2" style={{ ['--i' as string]: 1, margin: '8px 0 26px' }}>{t('r_sub')}</p>
          <form onSubmit={e => void submit(e)} noValidate style={{ display: 'grid', gap: 18, ['--i' as string]: 2 }}>
            <div className="field">
              <label htmlFor="f-name">{t('r_name')}</label>
              <input id="f-name" className="input" autoComplete="name" value={name} onChange={e => setName(e.target.value)} aria-invalid={bad === 'name'} />
            </div>
            <div className="field">
              <label htmlFor="f-email">{t('l_email')}</label>
              <input id="f-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                value={email} onChange={e => setEmail(e.target.value)} aria-invalid={bad === 'email'} />
            </div>
            <div className="field">
              <label htmlFor="f-pass">{t('l_pass')} <small>{t('l_pass_h')}</small></label>
              <input id="f-pass" className="input" type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} aria-invalid={bad === 'pass'} />
            </div>
            {err && <div className="formerr" role="alert"><Ic i={WarningCircle} w="fill" size={20} />{err}</div>}
            <Btn block type="submit" disabled={busy} style={{ marginTop: 2 }} icon={busy ? <Ic i={SpinnerGap} w="bold" size={22} className="spin" /> : undefined}>{t('r_btn')}</Btn>
          </form>
          <p className="sub2" style={{ textAlign: 'center', marginTop: 26, ['--i' as string]: 4 }}>
            {t('r_have')} <button className="link" style={{ minHeight: 0 }} onClick={() => nav('/login', { replace: true })}>{t('r_login')}</button>
          </p>
        </div>
      </div>
    </Screen>
  );
}
