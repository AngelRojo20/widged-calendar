import type { EventType } from '../types/widget';

export const EVENT_TYPES = {
  MEETING: 'meeting' as EventType,
  TASK: 'task' as EventType,
} as const;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  meeting: 'Reunión',
  task: 'Pendiente',
};

export const MAX_TITLE_LENGTH = 80;
export const MAX_NOTES_LENGTH = 240;
export const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
