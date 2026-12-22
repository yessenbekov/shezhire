import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useLocation, useMatches, useNavigate, useNavigationType } from 'react-router';

export interface RouteHandle { dock?: 'herds' | 'search' | 'reports' | 'profile' }
export function useRouteHandle(): RouteHandle {
  const m = useMatches();
  return (m[m.length - 1]?.handle as RouteHandle | undefined) ?? {};
}

/** Where each visited screen was scrolled to, so Back lands exactly where the person left. */
interface Mem { top: number; left: number; extra?: number; filter?: string }
const memory = new Map<string, Mem>();
export function recallScroll(key: string): Partial<Mem> | undefined { return memory.get(key); }
export function rememberScroll(key: string, v: Partial<Mem>) { memory.set(key, { top: 0, left: 0, ...memory.get(key), ...v }); }

export function useScrollMemory(ref: RefObject<HTMLElement | null>, ready: boolean) {
  const key = useLocation().key;
  const restored = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !ready || restored.current) return;
    restored.current = true;
    const m = memory.get(key);
    if (m) { el.scrollTop = m.top; el.scrollLeft = m.left; }
  }, [ref, key, ready]);
  useEffect(() => {
    const el = ref.current;
    return () => { if (el) rememberScroll(key, { top: el.scrollTop, left: el.scrollLeft }); };
  }, [ref, key]);
}

/** True once the content has scrolled past the photo. Uses an observer on a probe element instead of a scroll listener. */
export function useStuck(rootRef: RefObject<HTMLElement | null>, probeRef: RefObject<HTMLElement | null>) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const root = rootRef.current, probe = probeRef.current;
    if (!root || !probe) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e!.isIntersecting), { root, threshold: 0 });
    io.observe(probe);
    return () => io.disconnect();
  }, [rootRef, probeRef]);
  return stuck;
}

export function Screen({ children, className = '', stuck }: { children: ReactNode; className?: string; stuck?: boolean }) {
  const nav = useNavigationType();
  // Decided once, when the screen appears, so later updates never replay the entrance.
  const [dir] = useState(() => (nav === 'PUSH' ? 'fwd' : nav === 'POP' ? 'back' : 'fade'));
  const { dock } = useRouteHandle();
  return <div className={`screen ${dir} ${dock ? 'has-dock' : ''} ${stuck ? 'stuck' : ''} ${className}`.replace(/\s+/g, ' ').trim()}>{children}</div>;
}

/** Back that also works when the app was opened straight on this screen (no history to go back to). */
export function useBack(fallback = '/') {
  const nav = useNavigate();
  // The router numbers its history entries from 0; a replaced first entry keeps that number.
  return () => ((window.history.state as { idx?: number } | null)?.idx ? nav(-1) : nav(fallback, { replace: true }));
}
