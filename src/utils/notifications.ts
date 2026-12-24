import { DATE_PAD_CHAR, DATE_PAD_LENGTH, MONTH_NAMES } from '../constants/calendar';
import { EVENT_TYPE_LABELS } from '../constants/events';
import {
  MAX_OS_SCHEDULED_NOTIFICATIONS,
  MAX_REMINDER_COUNT,
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_HOUR,
  MILLISECONDS_PER_MINUTE,
  MINUTES_PER_HOUR,
  OS_SCHEDULE_HORIZON_DAYS,
  REMINDER_UNITS,
  REMINDER_UNIT_LABELS,
  UNIT_DURATION_MS,
} from '../constants/notifications';
import type {
  CalendarEvent,
  NotificationPreferences,
  ReminderEntry,
  ReminderRule,
} from '../types/widget';
import { parseDateKey } from './date';
import { sanitizeActiveWindow, timeStringToMinutes } from './validation';

const FNV_OFFSET_A = 0x811c9dc5;
const FNV_OFFSET_B = 0x050c5d1f;
const FNV_PRIME = 0x01000193;
const HEX_RADIX = 16;
const HEX_PAD_LENGTH = 8;
const SHORT_MONTH_LENGTH = 3;
const MAX_NOTES_IN_NOTIFICATION = 90;

export interface ScheduledReminderItem {
  /** Identificador estable para evitar envíos duplicados */
  id: string;
  /** Etiqueta de 16 caracteres compatible con el límite de WinRT ScheduledToastNotification */
  tag: string;
  eventId: string;
  dateKey: string;
  fireAtMs: number;
  title: string;
  body: string;
}

function hashFnv1a32(input: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash.toString(HEX_RADIX).padStart(HEX_PAD_LENGTH, '0');
}

/** Genera un tag determinista de 16 caracteres hex para identificar el toast en Windows */
export function buildNotificationTag(reminderId: string): string {
  return `${hashFnv1a32(reminderId, FNV_OFFSET_A)}${hashFnv1a32(reminderId, FNV_OFFSET_B)}`;
}

export function resolveEffectiveReminderRule(
  event: Pick<CalendarEvent, 'completed' | 'reminder'>,
  preferences: NotificationPreferences,
): ReminderRule | null {
  if (!preferences.enabled || event.completed) {
    return null;
  }
  const rule = event.reminder ?? preferences.defaultRule;
  if (!rule.enabled || rule.items.length === 0) {
    return null;
  }
  return rule;
}

function buildLocalDateTime(dateKey: string, minutesFromMidnight: number): Date {
  const base = parseDateKey(dateKey);
  const hours = Math.floor(minutesFromMidnight / MINUTES_PER_HOUR);
  const minutes = minutesFromMidnight % MINUTES_PER_HOUR;
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, 0, 0);
}

function deduplicateSortedDates(rawTimestamps: readonly number[]): Date[] {
  const seen = new Set<number>();
  const result: Date[] = [];
  const sorted = [...rawTimestamps].sort((a, b) => a - b);

  for (const ms of sorted) {
    const rounded =
      Math.round(ms / MILLISECONDS_PER_MINUTE) * MILLISECONDS_PER_MINUTE;
    if (!seen.has(rounded)) {
      seen.add(rounded);
      result.push(new Date(rounded));
    }
  }
  return result;
}

function computeTimedReminderDates(
  dateKey: string,
  time: string,
  rule: ReminderRule,
): Date[] {
  const eventMinutes = timeStringToMinutes(time);
  if (eventMinutes === null) {
    return [];
  }
  const eventMs = buildLocalDateTime(dateKey, eventMinutes).getTime();
  const timestamps: number[] = [];

  for (const entry of rule.items.slice(0, MAX_REMINDER_COUNT)) {
    const leadMs =
      entry.leadTimeUnit === REMINDER_UNITS.EXACT
        ? 0
        : entry.leadTimeValue * UNIT_DURATION_MS[entry.leadTimeUnit];
    timestamps.push(eventMs - leadMs);
  }

  return deduplicateSortedDates(timestamps);
}

function computeAllDayReminderDates(
  dateKey: string,
  rule: ReminderRule,
  preferences: NotificationPreferences,
): Date[] {
  const window = sanitizeActiveWindow(
    preferences.activeWindowStart,
    preferences.activeWindowEnd,
  );
  const startMinutes = timeStringToMinutes(window.start) ?? 0;
  const endMinutes = timeStringToMinutes(window.end) ?? 0;
  const windowSpanMinutes = endMinutes - startMinutes;
  const eventBaseDate = parseDateKey(dateKey);

  // Agrupamos avisos por días previos para distribuir varios avisos del mismo día dentro de la franja activa
  const countsByLeadDays = new Map<number, number>();
  for (const entry of rule.items.slice(0, MAX_REMINDER_COUNT)) {
    const leadDays =
      entry.leadTimeUnit === REMINDER_UNITS.DAYS ? entry.leadTimeValue : 0;
    countsByLeadDays.set(leadDays, (countsByLeadDays.get(leadDays) ?? 0) + 1);
  }

  const timestamps: number[] = [];
  for (const [leadDays, countOnDay] of countsByLeadDays.entries()) {
    for (let index = 0; index < countOnDay; index += 1) {
      const minuteInsideWindow =
        countOnDay <= 1
          ? 0
          : Math.round((index * windowSpanMinutes) / (countOnDay - 1));
      const minuteOfDay = startMinutes + minuteInsideWindow;
      const fireDate = new Date(
        eventBaseDate.getFullYear(),
        eventBaseDate.getMonth(),
        eventBaseDate.getDate() - leadDays,
        Math.floor(minuteOfDay / MINUTES_PER_HOUR),
        minuteOfDay % MINUTES_PER_HOUR,
        0,
        0,
      );
      timestamps.push(fireDate.getTime());
    }
  }

  return deduplicateSortedDates(timestamps);
}

export function computeReminderTimestamps(
  event: Pick<CalendarEvent, 'date' | 'time' | 'completed' | 'reminder'>,
  preferences: NotificationPreferences,
): Date[] {
  const rule = resolveEffectiveReminderRule(event, preferences);
  if (!rule) {
    return [];
  }

  if (event.time.trim().length > 0) {
    return computeTimedReminderDates(event.date, event.time.trim(), rule);
  }
  return computeAllDayReminderDates(event.date, rule, preferences);
}

export function formatTimeHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(DATE_PAD_LENGTH, DATE_PAD_CHAR);
  const minutes = String(date.getMinutes()).padStart(DATE_PAD_LENGTH, DATE_PAD_CHAR);
  return `${hours}:${minutes}`;
}

export function formatShortDate(date: Date): string {
  const monthShort = MONTH_NAMES[date.getMonth()]
    .slice(0, SHORT_MONTH_LENGTH)
    .toLowerCase();
  return `${date.getDate()} ${monthShort}`;
}

export function formatRelativeLeadTime(diffMs: number): string {
  if (diffMs <= 0) {
    return 'ahora';
  }
  const totalMinutes = Math.round(diffMs / MILLISECONDS_PER_MINUTE);
  if (totalMinutes < MINUTES_PER_HOUR) {
    return `${totalMinutes} min`;
  }
  if (diffMs < MILLISECONDS_PER_DAY) {
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const remainingMinutes = totalMinutes % MINUTES_PER_HOUR;
    if (remainingMinutes === 0) {
      return `${hours} ${hours === 1 ? 'hora' : 'horas'}`;
    }
    return `${hours} h ${remainingMinutes} min`;
  }
  const days = Math.floor(diffMs / MILLISECONDS_PER_DAY);
  const remainingHours = Math.round(
    (diffMs % MILLISECONDS_PER_DAY) / MILLISECONDS_PER_HOUR,
  );
  if (remainingHours === 0) {
    return `${days} ${days === 1 ? 'día' : 'días'}`;
  }
  return `${days} d ${remainingHours} h`;
}

function buildReminderBody(event: CalendarEvent, fireAtMs: number): string {
  const trimmedNotes = event.notes.trim();
  const noteSuffix =
    trimmedNotes.length > 0
      ? ` — ${trimmedNotes.slice(0, MAX_NOTES_IN_NOTIFICATION)}`
      : '';

  if (event.time.trim().length > 0) {
    const eventMinutes = timeStringToMinutes(event.time.trim());
    if (eventMinutes !== null) {
      const eventMs = buildLocalDateTime(event.date, eventMinutes).getTime();
      const diffMs = eventMs - fireAtMs;
      if (diffMs <= 0) {
        return `Es hora (${event.time})${noteSuffix}`;
      }
      return `En ${formatRelativeLeadTime(diffMs)} · ${event.time}${noteSuffix}`;
    }
  }

  const eventDate = parseDateKey(event.date);
  return `Recordatorio para el ${formatShortDate(eventDate)}${noteSuffix}`;
}

export function buildScheduledReminders(
  events: readonly CalendarEvent[],
  preferences: NotificationPreferences,
  windowStartMs: number,
  horizonDays: number = OS_SCHEDULE_HORIZON_DAYS,
  maxItems: number = MAX_OS_SCHEDULED_NOTIFICATIONS,
): ScheduledReminderItem[] {
  if (!preferences.enabled) {
    return [];
  }

  const windowEndMs = windowStartMs + horizonDays * MILLISECONDS_PER_DAY;
  const items: ScheduledReminderItem[] = [];

  for (const event of events) {
    const fireDates = computeReminderTimestamps(event, preferences);
    for (const fireDate of fireDates) {
      const fireAtMs = fireDate.getTime();
      if (fireAtMs < windowStartMs || fireAtMs > windowEndMs) {
        continue;
      }
      const id = `${event.id}::${fireAtMs}`;
      items.push({
        id,
        tag: buildNotificationTag(id),
        eventId: event.id,
        dateKey: event.date,
        fireAtMs,
        title: `${EVENT_TYPE_LABELS[event.type]}: ${event.title}`,
        body: buildReminderBody(event, fireAtMs),
      });
    }
  }

  items.sort((a, b) => a.fireAtMs - b.fireAtMs);
  return items.slice(0, maxItems);
}

export function formatReminderEntryLabel(
  entry: ReminderEntry,
  hasEventTime: boolean,
): string {
  if (!hasEventTime) {
    if (entry.leadTimeUnit === REMINDER_UNITS.DAYS && entry.leadTimeValue > 0) {
      const unitWord =
        entry.leadTimeValue === 1
          ? REMINDER_UNIT_LABELS.days.singular
          : REMINDER_UNIT_LABELS.days.plural;
      return `${entry.leadTimeValue} ${unitWord} antes`;
    }
    return 'mismo día';
  }

  if (entry.leadTimeUnit === REMINDER_UNITS.EXACT) {
    return 'hora exacta';
  }

  return `${entry.leadTimeValue} ${REMINDER_UNIT_LABELS[entry.leadTimeUnit].short}`;
}

export function formatReminderSummary(
  rule: ReminderRule | null,
  hasEventTime: boolean,
): string {
  if (!rule || !rule.enabled || rule.items.length === 0) {
    return 'Sin avisos';
  }

  if (!hasEventTime) {
    const allSameDay = rule.items.every(
      (entry) => entry.leadTimeUnit !== REMINDER_UNITS.DAYS,
    );
    if (allSameDay) {
      const count = rule.items.length;
      return count === 1
        ? '1 aviso durante el día'
        : `${count} avisos durante el día`;
    }
  }

  const labels = rule.items.map((entry) =>
    formatReminderEntryLabel(entry, hasEventTime),
  );
  return labels.join(' · ');
}

export function formatSchedulePreviewLabels(
  dates: readonly Date[],
  eventDateKey: string,
): string[] {
  const eventDate = parseDateKey(eventDateKey);
  const sameDay = (date: Date): boolean =>
    date.getFullYear() === eventDate.getFullYear() &&
    date.getMonth() === eventDate.getMonth() &&
    date.getDate() === eventDate.getDate();

  return dates.map((date) =>
    sameDay(date)
      ? formatTimeHHmm(date)
      : `${formatShortDate(date)} ${formatTimeHHmm(date)}`,
  );
}
