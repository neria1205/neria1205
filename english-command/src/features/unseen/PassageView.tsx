import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { Passage } from '../../types';
import { lookupWord, normalizeWord, tokenize, type LookupResult } from '../../content/dictionary';
import { useApp } from '../../state/context';
import { addVocabWord } from '../../engine/actions';
import { findByTerm } from '../../engine/srs';
import { splitSentences } from '../../engine/textExercise';
import { Icon } from '../../ui/Icon';

interface PopupState {
  raw: string;
  sentence: string;
  x: number;
  y: number;
  result: LookupResult | null;
  saved: 'added' | 'exists' | null;
}

interface Props {
  passage: Passage;
  /** Enables click-to-translate. Disabled in exam mode. */
  lookup: boolean;
  /** Paragraph indexes to show (default all). */
  visible?: number[];
  highlight?: number | null;
  showTitle?: boolean;
}

function WordsBox({ text, paraIndex, onPick, enabled, savedSet }: { text: string; paraIndex: number; onPick: (raw: string, el: HTMLElement) => void; enabled: boolean; savedSet: Set<string> }) {
  const tokens = useMemo(() => tokenize(text), [text]);
  const wordIdx = useMemo(() => tokens.map((t, i) => (t.word ? i : -1)).filter((i) => i >= 0), [tokens]);
  const [active, setActive] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  if (!enabled) return <>{text}</>;

  const elFor = (i: number) => boxRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`) ?? null;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!wordIdx.length) return;
    const pos = active === null ? -1 : wordIdx.indexOf(active);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(wordIdx[Math.min(wordIdx.length - 1, pos + 1)]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(wordIdx[Math.max(0, pos - 1)]);
    } else if ((e.key === 'Enter' || e.key === ' ') && active !== null) {
      e.preventDefault();
      const el = elFor(active);
      if (el) onPick(tokens[active].t, el);
    }
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!el) return;
    const i = Number(el.dataset.i);
    setActive(i);
    onPick(tokens[i].t, el);
  };

  return (
    <div
      ref={boxRef}
      className="words-box"
      tabIndex={0}
      role="group"
      aria-label={`פסקה ${paraIndex + 1}: לחצו על מילה לתרגום, או השתמשו בחיצים ו-Enter`}
      onKeyDown={onKey}
      onClick={onClick}
      onContextMenu={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
        if (el) {
          e.preventDefault();
          onClick(e);
        }
      }}
    >
      {tokens.map((t, i) =>
        t.word ? (
          <span key={i} data-i={i} className={`word ${active === i ? 'active' : ''} ${savedSet.has(normalizeWord(t.t)) ? 'saved' : ''}`}>
            {t.t}
          </span>
        ) : (
          <span key={i}>{t.t}</span>
        ),
      )}
    </div>
  );
}

export function PassageView({ passage, lookup, visible, highlight = null, showTitle = true }: Props) {
  const { data, apply } = useApp();
  const [popup, setPopup] = useState<PopupState | null>(null);
  const [manual, setManual] = useState('');
  const popupRef = useRef<HTMLDivElement>(null);
  const savedSet = useMemo(() => new Set(Object.values(data.vocab).map((v) => v.term.toLowerCase())), [data.vocab]);

  useEffect(() => {
    if (!popup) return;
    const onDown = (e: Event) => {
      const t = e.target as HTMLElement;
      if (popupRef.current?.contains(t) || t.closest('[data-i]')) return;
      setPopup(null);
    };
    const onEsc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setPopup(null);
    const onScroll = () => setPopup(null);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onEsc);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('scroll', onScroll);
    };
  }, [popup]);

  const pick = (paraIndex: number) => (raw: string, el: HTMLElement) => {
    const result = lookupWord(raw, passage.glossary);
    const para = passage.paragraphs[paraIndex].text;
    const sentence = splitSentences(para).find((s) => new RegExp(`\\b${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(s)) ?? '';
    const rect = el.getBoundingClientRect();
    const width = Math.min(300, window.innerWidth - 32);
    const x = Math.max(16, Math.min(window.innerWidth - width - 16, rect.left + rect.width / 2 - width / 2));
    const below = rect.bottom + 8;
    const y = below + 170 > window.innerHeight ? Math.max(8, rect.top - 178) : below;
    let saved: PopupState['saved'] = null;
    if (result) {
      const exists = !!findByTerm(data.vocab, result.headword);
      if (!exists) {
        apply((d, now) => addVocabWord(d, { term: result.headword, hebrew: result.hebrew, example: sentence, source: 'unseen', sourceRef: passage.id }, now));
      }
      saved = exists ? 'exists' : 'added';
    }
    setManual('');
    setPopup({ raw, sentence, x, y, result, saved });
  };

  const saveManual = () => {
    if (!popup || !manual.trim()) return;
    const term = normalizeWord(popup.raw);
    apply((d, now) => addVocabWord(d, { term, hebrew: manual.trim(), example: popup.sentence, source: 'unseen', sourceRef: passage.id }, now));
    setPopup({ ...popup, result: { word: term, headword: term, hebrew: manual.trim(), source: 'general' }, saved: 'added' });
  };

  const show = visible ?? passage.paragraphs.map((_, i) => i);

  return (
    <article className="passage" aria-label="קטע קריאה">
      {showTitle && (
        <h2 className="passage-title en-block" dir="ltr" lang="en">
          {passage.title}
        </h2>
      )}
      <div dir="ltr" lang="en" className="en-block">
        {passage.paragraphs.map((p, i) =>
          show.includes(i) ? (
            <div key={p.id} id={`para-${i}`} className={`para ${highlight === i ? 'hl' : ''}`}>
              <span className="pnum">{i + 1}</span>
              <WordsBox text={p.text} paraIndex={i} onPick={pick(i)} enabled={lookup} savedSet={savedSet} />
            </div>
          ) : null,
        )}
      </div>
      {lookup && <p className="tiny faint" style={{ marginTop: 12 }}>לחצו על מילה (או לחיצה ארוכה / קליק ימני) לתרגום מהמילון המקומי. המילה נשמרת אוטומטית בבנק המילים.</p>}

      {popup && (
        <div ref={popupRef} className="popup" style={{ left: popup.x, top: popup.y }} role="dialog" aria-label={`תרגום: ${popup.raw}`}>
          <div className="row between">
            <span className="popup-word en">{popup.raw}</span>
            <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => setPopup(null)} aria-label="סגירה">
              <Icon name="x" size={16} />
            </button>
          </div>
          {popup.result ? (
            <>
              {popup.result.headword !== normalizeWord(popup.raw) && (
                <div className="tiny faint">
                  צורת בסיס: <span className="en">{popup.result.headword}</span>
                </div>
              )}
              <div className="popup-he">{popup.result.hebrew}</div>
              <div className="tiny gold-text" style={{ marginTop: 6 }}>
                {popup.saved === 'added' ? 'נשמרה בבנק המילים' : 'כבר קיימת בבנק המילים'}
              </div>
            </>
          ) : (
            <div className="stack" style={{ gap: 8, marginTop: 4 }}>
              <div className="small muted">אין ערך למילה הזו במילון המקומי. אפשר להוסיף תרגום משלכם:</div>
              <input className="input" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="תרגום לעברית" aria-label="תרגום ידני" onKeyDown={(e) => e.key === 'Enter' && saveManual()} />
              <button className="btn sm primary" onClick={saveManual} disabled={!manual.trim()}>
                שמירה בבנק המילים
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
