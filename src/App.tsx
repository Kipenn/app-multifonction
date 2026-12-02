import { useState } from 'react';
import TodayScreen from './screens/TodayScreen';
import StatsScreen from './screens/StatsScreen';
import HabitsScreen from './screens/HabitsScreen';

type Tab = 'today' | 'stats' | 'habits';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: "Aujourd'hui", icon: '✓' },
  { id: 'stats', label: 'Progression', icon: '📈' },
  { id: 'habits', label: 'Habitudes', icon: '⚙' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  return (
    <div className="app">
      <main className="content">
        {tab === 'today' && <TodayScreen onGoHabits={() => setTab('habits')} />}
        {tab === 'stats' && <StatsScreen />}
        {tab === 'habits' && <HabitsScreen />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
