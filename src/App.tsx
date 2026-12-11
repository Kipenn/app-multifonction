import { useEffect, useState } from 'react';
import { CalendarCheck, CalendarDays, Dumbbell, History, ListChecks, ListTodo, TrendingUp, type LucideIcon } from 'lucide-react';
import TodayScreen from './screens/TodayScreen';
import StatsScreen from './screens/StatsScreen';
import HabitsScreen from './screens/HabitsScreen';
import WorkoutTab from './screens/workout/WorkoutTab';
import WorkoutHistory from './screens/workout/WorkoutHistory';
import ExerciseProgress from './screens/workout/ExerciseProgress';
import { useWorkout } from './lib/workout/store';
import { useRestAlarm } from './lib/workout/useRestAlarm';
import { useQuickActions } from './lib/quick';
import TasksScreen, { type TasksView } from './screens/tasks/TasksScreen';
import { useTasks } from './lib/tasks/store';
import { tasksForDay, isDoneOn } from './lib/tasks/logic';
import { todayKey } from './lib/dates';
import { APK_URL, useAppUpdate } from './lib/native/update';

type Module = 'habits' | 'muscu' | 'tasks';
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

const TASK_TABS: { id: TasksView; label: string; Icon: LucideIcon }[] = [
  { id: 'today', label: 'Aujourd’hui', Icon: CalendarDays },
  { id: 'all', label: 'Toutes', Icon: ListTodo },
];

const MODULE_KEY = 'multi-module';
const readModule = (): Module => {
  const m = localStorage.getItem(MODULE_KEY);
  return m === 'muscu' || m === 'tasks' ? m : 'habits';
};

export default function App() {
  const [module, setModule] = useState<Module>(readModule);
  const [habitTab, setHabitTab] = useState<HabitTab>('today');
  const [muscuTab, setMuscuTab] = useState<MuscuTab>('session');
  const [tasksTab, setTasksTab] = useState<TasksView>('today');
  // Widget « Nouvelle tâche » : ouvre l'éditeur dès que l'écran Tâches est affiché
  const [newTask, setNewTask] = useState(false);
  // Pastille sur l'onglet Tâches : nombre de tâches du jour restantes
  const tasksLeft = useTasks((s) => tasksForDay(s.tasks, todayKey()).filter((t) => !isDoneOn(t, todayKey())).length);
  const inSession = useWorkout((s) => s.active !== null);
  useRestAlarm();
  const [toast, closeToast] = useQuickActions();
  const update = useAppUpdate();

  useEffect(() => localStorage.setItem(MODULE_KEY, module), [module]);

  // Clic sur une notification : rappel ou bilan -> Aujourd'hui, fin de repos -> Muscu
  useEffect(() => {
    const go = (view: unknown) => {
      if (view === 'muscu') { setModule('muscu'); setMuscuTab('session'); }
      else if (view === 'today') { setModule('habits'); setHabitTab('today'); }
      else if (view === 'tasks') { setModule('tasks'); setTasksTab('today'); }
      else if (view === 'new-task') { setModule('tasks'); setTasksTab('today'); setNewTask(true); }
    };
    const params = new URLSearchParams(location.search);
    if (params.has('open')) {
      go(params.get('open'));
      history.replaceState(null, '', location.pathname);
    }
    const onMessage = (e: MessageEvent) => e.data?.type === 'open' && go(e.data.view);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    const onOpen = (e: Event) => go((e as CustomEvent).detail);
    window.addEventListener('multi-open', onOpen);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', onMessage);
      window.removeEventListener('multi-open', onOpen);
    };
  }, []);

  return (
    <div className="app">
      <main className="content">
        <div className="segmented module-switch" role="tablist" aria-label="Module">
          <button role="tab" aria-selected={module === 'habits'} className={module === 'habits' ? 'sel' : ''} onClick={() => setModule('habits')}>Habitudes</button>
          <button role="tab" aria-selected={module === 'muscu'} className={module === 'muscu' ? 'sel' : ''} onClick={() => setModule('muscu')}>
            Muscu{inSession && module !== 'muscu' && <span className="live-dot" aria-label="séance en cours" />}
          </button>
          <button role="tab" aria-selected={module === 'tasks'} className={module === 'tasks' ? 'sel' : ''} onClick={() => setModule('tasks')}>
            Tâches{tasksLeft > 0 && module !== 'tasks' && <span className="count-badge num" aria-label={`${tasksLeft} à faire aujourd’hui`}>{tasksLeft}</span>}
          </button>
        </div>

        {update && (
          <a className="update-banner small" href={APK_URL}>
            <span>Nouvelle version de l’app disponible</span>
            <strong>Télécharger</strong>
          </a>
        )}

        {module === 'habits' && (
          <>
            {habitTab === 'today' && <TodayScreen onGoHabits={() => setHabitTab('habits')} onGoTasks={() => { setModule('tasks'); setTasksTab('today'); }} />}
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
        {module === 'tasks' && <TasksScreen view={tasksTab} openNew={newTask} onOpenedNew={() => setNewTask(false)} />}
      </main>
      <nav className="tabbar">
        {module === 'habits'
          ? HABIT_TABS.map(({ id, label, Icon }) => (
              <button key={id} className={`tab ${habitTab === id ? 'active' : ''}`} onClick={() => setHabitTab(id)}>
                <Icon size={18} strokeWidth={1.5} aria-hidden />
                <span>{label}</span>
              </button>
            ))
          : module === 'tasks'
          ? TASK_TABS.map(({ id, label, Icon }) => (
              <button key={id} className={`tab ${tasksTab === id ? 'active' : ''}`} onClick={() => setTasksTab(id)}>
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
