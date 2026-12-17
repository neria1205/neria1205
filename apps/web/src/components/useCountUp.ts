import { useEffect, useRef, useState } from 'react';

/** Animates a number toward `target`; respects data-motion=off and is cancelled on unmount. */
export function useCountUp(target: number, ms = 450): number {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const off = document.documentElement.dataset['motion'] === 'off';
    if (off || from.current === target) {
      from.current = target;
      setV(target);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number): void => {
      const k = Math.min(1, (now - start) / ms);
      setV(a + (target - a) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
