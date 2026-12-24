import { describe, expect, it } from 'vitest';
import { CALENDAR_GRID_CELL_COUNT } from '../constants/calendar';
import type { CalendarEvent } from '../types/widget';
import {
  buildMonthGrid,
  formatDateKey,
  formatMonthHeading,
  shiftMonth,
  sortDayEvents,
} from '../utils/date';

describe('date utilities', () => {
  it('formats local dates as YYYY-MM-DD with zero padding', () => {
    const date = new Date(2026, 0, 5);
    expect(formatDateKey(date)).toBe('2026-01-05');
  });

  it('builds a 42-cell Monday-first calendar grid and marks today', () => {
    // 1 de diciembre de 2026 es martes; la cuadrícula debe iniciar el lunes 30 de noviembre
    const cells = buildMonthGrid(2026, 11, '2026-12-18');
    expect(cells).toHaveLength(CALENDAR_GRID_CELL_COUNT);
    expect(cells[0].dateKey).toBe('2026-11-30');
    expect(cells[0].isCurrentMonth).toBe(false);
    expect(cells[1].dateKey).toBe('2026-12-01');
    expect(cells[1].isCurrentMonth).toBe(true);

    const todayCell = cells.find((cell) => cell.dateKey === '2026-12-18');
    expect(todayCell?.isToday).toBe(true);
  });

  it('shifts months cleanly across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 });
    expect(formatMonthHeading(2026, 11)).toBe('Diciembre 2026');
  });

  it('sorts daily events with timed pending first, untimed next, and completed last', () => {
    const events: CalendarEvent[] = [
      {
        id: '1',
        date: '2026-12-18',
        title: 'Completed early',
        time: '08:00',
        type: 'task',
        notes: '',
        completed: true,
        createdAt: '2026-12-18T08:00:00Z',
        reminder: null,
      },
      {
        id: '2',
        date: '2026-12-18',
        title: 'Untimed task',
        time: '',
        type: 'task',
        notes: '',
        completed: false,
        createdAt: '2026-12-18T08:01:00Z',
        reminder: null,
      },
      {
        id: '3',
        date: '2026-12-18',
        title: 'Afternoon meeting',
        time: '15:30',
        type: 'meeting',
        notes: '',
        completed: false,
        createdAt: '2026-12-18T08:02:00Z',
        reminder: null,
      },
      {
        id: '4',
        date: '2026-12-18',
        title: 'Morning meeting',
        time: '09:00',
        type: 'meeting',
        notes: '',
        completed: false,
        createdAt: '2026-12-18T08:03:00Z',
        reminder: null,
      },
    ];

    const sortedIds = sortDayEvents(events).map((item) => item.id);
    expect(sortedIds).toEqual(['4', '3', '2', '1']);
  });
});
