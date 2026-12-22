import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/core/i18n';

/** The element sheets render into: the app frame, so they stay inside the phone-sized column on large screens. */
export const AppRootContext = createContext<HTMLElement | null>(null);
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Sheet({ title, onClose, tall, children, label }: { title?: string; onClose: () => void; tall?: boolean; children: ReactNode; label?: string }) {
  const root = useContext(AppRootContext);
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const nodes = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(n => n.offsetParent !== null);
      if (!nodes.length) { e.preventDefault(); return; }
      const first = nodes[0]!, last = nodes[nodes.length - 1]!;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); before?.focus?.({ preventScroll: true }); };
  }, []);

  if (!root) return null;
  return createPortal(
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div className={`sheet ${tall ? 'tall' : ''}`.trim()} role="dialog" aria-modal="true" aria-label={label ?? title ?? t('close')} tabIndex={-1} ref={ref}>
        <div className="grab" aria-hidden="true" />
        {title && <h3 style={{ marginBottom: 14 }}>{title}</h3>}
        {children}
      </div>
    </>,
    root,
  );
}
