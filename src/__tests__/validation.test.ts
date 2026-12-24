import { describe, expect, it } from 'vitest';
import { MAX_NOTES_LENGTH, MAX_TITLE_LENGTH } from '../constants/events';
import {
  DEFAULT_ACTIVE_WINDOW_END,
  DEFAULT_ACTIVE_WINDOW_START,
  MAX_REMINDER_COUNT,
  MIN_REMINDER_COUNT,
  REMINDER_UNITS,
} from '../constants/notifications';
import {
  DEFAULT_THEME_ID,
  MAX_OPACITY_PERCENT,
  MIN_OPACITY_PERCENT,
} from '../constants/themes';
import {
  clampLeadTimeValue,
  clampOpacity,
  clampReminderCount,
  normalizeThemeId,
  sanitizeActiveWindow,
  sanitizeReminderRule,
  validateEventInput,
  validateReminderRule,
} from '../utils/validation';

describe('validation utilities', () => {
  it('rejects empty titles and accepts valid trimmed event input', () => {
    const emptyResult = validateEventInput({
      title: '   ',
      time: '',
      type: 'task',
      notes: '',
    });
    expect(emptyResult.valid).toBe(false);
    expect(emptyResult.error).not.toBeNull();

    const okResult = validateEventInput({
      title: '  Design review  ',
      time: '10:30',
      type: 'meeting',
      notes: '  Bring slides  ',
    });
    expect(okResult.valid).toBe(true);
    expect(okResult.sanitized).toEqual({
      title: 'Design review',
      time: '10:30',
      type: 'meeting',
      notes: 'Bring slides',
    });
  });

  it('rejects oversized title, oversized notes, and invalid time format', () => {
    expect(
      validateEventInput({
        title: 'a'.repeat(MAX_TITLE_LENGTH + 1),
        time: '',
        type: 'task',
        notes: '',
      }).valid,
    ).toBe(false);

    expect(
      validateEventInput({
        title: 'Valid',
        time: '25:99',
        type: 'meeting',
        notes: '',
      }).valid,
    ).toBe(false);

    expect(
      validateEventInput({
        title: 'Valid',
        time: '',
        type: 'task',
        notes: 'x'.repeat(MAX_NOTES_LENGTH + 1),
      }).valid,
    ).toBe(false);
  });

  it('clamps opacity within safe visible bounds and normalizes unknown themes', () => {
    expect(clampOpacity(0)).toBe(MIN_OPACITY_PERCENT);
    expect(clampOpacity(150)).toBe(MAX_OPACITY_PERCENT);
    expect(clampOpacity(78.6)).toBe(79);
    expect(clampOpacity(Number.NaN)).toBe(MAX_OPACITY_PERCENT);

    expect(normalizeThemeId('plum-night')).toBe('plum-night');
    expect(normalizeThemeId('unknown-theme')).toBe(DEFAULT_THEME_ID);
  });

  it('validates and clamps individual reminder rules, legacy migrations, and active windows', () => {
    expect(clampReminderCount(0)).toBe(MIN_REMINDER_COUNT);
    expect(clampReminderCount(99)).toBe(MAX_REMINDER_COUNT);
    expect(clampLeadTimeValue(-5, REMINDER_UNITS.MINUTES)).toBe(1);
    expect(clampLeadTimeValue(500, REMINDER_UNITS.DAYS)).toBe(30);
    expect(clampLeadTimeValue(15, REMINDER_UNITS.EXACT)).toBe(0);

    expect(
      validateReminderRule({
        enabled: true,
        items: [],
      }),
    ).not.toBeNull();

    expect(
      validateReminderRule({
        enabled: true,
        items: [
          { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
          { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
          { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
        ],
      }),
    ).toBeNull();

    // Migra el formato agrupado previo a máximo 3 avisos individuales
    const migrated = sanitizeReminderRule({
      enabled: true,
      count: 3,
      leadTimeValue: 60,
      leadTimeUnit: 'minutes',
      includeAtEventTime: true,
    });
    expect(migrated).toEqual({
      enabled: true,
      items: [
        { leadTimeValue: 60, leadTimeUnit: REMINDER_UNITS.MINUTES },
        { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
        { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
      ],
    });

    expect(sanitizeActiveWindow('21:00', '09:00')).toEqual({
      start: DEFAULT_ACTIVE_WINDOW_START,
      end: DEFAULT_ACTIVE_WINDOW_END,
    });
    expect(sanitizeActiveWindow('09:00', '18:30')).toEqual({
      start: '09:00',
      end: '18:30',
    });
  });
});
