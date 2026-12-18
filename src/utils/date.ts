import {
  CALENDAR_GRID_CELL_COUNT,
  DATE_PAD_CHAR,
  DATE_PAD_LENGTH,
  FULL_WEEKDAY_NAMES,
  MAX_MONTH_INDEX,
  MIN_MONTH_INDEX,
  MONDAY_OFFSET,
  MONTH_NAMES,
  SUNDAY_INDEX,
} from '../constants/calendar';
import type { CalendarDayCell, CalendarEvent } from '../types/widget';

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(DATE_PAD_LENGTH, DATE_PAD_CHAR);
  const day = String(date.getDate()).padStart(DATE_PAD_LENGTH, DATE_PAD_CHAR);
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(referenceDate: Date = new Date()): string {
  return formatDateKey(referenceDate);
}

export function parseDateKey(dateKey: string): Date {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  return new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
}

export function getMondayBasedWeekday(dayOfWeek: number): number {
  return dayOfWeek === SUNDAY_INDEX ? MONDAY_OFFSET : dayOfWeek - 1;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  todayKey: string,
): CalendarDayCell[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const leadingEmptyCount = getMondayBasedWeekday(firstDayOfMonth.getDay());
  const gridStartDate = new Date(year, monthIndex, 1 - leadingEmptyCount);

  const cells: CalendarDayCell[] = [];
  for (let offset = 0; offset < CALENDAR_GRID_CELL_COUNT; offset += 1) {
    const cellDate = new Date(
      gridStartDate.getFullYear(),
      gridStartDate.getMonth(),
      gridStartDate.getDate() + offset,
    );
    const dateKey = formatDateKey(cellDate);
    cells.push({
      dateKey,
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === monthIndex,
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  delta: number,
): { year: number; monthIndex: number } {
  const target = new Date(year, monthIndex + delta, 1);
  return {
    year: target.getFullYear(),
    monthIndex: Math.min(
      MAX_MONTH_INDEX,
      Math.max(MIN_MONTH_INDEX, target.getMonth()),
    ),
  };
}

export function formatMonthHeading(year: number, monthIndex: number): string {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatSelectedDateHeading(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const weekday = FULL_WEEKDAY_NAMES[date.getDay()];
  const day = date.getDate();
  const month = MONTH_NAMES[date.getMonth()].toLowerCase();
  return `${weekday}, ${day} de ${month}`;
}

/** Ordena eventos del día: primero con hora ascendente, luego sin hora, y al final los completados */
export function sortDayEvents(events: readonly CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }
    const aHasTime = a.time.length > 0;
    const bHasTime = b.time.length > 0;
    if (aHasTime && bHasTime && a.time !== b.time) {
      return a.time.localeCompare(b.time);
    }
    if (aHasTime !== bHasTime) {
      return aHasTime ? -1 : 1;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}
