import { useEffect, useRef, useState } from 'react';

/** Re-renders every `ms` while `active`. Returns current Date. */
export function useNow(active = true, ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}

/**
 * Countdown that calls onDone once when it reaches zero.
 * Pausing keeps the remaining time.
 */
export function useCountdown(totalMs: number, running: boolean, onDone?: () => void) {
  const [remaining, setRemaining] = useState(totalMs);
  const last = useRef<number | null>(null);
  const done = useRef(false);
  const cb = useRef(onDone);
  useEffect(() => {
    cb.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (!running) {
      last.current = null;
      return;
    }
    last.current = performance.now();
    const id = window.setInterval(() => {
      const t = performance.now();
      const delta = t - (last.current ?? t);
      last.current = t;
      setRemaining((r) => {
        const next = Math.max(0, r - delta);
        if (next === 0 && !done.current) {
          done.current = true;
          window.setTimeout(() => cb.current?.(), 0);
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);
  const reset = (ms = totalMs) => {
    done.current = false;
    setRemaining(ms);
  };
  return { remaining, reset };
}

/** Measures how long the current question has been visible. */
export function useQuestionTimer(key: unknown) {
  const start = useRef(0);
  useEffect(() => {
    start.current = performance.now();
  }, [key]);
  return () => Math.round(performance.now() - start.current);
}
