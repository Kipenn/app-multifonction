import { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import ExerciseCard from '../../components/ExerciseCard';
import AddExercise, { NamesList } from '../../components/AddExercise';
import { knownNames, useWorkout } from '../../lib/workout/store';
import { moveEx, newExercise, updateEx } from '../../lib/workout/ops';
import { uid } from '../../lib/uid';
import type { Template } from '../../lib/workout/types';

/** Création et modification d'un modèle de séance. `id` null = nouveau modèle. */
export default function TemplateEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const templates = useWorkout((s) => s.templates);
  const history = useWorkout((s) => s.history);
  const { saveTemplate, deleteTemplate } = useWorkout();
  const existing = templates.find((t) => t.id === id);
  const [draft, setDraft] = useState<Template>(() => existing ?? { id: uid(), name: '', exercises: [] });
  const names = useMemo(() => knownNames(templates, history), [templates, history]);

  const valid = draft.name.trim() !== '';
  const save = () => {
    if (!valid) return;
    saveTemplate({
      ...draft,
      name: draft.name.trim(),
      exercises: draft.exercises.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim() })),
    });
    onClose();
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <button className="icon-btn" onClick={onClose} aria-label="Annuler"><ChevronLeft size={18} strokeWidth={1.5} /></button>
        <h1 className="grow">{existing ? 'Modifier le modèle' : 'Nouveau modèle'}</h1>
      </header>

      <label className="field">
        <span>Nom du modèle</span>
        <input value={draft.name} placeholder="Jambes, Haut du corps, Full body…" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>

      <NamesList names={names} />

      <div className="list">
        {draft.exercises.map((ex, i) => (
          <ExerciseCard
            key={ex.id}
            mode="template"
            exercise={ex}
            isFirst={i === 0}
            isLast={i === draft.exercises.length - 1}
            onChange={(fn) => setDraft((d) => ({ ...d, exercises: updateEx(d.exercises, ex.id, fn) }))}
            onMove={(dir) => setDraft((d) => ({ ...d, exercises: moveEx(d.exercises, ex.id, dir) }))}
            onRemove={() => setDraft((d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== ex.id) }))}
          />
        ))}
      </div>

      <AddExercise onAdd={(name, kind) => setDraft((d) => ({ ...d, exercises: [...d.exercises, newExercise(name, kind)] }))} />

      <div className="sheet-actions">
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn primary" onClick={save} disabled={!valid}>Enregistrer</button>
      </div>

      {existing && (
        <div className="sheet-danger">
          <button className="link danger" onClick={() => { if (confirm(`Supprimer le modèle « ${existing.name} » ? L’historique des séances est conservé.`)) { deleteTemplate(existing.id); onClose(); } }}>
            Supprimer le modèle
          </button>
        </div>
      )}
    </div>
  );
}
