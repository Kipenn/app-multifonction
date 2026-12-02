import { useMemo } from 'react';
import ExerciseCard from '../../components/ExerciseCard';
import AddExercise, { NamesList } from '../../components/AddExercise';
import { useNow } from '../../lib/useNow';
import { knownNames, lastByName, useWorkout } from '../../lib/workout/store';
import { doneSets, moveEx, newExercise, updateEx } from '../../lib/workout/ops';
import { clock } from '../../lib/workout/format';
import { unlockAudio } from '../../lib/workout/alert';
import type { Session, WExercise } from '../../lib/workout/types';

export interface Finished {
  session: Session;
  /** Exercices tels que réglés à la fin, pour mettre le modèle à jour */
  planned: WExercise[];
}

export default function ActiveSession({ onFinished }: { onFinished: (f: Finished | null) => void }) {
  const active = useWorkout((s) => s.active)!;
  const rest = useWorkout((s) => s.rest);
  const work = useWorkout((s) => s.work);
  const history = useWorkout((s) => s.history);
  const templates = useWorkout((s) => s.templates);
  const { editActive, toggleSet, startWork, finishSession, discardSession } = useWorkout();
  const now = useNow(1000);

  const previous = useMemo(() => lastByName(history), [history]);
  const names = useMemo(() => knownNames(templates, history), [templates, history]);
  const done = doneSets(active.exercises);

  const finish = () => {
    if (done === 0) {
      if (confirm('Aucune série validée. Abandonner la séance ?')) { discardSession(); onFinished(null); }
      return;
    }
    const total = active.exercises.reduce((t, e) => t + e.sets.length, 0);
    if (done < total && !confirm(`${total - done} série${total - done > 1 ? 's' : ''} non validée${total - done > 1 ? 's' : ''}. Terminer quand même ?`)) return;
    const planned = active.exercises;
    const session = finishSession();
    onFinished(session ? { session, planned } : null);
  };

  return (
    <div className="screen">
      <header className="screen-header session-header">
        <div>
          <h1>{active.name}</h1>
          <p className="text-2 num">{clock((now - active.startedAt) / 1000)} · {done} série{done > 1 ? 's' : ''} validée{done > 1 ? 's' : ''}</p>
        </div>
        <button className="btn primary" onClick={finish}>Terminer</button>
      </header>

      <NamesList names={names} />

      <div className="list">
        {active.exercises.map((ex, i) => (
          <ExerciseCard
            key={ex.id}
            mode="session"
            exercise={ex}
            isFirst={i === 0}
            isLast={i === active.exercises.length - 1}
            previous={previous.get(ex.name.trim().toLowerCase())}
            rest={rest}
            work={work}
            onStartWork={(setId) => { unlockAudio(); startWork(ex.id, setId); }}
            onChange={(fn) => editActive((list) => updateEx(list, ex.id, fn))}
            onMove={(dir) => editActive((list) => moveEx(list, ex.id, dir))}
            onRemove={() => editActive((list) => list.filter((e) => e.id !== ex.id))}
            onToggle={(setId) => { unlockAudio(); toggleSet(ex.id, setId); }}
          />
        ))}
      </div>

      {active.exercises.length === 0 && <p className="text-2 empty-hint">Ajoute ton premier exercice</p>}

      <AddExercise onAdd={(name, kind) => editActive((list) => [...list, newExercise(name, kind)])} />

      <div className="sheet-danger">
        <button className="link danger" onClick={() => { if (confirm('Abandonner la séance ? Rien ne sera enregistré.')) { discardSession(); onFinished(null); } }}>
          Abandonner la séance
        </button>
      </div>
    </div>
  );
}
