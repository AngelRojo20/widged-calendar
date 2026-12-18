import { describe, expect, it } from 'vitest';
import { MAX_NOTES_LENGTH, MAX_TITLE_LENGTH } from '../constants/events';
import {
  DEFAULT_THEME_ID,
  MAX_OPACITY_PERCENT,
  MIN_OPACITY_PERCENT,
} from '../constants/themes';
import {
  clampOpacity,
  normalizeThemeId,
  validateEventInput,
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
});
