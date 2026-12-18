export type EventType = 'meeting' | 'task';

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
}

export interface EventFormInput {
  title: string;
  time: string;
  type: EventType;
  notes: string;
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
