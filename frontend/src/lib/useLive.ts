import { useEffect, useRef } from 'react';

/**
 * "Jonli" yangilanish: ekran ochiq bo'lsa har `ms` da, ilovaga qaytganda (focus / visibility) darhol chaqiradi.
 * Sahifa yashirin bo'lsa so'rov yuborilmaydi (batareya va server uchun tejamli).
 */
export function useLive(fn: () => void | Promise<unknown>, ms = 10000, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;

  useEffect(() => {
    if (!enabled) return;
    let busy = false;
    const run = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        await ref.current();
      } catch {
        /* keyingi urinishda */
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(run, ms);
    const onVis = () => {
      if (!document.hidden) run();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [ms, enabled]);
}
