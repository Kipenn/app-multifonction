import { useEffect, useState } from 'react';
import { Play, Plus } from 'lucide-react';
import { useWorkout } from '../../lib/workout/store';
import { cloneExercises, doneSets, volume } from '../../lib/workout/ops';
import { duration, kg } from '../../lib/workout/format';
import ActiveSession, { type Finished } from './ActiveSession';
import TemplateEditor from './TemplateEditor';
import { pushState } from '../../lib/push';

const shortDate = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** Onglet Séance : liste des modèles, séance en cours ou éditeur de modèle. */
export default function WorkoutTab() {
  const active = useWorkout((s) => s.active);
  const templates = useWorkout((s) => s.templates);
  const history = useWorkout((s) => s.history);
  const { startSession, saveTemplate } = useWorkout();
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [templateUpdated, setTemplateUpdated] = useState(false);
  const [notifOff, setNotifOff] = useState(false);
  useEffect(() => { pushState().then((st) => setNotifOff(st === 'off' || st === 'denied')); }, []);

  if (editing !== undefined) return <TemplateEditor id={editing} onClose={() => setEditing(undefined)} />;
  if (active) return <ActiveSession onFinished={(f) => { setFinished(f); setTemplateUpdated(false); }} />;

  const fromTemplate = finished && templates.find((t) => t.id === finished.session.templateId);

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Séance</h1>
        <button className="btn" onClick={() => setEditing(null)}>
          <Plus size={16} strokeWidth={1.5} /> Modèle
        </button>
      </header>

      {templates.length === 0 && (
        <p className="text-2 empty-hint">Crée un modèle (ex. « Jambes ») avec tes exercices, tes séries et ton temps de repos, puis lance-le à chaque séance.</p>
      )}

      <div className="list">
        {templates.map((t) => {
          const sets = t.exercises.reduce((n, e) => n + e.sets.length, 0);
          const last = history.find((h) => h.templateId === t.id);
          return (
            <div key={t.id} className="card tpl-card">
              <button className="tpl-info" onClick={() => setEditing(t.id)} aria-label={`Modifier ${t.name}`}>
                <div className="habit-name">{t.name}</div>
                <div className="habit-meta">
                  <span>{t.exercises.length} exercice{t.exercises.length > 1 ? 's' : ''} · {sets} série{sets > 1 ? 's' : ''}</span>
                  {last && <span>Dernière fois le {shortDate(last.startedAt)}</span>}
                </div>
                {t.exercises.length > 0 && <div className="tpl-ex text-3">{t.exercises.map((e) => e.name).join(' · ')}</div>}
              </button>
              <button className="btn primary" onClick={() => startSession(t.id)} disabled={t.exercises.length === 0}>
                <Play size={16} strokeWidth={1.5} /> Démarrer
              </button>
            </div>
          );
        })}
      </div>

      <button className="btn free-session" onClick={() => startSession()}>Démarrer une séance libre</button>

      {notifOff && (
        <p className="text-3 small notif-hint">
          Pour être prévenu de la fin du repos téléphone verrouillé, active les notifications dans Habitudes, onglet Habitudes.
        </p>
      )}

      {finished && (
        <div className="sheet-backdrop" onClick={() => setFinished(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Séance enregistrée</h2>
            <dl className="mini-stats">
              <div><dt>Durée</dt><dd className="num">{duration((finished.session.endedAt ?? 0) - finished.session.startedAt)}</dd></div>
              <div><dt>Séries</dt><dd className="num">{doneSets(finished.session.exercises)}</dd></div>
              <div><dt>Volume</dt><dd className="num">{kg(volume(finished.session.exercises))} kg</dd></div>
            </dl>
            {fromTemplate && !templateUpdated && (
              <p className="text-2 small">Reporter les charges, reps et exercices de cette séance dans le modèle « {fromTemplate.name} » ?</p>
            )}
            {templateUpdated && <p className="pos small">Modèle mis à jour</p>}
            <div className="sheet-actions">
              <button className="btn" onClick={() => setFinished(null)}>Fermer</button>
              {fromTemplate && !templateUpdated && (
                <button
                  className="btn primary"
                  onClick={() => {
                    saveTemplate({ ...fromTemplate, exercises: cloneExercises(finished.planned) });
                    setTemplateUpdated(true);
                  }}
                >
                  Mettre à jour
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
