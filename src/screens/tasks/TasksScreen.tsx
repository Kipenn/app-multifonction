import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { useTasks } from '../../lib/tasks/store';
import { todayKey } from '../../lib/dates';
import { sortTasks, tasksForDay } from '../../lib/tasks/logic';
import type { Task } from '../../lib/tasks/types';
import TaskRow from '../../components/TaskRow';
import TaskEditor, { emptyTask } from './TaskEditor';

export type TasksView = 'today' | 'all';

/** Module Tâches : « Aujourd'hui » (en retard, du jour, répétitions) ou « Toutes » rangées par liste. */
export default function TasksScreen({ view, openNew, onOpenedNew }: { view: TasksView; openNew?: boolean; onOpenedNew?: () => void }) {
  const tasks = useTasks((s) => s.tasks);
  const lists = useTasks((s) => s.lists);
  const { renameList, deleteList } = useTasks();
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [listFilter, setListFilter] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => {
    if (!openNew) return;
    setEditing('new');
    onOpenedNew?.();
  }, [openNew, onOpenedNew]);
  const today = todayKey();
  const filter = view === 'all' && lists.some((l) => l.id === listFilter) ? listFilter : null;

  const row = (t: Task) => <TaskRow key={t.id} task={t} date={today} onOpen={() => setEditing(t)} />;

  let body;
  if (view === 'today') {
    const list = tasksForDay(tasks, today);
    const undated = sortTasks(tasks.filter((t) => !t.repeat && !t.done && !t.due && t.priority), today);
    body = (
      <>
        {list.length === 0 && <p className="text-2 empty-hint">Rien de prévu aujourd’hui. Ajoute une tâche avec une date, ou une tâche qui revient chaque semaine.</p>}
        <div className="list">{list.map(row)}</div>
        {undated.length > 0 && (
          <>
            <h2 className="section-title">Prioritaires sans date</h2>
            <div className="list">{undated.map(row)}</div>
          </>
        )}
      </>
    );
  } else {
    const inList = tasks.filter((t) => !filter || t.listId === filter);
    const repeating = sortTasks(inList.filter((t) => t.repeat), today);
    const todo = sortTasks(inList.filter((t) => !t.repeat && !t.done), today);
    const done = inList.filter((t) => !t.repeat && t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    const current = lists.find((l) => l.id === filter);
    body = (
      <>
        {lists.length > 0 && (
          <div className="preset-row list-filter">
            <button className={`chip ${!filter ? 'chip-sel' : ''}`} onClick={() => setListFilter(null)}>Toutes</button>
            {lists.map((l) => (
              <button key={l.id} className={`chip ${filter === l.id ? 'chip-sel' : ''}`} style={{ ['--c' as string]: l.color }} onClick={() => setListFilter(l.id)}>
                <span className="list-dot" /> {l.name}
              </button>
            ))}
          </div>
        )}
        {current && (
          <div className="list-manage">
            <button className="link" onClick={() => { const n = prompt('Nouveau nom de la liste', current.name)?.trim(); if (n) renameList(current.id, n); }}>Renommer</button>
            <button className="link danger" onClick={() => { if (confirm(`Supprimer la liste « ${current.name} » ? Ses tâches sont gardées, sans liste.`)) { deleteList(current.id); setListFilter(null); } }}>Supprimer la liste</button>
          </div>
        )}

        {todo.length + repeating.length + done.length === 0 && <p className="text-2 empty-hint">Aucune tâche ici pour l’instant</p>}
        {todo.length > 0 && <div className="list">{todo.map(row)}</div>}
        {repeating.length > 0 && (
          <>
            <h2 className="section-title">Chaque semaine</h2>
            <div className="list">{repeating.map(row)}</div>
          </>
        )}
        {done.length > 0 && (
          <>
            <button className="section-title section-toggle" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
              Terminées ({done.length}) {showDone ? <ChevronUp size={16} strokeWidth={1.5} /> : <ChevronDown size={16} strokeWidth={1.5} />}
            </button>
            {showDone && <div className="list">{done.map(row)}</div>}
          </>
        )}
      </>
    );
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{view === 'today' ? 'Aujourd’hui' : 'Tâches'}</h1>
        <button className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} strokeWidth={1.5} /> Tâche
        </button>
      </header>
      {body}
      {editing && (
        <TaskEditor
          task={editing === 'new' ? undefined : editing}
          initial={{ ...emptyTask(filter ?? undefined), due: view === 'today' ? today : undefined }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
