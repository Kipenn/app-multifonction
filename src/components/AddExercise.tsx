import { useState } from 'react';
import { Plus } from 'lucide-react';
import { NAMES_LIST_ID } from './ExerciseCard';

/** Champ « Ajouter un exercice » avec suggestions des noms déjà utilisés. */
export default function AddExercise({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onAdd(n);
    setName('');
  };
  return (
    <form className="add-ex" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input
        value={name}
        list={NAMES_LIST_ID}
        placeholder="Ajouter un exercice : Squat, Développé couché…"
        aria-label="Nom du nouvel exercice"
        onChange={(e) => setName(e.target.value)}
      />
      <button className="btn" type="submit" disabled={!name.trim()} aria-label="Ajouter l’exercice">
        <Plus size={16} strokeWidth={1.5} /> Ajouter
      </button>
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
