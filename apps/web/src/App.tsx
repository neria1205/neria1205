import { useEffect } from 'react';
import { t } from './i18n';
import { useStore, type Tab } from './store';
import { Start } from './screens/Start';
import { Create } from './screens/Create';
import { Dashboard } from './screens/Dashboard';
import { Actions } from './screens/Actions';
import { People } from './screens/People';
import { Party } from './screens/Party';
import { More } from './screens/More';
import { Summary } from './screens/Summary';
import { DecisionModal, NightModal, ReportModal } from './components/Modals';

const TABS: Tab[] = ['dashboard', 'actions', 'people', 'party', 'more'];

export function App() {
  const { screen, tab, setTab, settings, state } = useStore();
  useEffect(() => {
    const r = document.documentElement;
    r.dataset['theme'] = settings.theme;
    r.dataset['size'] = settings.textSize;
    r.dataset['motion'] = settings.motion;
  }, [settings]);
  if (screen === 'start') return <Start />;
  if (screen === 'create') return <Create />;
  if (screen === 'summary' && state) return <Summary />;
  if (!state) return <Start />;
  return (
    <div className="shell">
      <main className="page">
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'actions' && <Actions />}
        {tab === 'people' && <People />}
        {tab === 'party' && <Party />}
        {tab === 'more' && <More />}
      </main>
      <nav className="tabbar" aria-label={t('app.title')}>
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
