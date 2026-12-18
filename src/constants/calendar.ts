export const WEEKDAY_LABELS = [
  'Lu',
  'Ma',
  'Mi',
  'Ju',
  'Vi',
  'Sá',
  'Do',
] as const;

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const FULL_WEEKDAY_NAMES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

export const DAYS_PER_WEEK = 7;
export const CALENDAR_GRID_ROWS = 6;
export const CALENDAR_GRID_CELL_COUNT = DAYS_PER_WEEK * CALENDAR_GRID_ROWS;
export const SUNDAY_INDEX = 0;
export const MONDAY_OFFSET = 6;
export const MIN_MONTH_INDEX = 0;
export const MAX_MONTH_INDEX = 11;
export const DATE_PAD_LENGTH = 2;
export const DATE_PAD_CHAR = '0';
