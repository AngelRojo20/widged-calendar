import {
  EVENT_TYPES,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  TIME_24H_REGEX,
} from '../constants/events';
import {
  MAX_OPACITY_PERCENT,
  MIN_OPACITY_PERCENT,
  VALID_THEME_IDS,
  DEFAULT_THEME_ID,
} from '../constants/themes';
import type { EventFormInput, ThemeId } from '../types/widget';

export interface EventValidationResult {
  valid: boolean;
  error: string | null;
  sanitized: EventFormInput;
}

export function validateEventInput(input: EventFormInput): EventValidationResult {
  const title = input.title.trim();
  const time = input.time.trim();
  const notes = input.notes.trim();
  const type =
    input.type === EVENT_TYPES.MEETING ? EVENT_TYPES.MEETING : EVENT_TYPES.TASK;

  if (title.length === 0) {
    return {
      valid: false,
      error: 'Escribe un título para continuar.',
      sanitized: { title, time, type, notes },
    };
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return {
      valid: false,
      error: `El título no puede superar ${MAX_TITLE_LENGTH} caracteres.`,
      sanitized: { title, time, type, notes },
    };
  }

  if (time.length > 0 && !TIME_24H_REGEX.test(time)) {
    return {
      valid: false,
      error: 'Ingresa una hora válida en formato HH:mm.',
      sanitized: { title, time, type, notes },
    };
  }

  if (notes.length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `Las notas no pueden superar ${MAX_NOTES_LENGTH} caracteres.`,
      sanitized: { title, time, type, notes },
    };
  }

  return {
    valid: true,
    error: null,
    sanitized: { title, time, type, notes },
  };
}

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) {
    return MAX_OPACITY_PERCENT;
  }
  return Math.min(
    MAX_OPACITY_PERCENT,
    Math.max(MIN_OPACITY_PERCENT, Math.round(value)),
  );
}

export function normalizeThemeId(value: unknown): ThemeId {
  if (typeof value === 'string' && VALID_THEME_IDS.has(value as ThemeId)) {
    return value as ThemeId;
  }
  return DEFAULT_THEME_ID;
}
