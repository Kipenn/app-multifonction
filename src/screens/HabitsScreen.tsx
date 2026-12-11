import { useRef, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Download, Plus, Upload, Zap } from 'lucide-react';
import NotificationsSection from '../components/NotificationsSection';
import { HABIT_COLORS, HabitIcon, ICON_NAMES } from '../lib/icons';
import { useStore } from '../lib/store';
import { useTasks } from '../lib/tasks/store';
import { useWorkout } from '../lib/workout/store';
import { isNative } from '../lib/native/platform';
import { goalLabel, n } from '../lib/format';
import type { Habit, HabitKind, Period } from '../lib/types';
import Stepper from '../components/Stepper';


type Draft = Omit<Habit, 'id' | 'createdAt' | 'archived'>;

const emptyDraft = (): Draft => ({
  name: '',
  icon: ICON_NAMES[0],
  color: HABIT_COLORS[0],
  kind: 'check',
  period: 'day',
  target: 1,
  step: 1,
  unit: '',
});

export default function HabitsScreen() {
  const habits = useStore((s) => s.habits);
  const { addHabit, updateHabit, deleteHabit, moveHabit } = useStore();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);

  const save = () => {
    if (!editing || !editing.draft.name.trim()) return;
    const d = editing.draft;
    const draft = { ...d, name: d.name.trim(), target: Math.max(0, d.target), step: Math.max(1, d.step ?? 1) };
    if (editing.id) updateHabit(editing.id, draft);
    else addHabit(draft);
    setEditing(null);
  };

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Habitudes</h1>
        <button className="btn primary" onClick={() => setEditing({ id: null, draft: emptyDraft() })}>
          <Plus size={16} strokeWidth={1.5} /> Nouvelle
        </button>
      </header>

      {active.length === 0 && <p className="text-2">Crée une habitude pour commencer le suivi</p>}

      <div className="list">
        {active.map((h, i) => (
          <div key={h.id} className="card habit-manage" style={{ ['--c' as string]: h.color }}>
            <span className="icon-box"><HabitIcon name={h.icon} /></span>
            <span className="dot" />
            <div className="habit-info" onClick={() => setEditing({ id: h.id, draft: { ...h } })}>
              <div className="habit-name">{h.name}</div>
              <div className="habit-meta">
                <span>{goalLabel(h)}</span>
                {h.shortcut && <span><Zap size={12} strokeWidth={1.5} /> Raccourci</span>}
                {h.reminder && <span className="num"><Bell size={12} strokeWidth={1.5} /> {h.reminder.time.replace(':', ' h ')}</span>}
              </div>
            </div>
            <div className="reorder">
              <button disabled={i === 0} onClick={() => moveHabit(h.id, -1)} aria-label="Monter"><ChevronUp size={16} strokeWidth={1.5} /></button>
              <button disabled={i === active.length - 1} onClick={() => moveHabit(h.id, 1)} aria-label="Descendre"><ChevronDown size={16} strokeWidth={1.5} /></button>
            </div>
          </div>
        ))}
      </div>

      {archived.length > 0 && (
        <>
          <h2 className="section-title">Archivées</h2>
          <div className="list">
            {archived.map((h) => (
              <div key={h.id} className="card habit-manage archived">
                <span className="icon-box"><HabitIcon name={h.icon} /></span>
                <div className="habit-info">
                  <div className="habit-name">{h.name}</div>
                </div>
                <button className="chip" onClick={() => updateHabit(h.id, { archived: false })}>Restaurer</button>
              </div>
            ))}
          </div>
        </>
      )}

      <NotificationsSection />
      <DataSection />

      {editing && (
        <Editor
          draft={editing.draft}
          isNew={!editing.id}
          onChange={(draft) => setEditing({ ...editing, draft })}
          onCancel={() => setEditing(null)}
          onSave={save}
          onArchive={() => { if (editing.id) updateHabit(editing.id, { archived: true }); setEditing(null); }}
          onDelete={() => {
            if (editing.id && confirm('Supprimer définitivement cette habitude et tout son historique ?')) {
              deleteHabit(editing.id);
              setEditing(null);
            }
          }}
        />
      )}
    </div>
  );
}

type Preset = { label: string; period: Period; target: number };
const PRESETS: Preset[] = [
  { label: 'Tous les jours', period: 'day', target: 1 },
  { label: 'Jamais', period: 'day', target: 0 },
  { label: '1 fois par semaine', period: 'week', target: 1 },
  { label: '2 fois', period: 'week', target: 2 },
  { label: '3 fois', period: 'week', target: 3 },
  { label: '1 fois par mois', period: 'month', target: 1 },
];
const STEPS = [1, 10, 100, 500, 1000];
const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

function reminderLabel(r: { time: string; days: number[] }): string {
  const t = r.time.replace(':', ' h ');
  if (r.days.length === 0) return `Notification tous les jours à ${t}`;
  return `Notification le ${r.days.map((i) => DAY_NAMES[i]).join(', ')} à ${t}`;
}

function Editor(props: {
  draft: Draft;
  isNew: boolean;
  onChange: (d: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const { draft: d, onChange } = props;
  const set = (patch: Partial<Draft>) => onChange({ ...d, ...patch });
  const avoid = d.target === 0;
  const step = d.kind === 'count' ? d.step ?? 1 : 1;

  return (
    <div className="sheet-backdrop" onClick={props.onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{props.isNew ? 'Nouvelle habitude' : 'Modifier'}</h2>

        <label className="field">
          <span>Nom</span>
          <input autoFocus value={d.name} placeholder="Boire de l’eau" onChange={(e) => set({ name: e.target.value })} />
        </label>

        <div className="field">
          <span>Icône</span>
          <div className="icon-grid">
            {ICON_NAMES.map((name) => (
              <button key={name} className={`icon-opt ${d.icon === name ? 'sel' : ''}`} onClick={() => set({ icon: name })} aria-label={name} aria-pressed={d.icon === name}>
                <HabitIcon name={name} />
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Couleur</span>
          <div className="color-row">
            {HABIT_COLORS.map((c) => (
              <button key={c} className={`color-opt ${d.color === c ? 'sel' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={c} />
            ))}
          </div>
        </div>

        <div className="field">
          <span>Type de suivi</span>
          <div className="segmented">
            {([['check', 'Fait / pas fait'], ['count', 'Quantité']] as [HabitKind, string][]).map(([k, l]) => (
              <button key={k} className={d.kind === k ? 'sel' : ''} onClick={() => set({ kind: k })}>{l}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Objectif</span>
          {d.kind === 'check' && (
            <div className="preset-row">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  className={`chip ${d.period === p.period && d.target === p.target ? 'chip-sel' : ''}`}
                  onClick={() => set({ period: p.period, target: p.target })}
                >{p.label}</button>
              ))}
            </div>
          )}
          <div className="goal-row">
            <span>Au moins</span>
            <Stepper className="target-stepper" min={0} step={step} value={d.target} onChange={(v) => set({ target: v })} />
            {d.kind === 'count' ? (
              <input className="unit" placeholder="verres, pages, km" value={d.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} />
            ) : (
              <span>fois</span>
            )}
            <span>par</span>
            <select value={d.period} onChange={(e) => set({ period: e.target.value as Period })}>
              <option value="day">jour</option>
              <option value="week">semaine</option>
              <option value="month">mois</option>
            </select>
          </div>
          {avoid && <p className="text-3 small">0 = habitude à éviter. Le moindre écart compte comme un échec.</p>}
        </div>

        {d.kind === 'count' && (
          <div className="field">
            <span>Pas du compteur</span>
            <div className="goal-row">
              <Stepper className="target-stepper" min={1} value={d.step ?? 1} onChange={(v) => set({ step: v })} />
              <div className="preset-row">
                {STEPS.map((v) => (
                  <button key={v} className={`chip ${(d.step ?? 1) === v ? 'chip-sel' : ''}`} onClick={() => set({ step: v })}>{n(v)}</button>
                ))}
              </div>
            </div>
            <p className="text-3 small">Chaque appui sur + ajoute {n(d.step ?? 1)}{' '}{d.unit || 'fois'}</p>
          </div>
        )}

        {d.kind === 'count' && !avoid && (
          <div className="field">
            <span>Raccourci</span>
            <div className="goal-row">
              <button className={`chip ${d.shortcut ? 'chip-sel' : ''}`} onClick={() => set({ shortcut: !d.shortcut })} aria-pressed={Boolean(d.shortcut)}>
                <Zap size={16} strokeWidth={1.5} /> {d.shortcut ? 'Sur l’icône' : 'Aucun'}
              </button>
            </div>
            <p className="text-3 small">
              {d.shortcut
                ? `Appui long sur l’icône de l’app, puis « Ajout rapide » : +${n(d.step ?? 1)} ${d.unit || 'fois'}`
                : 'Une seule habitude peut avoir le raccourci de l’icône'}
            </p>
          </div>
        )}

        <div className="field">
          <span>Rappel</span>
          <div className="goal-row">
            <button
              className={`chip ${d.reminder ? 'chip-sel' : ''}`}
              onClick={() => set({ reminder: d.reminder ? undefined : { time: '20:00', days: [] } })}
              aria-pressed={Boolean(d.reminder)}
            >
              <Bell size={16} strokeWidth={1.5} /> {d.reminder ? 'Activé' : 'Aucun'}
            </button>
            {d.reminder && (
              <input
                type="time"
                aria-label="Heure du rappel"
                value={d.reminder.time}
                onChange={(e) => e.target.value && set({ reminder: { ...d.reminder!, time: e.target.value } })}
              />
            )}
          </div>
          {d.reminder && (
            <>
              <div className="days-row" role="group" aria-label="Jours du rappel">
                {DAYS.map((label, i) => {
                  const days = d.reminder!.days;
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
                        if (next.length === 0) return; // au moins un jour
                        if (next.length === 7) next = [];
                        set({ reminder: { ...d.reminder!, days: next } });
                      }}
                    >{label}</button>
                  );
                })}
              </div>
              <p className="text-3 small">{reminderLabel(d.reminder)}</p>
            </>
          )}
        </div>

        <div className="sheet-actions">
          <button className="btn" onClick={props.onCancel}>Annuler</button>
          <button className="btn primary" disabled={!d.name.trim()} onClick={props.onSave}>Enregistrer</button>
        </div>

        {!props.isNew && (
          <div className="sheet-danger">
            <button className="link" onClick={props.onArchive}>Archiver</button>
            <button className="link danger" onClick={props.onDelete}>Supprimer</button>
          </div>
        )}
      </div>
    </div>
  );
}

function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const importData = useStore((s) => s.importData);

  const exportData = async () => {
    const { habits, entries } = useStore.getState();
    const { tasks, lists } = useTasks.getState();
    const { templates, history } = useWorkout.getState();
    const text = JSON.stringify({ version: 3, habits, entries, tasks, lists, workout: { templates, history } }, null, 2);
    const name = `habitudes-${new Date().toISOString().slice(0, 10)}.json`;
    if (isNative) {
      // L'app Android ne sait pas « télécharger » : le fichier va dans Documents/Multi
      try {
        const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
        await Filesystem.writeFile({ path: `Multi/${name}`, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
        alert(`Sauvegarde enregistrée dans Documents/Multi/${name}`);
      } catch {
        alert('Impossible d’enregistrer la sauvegarde.');
      }
      return;
    }
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.habits) || typeof data.entries !== 'object') throw new Error();
      if (confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) {
        importData(data);
        // Sauvegardes récentes : tâches et listes aussi
        if (Array.isArray(data.tasks) && Array.isArray(data.lists)) useTasks.getState().importTasks(data);
        // Depuis la version 3 : séances et modèles Muscu
        if (Array.isArray(data.workout?.history) && Array.isArray(data.workout?.templates)) {
          useWorkout.setState({ history: data.workout.history, templates: data.workout.templates });
        }
      }
    } catch {
      alert('Fichier de sauvegarde invalide.');
    }
  };

  return (
    <>
      <h2 className="section-title">Données</h2>
      <p className="text-2 small data-note">Tes données sont stockées sur cet appareil uniquement. Pense à faire une sauvegarde de temps en temps.</p>
      <div className="preset-row">
        <button className="chip" onClick={exportData}><Download size={16} strokeWidth={1.5} /> Exporter</button>
        <button className="chip" onClick={() => fileRef.current?.click()}><Upload size={16} strokeWidth={1.5} /> Importer</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      </div>
    </>
  );
}
