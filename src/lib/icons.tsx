import {
  Apple, Bed, Bike, BookOpen, Brain, CigaretteOff, Circle, Droplet, Dumbbell, Flower2, Footprints,
  Heart, Languages, Moon, Music, PenLine, PhoneOff, Pill, Salad, Sun, Wallet, type LucideIcon,
} from 'lucide-react';

/** Jeu d'icônes proposé pour les habitudes (Lucide, trait 1,5). */
export const HABIT_ICONS: Record<string, LucideIcon> = {
  droplet: Droplet,
  footprints: Footprints,
  bike: Bike,
  dumbbell: Dumbbell,
  'book-open': BookOpen,
  'pen-line': PenLine,
  languages: Languages,
  brain: Brain,
  flower: Flower2,
  moon: Moon,
  bed: Bed,
  sun: Sun,
  salad: Salad,
  apple: Apple,
  pill: Pill,
  'cigarette-off': CigaretteOff,
  'phone-off': PhoneOff,
  music: Music,
  wallet: Wallet,
  heart: Heart,
};

export const ICON_NAMES = Object.keys(HABIT_ICONS);

export function HabitIcon({ name, size = 18 }: { name: string; size?: number }) {
  const Icon = HABIT_ICONS[name] ?? Circle;
  return <Icon size={size} strokeWidth={1.5} aria-hidden />;
}

/** Couleurs d'habitude : tons doux tirés du carnet (encre, terre, végétal). */
export const HABIT_COLORS = ['#d6a04a', '#8fae86', '#c97b5e', '#7f9cb6', '#6aa6a0', '#c2ae84', '#c48f9a', '#a3a55e'];

/** Correspondances pour les données créées avec l'ancienne version (émojis, couleurs vives). */
export const LEGACY_EMOJI: Record<string, string> = {
  '💧': 'droplet', '🏃': 'footprints', '📖': 'book-open', '🧘': 'flower', '💪': 'dumbbell',
  '🥗': 'salad', '😴': 'moon', '🦷': 'heart', '🚭': 'cigarette-off', '📵': 'phone-off',
  '✍️': 'pen-line', '🎸': 'music', '🧠': 'brain', '🚶': 'footprints', '☀️': 'sun',
  '💊': 'pill', '🧹': 'heart', '💰': 'wallet', '🙏': 'heart', '⭐': 'sun',
};
export const LEGACY_COLORS = ['#7c5cff', '#3ddc97', '#ff6b6b', '#ffb84d', '#4dabff', '#ff7ad9', '#2ee6d6', '#c3e64d'];
