import { useMemo, useRef, useState } from 'react';
import type { Domain, MechanismFormat, TermCategory } from '../../types';
import { useApp } from '../../state/context';
import { CATEGORY_LABELS, MECHANISM_TERMS, TERM_BY_ID } from '../../content/mechanisms';
import { availableFormats, buildMechanismItem, buildQuestionTypeItem, domainForTerm, QUESTION_STEMS, type McqItem } from '../../engine/mechanismQuestions';
import { scoreCandidates, targetDifficulty, CONFIDENCE_LABELS } from '../../engine/adaptive';
import { allDomainStats, chooseFormat } from '../../engine/sprint';
import { completeSession, recordAnswer, recordMechanismAnswer } from '../../engine/actions';
import { createRng, hashString } from '../../lib/random';
import { uid } from '../../lib/id';
import { McqView } from '../../ui/McqView';
import { PageHead, StatTile, Notice } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { navigate } from '../../state/router';

type ArenaFormat = 'mixed' | MechanismFormat;

const FORMAT_LABELS: Record<ArenaFormat, string> = {
  mixed: 'מעורב (אדפטיבי)',
  meaning: 'פירוש מילה',
  reverse: 'עברית ← אנגלית',
  completion: 'השלמת משפט',
  context: 'פרשנות בהקשר',
  'question-type': 'זיהוי סוג שאלה',
};

interface Current {
  item: McqItem;
  reason: string;
}

export function ArenaPage() {
  const { data, apply, sound } = useApp();
  const [format, setFormat] = useState<ArenaFormat>('mixed');
  const [cats, setCats] = useState<TermCategory[]>([]);
  const [length, setLength] = useState(10);
  const [running, setRunning] = useState(false);
  const session = useRef({ id: '', startedAt: '', asked: new Set<string>(), lastAnswers: [] as number[], rng: createRng(1) });
  const [current, setCurrent] = useState<Current | null>(null);
  const [serial, setSerial] = useState(0);
  const [count, setCount] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [added, setAdded] = useState<string[]>([]);
  const [xp, setXp] = useState(0);
  const [lastAdded, setLastAdded] = useState(false);
  const [finished, setFinished] = useState(false);

  const now = useMemo(() => new Date(), []);
  const stats = useMemo(() => allDomainStats(data, now), [data, now]);
  const mechInBank = Object.values(data.vocab).filter((v) => v.source === 'mechanism').length;

  const nextItem = (): Current => {
    const s = session.current;
    const rng = s.rng;
    const dstats = allDomainStats(data, new Date());
    const useStems = format === 'question-type' || (format === 'mixed' && cats.length === 0 && rng() < 0.15);
    if (useStems) {
      const cands = QUESTION_STEMS.map((q) => ({ id: q.id, domain: 'logic' as Domain, difficulty: 2 as const }));
      const scored = scoreCandidates(cands, { itemStats: data.itemStats, domainStats: dstats, now: new Date(), jitter: () => rng(), exclude: s.asked });
      const pick = scored.length ? scored[Math.floor(rng() * Math.min(3, scored.length))] : null;
      if (pick) {
        const stem = QUESTION_STEMS.find((q) => q.id === pick.item.id)!;
        return { item: buildQuestionTypeItem(stem, rng, s.lastAnswers.slice(-1)), reason: pick.reasons[0] ?? 'תרגול זיהוי סוגי שאלות' };
      }
    }
    let pool = MECHANISM_TERMS.filter((t) => cats.length === 0 || cats.includes(t.category));
    if (format !== 'mixed' && format !== 'question-type') {
      const f = pool.filter((t) => availableFormats(t).includes(format));
      if (f.length) pool = f;
    }
    const cands = pool.map((t) => ({ id: t.id, domain: domainForTerm(t), difficulty: t.difficulty }));
    let scored = scoreCandidates(cands, { itemStats: data.itemStats, domainStats: dstats, now: new Date(), jitter: () => rng(), exclude: s.asked });
    if (!scored.length) {
      s.asked.clear();
      scored = scoreCandidates(cands, { itemStats: data.itemStats, domainStats: dstats, now: new Date(), jitter: () => rng() });
    }
    const pick = scored[Math.floor(rng() * Math.min(3, scored.length))];
    const t = TERM_BY_ID[pick.item.id];
    const f: MechanismFormat = format === 'mixed' || format === 'question-type' ? chooseFormat(t.id, dstats.logic, rng) : availableFormats(t).includes(format) ? format : 'meaning';
    return { item: buildMechanismItem(t, f, rng, s.lastAnswers.slice(-1)), reason: pick.reasons[0] ?? 'תרגול שוטף' };
  };

  const start = () => {
    const id = uid('ar');
    session.current = { id, startedAt: new Date().toISOString(), asked: new Set(), lastAnswers: [], rng: createRng(hashString(id)) };
    setCount(0);
    setCorrect(0);
    setStreak(0);
    setBestStreak(0);
    setAdded([]);
    setXp(0);
    setFinished(false);
    setSerial((n) => n + 1);
    setRunning(true);
    const c = nextItem();
    session.current.asked.add(c.item.itemId);
    session.current.lastAnswers.push(c.item.answer);
    setCurrent(c);
  };

  const onAnswer = (r: { correct: boolean; responseMs: number; hintUsed: boolean }) => {
    if (!current) return;
    const item = current.item;
    sound(r.correct ? 'correct' : 'wrong');
    const base = { domain: item.domain, itemId: item.itemId, correct: r.correct, responseMs: r.responseMs, hintUsed: r.hintUsed, difficulty: item.difficulty, sessionId: session.current.id, skill: item.skill };
    let addedNow = false;
    const out = apply((d, now) => {
      if (item.term) {
        const res = recordMechanismAnswer(d, { ...base, term: item.term }, now);
        addedNow = res.addedToBank;
        return res;
      }
      return recordAnswer(d, base, now);
    });
    setXp((x) => x + out.xp);
    setCount((c) => c + 1);
    setLastAdded(!r.correct && !!item.term);
    if (addedNow && item.term) setAdded((a) => [...a, item.term!.term]);
    if (r.correct) {
      setCorrect((c) => c + 1);
      setStreak((s) => {
        const n = s + 1;
        setBestStreak((b) => Math.max(b, n));
        return n;
      });
    } else setStreak(0);
  };

  const onContinue = () => {
    if (count >= length) {
      const out = apply((d, now) =>
        completeSession(d, { id: session.current.id, kind: 'arena', startedAt: session.current.startedAt, durationMs: now.getTime() - Date.parse(session.current.startedAt), correct, total: count, meta: { format } }, now, { arenaBestStreak: bestStreak }),
      );
      setXp((x) => x + out.xp);
      sound('complete');
      setFinished(true);
      setRunning(false);
      return;
    }
    const c = nextItem();
    session.current.asked.add(c.item.itemId);
    session.current.lastAnswers.push(c.item.answer);
    setLastAdded(false);
    setSerial((n) => n + 1);
    setCurrent(c);
  };

  if (finished) {
    const pct = count ? Math.round((correct / count) * 100) : 0;
    return (
      <div className="stack fade-in" style={{ maxWidth: 620, margin: '0 auto' }}>
        <div className="card gold stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="page-kicker">ARENA REPORT</span>
          <div className="hero-number">{pct}%</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="badge">
              נכונות: <span className="num">{correct}/{count}</span>
            </span>
            <span className="badge">
              רצף שיא בסשן: <span className="num">{bestStreak}</span>
            </span>
            <span className="badge gold">+{xp} XP</span>
          </div>
        </div>
        {added.length > 0 && (
          <div className="card">
            <div className="card-title">נוספו לבנק החזרה</div>
            <div className="chips">
              {added.map((a) => (
                <span key={a} className="badge en">
                  {a}
                </span>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>
              ביטויים שטעיתם בהם נכנסים לחזרה מרווחת ויופיעו שוב בספרינט ובבנק המילים.
            </p>
          </div>
        )}
        <div className="row">
          <button className="btn primary" onClick={start}>
            סבב נוסף
          </button>
          <button className="btn" onClick={() => setFinished(false)}>
            שינוי הגדרות
          </button>
          {added.length > 0 && (
            <button className="btn ghost" onClick={() => navigate('/vocab')}>
              לבנק המילים
            </button>
          )}
        </div>
      </div>
    );
  }

  if (running && current) {
    const target = targetDifficulty(stats[current.item.domain]);
    return (
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div className="row between" style={{ marginBottom: 10 }}>
          <button className="btn ghost sm" onClick={() => setRunning(false)}>
            <Icon name="x" /> יציאה
          </button>
          <div className="row" style={{ gap: 6 }}>
            <span className="badge">
              <span className="num">{count + (count < length ? 1 : 0)}/{length}</span>
            </span>
            <span className="badge gold">
              <Icon name="flame" size={12} /> <span className="num">{streak}</span>
            </span>
            <span className="badge">
              קושי <span className="num">{current.item.difficulty}</span>
            </span>
          </div>
        </div>
        <div className="steps" style={{ marginBottom: 14 }}>
          {Array.from({ length }, (_, i) => (
            <span key={i} className={i < count ? 'done' : i === count ? 'now' : ''} />
          ))}
        </div>
        <div className="card">
          <div className="tiny faint" style={{ marginBottom: 10 }}>
            {CATEGORY_LABELS[current.item.term?.category ?? 'question-word']?.he ?? ''} · למה נבחר: {current.reason} · רמת יעד בתחום: {target}
          </div>
          <McqView
            key={`${current.item.itemId}-${serial}`}
            q={{ key: `${current.item.itemId}-${serial}`, instruction: current.item.instruction, stem: current.item.stem, stemDir: current.item.stemDir, options: current.item.options, optionsDir: current.item.optionsDir, answer: current.item.answer, explanation: current.item.explanation }}
            onAnswer={onAnswer}
            onContinue={onContinue}
            continueLabel={count >= length ? 'סיכום' : 'שאלה הבאה'}
            extraFeedback={lastAdded ? 'הביטוי נוסף לבנק החזרה שלכם.' : undefined}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHead kicker="MECHANISM ARENA" title="זירת המנגנונים" desc={`${MECHANISM_TERMS.length} מילות קישור, מילות שאלה ואוצר מילים אקדמי — עם קושי מסתגל והסבר לכל תשובה.`} />
      <div className="grid-4" style={{ marginBottom: 14 }}>
        <StatTile label="רצף שיא בזירה" value={data.records.bestArenaStreak} />
        <StatTile label="לוגיקת שאלות" value={stats.logic.attempts < 5 ? '—' : `${Math.round((stats.logic.accuracy ?? 0) * 100)}%`} sub={CONFIDENCE_LABELS[stats.logic.confidence]} />
        <StatTile label="אוצר מילים" value={stats.vocabulary.attempts < 5 ? '—' : `${Math.round((stats.vocabulary.accuracy ?? 0) * 100)}%`} sub={CONFIDENCE_LABELS[stats.vocabulary.confidence]} />
        <StatTile label="ביטויים בבנק החזרה" value={mechInBank} />
      </div>
      <div className="card stack">
        <div>
          <div className="label" style={{ marginBottom: 8 }}>סוג תרגול</div>
          <div className="chips">
            {(Object.keys(FORMAT_LABELS) as ArenaFormat[]).map((f) => (
              <button key={f} className="chip" aria-pressed={format === f} onClick={() => setFormat(f)}>
                {FORMAT_LABELS[f]}
              </button>
            ))}
          </div>
        </div>
        {format !== 'question-type' && (
          <div>
            <div className="label" style={{ marginBottom: 8 }}>קטגוריות (ללא בחירה = הכול)</div>
            <div className="chips">
              {(Object.keys(CATEGORY_LABELS) as TermCategory[]).map((c) => (
                <button key={c} className="chip" aria-pressed={cats.includes(c)} onClick={() => setCats((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}>
                  {CATEGORY_LABELS[c].he}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="label" style={{ marginBottom: 8 }}>אורך סבב</div>
          <div className="segmented">
            {[10, 20, 30].map((n) => (
              <button key={n} aria-pressed={length === n} onClick={() => setLength(n)}>
                {n} שאלות
              </button>
            ))}
          </div>
        </div>
        <Notice>הבחירה אדפטיבית: פריטים שטעיתם בהם ופריטים חדשים מקבלים עדיפות, ורמת הקושי מותאמת לדיוק שלכם. תשובה שגויה מוסיפה את הביטוי לבנק החזרה.</Notice>
        <button className="btn primary lg" onClick={start}>
          <Icon name="target" /> כניסה לזירה
        </button>
      </div>
    </div>
  );
}
