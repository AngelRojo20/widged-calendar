import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  REMINDER_UNITS,
} from '../constants/notifications';
import type { CalendarEvent, NotificationPreferences } from '../types/widget';
import {
  buildNotificationTag,
  buildScheduledReminders,
  computeReminderTimestamps,
  formatReminderSummary,
  formatSchedulePreviewLabels,
  formatTimeHHmm,
} from '../utils/notifications';

const BASE_PREFERENCES: NotificationPreferences = {
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  enabled: true,
  activeWindowStart: '08:00',
  activeWindowEnd: '20:00',
};

describe('notifications schedule engine', () => {
  it('computes independent timed reminders across days, minutes, and exact event time', () => {
    const dates = computeReminderTimestamps(
      {
        date: '2026-12-26',
        time: '15:00',
        completed: false,
        reminder: {
          enabled: true,
          items: [
            { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
            { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
      },
      BASE_PREFERENCES,
    );

    expect(formatSchedulePreviewLabels(dates, '2026-12-26')).toEqual([
      '25 dic 15:00',
      '14:30',
      '15:00',
    ]);
  });

  it('supports a single reminder at exact time or before the event', () => {
    const exactOnly = computeReminderTimestamps(
      {
        date: '2026-12-26',
        time: '15:00',
        completed: false,
        reminder: {
          enabled: true,
          items: [{ leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT }],
        },
      },
      BASE_PREFERENCES,
    );
    expect(exactOnly.map(formatTimeHHmm)).toEqual(['15:00']);

    const leadOnly = computeReminderTimestamps(
      {
        date: '2026-12-26',
        time: '15:00',
        completed: false,
        reminder: {
          enabled: true,
          items: [{ leadTimeValue: 2, leadTimeUnit: REMINDER_UNITS.HOURS }],
        },
      },
      BASE_PREFERENCES,
    );
    expect(leadOnly.map(formatTimeHHmm)).toEqual(['13:00']);
  });

  it('distributes multiple same-day reminders for untimed tasks within the active window', () => {
    const dates = computeReminderTimestamps(
      {
        date: '2026-12-26',
        time: '',
        completed: false,
        reminder: {
          enabled: true,
          items: [
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
      },
      BASE_PREFERENCES,
    );

    expect(dates.map(formatTimeHHmm)).toEqual(['08:00', '14:00', '20:00']);
  });

  it('combines prior-day and same-day reminders for untimed tasks strictly inside active hours', () => {
    const dates = computeReminderTimestamps(
      {
        date: '2026-12-26',
        time: '',
        completed: false,
        reminder: {
          enabled: true,
          items: [
            { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
      },
      BASE_PREFERENCES,
    );

    expect(formatSchedulePreviewLabels(dates, '2026-12-26')).toEqual([
      '25 dic 08:00',
      '08:00',
      '20:00',
    ]);
    for (const date of dates) {
      expect(date.getHours()).toBeGreaterThanOrEqual(8);
      expect(date.getHours()).toBeLessThanOrEqual(20);
    }
  });

  it('returns no reminders for completed events, disabled global preferences, or disabled event rule', () => {
    const baseEvent = {
      date: '2026-12-26',
      time: '15:00',
      completed: false,
      reminder: null,
    };

    expect(
      computeReminderTimestamps({ ...baseEvent, completed: true }, BASE_PREFERENCES),
    ).toEqual([]);

    expect(
      computeReminderTimestamps(baseEvent, { ...BASE_PREFERENCES, enabled: false }),
    ).toEqual([]);

    expect(
      computeReminderTimestamps(
        {
          ...baseEvent,
          reminder: { ...BASE_PREFERENCES.defaultRule, enabled: false },
        },
        BASE_PREFERENCES,
      ),
    ).toEqual([]);
  });

  it('builds sorted future reminders with 16-char WinRT-safe tags and readable bodies', () => {
    const events: CalendarEvent[] = [
      {
        id: 'evt-meeting',
        date: '2026-12-26',
        title: 'Revisión mensual',
        time: '15:00',
        type: 'meeting',
        notes: 'Llevar reporte',
        completed: false,
        createdAt: '2026-12-24T10:00:00.000Z',
        reminder: {
          enabled: true,
          items: [
            { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
      },
    ];

    const windowStartMs = new Date(2026, 11, 26, 14, 0, 0).getTime();
    const scheduled = buildScheduledReminders(events, BASE_PREFERENCES, windowStartMs);

    expect(scheduled).toHaveLength(2);
    expect(scheduled[0].tag).toHaveLength(16);
    expect(scheduled[0].tag).toBe(buildNotificationTag(scheduled[0].id));
    expect(scheduled[0].title).toBe('Reunión: Revisión mensual');
    expect(scheduled[0].body).toContain('En 30 min · 15:00');
    expect(scheduled[1].body).toContain('Es hora (15:00)');
  });

  it('formats concise summaries for individual timed and all-day reminder rules', () => {
    expect(formatReminderSummary(null, true)).toBe('Sin avisos');
    expect(
      formatReminderSummary(
        {
          enabled: true,
          items: [
            { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
            { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
        true,
      ),
    ).toBe('1 d · 30 min · hora exacta');
    expect(
      formatReminderSummary(
        {
          enabled: true,
          items: [
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
            { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
          ],
        },
        false,
      ),
    ).toBe('2 avisos durante el día');
  });
});
