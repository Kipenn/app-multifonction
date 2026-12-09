import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Flag, Link2, ListTree, Plus } from 'lucide-react';
import { useTasks } from '../lib/tasks/store';
import { useStore } from '../lib/store';
import { dueLabel, isDoneOn, subProgress } from '../lib/tasks/logic';
import type { Task } from '../lib/tasks/types';

/** Une tâche : case à cocher, échéance, liste, habitude liée, sous-missions dépliables. */
export default function TaskRow({ task: t, date, onOpen, compact = false }: { task: Task; date: string; onOpen?: () => void; compact?: boolean }) {
  const toggleTask = useTasks((s) => s.toggleTask);
  const toggleSub = useTasks((s) => s.toggleSub);
  const addSub = useTasks((s) => s.addSub);
  const list = useTasks((s) => s.lists.find((l) => l.id === t.listId));
  const habit = useStore((s) => s.habits.find((h) => h.id === t.habitId));
  const [open, setOpen] = useState(false);
  const [newSub, setNewSub] = useState('');

  const done = isDoneOn(t, date);
  const due = dueLabel(t, date);
  const sp = subProgress(t);

  return (
    <div className={`card task-row ${done ? 'is-done' : ''}`} style={{ ['--c' as string]: list?.color ?? 'var(--accent)' }}>
      <div className="habit-main">
        <button className={`case ${done ? 'on' : ''}`} onClick={() => toggleTask(t.id, date)} aria-pressed={done} aria-label={done ? 'Marquer à faire' : 'Marquer comme faite'}>
          <Check size={20} strokeWidth={2} />
        </button>
        <button className="habit-info task-info" onClick={onOpen} disabled={!onOpen}>
          <div className="habit-name">
            {t.priority && <Flag size={14} strokeWidth={2} className="task-flag" aria-label="Prioritaire" />}
            {t.title}
          </div>
          <div className="habit-meta">
            {due && <span className={due.late ? 'neg' : ''}>{due.text}</span>}
            {list && <span><span className="list-dot" /> {list.name}</span>}
            {habit && <span><Link2 size={12} strokeWidth={1.5} /> {habit.name}</span>}
            {sp.total > 0 && <span className="num"><ListTree size={12} strokeWidth={1.5} /> {sp.done}/{sp.total}</span>}
          </div>
        </button>
        {!compact && sp.total > 0 && (
          <button className="icon-btn task-expand" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Masquer les sous-missions' : 'Voir les sous-missions'}>
            {open ? <ChevronUp size={18} strokeWidth={1.5} /> : <ChevronDown size={18} strokeWidth={1.5} />}
          </button>
        )}
      </div>

      {sp.total > 0 && (
        <div className="task-bar" aria-hidden><div className="bar-fill" style={{ transform: `scaleX(${sp.done / sp.total})` }} /></div>
      )}

      {open && !compact && (
        <div className="subtasks">
          {t.subtasks.map((s) => (
            <button key={s.id} className={`subtask ${s.done ? 'is-done' : ''}`} onClick={() => toggleSub(t.id, s.id)} aria-pressed={s.done}>
              <span className={`case small ${s.done ? 'on' : ''}`}><Check size={14} strokeWidth={2} /></span>
              <span>{s.title}</span>
            </button>
          ))}
          <form className="subtask-add" onSubmit={(e) => { e.preventDefault(); if (newSub.trim()) { addSub(t.id, newSub.trim()); setNewSub(''); } }}>
            <input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Ajouter une sous-mission" aria-label="Nouvelle sous-mission" />
            <button className="icon-btn" type="submit" disabled={!newSub.trim()} aria-label="Ajouter la sous-mission"><Plus size={18} strokeWidth={1.5} /></button>
          </form>
        </div>
      )}
    </div>
  );
}
