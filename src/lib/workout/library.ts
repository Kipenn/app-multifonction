import type { ExerciseKind } from './types';

/** Exercices courants proposés à l'ajout, classés par groupe musculaire. */
export interface LibExercise { name: string; kind: ExerciseKind }

const r = (name: string): LibExercise => ({ name, kind: 'reps' });
const t = (name: string): LibExercise => ({ name, kind: 'time' });

export const LIBRARY: { group: string; items: LibExercise[] }[] = [
  { group: 'Pectoraux', items: [r('Développé couché'), r('Développé couché haltères'), r('Développé incliné'), r('Développé incliné haltères'), r('Écarté haltères'), r('Écarté poulie'), r('Pompes'), r('Dips')] },
  { group: 'Dos', items: [r('Tractions'), r('Tirage vertical'), r('Tirage horizontal'), r('Rowing barre'), r('Rowing haltère'), r('Soulevé de terre'), r('Pull-over poulie')] },
  { group: 'Jambes', items: [r('Squat'), r('Front squat'), r('Presse à cuisses'), r('Fentes'), r('Fentes bulgares'), r('Soulevé de terre roumain'), r('Leg extension'), r('Leg curl'), r('Hip thrust'), r('Mollets debout'), t('Chaise')] },
  { group: 'Épaules', items: [r('Développé militaire'), r('Développé épaules haltères'), r('Élévations latérales'), r('Oiseau'), r('Face pull'), r('Shrugs')] },
  { group: 'Bras', items: [r('Curl barre'), r('Curl haltères'), r('Curl marteau'), r('Curl pupitre'), r('Extension triceps poulie'), r('Barre au front'), r('Extension triceps nuque'), r('Dips banc')] },
  { group: 'Abdos et gainage', items: [t('Gainage'), t('Gainage latéral'), r('Crunch'), r('Relevé de jambes'), r('Roulette abdominale'), r('Russian twist'), t('Hollow hold')] },
  { group: 'Cardio', items: [t('Corde à sauter'), t('Rameur'), t('Vélo'), t('Tapis de course'), r('Burpees')] },
];

const byKey = new Map(LIBRARY.flatMap((g) => g.items).map((e) => [e.name.toLowerCase(), e]));

/** Mesure par défaut d'un exercice de la bibliothèque (gainage -> minuteur), sinon undefined */
export const libraryKind = (name: string): ExerciseKind | undefined => byKey.get(name.trim().toLowerCase())?.kind;

export const LIBRARY_NAMES = LIBRARY.flatMap((g) => g.items.map((e) => e.name));

/** Recherche sans tenir compte des accents ni de la casse */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
