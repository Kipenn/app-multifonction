import { useMemo, useState } from 'react';
import { Library, Plus, Search, Timer } from 'lucide-react';
import { NAMES_LIST_ID } from './ExerciseCard';
import { LIBRARY, fold, libraryKind } from '../lib/workout/library';
import type { ExerciseKind } from '../lib/workout/types';

/** Champ « Ajouter un exercice » : nom (avec suggestions) et mesure en reps ou en durée, ou choix dans la bibliothèque. */
export default function AddExercise({ onAdd }: { onAdd: (name: string, kind: ExerciseKind) => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ExerciseKind>('reps');
  const [browsing, setBrowsing] = useState(false);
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
          onChange={(e) => {
            setName(e.target.value);
            // Exercice connu de la bibliothèque : on reprend sa mesure (gainage -> minuteur)
            const k = libraryKind(e.target.value);
            if (k) setKind(k);
          }}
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
      <button type="button" className="btn lib-open" onClick={() => setBrowsing(true)}>
        <Library size={16} strokeWidth={1.5} /> Choisir dans la bibliothèque
      </button>
      {browsing && <LibrarySheet onClose={() => setBrowsing(false)} onPick={(n, k) => { onAdd(n, k); setBrowsing(false); }} />}
    </form>
  );
}

function LibrarySheet({ onClose, onPick }: { onClose: () => void; onPick: (name: string, kind: ExerciseKind) => void }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const f = fold(q.trim());
    if (!f) return LIBRARY;
    return LIBRARY.map((g) => ({ ...g, items: g.items.filter((e) => fold(e.name).includes(f) || fold(g.group).includes(f)) })).filter((g) => g.items.length);
  }, [q]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet lib-sheet" role="dialog" aria-label="Bibliothèque d’exercices" onClick={(e) => e.stopPropagation()}>
        <h2>Bibliothèque</h2>
        <label className="lib-search">
          <Search size={16} strokeWidth={1.5} aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Chercher : curl, dos, gainage…" aria-label="Chercher un exercice" />
        </label>
        {groups.length === 0 && <p className="text-2 small">Aucun exercice trouvé. Ferme et tape son nom pour le créer.</p>}
        {groups.map((g) => (
          <section key={g.group} className="lib-group">
            <h3 className="text-2 small">{g.group}</h3>
            <div className="lib-items">
              {g.items.map((e) => (
                <button type="button" key={e.name} className="chip" onClick={() => onPick(e.name, e.kind)}>
                  {e.kind === 'time' && <Timer size={14} strokeWidth={1.5} aria-label="minuteur" />}{e.name}
                </button>
              ))}
            </div>
          </section>
        ))}
        <div className="sheet-actions">
          <button type="button" className="btn" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  );
}

export function NamesList({ names }: { names: string[] }) {
  return (
    <datalist id={NAMES_LIST_ID}>
      {names.map((n) => <option key={n} value={n} />)}
    </datalist>
  );
}
