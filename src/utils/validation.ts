import {
  EVENT_TYPES,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
  TIME_24H_REGEX,
} from '../constants/events';
import {
  DEFAULT_ACTIVE_WINDOW_END,
  DEFAULT_ACTIVE_WINDOW_START,
  DEFAULT_LEAD_VALUE_BY_UNIT,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_REMINDER_RULE,
  EXACT_LEAD_TIME_VALUE,
  MAX_LEAD_TIME_BY_UNIT,
  MAX_REMINDER_COUNT,
  MIN_ACTIVE_WINDOW_SPAN_MINUTES,
  MIN_LEAD_TIME_VALUE,
  MIN_REMINDER_COUNT,
  MINUTES_PER_HOUR,
  REMINDER_UNITS,
  VALID_REMINDER_UNITS,
} from '../constants/notifications';
import {
  DEFAULT_THEME_ID,
  MAX_OPACITY_PERCENT,
  MIN_OPACITY_PERCENT,
  VALID_THEME_IDS,
} from '../constants/themes';
import type {
  EventFormInput,
  NotificationPreferences,
  ReminderEntry,
  ReminderRule,
  ReminderUnit,
  ThemeId,
} from '../types/widget';

export interface EventValidationResult {
  valid: boolean;
  error: string | null;
  sanitized: EventFormInput;
}

export function timeStringToMinutes(time: string): number | null {
  if (!TIME_24H_REGEX.test(time)) {
    return null;
  }
  const [hoursStr, minutesStr] = time.split(':');
  return Number(hoursStr) * MINUTES_PER_HOUR + Number(minutesStr);
}

export function normalizeReminderUnit(value: unknown): ReminderUnit {
  if (typeof value === 'string' && VALID_REMINDER_UNITS.has(value as ReminderUnit)) {
    return value as ReminderUnit;
  }
  return REMINDER_UNITS.MINUTES;
}

export function clampReminderCount(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_REMINDER_RULE.items.length;
  }
  return Math.min(
    MAX_REMINDER_COUNT,
    Math.max(MIN_REMINDER_COUNT, Math.round(value)),
  );
}

export function clampLeadTimeValue(value: number, unit: ReminderUnit): number {
  if (unit === REMINDER_UNITS.EXACT) {
    return EXACT_LEAD_TIME_VALUE;
  }
  const maxForUnit = MAX_LEAD_TIME_BY_UNIT[unit];
  if (!Number.isFinite(value)) {
    return DEFAULT_LEAD_VALUE_BY_UNIT[unit];
  }
  return Math.min(maxForUnit, Math.max(MIN_LEAD_TIME_VALUE, Math.round(value)));
}

export function sanitizeReminderEntry(raw: unknown): ReminderEntry | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  const unit = normalizeReminderUnit(candidate.leadTimeUnit);

  if (unit === REMINDER_UNITS.EXACT) {
    return {
      leadTimeValue: EXACT_LEAD_TIME_VALUE,
      leadTimeUnit: REMINDER_UNITS.EXACT,
    };
  }

  const rawValue =
    typeof candidate.leadTimeValue === 'number'
      ? candidate.leadTimeValue
      : DEFAULT_LEAD_VALUE_BY_UNIT[unit];

  if (rawValue === 0) {
    return {
      leadTimeValue: EXACT_LEAD_TIME_VALUE,
      leadTimeUnit: REMINDER_UNITS.EXACT,
    };
  }

  return {
    leadTimeValue: clampLeadTimeValue(rawValue, unit),
    leadTimeUnit: unit,
  };
}

/** Migra reglas antiguas basadas en count/leadTime único al formato de hasta 3 avisos individuales */
function migrateLegacyReminderRule(
  candidate: Record<string, unknown>,
): ReminderEntry[] {
  const unit = normalizeReminderUnit(candidate.leadTimeUnit);
  const rawLead =
    typeof candidate.leadTimeValue === 'number'
      ? candidate.leadTimeValue
      : DEFAULT_LEAD_VALUE_BY_UNIT[unit];
  const includeExact =
    typeof candidate.includeAtEventTime === 'boolean'
      ? candidate.includeAtEventTime
      : true;
  const count = clampReminderCount(
    typeof candidate.count === 'number' ? candidate.count : 1,
  );

  if (rawLead <= 0 || unit === REMINDER_UNITS.EXACT) {
    return [{ leadTimeValue: EXACT_LEAD_TIME_VALUE, leadTimeUnit: REMINDER_UNITS.EXACT }];
  }

  const entries: ReminderEntry[] = [
    { leadTimeValue: clampLeadTimeValue(rawLead, unit), leadTimeUnit: unit },
  ];

  if (count >= 3 && rawLead >= 2) {
    entries.push({
      leadTimeValue: clampLeadTimeValue(Math.round(rawLead / 2), unit),
      leadTimeUnit: unit,
    });
  }

  if (count >= 2 && includeExact) {
    entries.push({
      leadTimeValue: EXACT_LEAD_TIME_VALUE,
      leadTimeUnit: REMINDER_UNITS.EXACT,
    });
  }

  return entries.slice(0, MAX_REMINDER_COUNT);
}

export function sanitizeReminderRule(raw: unknown): ReminderRule | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  const enabled =
    typeof candidate.enabled === 'boolean'
      ? candidate.enabled
      : DEFAULT_REMINDER_RULE.enabled;

  if (Array.isArray(candidate.items)) {
    const items = candidate.items
      .map(sanitizeReminderEntry)
      .filter((entry): entry is ReminderEntry => entry !== null)
      .slice(0, MAX_REMINDER_COUNT);

    return {
      enabled,
      items:
        items.length > 0
          ? items
          : DEFAULT_REMINDER_RULE.items.map((item) => ({ ...item })),
    };
  }

  if (
    typeof candidate.count === 'number' ||
    typeof candidate.leadTimeValue === 'number'
  ) {
    return {
      enabled,
      items: migrateLegacyReminderRule(candidate),
    };
  }

  return {
    enabled,
    items: DEFAULT_REMINDER_RULE.items.map((item) => ({ ...item })),
  };
}

export function sanitizeActiveWindow(
  rawStart: unknown,
  rawEnd: unknown,
): { start: string; end: string } {
  const startStr =
    typeof rawStart === 'string' && TIME_24H_REGEX.test(rawStart.trim())
      ? rawStart.trim()
      : DEFAULT_ACTIVE_WINDOW_START;
  const endStr =
    typeof rawEnd === 'string' && TIME_24H_REGEX.test(rawEnd.trim())
      ? rawEnd.trim()
      : DEFAULT_ACTIVE_WINDOW_END;

  const startMinutes = timeStringToMinutes(startStr);
  const endMinutes = timeStringToMinutes(endStr);
  if (
    startMinutes === null ||
    endMinutes === null ||
    endMinutes - startMinutes < MIN_ACTIVE_WINDOW_SPAN_MINUTES
  ) {
    return {
      start: DEFAULT_ACTIVE_WINDOW_START,
      end: DEFAULT_ACTIVE_WINDOW_END,
    };
  }
  return { start: startStr, end: endStr };
}

export function sanitizeNotificationPreferences(
  raw: unknown,
): NotificationPreferences {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_NOTIFICATION_PREFERENCES);
  }
  const candidate = raw as Record<string, unknown>;
  const defaultRule = sanitizeReminderRule(candidate.defaultRule) ?? {
    enabled: DEFAULT_REMINDER_RULE.enabled,
    items: DEFAULT_REMINDER_RULE.items.map((item) => ({ ...item })),
  };
  const window = sanitizeActiveWindow(
    candidate.activeWindowStart,
    candidate.activeWindowEnd,
  );

  return {
    enabled:
      typeof candidate.enabled === 'boolean'
        ? candidate.enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.enabled,
    defaultRule,
    activeWindowStart: window.start,
    activeWindowEnd: window.end,
    minimizeToTrayOnClose:
      typeof candidate.minimizeToTrayOnClose === 'boolean'
        ? candidate.minimizeToTrayOnClose
        : DEFAULT_NOTIFICATION_PREFERENCES.minimizeToTrayOnClose,
  };
}

export function validateReminderRule(rule: ReminderRule): string | null {
  if (!rule.enabled) {
    return null;
  }
  if (
    !Array.isArray(rule.items) ||
    rule.items.length < MIN_REMINDER_COUNT ||
    rule.items.length > MAX_REMINDER_COUNT
  ) {
    return `Puedes configurar entre ${MIN_REMINDER_COUNT} y ${MAX_REMINDER_COUNT} avisos.`;
  }

  for (const entry of rule.items) {
    if (!VALID_REMINDER_UNITS.has(entry.leadTimeUnit)) {
      return 'Selecciona una unidad de tiempo válida para cada aviso.';
    }
    if (entry.leadTimeUnit === REMINDER_UNITS.EXACT) {
      continue;
    }
    const maxLead = MAX_LEAD_TIME_BY_UNIT[entry.leadTimeUnit];
    if (
      !Number.isInteger(entry.leadTimeValue) ||
      entry.leadTimeValue < MIN_LEAD_TIME_VALUE ||
      entry.leadTimeValue > maxLead
    ) {
      return `Cada aviso debe estar entre ${MIN_LEAD_TIME_VALUE} y ${maxLead}.`;
    }
  }
  return null;
}

export function validateEventInput(input: EventFormInput): EventValidationResult {
  const title = input.title.trim();
  const time = input.time.trim();
  const notes = input.notes.trim();
  const type =
    input.type === EVENT_TYPES.MEETING ? EVENT_TYPES.MEETING : EVENT_TYPES.TASK;
  const reminder =
    input.reminder === undefined
      ? null
      : input.reminder === null
        ? null
        : sanitizeReminderRule(input.reminder);

  const sanitizedBase: EventFormInput = {
    title,
    time,
    type,
    notes,
    ...(input.reminder !== undefined ? { reminder } : {}),
  };

  if (title.length === 0) {
    return {
      valid: false,
      error: 'Escribe un título para continuar.',
      sanitized: sanitizedBase,
    };
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return {
      valid: false,
      error: `El título no puede superar ${MAX_TITLE_LENGTH} caracteres.`,
      sanitized: sanitizedBase,
    };
  }

  if (time.length > 0 && !TIME_24H_REGEX.test(time)) {
    return {
      valid: false,
      error: 'Ingresa una hora válida en formato HH:mm.',
      sanitized: sanitizedBase,
    };
  }

  if (notes.length > MAX_NOTES_LENGTH) {
    return {
      valid: false,
      error: `Las notas no pueden superar ${MAX_NOTES_LENGTH} caracteres.`,
      sanitized: sanitizedBase,
    };
  }

  if (input.reminder) {
    const reminderError = validateReminderRule(input.reminder);
    if (reminderError) {
      return {
        valid: false,
        error: reminderError,
        sanitized: sanitizedBase,
      };
    }
  }

  return {
    valid: true,
    error: null,
    sanitized: sanitizedBase,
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
