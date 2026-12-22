import { useLocation, useMatch, useNavigate } from 'react-router';
import { useI18n } from '@/core/i18n';
import { prefs } from '@/core/prefs';
import { ChartBar, Horse, Ic, MagnifyingGlass, Plus, UserCircle } from './icons';
import { useRouteHandle } from './Screen';

const TABS = [
  { id: 'herds', to: '/', icon: Horse, label: 'tab_herds' },
  { id: 'search', to: '/search', icon: MagnifyingGlass, label: 'tab_search' },
  { id: 'reports', to: '/reports', icon: ChartBar, label: 'tab_reports' },
  { id: 'profile', to: '/profile', icon: UserCircle, label: 'tab_profile' },
] as const;

export function Dock() {
  const { t } = useI18n();
  const nav = useNavigate();
  const { dock } = useRouteHandle();
  const loc = useLocation();
  const herdMatch = useMatch('/herd/:id');
  if (!dock) return null;

  // Switching tabs replaces the entry, so Back from a tab leaves the app instead of walking through every tab visited.
  const tab = (i: 0 | 1 | 2 | 3) => {
    const x = TABS[i];
    const on = dock === x.id;
    return (
      <button key={x.id} className="tab" aria-current={on ? 'page' : undefined} onClick={() => { if (loc.pathname !== x.to) nav(x.to, { replace: true }); }}>
        <Ic i={x.icon} w={on ? 'fill' : 'regular'} size={26} /><span>{t(x.label)}</span>
      </button>
    );
  };
  const herd = herdMatch?.params.id ?? null;
  return (
    <nav className="dock" aria-label={t('a_nav')}>
      {tab(0)}{tab(1)}
      <button className="fab" aria-label={t('add_horse')} onClick={() => nav(`/horse/new${herd ? `?herd=${herd}` : prefs.lastHerd.get() ? `?herd=${prefs.lastHerd.get()}` : ''}`)}>
        <Ic i={Plus} w="bold" size={28} />
      </button>
      {tab(2)}{tab(3)}
    </nav>
  );
}
