import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle, Sparkle, WarningCircle } from '@phosphor-icons/react';
import { useI18n } from './i18n';

export interface ToastOptions {
  icon?: 'ok' | 'info' | 'warn';
  pos?: 'top' | 'bottom';
  action?: { label: string; run: () => void };
  /** Milliseconds; 0 keeps it until dismissed. */
  ms?: number;
}
interface Item extends ToastOptions { id: number; text: string }
interface Api { show(text: string, o?: ToastOptions): number; dismiss(id: number): void }
const ApiCtx = createContext<Api | null>(null);
const ItemsCtx = createContext<Item[]>([]);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setItems(l => l.filter(x => x.id !== id)), []);
  const show = useCallback((text: string, o: ToastOptions = {}) => {
    const id = next.current++;
    setItems(l => [...l.slice(-1), { id, text, ...o }]);
    const ms = o.ms ?? (o.action ? 0 : 3600);
    if (ms > 0) setTimeout(() => dismiss(id), ms);
    return id;
  }, [dismiss]);
  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  return <ApiCtx.Provider value={api}><ItemsCtx.Provider value={items}>{children}</ItemsCtx.Provider></ApiCtx.Provider>;
}

export function useToast(): Api {
  const v = useContext(ApiCtx);
  if (!v) throw new Error('ToastProvider is missing');
  return v;
}

/** Rendered inside the app frame so the toasts stay inside the phone-sized column on large screens. */
export function ToastHost() {
  const items = useContext(ItemsCtx);
  const { dismiss } = useToast();
  const { t } = useI18n();
  const render = (pos: 'top' | 'bottom') => {
    const list = items.filter(i => (i.pos ?? 'top') === pos);
    if (!list.length) return null;
    return (
      <div className={`toasts${pos === 'bottom' ? ' bottom' : ''}`} role="status" aria-live="polite">
        {list.map(i => {
          const I = i.icon === 'warn' ? WarningCircle : i.icon === 'info' ? Sparkle : CheckCircle;
          return (
            <div className="toast" key={i.id}>
              <I className="ic" size={24} weight="fill" aria-hidden="true" />
              <span className="t">{i.text}</span>
              {i.action && <button className="b" onClick={() => { i.action!.run(); dismiss(i.id); }}>{i.action.label}</button>}
              {!i.action && i.ms === 0 && <button className="b" onClick={() => dismiss(i.id)}>{t('close')}</button>}
            </div>
          );
        })}
      </div>
    );
  };
  return <>{render('top')}{render('bottom')}</>;
}
