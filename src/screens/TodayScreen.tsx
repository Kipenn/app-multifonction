import { useState } from 'react';
import { useStore } from '../lib/store';
import { addDays, relativeLabel, formatLong, todayKey } from '../lib/dates';
import { getEntry, periodProgress } from '../lib/stats';
import { goalLabel } from '../lib/format';
import type { Habit } from '../lib/types';
import Stepper from '../components/Stepper';

export default function TodayScreen({ onGoHabits }: { onGoHabits: () => void }) {
  const habits = useStore((s) => s.habits).filter((h) => !h.archived);
  const entries = useStore((s) => s.entries);
  const [date, setDate] = useState(todayKey());
  const today = todayKey();
  const visible = habits.filter((h) => h.createdAt <= date);

  const doneCount = visible.filter((h) => periodProgress(h, entries, date) >= h.target).length;
  const ratio = visible.length ? doneCount / visible.length : 0;

  return (
    <div className="screen">
      <header className="day-header">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent">‹</button>
        <div className="day-title">
          <h1>{relativeLabel(date)}</h1>
          {date !== today && <button className="link" onClick={() => setDate(today)}>Revenir à aujourd'hui</button>}
          {date === today && <p className="muted">{formatLong(date)}</p>}
        </div>
        <button
          className="icon-btn"
          onClick={() => setDate(addDays(date, 1))}
          disabled={date >= today}
          aria-label="Jour suivant"
        >›</button>
      </header>

      {visible.length > 0 && (
        <div className="day-progress">
          <div className="bar"><div className="bar-fill" style={{ width: `${ratio * 100}%` }} /></div>
          <span>{doneCount}/{visible.length} objectifs atteints</span>
        </div>
      )}

      {visible.length === 0 && (
        <div className="empty">
          <p>Aucune habitude pour l'instant.</p>
          <button className="btn primary" onClick={onGoHabits}>Créer ma première habitude</button>
        </div>
      )}

      <div className="list">
        {visible.map((h) => (
          <HabitRow key={h.id} habit={h} date={date} />
        ))}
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
  const reached = progress >= habit.target;
  const yesterday = getEntry(entries, habit.id, addDays(date, -1));
  const carried = yesterday?.status === 'postponed' && !value;

  // Bouton principal « fait » pour les habitudes oui/non à une fois par jour (ou hebdo)
  const simple = habit.kind === 'check' && (habit.period === 'week' || habit.target === 1);

  const setValue = (v: number) =>
    setEntry(habit.id, date, v > 0 ? { status: 'done', value: v } : null);
  const toggleStatus = (status: 'missed' | 'postponed') =>
    setEntry(habit.id, date, e?.status === status ? null : { status, value: 0 });

  const stateClass = value > 0 ? 'is-done' : e?.status === 'missed' ? 'is-missed' : e?.status === 'postponed' ? 'is-postponed' : '';

  return (
    <div className={`card habit-row ${stateClass}`} style={{ ['--c' as string]: habit.color }}>
      <div className="habit-main">
        <span className="emoji">{habit.emoji}</span>
        <div className="habit-info">
          <div className="habit-name">{habit.name}</div>
          <div className="habit-meta">
            {goalLabel(habit)}
            {habit.period === 'week' && (
              <span className={`pill ${reached ? 'ok' : ''}`}>{Math.min(progress, 999)}/{habit.target} cette semaine</span>
            )}
            {habit.period === 'day' && habit.target > 1 && (
              <span className={`pill ${reached ? 'ok' : ''}`}>{progress}/{habit.target}</span>
            )}
            {carried && <span className="pill warn">Reporté d'hier</span>}
          </div>
        </div>

        {simple ? (
          <button
            className={`check ${value > 0 ? 'on' : ''}`}
            onClick={() => setValue(value > 0 ? 0 : 1)}
            aria-label="Marquer comme fait"
          >✓</button>
        ) : (
          <Stepper value={value} onChange={setValue} />
        )}
      </div>

      <div className="habit-actions">
        <button className={`chip ${e?.status === 'missed' ? 'chip-missed' : ''}`} onClick={() => toggleStatus('missed')}>
          ✕ Pas fait
        </button>
        <button className={`chip ${e?.status === 'postponed' ? 'chip-postponed' : ''}`} onClick={() => toggleStatus('postponed')}>
          ↷ Demain
        </button>
        {value > 0 && <span className="done-label">{reached ? 'Objectif atteint 🎉' : 'Fait'}</span>}
      </div>
    </div>
  );
}
