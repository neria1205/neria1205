import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { AUTO_SLOTS, MANUAL_SLOTS, slotInfo } from '../persist';

export function Start() {
  const go = useStore((s) => s.go);
  const loadSlot = useStore((s) => s.loadSlot);
  const importFromText = useStore((s) => s.importFromText);
  const err = useStore((s) => s.errorText);
  const [info, setInfo] = useState<Record<string, { savedAt: string; week: number } | undefined>>(
    {},
  );
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void (async () => {
      const o: typeof info = {};
      for (const k of [...AUTO_SLOTS, ...MANUAL_SLOTS]) o[k] = await slotInfo(k);
      setInfo(o);
    })();
  }, []);
  const used = [...AUTO_SLOTS, ...MANUAL_SLOTS].filter((k) => info[k]);
  return (
    <main className="page narrow">
      <h1>{t('app.title')}</h1>
      <p className="muted">{t('app.tagline')}</p>
      <button className="btn primary big" onClick={() => go('create')}>
        {t('start.newGame')}
      </button>
      <button className="btn big" onClick={() => go('explore')}>
        {t('explorer.open')}: {t('explorer.israel2026')}
      </button>
      <h2>{t('start.load')}</h2>
      {used.length === 0 && <p className="muted">{t('start.noSaves')}</p>}
      <ul className="list">
        {used.map((k) => (
          <li key={k} className="row">
            <span>
              {k.startsWith('auto') ? t('start.autoSlot') : t('start.manualSlot')} {k.slice(-1)} ·{' '}
              {t('ui.slotLine', {
                w: info[k]!.week,
                d: new Date(info[k]!.savedAt).toLocaleDateString('he-IL'),
              })}
            </span>
            <button className="btn" onClick={() => void loadSlot(k)}>
              {t('ui.load')}
            </button>
          </li>
        ))}
      </ul>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void f.text().then(importFromText);
        }}
      />
      <button className="btn" onClick={() => file.current?.click()}>
        {t('start.import')}
      </button>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </main>
  );
}
