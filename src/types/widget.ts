export type EventType = 'meeting' | 'task';

export type ReminderUnit = 'exact' | 'minutes' | 'hours' | 'days';

export interface ReminderEntry {
  /** Cantidad de tiempo previo; es 0 cuando leadTimeUnit es 'exact' */
  leadTimeValue: number;
  leadTimeUnit: ReminderUnit;
}

export interface ReminderRule {
  enabled: boolean;
  /** Entre 1 y 3 avisos configurados de forma independiente */
  items: ReminderEntry[];
}

export interface NotificationPreferences {
  enabled: boolean;
  defaultRule: ReminderRule;
  /** Inicio de franja horaria activa (HH:mm) para actividades sin hora */
  activeWindowStart: string;
  /** Fin de franja horaria activa (HH:mm) para actividades sin hora */
  activeWindowEnd: string;
  /** Ocultar en la bandeja del sistema al pulsar cerrar (X) */
  minimizeToTrayOnClose: boolean;
}

export type ThemeId =
  | 'rose-gold'
  | 'lavender'
  | 'boho-terracotta'
  | 'plum-night';

export interface CalendarEvent {
  id: string;
  /** Fecha local en formato YYYY-MM-DD para evitar desfases por zona horaria */
  date: string;
  title: string;
  /** Hora opcional en formato HH:mm (24h) */
  time: string;
  type: EventType;
  notes: string;
  completed: boolean;
  createdAt: string;
  /** Regla personalizada para la actividad; null hereda la regla predeterminada */
  reminder: ReminderRule | null;
}

export interface EventFormInput {
  title: string;
  time: string;
  type: EventType;
  notes: string;
  reminder?: ReminderRule | null;
}

export interface WindowPosition {
  x: number;
  y: number;
}

export interface WidgetPreferences {
  theme: ThemeId;
  opacity: number;
  isPinned: boolean;
  autoStart: boolean;
  windowPosition: WindowPosition | null;
  notifications: NotificationPreferences;
}

export interface WidgetData {
  version: number;
  events: CalendarEvent[];
  preferences: WidgetPreferences;
}

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export interface ThemeOption {
  id: ThemeId;
  label: string;
  subtitle: string;
  swatches: readonly [string, string, string];
  isDark: boolean;
}
