import { useState } from 'react';
import { CalendarCheck, ListChecks, TrendingUp, type LucideIcon } from 'lucide-react';
import TodayScreen from './screens/TodayScreen';
import StatsScreen from './screens/StatsScreen';
import HabitsScreen from './screens/HabitsScreen';

type Tab = 'today' | 'stats' | 'habits';

const TABS: { id: Tab; label: string; Icon: LucideIcon }[] = [
  { id: 'today', label: 'Aujourd’hui', Icon: CalendarCheck },
  { id: 'stats', label: 'Progression', Icon: TrendingUp },
  { id: 'habits', label: 'Habitudes', Icon: ListChecks },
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
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
            <Icon size={18} strokeWidth={1.5} aria-hidden />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
