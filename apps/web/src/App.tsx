import { useEffect } from 'react';
import { t } from './i18n';
import { useStore, type Tab } from './store';
import { Start } from './screens/Start';
import { Create } from './screens/Create';
import { Dashboard } from './screens/Dashboard';
import { Actions } from './screens/Actions';
import { People } from './screens/People';
import { Parliament } from './screens/Parliament';
import { Coalition } from './screens/Coalition';
import { partiesFromScenario } from '@ipg/engine';
import { gameBook, scenarioBook } from './books';
import { dateText, playerParty } from './selectors';
import { useMemo } from 'react';
import { More } from './screens/More';
import { Summary } from './screens/Summary';
import { DecisionModal, NightModal, ReportModal } from './components/Modals';

const TABS: Tab[] = ['dashboard', 'actions', 'people', 'knesset', 'more'];

export function App() {
  const { screen, tab, setTab, settings, state } = useStore();
  useEffect(() => {
    const r = document.documentElement;
    r.dataset['theme'] = settings.theme;
    r.dataset['size'] = settings.textSize;
    r.dataset['motion'] = settings.motion;
  }, [settings]);
  const scBook = useMemo(() => scenarioBook(), []);
  const gBook = useMemo(() => (state ? gameBook(state) : undefined), [state]);
  if (screen === 'explore')
    return (
      <main className="page">
        <Parliament
          book={scBook}
          hasMine={false}
          onBack={() => useStore.getState().go(state ? 'game' : 'start')}
          onCoalition={() => useStore.getState().openCoalition(partiesFromScenario())}
        />
      </main>
    );
  if (screen === 'coalition')
    return (
      <main className="page">
        <Coalition
          parties={useStore.getState().coalitionParties ?? partiesFromScenario()}
          title={t('explorer.israel2026')}
          onBack={() => useStore.getState().go(state?.done ? 'summary' : 'explore')}
        />
      </main>
    );
  if (screen === 'start') return <Start />;
  if (screen === 'create') return <Create />;
  if (screen === 'summary' && state) return <Summary />;
  if (!state) return <Start />;
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <strong>{t('cc.brand')}</strong>
          <span className="muted small">{t('cc.state')}</span>
        </div>
        <div className="topinfo">
          <span>{dateText(state.clock.dateISO)}</span>
          <span className={`status ${state.done ? 'done' : ''}`}>
            {state.done ? t('cc.statusDone') : t('cc.status')}
          </span>
        </div>
        <div className="topact">
          <button
            className="iconbtn"
            aria-label={t('cc.alerts')}
            onClick={() => setTab('dashboard')}
          >
            {t('cc.alerts')}
            {Object.keys(state.pendingDecisions).length > 0 && (
              <b className="badge">{Object.keys(state.pendingDecisions).length}</b>
            )}
          </button>
          <button
            className="iconbtn"
            aria-label={t('cc.settings')}
            onClick={() => {
              setTab('more');
              useStore.getState().setMore('settings');
            }}
          >
            {t('cc.settings')}
          </button>
        </div>
      </header>
      <main className="page main">
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'actions' && <Actions />}
        {tab === 'people' && <People />}
        {tab === 'knesset' && gBook && <Parliament book={gBook} hasMine={!!playerParty(state)} />}
        {tab === 'more' && <More />}
      </main>
      <nav className="tabbar sidebar" aria-label={t('cc.menu')}>
        {TABS.map((k) => (
          <button
            key={k}
            className={tab === k ? 'on' : ''}
            aria-current={tab === k ? 'page' : undefined}
            onClick={() => setTab(k)}
          >
            {t(`nav.${k}`)}
          </button>
        ))}
      </nav>
      <ReportModal />
      <DecisionModal />
      <NightModal />
    </div>
  );
}
