import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  REMINDER_UNITS,
} from '../constants/notifications';
import {
  DEFAULT_WIDGET_DATA,
  LOCAL_STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
} from '../constants/storage';
import {
  loadWidgetData,
  parseWidgetData,
  saveWidgetData,
} from '../services/storageService';
import type { WidgetData } from '../types/widget';

describe('storageService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves and reloads events and preferences in localStorage', async () => {
    const sample: WidgetData = {
      version: STORAGE_SCHEMA_VERSION,
      events: [
        {
          id: 'evt-1',
          date: '2026-12-18',
          title: 'Team sync',
          time: '09:30',
          type: 'meeting',
          notes: 'Weekly check-in',
          completed: false,
          createdAt: '2026-12-18T08:00:00.000Z',
          reminder: {
            enabled: true,
            items: [
              { leadTimeValue: 1, leadTimeUnit: REMINDER_UNITS.DAYS },
              { leadTimeValue: 30, leadTimeUnit: REMINDER_UNITS.MINUTES },
              { leadTimeValue: 0, leadTimeUnit: REMINDER_UNITS.EXACT },
            ],
          },
        },
      ],
      preferences: {
        theme: 'lavender',
        opacity: 82,
        isPinned: true,
        autoStart: false,
        windowPosition: { x: 120, y: 80 },
        notifications: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          activeWindowStart: '09:00',
          activeWindowEnd: '19:00',
        },
      },
    };

    await saveWidgetData(sample);
    const loaded = await loadWidgetData();

    expect(loaded.warning).toBeNull();
    expect(loaded.data).toEqual(sample);
  });

  it('recovers gracefully with a warning when localStorage contains malformed JSON', async () => {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, '{broken-json');
    const loaded = await loadWidgetData();

    expect(loaded.warning).not.toBeNull();
    expect(loaded.data).toEqual(DEFAULT_WIDGET_DATA);
  });

  it('filters invalid event entries and clamps invalid preferences during parsing', () => {
    const raw = JSON.stringify({
      events: [
        { id: '', date: '2026-12-18', title: 'Missing id' },
        { id: 'ok-1', date: '2026-12-18', title: 'Valid task', time: '99:99' },
      ],
      preferences: {
        theme: 'non-existent',
        opacity: 10,
        isPinned: 1,
      },
    });

    const parsed = parseWidgetData(raw);
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0].time).toBe('');
    expect(parsed.events[0].reminder).toBeNull();
    expect(parsed.preferences.theme).toBe('rose-gold');
    expect(parsed.preferences.opacity).toBe(45);
    expect(parsed.preferences.isPinned).toBe(true);
    expect(parsed.preferences.autoStart).toBe(true);
    expect(parsed.preferences.notifications).toEqual(
      DEFAULT_NOTIFICATION_PREFERENCES,
    );
  });
});
