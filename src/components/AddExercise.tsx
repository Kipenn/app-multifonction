import { useState } from 'react';
import { Plus } from 'lucide-react';
import { NAMES_LIST_ID } from './ExerciseCard';
import type { ExerciseKind } from '../lib/workout/types';

/** Champ « Ajouter un exercice » : nom (avec suggestions) et mesure en reps ou en durée. */
export default function AddExercise({ onAdd }: { onAdd: (name: string, kind: ExerciseKind) => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ExerciseKind>('reps');
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n, kind);
    setName('');
    setKind('reps');
  };
  return (
    <form className="add-ex-box" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="add-ex">
        <input
          value={name}
          list={NAMES_LIST_ID}
          placeholder="Ajouter un exercice : Squat, Gainage…"
          aria-label="Nom du nouvel exercice"
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn" type="submit" disabled={!name.trim()} aria-label="Ajouter l’exercice">
          <Plus size={16} strokeWidth={1.5} /> Ajouter
        </button>
      </div>
      <div className="add-ex-kind">
        <span className="text-2 small">Mesurer en</span>
        <div className="segmented small" role="radiogroup" aria-label="Mesure de l’exercice">
          <button type="button" role="radio" aria-checked={kind === 'reps'} className={kind === 'reps' ? 'sel' : ''} onClick={() => setKind('reps')}>Répétitions</button>
          <button type="button" role="radio" aria-checked={kind === 'time'} className={kind === 'time' ? 'sel' : ''} onClick={() => setKind('time')}>Durée (minuteur)</button>
        </div>
      </div>
    </form>
  );
}

export function NamesList({ names }: { names: string[] }) {
  return (
    <datalist id={NAMES_LIST_ID}>
      {names.map((n) => <option key={n} value={n} />)}
    </datalist>
  );
}
