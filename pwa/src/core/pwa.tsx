import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useI18n } from './i18n';
import { prefs } from './prefs';
import { useToast } from './toast';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
export interface InstallApi {
  /** The browser can show its own install dialog (Chrome, Edge, Samsung Internet on Android and desktop). */
  canPrompt: boolean;
  ios: boolean;
  standalone: boolean;
  /** Worth offering now: not installed, opened a few times, and not dismissed recently. */
  nudge: boolean;
  prompt(): Promise<boolean>;
  dismiss(): void;
}
const Ctx = createContext<InstallApi | null>(null);
const DAY = 86_400_000;

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function PwaProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const toast = useToast();
  const evt = useRef<BeforeInstallPromptEvent | null>(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [standalone, setStandalone] = useState(isStandalone);
  const [dismissedAt, setDismissedAt] = useState(() => Number(prefs.get('sh.installDismissed') ?? 0));
  const [visits] = useState(() => {
    if (sessionStorage.getItem('sh.counted') === '1') return Number(prefs.get('sh.visits') ?? 1);
    const n = Number(prefs.get('sh.visits') ?? 0) + 1;
    prefs.set('sh.visits', String(n));
    sessionStorage.setItem('sh.counted', '1');
    return n;
  });

  const { needRefresh: [needRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // A phone app can stay open for days: look for a new version once an hour.
      if (reg) setInterval(() => { void reg.update(); }, 3_600_000);
    },
  });

  useEffect(() => {
    const before = (e: Event) => { e.preventDefault(); evt.current = e as BeforeInstallPromptEvent; setCanPrompt(true); };
    const done = () => { evt.current = null; setCanPrompt(false); setStandalone(true); };
    window.addEventListener('beforeinstallprompt', before);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', before); window.removeEventListener('appinstalled', done); };
  }, []);

  useEffect(() => {
    if (needRefresh) toast.show(t('upd_t'), { icon: 'info', action: { label: t('upd_go'), run: () => { void updateServiceWorker(true); } }, ms: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needRefresh]);
  useEffect(() => {
    if (offlineReady) { toast.show(t('ready_t'), { icon: 'ok', ms: 5000 }); setOfflineReady(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offlineReady]);

  const prompt = useCallback(async () => {
    const e = evt.current;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    evt.current = null;
    setCanPrompt(false);
    return outcome === 'accepted';
  }, []);
  const dismiss = useCallback(() => { const now = Date.now(); prefs.set('sh.installDismissed', String(now)); setDismissedAt(now); }, []);

  const ios = useMemo(isIOS, []);
  const nudge = !standalone && visits >= 2 && (canPrompt || ios) && Date.now() - dismissedAt > 14 * DAY;
  const value = useMemo<InstallApi>(() => ({ canPrompt, ios, standalone, nudge, prompt, dismiss }), [canPrompt, ios, standalone, nudge, prompt, dismiss]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useInstall(): InstallApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('PwaProvider is missing');
  return v;
}
