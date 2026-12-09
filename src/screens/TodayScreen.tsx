import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Redo2, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { addDays, relativeLabel, formatLong, todayKey } from '../lib/dates';
import { getEntry, goalMet, isAvoid, periodProgress } from '../lib/stats';
import { goalLabel, n } from '../lib/format';
import { HabitIcon } from '../lib/icons';
import type { Habit } from '../lib/types';
import Stepper from '../components/Stepper';
import TaskRow from '../components/TaskRow';
import { useTasks } from '../lib/tasks/store';
import { tasksForDay } from '../lib/tasks/logic';

export default function TodayScreen({ onGoHabits, onGoTasks }: { onGoHabits: () => void; onGoTasks: () => void }) {
  const habits = useStore((s) => s.habits).filter((h) => !h.archived);
  const entries = useStore((s) => s.entries);
  const [date, setDate] = useState(todayKey());
  const today = todayKey();
  const visible = habits.filter((h) => h.createdAt <= date);
  const allTasks = useTasks((s) => s.tasks);
  const dayTasks = date === today ? tasksForDay(allTasks, today) : [];

  const doneCount = visible.filter((h) => goalMet(h, periodProgress(h, entries, date))).length;
  const ratio = visible.length ? doneCount / visible.length : 0;

  return (
    <div className="screen">
      <header className="day-header">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent">
          <ChevronLeft size={18} strokeWidth={1.5} />
        </button>
        <div className="day-title">
          <h1>{relativeLabel(date)}</h1>
          {date === today
            ? <p className="text-2">{formatLong(date)}</p>
            : <button className="link" onClick={() => setDate(today)}>Revenir à aujourd’hui</button>}
        </div>
        <button className="icon-btn" onClick={() => setDate(addDays(date, 1))} disabled={date >= today} aria-label="Jour suivant">
          <ChevronRight size={18} strokeWidth={1.5} />
        </button>
      </header>

      {visible.length > 0 && (
        <div className="day-progress">
          <div className="bar"><div className="bar-fill" style={{ transform: `scaleX(${ratio})` }} /></div>
          <span className="num">{doneCount}/{visible.length} objectifs atteints</span>
        </div>
      )}

      {visible.length === 0 && (
        <div className="empty">
          <p>Aucune habitude pour l’instant</p>
          <button className="btn primary" onClick={onGoHabits}>Créer ma première habitude</button>
        </div>
      )}

      {dayTasks.length > 0 && (
        <section className="today-tasks">
          <div className="today-tasks-head">
            <h2 className="section-title">Tâches du jour</h2>
            <button className="link" onClick={onGoTasks}>Tout voir</button>
          </div>
          <div className="list">
            {dayTasks.slice(0, 5).map((t) => <TaskRow key={t.id} task={t} date={today} compact />)}
          </div>
          {dayTasks.length > 5 && <button className="link more-tasks" onClick={onGoTasks}>{dayTasks.length - 5} autre{dayTasks.length > 6 ? 's' : ''}</button>}
          {visible.length > 0 && <h2 className="section-title">Habitudes</h2>}
        </section>
      )}

      <div className="list">
        {visible.map((h) => <HabitRow key={h.id} habit={h} date={date} />)}
      </div>
    </div>
  );
}

function HabitRow({ habit, date }: { habit: Habit; date: string }) {
  const entries = useStore((s) => s.entries);
  const setEntry = useStore((s) => s.setEntry);
  const e = getEntry(entries, habit.id, date);
  const value = e?.status === 'done' ? e.value : 0;
  const progress = periodProgress(habit, entries, date);
  const avoid = isAvoid(habit);
  const reached = goalMet(habit, progress);
  const yesterday = getEntry(entries, habit.id, addDays(date, -1));
  const carried = !avoid && yesterday?.status === 'postponed' && !value;

  // Case à cocher pour les habitudes oui/non à une fois par jour (ou hebdo)
  const simple = habit.kind === 'check' && (habit.period !== 'day' || habit.target <= 1);

  const setValue = (v: number) => setEntry(habit.id, date, v > 0 ? { status: 'done', value: v } : null);
  const toggleStatus = (status: 'missed' | 'postponed') =>
    setEntry(habit.id, date, e?.status === status ? null : { status, value: 0 });

  const showCounter = habit.period !== 'day' || habit.target > 1 || habit.kind === 'count';
  const counter = `${n(progress)}/${n(habit.target)}${habit.period === 'week' ? ' cette semaine' : habit.period === 'month' ? ' ce mois-ci' : ''}`;

  let status: { text: string; cls: string } | null = null;
  if (avoid) {
    if (!reached) status = { text: 'Écart', cls: 'neg' };
    else if (e?.status === 'missed') status = { text: 'Évité', cls: 'pos' };
  } else if (value > 0) {
    status = { text: reached ? 'Objectif atteint' : 'Fait', cls: 'pos' };
  }

  return (
    <div className={`card habit-row ${e?.status === 'missed' && !avoid ? 'is-missed' : ''}`} style={{ ['--c' as string]: habit.color }}>
      <div className="habit-main">
        <span className="icon-box"><HabitIcon name={habit.icon} /></span>
        <div className="habit-info">
          <div className="habit-name">{habit.name}</div>
          <div className="habit-meta">
            <span>{goalLabel(habit)}</span>
            {showCounter && !avoid && (
              <span className={`num ${reached ? 'pos' : ''}`}>{counter}</span>
            )}
            {carried && <span className="accent-text">Reporté d’hier</span>}
          </div>
        </div>

        {simple ? (
          <button
            className={`case ${value > 0 ? 'on' : ''} ${avoid ? 'slip' : ''}`}
            onClick={() => setValue(value > 0 ? 0 : 1)}
            aria-pressed={value > 0}
            aria-label={avoid ? 'J’ai craqué' : 'Marquer comme fait'}
          >
            {avoid ? <X size={20} strokeWidth={2} /> : <Check size={20} strokeWidth={2} />}
          </button>
        ) : (
          <Stepper value={value} step={habit.step ?? 1} onChange={setValue} />
        )}
      </div>

      <div className="habit-actions">
        {avoid ? (
          <button
            className={`chip ${e?.status === 'missed' ? 'chip-avoided' : ''}`}
            onClick={() => toggleStatus('missed')}
            aria-pressed={e?.status === 'missed'}
          >
            <ShieldCheck size={16} strokeWidth={1.5} /> Évité aujourd’hui
          </button>
        ) : (
          <>
            <button className={`chip ${e?.status === 'missed' ? 'chip-missed' : ''}`} onClick={() => toggleStatus('missed')} aria-pressed={e?.status === 'missed'}>
              <X size={16} strokeWidth={1.5} /> Pas fait
            </button>
            <button className={`chip ${e?.status === 'postponed' ? 'chip-postponed' : ''}`} onClick={() => toggleStatus('postponed')} aria-pressed={e?.status === 'postponed'}>
              <Redo2 size={16} strokeWidth={1.5} /> Demain
            </button>
          </>
        )}
        {status && <span className={`done-label ${status.cls}`}>{status.text}</span>}
      </div>
    </div>
  );
}
