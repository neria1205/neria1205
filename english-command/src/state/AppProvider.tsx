import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData } from '../types';
import type { Outcome } from '../engine/actions';
import { StorageService, browserStore } from '../storage/storage';
import { playSound, type SoundKind } from '../lib/sound';
import { AppContext, type Toast, type ToastKind, type Updater } from './context';

function isOutcome(v: AppData | Outcome): v is Outcome {
  return 'data' in v && 'xp' in v && 'unlocked' in v;
}

const storage = new StorageService(browserStore());
const initial = storage.load();

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(initial.data);
  const [readOnly] = useState(initial.readOnly);
  const [loadMessages, setLoadMessages] = useState<string[]>(initial.messages);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const ref = useRef(data);
  const toastId = useRef(0);

  const toast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 2800);
  }, []);

  const persist = useCallback(
    (next: AppData) => {
      ref.current = next;
      setData(next);
      if (readOnly) return;
      const err = storage.save(next);
      if (err) toast(err, 'error');
    },
    [readOnly, toast],
  );

  const apply = useCallback(
    (fn: Updater): Outcome => {
      const res = fn(ref.current, new Date());
      const outcome: Outcome = isOutcome(res) ? res : { data: res, xp: 0, unlocked: [] };
      if (outcome.data !== ref.current) persist(outcome.data);
      if (outcome.xp > 0) toast(`+${outcome.xp} XP`, 'xp');
      for (const a of outcome.unlocked) toast(`הישג חדש: ${a.title}`, 'success');
      return outcome;
    },
    [persist, toast],
  );

  const replaceData = useCallback((next: AppData) => persist(next), [persist]);

  const sound = useCallback((kind: SoundKind) => {
    if (ref.current.settings.sound) playSound(kind);
  }, []);

  // Apply display preferences to the document root.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.font = data.settings.fontScale;
    root.dataset.motion = data.settings.motion;
  }, [data.settings.fontScale, data.settings.motion]);

  // Save on tab hide as an extra safety net.
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === 'hidden' && !readOnly) storage.save(ref.current);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [readOnly]);

  const value = useMemo(
    () => ({ data, readOnly, apply, replaceData, toast, sound, storage, loadMessages, dismissLoadMessages: () => setLoadMessages([]) }),
    [data, readOnly, apply, replaceData, toast, sound, loadMessages],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}
