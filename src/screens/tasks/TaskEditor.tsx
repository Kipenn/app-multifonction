import { useState } from 'react';
import { Bell, Flag, Plus, X } from 'lucide-react';
import { useTasks, type TaskDraft } from '../../lib/tasks/store';
import { useStore } from '../../lib/store';
import { addDays, todayKey } from '../../lib/dates';
import { DAY_NAMES, DAY_SHORT, dow, repeatLabel, timeLabel } from '../../lib/tasks/logic';
import { uid } from '../../lib/uid';
import type { Task } from '../../lib/tasks/types';

export const emptyTask = (listId?: string): TaskDraft => ({
  title: '', listId, priority: false, subtasks: [], remind: false,
});

/** Création et modification d'une tâche (feuille du bas). */
export default function TaskEditor({ task, initial, onClose }: { task?: Task; initial?: TaskDraft; onClose: () => void }) {
  const { addTask, updateTask, deleteTask, addList } = useTasks();
  const lists = useTasks((s) => s.lists);
  const habits = useStore((s) => s.habits).filter((h) => !h.archived);
  const [d, setD] = useState<TaskDraft>(() => {
    if (!task) return initial ?? emptyTask();
    const { id: _i, createdAt: _c, done: _d, doneAt: _a, doneDates: _dd, ...rest } = task;
    return rest;
  });
  const [newList, setNewList] = useState<string | null>(null);
  const [newSub, setNewSub] = useState('');
  const set = (patch: Partial<TaskDraft>) => setD((x) => ({ ...x, ...patch }));
  const today = todayKey();

  const save = () => {
    if (!d.title.trim()) return;
    const extra = newSub.trim() ? [{ id: uid(), title: newSub.trim(), done: false }] : [];
    const draft: TaskDraft = { ...d, title: d.title.trim(), subtasks: [...d.subtasks, ...extra] };
    // Un rappel a besoin d'une heure (et d'un jour pour une tâche simple)
    if (draft.remind && !draft.time) draft.time = '09:00';
    if (draft.remind && !draft.repeat && !draft.due) draft.due = today;
    if (task) updateTask(task.id, draft);
    else addTask(draft);
    onClose();
  };

  const createList = () => {
    const name = newList?.trim();
    if (!name) return setNewList(null);
    set({ listId: addList(name) });
    setNewList(null);
  };

  const repeating = d.repeat !== undefined;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{task ? 'Modifier la tâche' : 'Nouvelle tâche'}</h2>

        <label className="field">
          <span>Tâche</span>
          <input autoFocus={!task} value={d.title} placeholder="Appeler mes grands-parents" onChange={(e) => set({ title: e.target.value })} />
        </label>

        <div className="field">
          <span>Liste</span>
          <div className="preset-row">
            <button className={`chip ${!d.listId ? 'chip-sel' : ''}`} onClick={() => set({ listId: undefined })}>Aucune</button>
            {lists.map((l) => (
              <button key={l.id} className={`chip ${d.listId === l.id ? 'chip-sel' : ''}`} style={{ ['--c' as string]: l.color }} onClick={() => set({ listId: l.id })}>
                <span className="list-dot" /> {l.name}
              </button>
            ))}
            {newList === null ? (
              <button className="chip" onClick={() => setNewList('')}><Plus size={14} strokeWidth={1.5} /> Nouvelle liste</button>
            ) : (
              <form className="inline-new" onSubmit={(e) => { e.preventDefault(); createList(); }}>
                <input autoFocus value={newList} placeholder="Jeu, Perso, Courses…" aria-label="Nom de la liste" onChange={(e) => setNewList(e.target.value)} onBlur={createList} />
              </form>
            )}
          </div>
        </div>

        <div className="field">
          <span>Priorité</span>
          <div className="goal-row">
            <button className={`chip ${d.priority ? 'chip-sel accent-text' : ''}`} onClick={() => set({ priority: !d.priority })} aria-pressed={d.priority}>
              <Flag size={16} strokeWidth={1.5} /> {d.priority ? 'Prioritaire' : 'Normale'}
            </button>
          </div>
        </div>

        <div className="field">
          <span>Quand</span>
          <div className="segmented">
            <button className={!repeating ? 'sel' : ''} onClick={() => set({ repeat: undefined })}>Une fois</button>
            <button className={repeating ? 'sel' : ''} onClick={() => set({ repeat: d.repeat ?? [dow(today)], due: undefined })}>Chaque semaine</button>
          </div>

          {!repeating && (
            <>
              <div className="preset-row">
                <button className={`chip ${!d.due ? 'chip-sel' : ''}`} onClick={() => set({ due: undefined, remind: false })}>Sans date</button>
                <button className={`chip ${d.due === today ? 'chip-sel' : ''}`} onClick={() => set({ due: today })}>Aujourd’hui</button>
                <button className={`chip ${d.due === addDays(today, 1) ? 'chip-sel' : ''}`} onClick={() => set({ due: addDays(today, 1) })}>Demain</button>
              </div>
              <div className="goal-row">
                <input type="date" aria-label="Échéance" value={d.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} />
                {d.due && <input type="time" aria-label="Heure" value={d.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} />}
              </div>
            </>
          )}

          {repeating && (
            <>
              <div className="days-row" role="group" aria-label="Jours de la tâche">
                {DAY_SHORT.map((label, i) => {
                  const days = d.repeat!;
                  const on = days.length === 0 || days.includes(i);
                  return (
                    <button
                      key={i}
                      className={`day-opt ${on ? 'sel' : ''}`}
                      aria-pressed={on}
                      aria-label={DAY_NAMES[i]}
                      onClick={() => {
                        const all = days.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : days;
                        let next = on ? all.filter((x) => x !== i) : [...all, i].sort();
                        if (next.length === 0) return;
                        if (next.length === 7) next = [];
                        set({ repeat: next });
                      }}
                    >{label}</button>
                  );
                })}
              </div>
              <div className="goal-row">
                <span className="text-2 small grow">{repeatLabel(d.repeat!)}</span>
                <input type="time" aria-label="Heure" value={d.time ?? ''} onChange={(e) => set({ time: e.target.value || undefined })} />
              </div>
            </>
          )}
        </div>

        <div className="field">
          <span>Rappel</span>
          <div className="goal-row">
            <button className={`chip ${d.remind ? 'chip-sel' : ''}`} onClick={() => set({ remind: !d.remind, time: d.time ?? '09:00', due: !repeating && !d.due ? today : d.due })} aria-pressed={d.remind}>
              <Bell size={16} strokeWidth={1.5} /> {d.remind ? 'Activé' : 'Aucun'}
            </button>
          </div>
          {d.remind && (
            <p className="text-3 small">
              Notification {repeating ? repeatLabel(d.repeat!).toLowerCase() : 'le jour de l’échéance'} à {timeLabel(d.time ?? '09:00')}
            </p>
          )}
        </div>

        {habits.length > 0 && (
          <label className="field">
            <span>Habitude liée</span>
            <select value={d.habitId ?? ''} onChange={(e) => set({ habitId: e.target.value || undefined })}>
              <option value="">Aucune</option>
              {habits.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
            {d.habitId && <span className="text-3 small">Cocher la tâche compte aussi pour cette habitude ce jour-là</span>}
          </label>
        )}

        <div className="field">
          <span>Sous-missions</span>
          {d.subtasks.map((s, i) => (
            <div key={s.id} className="sub-edit">
              <input value={s.title} aria-label={`Sous-mission ${i + 1}`} onChange={(e) => set({ subtasks: d.subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })} />
              <button className="icon-btn" onClick={() => set({ subtasks: d.subtasks.filter((x) => x.id !== s.id) })} aria-label="Retirer la sous-mission"><X size={16} strokeWidth={1.5} /></button>
            </div>
          ))}
          <form className="sub-edit" onSubmit={(e) => { e.preventDefault(); if (newSub.trim()) { set({ subtasks: [...d.subtasks, { id: uid(), title: newSub.trim(), done: false }] }); setNewSub(''); } }}>
            <input value={newSub} placeholder="Ex. dessiner le niveau 2" aria-label="Nouvelle sous-mission" onChange={(e) => setNewSub(e.target.value)} />
            <button className="icon-btn" type="submit" disabled={!newSub.trim()} aria-label="Ajouter la sous-mission"><Plus size={16} strokeWidth={1.5} /></button>
          </form>
        </div>

        <div className="sheet-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn primary" disabled={!d.title.trim()} onClick={save}>Enregistrer</button>
        </div>

        {task && (
          <div className="sheet-danger">
            <button className="link danger" onClick={() => { if (confirm('Supprimer cette tâche ?')) { deleteTask(task.id); onClose(); } }}>Supprimer la tâche</button>
          </div>
        )}
      </div>
    </div>
  );
}

