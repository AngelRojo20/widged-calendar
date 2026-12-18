import type { ThemeId, ThemeOption } from '../types/widget';

export const DEFAULT_THEME_ID: ThemeId = 'rose-gold';

/** Límites seguros para evitar que el widget se vuelva invisible en pantalla */
export const MIN_OPACITY_PERCENT = 45;
export const MAX_OPACITY_PERCENT = 100;
export const DEFAULT_OPACITY_PERCENT = 94;
export const OPACITY_STEP_PERCENT = 1;
export const PERCENT_DIVISOR = 100;

export const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'rose-gold',
    label: 'Rose Gold & Crema',
    subtitle: 'Cálido y elegante',
    swatches: ['#FDF8F5', '#D48C84', '#E8C5B8'],
    isDark: false,
  },
  {
    id: 'lavender',
    label: 'Lavanda Pastel',
    subtitle: 'Suave y sereno',
    swatches: ['#F6F3FC', '#8F77C8', '#D7CAF2'],
    isDark: false,
  },
  {
    id: 'boho-terracotta',
    label: 'Boho Terracota',
    subtitle: 'Arena y salvia',
    swatches: ['#F7F0E8', '#C67255', '#7D9480'],
    isDark: false,
  },
  {
    id: 'plum-night',
    label: 'Noche Ciruela',
    subtitle: 'Oscuro y dorado',
    swatches: ['#1E121D', '#E0B873', '#C989A6'],
    isDark: true,
  },
] as const;

export const VALID_THEME_IDS: ReadonlySet<ThemeId> = new Set(
  THEME_OPTIONS.map((option) => option.id),
);
