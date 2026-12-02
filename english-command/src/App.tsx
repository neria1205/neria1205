import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useRoute, navigate } from './state/router';
import { useApp } from './state/context';
import { Icon } from './ui/Icon';
import { Modal, Notice } from './ui/primitives';
import { addActiveTime } from './engine/actions';
import { Dashboard } from './features/dashboard/Dashboard';
const BasicsPage = lazy(() => import('./features/basics/BasicsPage').then((m) => ({ default: m.BasicsPage })));
const BasicsLessonPage = lazy(() => import('./features/basics/BasicsLesson').then((m) => ({ default: m.BasicsLessonPage })));
const SprintPage = lazy(() => import('./features/sprint/SprintPage').then((m) => ({ default: m.SprintPage })));
const ArenaPage = lazy(() => import('./features/arena/ArenaPage').then((m) => ({ default: m.ArenaPage })));
const UnseenLab = lazy(() => import('./features/unseen/UnseenLab').then((m) => ({ default: m.UnseenLab })));
const UnseenSession = lazy(() => import('./features/unseen/UnseenSession').then((m) => ({ default: m.UnseenSession })));
const CobePage = lazy(() => import('./features/cobe/CobePage').then((m) => ({ default: m.CobePage })));
const VocabPage = lazy(() => import('./features/vocab/VocabPage').then((m) => ({ default: m.VocabPage })));
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
const AchievementsPage = lazy(() => import('./features/stats/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const NAV = [
  { path: '/', label: 'דשבורד', en: 'Dashboard', icon: 'home' },
  { path: '/basics', label: 'מסלול מאפס', en: 'From Zero', icon: 'star' },
  { path: '/sprint', label: 'ספרינט יומי', en: 'Daily Sprint', icon: 'bolt' },
  { path: '/arena', label: 'זירת מנגנונים', en: 'Mechanism Arena', icon: 'target' },
  { path: '/unseen', label: 'מעבדת אנסין', en: 'Unseen Lab', icon: 'book' },
  { path: '/cobe', label: 'מאמן COBE', en: 'COBE Trainer', icon: 'mic' },
  { path: '/vocab', label: 'בנק מילים', en: 'Vocabulary Bank', icon: 'layers' },
  { path: '/stats', label: 'סטטיסטיקה', en: 'Statistics', icon: 'chart' },
  { path: '/settings', label: 'הגדרות', en: 'Settings', icon: 'gear' },
];
const BOTTOM_EXAM = ['/', '/sprint', '/arena', '/unseen'];
const BOTTOM_BEGINNER = ['/', '/basics', '/sprint', '/arena'];

function isActive(current: string, path: string) {
  if (path === '/') return current === '/';
  return current === path || current.startsWith(path + '/');
}

function useActiveTimeTracker() {
  const { apply } = useApp();
  const lastInput = useRef(0);
  useEffect(() => {
    lastInput.current = Date.now();
    const mark = () => (lastInput.current = Date.now());
    window.addEventListener('pointerdown', mark);
    window.addEventListener('keydown', mark);
    const TICK = 20_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastInput.current < 60_000) {
        apply((d, now) => addActiveTime(d, TICK, now));
      }
    }, TICK);
    return () => {
      window.removeEventListener('pointerdown', mark);
      window.removeEventListener('keydown', mark);
      window.clearInterval(id);
    };
  }, [apply]);
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  return online;
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-name">
        ENGLISH <b>COMMAND</b>
      </div>
      <div className="brand-sub">3 UNIT MATRICULATION TRAINING SYSTEM</div>
    </div>
  );
}

export function App() {
  const route = useRoute();
  const { data, loadMessages, dismissLoadMessages, readOnly } = useApp();
  const lvl = data.profile.level;
  const BOTTOM = lvl === 'beginner' || lvl === 'basic' ? BOTTOM_BEGINNER : BOTTOM_EXAM;
  const [moreOpen, setMoreOpen] = useState(false);
  const online = useOnline();
  useActiveTimeTracker();

  let page;
  const [s0, s1] = route.segments;
  switch (s0) {
    case undefined:
      page = <Dashboard />;
      break;
    case 'basics':
      page = s1 ? <BasicsLessonPage key={s1} id={decodeURIComponent(s1)} /> : <BasicsPage />;
      break;
    case 'sprint':
      page = <SprintPage />;
      break;
    case 'arena':
      page = <ArenaPage />;
      break;
    case 'unseen':
      page = s1 ? <UnseenSession key={route.path + route.query.toString()} passageId={decodeURIComponent(s1)} query={route.query} /> : <UnseenLab />;
      break;
    case 'cobe':
      page = <CobePage tab={route.query.get('tab') ?? undefined} />;
      break;
    case 'vocab':
      page = <VocabPage />;
      break;
    case 'stats':
      page = <StatsPage />;
      break;
    case 'achievements':
      page = <AchievementsPage />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    default:
      page = (
        <div className="empty">
          <p>העמוד לא נמצא.</p>
          <button className="btn" onClick={() => navigate('/')}>
            חזרה לדשבורד
          </button>
        </div>
      );
  }

  const moreActive = !BOTTOM.some((p) => isActive(route.path, p));

  return (
    <div className="shell">
      <nav className="rail" aria-label="ניווט ראשי">
        <Brand />
        {NAV.map((n) => (
          <a key={n.path} href={`#${n.path}`} className="nav-btn" aria-current={isActive(route.path, n.path) ? 'page' : undefined}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </a>
        ))}
        <div style={{ marginTop: 'auto' }} className="tiny faint">
          <span className="en" style={{ letterSpacing: '0.2em' }}>TRAIN. ANALYZE. MASTER.</span>
        </div>
      </nav>

      <main className="main" id="main">
        {!online && (
          <div style={{ marginBottom: 12 }}>
            <Notice icon="wifiOff">אין חיבור לאינטרנט. כל תכני האימון זמינים במצב לא מקוון.</Notice>
          </div>
        )}
        {readOnly && (
          <div style={{ marginBottom: 12 }}>
            <Notice kind="danger" icon="alert">
              מצב קריאה בלבד: ההתקדמות לא נשמרת. {loadMessages[0] ?? ''}
            </Notice>
          </div>
        )}
        <Suspense fallback={<div className="card empty" aria-busy="true">טוען…</div>}>{page}</Suspense>
      </main>

      <nav className="bottom-nav" aria-label="ניווט תחתון">
        {NAV.filter((n) => BOTTOM.includes(n.path)).map((n) => (
          <a key={n.path} href={`#${n.path}`} className="nav-btn" aria-current={isActive(route.path, n.path) ? 'page' : undefined}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </a>
        ))}
        <button className="nav-btn" onClick={() => setMoreOpen(true)} aria-current={moreActive ? 'page' : undefined} aria-haspopup="dialog">
          <Icon name="more" />
          <span>עוד</span>
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="עוד">
        <div className="list">
          {NAV.filter((n) => !BOTTOM.includes(n.path)).concat([{ path: '/achievements', label: 'הישגים', en: 'Achievements', icon: 'trophy' }]).map((n) => (
            <a key={n.path} href={`#${n.path}`} className="list-item clickable" style={{ color: 'inherit', textDecoration: 'none' }} onClick={() => setMoreOpen(false)}>
              <span className="ach-icon">
                <Icon name={n.icon} />
              </span>
              <span className="grow">
                <div>{n.label}</div>
                <div className="tiny faint en">{n.en}</div>
              </span>
            </a>
          ))}
        </div>
      </Modal>

      <Modal open={!readOnly && loadMessages.length > 0} onClose={dismissLoadMessages} title="הודעה על הנתונים השמורים">
        <div className="stack">
          {loadMessages.map((m, i) => (
            <p key={i} className="small">
              {m}
            </p>
          ))}
          <button className="btn primary" onClick={dismissLoadMessages}>
            הבנתי
          </button>
        </div>
      </Modal>
    </div>
  );
}
