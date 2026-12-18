import { WEEKDAY_LABELS } from '../constants/calendar';
import type { CalendarDayCell } from '../types/widget';
import { formatMonthHeading } from '../utils/date';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

export interface DayIndicatorSummary {
  hasMeeting: boolean;
  hasTask: boolean;
}

interface CalendarMonthProps {
  year: number;
  monthIndex: number;
  cells: readonly CalendarDayCell[];
  selectedDateKey: string;
  indicatorsByDate: ReadonlyMap<string, DayIndicatorSummary>;
  onSelectDate: (dateKey: string, isCurrentMonth: boolean) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToToday: () => void;
}

export function CalendarMonth({
  year,
  monthIndex,
  cells,
  selectedDateKey,
  indicatorsByDate,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onGoToToday,
}: CalendarMonthProps) {
  return (
    <section className="calendar-section" aria-label="Calendario mensual">
      <div className="calendar-header">
        <h1 className="calendar-title">
          {formatMonthHeading(year, monthIndex)}
        </h1>

        <div className="calendar-nav">
          <button type="button" className="today-btn" onClick={onGoToToday}>
            Hoy
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Mes anterior"
            onClick={onPrevMonth}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Mes siguiente"
            onClick={onNextMonth}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </div>

      <div className="weekday-row" aria-hidden="true">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="weekday-label">
            {label}
          </span>
        ))}
      </div>

      <div className="days-grid" role="grid">
        {cells.map((cell) => {
          const isSelected = cell.dateKey === selectedDateKey;
          const summary = indicatorsByDate.get(cell.dateKey);
          const classNames = ['day-cell'];
          if (!cell.isCurrentMonth) classNames.push('is-outside');
          if (cell.isToday) classNames.push('is-today');
          if (isSelected) classNames.push('is-selected');

          return (
            <button
              key={cell.dateKey}
              type="button"
              className={classNames.join(' ')}
              aria-label={`Día ${cell.dateKey}`}
              aria-pressed={isSelected}
              aria-current={cell.isToday ? 'date' : undefined}
              onClick={() => onSelectDate(cell.dateKey, cell.isCurrentMonth)}
            >
              <span>{cell.dayNumber}</span>
              <span className="day-indicators" aria-hidden="true">
                {summary?.hasMeeting && <span className="day-dot is-meeting" />}
                {summary?.hasTask && <span className="day-dot is-task" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
