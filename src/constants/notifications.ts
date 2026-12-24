import type {
  NotificationPreferences,
  ReminderEntry,
  ReminderRule,
  ReminderUnit,
} from '../types/widget';

export const REMINDER_UNITS = {
  EXACT: 'exact' as ReminderUnit,
  MINUTES: 'minutes' as ReminderUnit,
  HOURS: 'hours' as ReminderUnit,
  DAYS: 'days' as ReminderUnit,
} as const;

export const REMINDER_UNIT_LABELS: Record<
  ReminderUnit,
  { singular: string; plural: string; short: string }
> = {
  exact: { singular: 'hora exacta', plural: 'hora exacta', short: 'hora exacta' },
  minutes: { singular: 'minuto', plural: 'minutos', short: 'min' },
  hours: { singular: 'hora', plural: 'horas', short: 'h' },
  days: { singular: 'día', plural: 'días', short: 'd' },
};

export const VALID_REMINDER_UNITS = new Set<ReminderUnit>([
  REMINDER_UNITS.EXACT,
  REMINDER_UNITS.MINUTES,
  REMINDER_UNITS.HOURS,
  REMINDER_UNITS.DAYS,
]);

export const MIN_REMINDER_COUNT = 1;
export const MAX_REMINDER_COUNT = 3;
export const REMINDER_COUNT_OPTIONS: readonly number[] = [1, 2, 3];

export const MIN_LEAD_TIME_VALUE = 1;
export const EXACT_LEAD_TIME_VALUE = 0;

export const MAX_LEAD_TIME_BY_UNIT: Record<ReminderUnit, number> = {
  exact: 0,
  minutes: 1440,
  hours: 168,
  days: 30,
};

export const DEFAULT_LEAD_VALUE_BY_UNIT: Record<ReminderUnit, number> = {
  exact: 0,
  minutes: 30,
  hours: 1,
  days: 1,
};

export const MILLISECONDS_PER_MINUTE = 60_000;
export const MILLISECONDS_PER_HOUR = 60 * MILLISECONDS_PER_MINUTE;
export const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;

export const UNIT_DURATION_MS: Record<ReminderUnit, number> = {
  exact: 0,
  minutes: MILLISECONDS_PER_MINUTE,
  hours: MILLISECONDS_PER_HOUR,
  days: MILLISECONDS_PER_DAY,
};

export const MINUTES_PER_HOUR = 60;
export const MIN_ACTIVE_WINDOW_SPAN_MINUTES = 60;

export const DEFAULT_ACTIVE_WINDOW_START = '08:00';
export const DEFAULT_ACTIVE_WINDOW_END = '20:00';

/** Sugerencias usadas al añadir un 2.º o 3.º aviso individual */
export const PRESET_TIMED_ENTRIES: readonly ReminderEntry[] = [
  { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
  { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
  { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
];

export const PRESET_ALL_DAY_ENTRIES: readonly ReminderEntry[] = [
  { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
  { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
  { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
];

export const DEFAULT_REMINDER_RULE: ReminderRule = {
  enabled: true,
  items: [
    { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
    { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
  ],
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  defaultRule: {
    enabled: DEFAULT_REMINDER_RULE.enabled,
    items: DEFAULT_REMINDER_RULE.items.map((item) => ({ ...item })),
  },
  activeWindowStart: DEFAULT_ACTIVE_WINDOW_START,
  activeWindowEnd: DEFAULT_ACTIVE_WINDOW_END,
  minimizeToTrayOnClose: true,
};

/** Desfase del respaldo programado en Windows para evitar duplicados mientras la app está activa */
export const OS_BACKUP_DELAY_MS = 5_000;
/** Ventana máxima de latencia en que el scheduler interactivo toma el relevo sobre el respaldo de Windows */
export const INTERACTIVE_DISPATCH_GRACE_MS = 4_000;
/** Ventana de tolerancia en modo web/fallback si el navegador durmió un temporizador */
export const FALLBACK_MISSED_WINDOW_MS = 5 * MILLISECONDS_PER_MINUTE;
/** Intervalo de revisión de respaldo ante suspensión o cambio de hora del sistema */
export const SCHEDULER_POLL_INTERVAL_MS = 30_000;
/** Horizonte máximo de sincronización de notificaciones futuras hacia Windows */
export const OS_SCHEDULE_HORIZON_DAYS = 30;
export const MAX_OS_SCHEDULED_NOTIFICATIONS = 64;

export const DELIVERED_NOTIFICATIONS_STORAGE_KEY =
  'lumina_calendar_delivered_notifications_v1';
export const DELIVERED_RETENTION_MS = 7 * MILLISECONDS_PER_DAY;
