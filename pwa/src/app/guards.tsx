import { Navigate, Outlet, useRouteError } from 'react-router';
import { useAuth } from '@/core/auth';
import { IndexProvider } from '@/core/data';
import { useI18n } from '@/core/i18n';
import { Btn } from '@/ui/bits';
import { Empty } from '@/ui/shared';
import { Ic, Warning } from '@/ui/icons';

export function Splash() {
  const { t } = useI18n();
  return (
    <div className="screen splash fade">
      <div className="appicon xl" aria-hidden="true">Ш</div>
      <div className="wm">{t('app_name')}</div>
      <div className="tg">{t('tagline')}</div>
    </div>
  );
}

export function RequireAuth() {
  const { status } = useAuth();
  if (status === 'booting') return <Splash />;
  if (status === 'out') return <Navigate to="/welcome" replace />;
  return <IndexProvider><Outlet /></IndexProvider>;
}

export function PublicOnly() {
  const { status } = useAuth();
  if (status === 'booting') return <Splash />;
  if (status === 'in') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function RouteError() {
  const { t } = useI18n();
  const err = useRouteError();
  if (import.meta.env.DEV) console.error(err);
  return (
    <div className="app">
      <div className="screen fade">
        <div className="scroll">
          <Empty bad icon={<Ic i={Warning} w="fill" size={46} />} title={t('e_boom_t')} text={t('e_boom_s')}>
            <Btn style={{ marginTop: 14 }} onClick={() => window.location.reload()}>{t('e_boom_btn')}</Btn>
          </Empty>
        </div>
      </div>
    </div>
  );
}
