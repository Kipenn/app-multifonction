import { useEffect, useState } from 'react';
import { CalendarCheck, Dumbbell, History, ListChecks, TrendingUp, type LucideIcon } from 'lucide-react';
import TodayScreen from './screens/TodayScreen';
import StatsScreen from './screens/StatsScreen';
import HabitsScreen from './screens/HabitsScreen';
import WorkoutTab from './screens/workout/WorkoutTab';
import WorkoutHistory from './screens/workout/WorkoutHistory';
import ExerciseProgress from './screens/workout/ExerciseProgress';
import { useWorkout } from './lib/workout/store';
import { useRestAlarm } from './lib/workout/useRestAlarm';
import { useQuickActions } from './lib/quick';

type Module = 'habits' | 'muscu';
type HabitTab = 'today' | 'stats' | 'habits';
type MuscuTab = 'session' | 'progress' | 'history';

const HABIT_TABS: { id: HabitTab; label: string; Icon: LucideIcon }[] = [
  { id: 'today', label: 'Aujourd’hui', Icon: CalendarCheck },
  { id: 'stats', label: 'Progression', Icon: TrendingUp },
  { id: 'habits', label: 'Habitudes', Icon: ListChecks },
];

const MUSCU_TABS: { id: MuscuTab; label: string; Icon: LucideIcon }[] = [
  { id: 'session', label: 'Séance', Icon: Dumbbell },
  { id: 'progress', label: 'Progrès', Icon: TrendingUp },
  { id: 'history', label: 'Historique', Icon: History },
];

const MODULE_KEY = 'multi-module';

export default function App() {
  const [module, setModule] = useState<Module>(() => (localStorage.getItem(MODULE_KEY) === 'muscu' ? 'muscu' : 'habits'));
  const [habitTab, setHabitTab] = useState<HabitTab>('today');
  const [muscuTab, setMuscuTab] = useState<MuscuTab>('session');
  const inSession = useWorkout((s) => s.active !== null);
  useRestAlarm();
  const [toast, closeToast] = useQuickActions();

  useEffect(() => localStorage.setItem(MODULE_KEY, module), [module]);

  // Clic sur une notification : rappel ou bilan -> Aujourd'hui, fin de repos -> Muscu
  useEffect(() => {
    const go = (view: unknown) => {
      if (view === 'muscu') { setModule('muscu'); setMuscuTab('session'); }
      else if (view === 'today') { setModule('habits'); setHabitTab('today'); }
    };
    const params = new URLSearchParams(location.search);
    if (params.has('open')) {
      go(params.get('open'));
      history.replaceState(null, '', location.pathname);
    }
    const onMessage = (e: MessageEvent) => e.data?.type === 'open' && go(e.data.view);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="app">
      <main className="content">
        <div className="segmented module-switch" role="tablist" aria-label="Module">
          <button role="tab" aria-selected={module === 'habits'} className={module === 'habits' ? 'sel' : ''} onClick={() => setModule('habits')}>Habitudes</button>
          <button role="tab" aria-selected={module === 'muscu'} className={module === 'muscu' ? 'sel' : ''} onClick={() => setModule('muscu')}>
            Muscu{inSession && module !== 'muscu' && <span className="live-dot" aria-label="séance en cours" />}
          </button>
        </div>

        {module === 'habits' && (
          <>
            {habitTab === 'today' && <TodayScreen onGoHabits={() => setHabitTab('habits')} />}
            {habitTab === 'stats' && <StatsScreen />}
            {habitTab === 'habits' && <HabitsScreen />}
          </>
        )}
        {module === 'muscu' && (
          <>
            {muscuTab === 'session' && <WorkoutTab />}
            {muscuTab === 'progress' && <ExerciseProgress />}
            {muscuTab === 'history' && <WorkoutHistory />}
          </>
        )}
      </main>
      <nav className="tabbar">
        {module === 'habits'
          ? HABIT_TABS.map(({ id, label, Icon }) => (
              <button key={id} className={`tab ${habitTab === id ? 'active' : ''}`} onClick={() => setHabitTab(id)}>
                <Icon size={18} strokeWidth={1.5} aria-hidden />
                <span>{label}</span>
              </button>
            ))
          : MUSCU_TABS.map(({ id, label, Icon }) => (
              <button key={id} className={`tab ${muscuTab === id ? 'active' : ''}`} onClick={() => setMuscuTab(id)}>
                <Icon size={18} strokeWidth={1.5} aria-hidden />
                <span>{label}</span>
              </button>
            ))}
      </nav>
      {toast && <div className="toast" role="status" onClick={closeToast}>{toast}</div>}
    </div>
  );
}
