import {
  DEFAULT_LEAD_VALUE_BY_UNIT,
  EXACT_LEAD_TIME_VALUE,
  MAX_LEAD_TIME_BY_UNIT,
  MIN_LEAD_TIME_VALUE,
  PRESET_ALL_DAY_ENTRIES,
  PRESET_TIMED_ENTRIES,
  REMINDER_COUNT_OPTIONS,
  REMINDER_UNITS,
} from '../constants/notifications';
import type { ReminderEntry, ReminderRule, ReminderUnit } from '../types/widget';
import { clampLeadTimeValue } from '../utils/validation';

interface ReminderRuleEditorProps {
  rule: ReminderRule;
  mode: 'timed' | 'all-day';
  onChange: (nextRule: ReminderRule) => void;
}

const TIMED_UNIT_OPTIONS: ReadonlyArray<{ value: ReminderUnit; label: string }> = [
  { value: REMINDER_UNITS.MINUTES, label: 'min antes' },
  { value: REMINDER_UNITS.HOURS, label: 'h antes' },
  { value: REMINDER_UNITS.DAYS, label: 'días antes' },
  { value: REMINDER_UNITS.EXACT, label: 'Hora exacta' },
];

const ALL_DAY_UNIT_OPTIONS: ReadonlyArray<{ value: ReminderUnit; label: string }> = [
  { value: REMINDER_UNITS.EXACT, label: 'Mismo día' },
  { value: REMINDER_UNITS.DAYS, label: 'días antes' },
];

function isSameEntry(a: ReminderEntry, b: ReminderEntry): boolean {
  return (
    a.leadTimeUnit === b.leadTimeUnit && a.leadTimeValue === b.leadTimeValue
  );
}

function pickNextPreset(
  existing: readonly ReminderEntry[],
  mode: 'timed' | 'all-day',
): ReminderEntry {
  const pool =
    mode === 'timed' ? PRESET_TIMED_ENTRIES : PRESET_ALL_DAY_ENTRIES;
  const unused = pool.find(
    (candidate) => !existing.some((item) => isSameEntry(item, candidate)),
  );
  if (unused) {
    return { ...unused };
  }
  return { ...pool[existing.length % pool.length] };
}

function normalizeEntryForMode(
  entry: ReminderEntry,
  mode: 'timed' | 'all-day',
): ReminderEntry {
  if (mode === 'all-day' && entry.leadTimeUnit !== REMINDER_UNITS.DAYS) {
    return {
      leadTimeValue: EXACT_LEAD_TIME_VALUE,
      leadTimeUnit: REMINDER_UNITS.EXACT,
    };
  }
  return entry;
}

export function ReminderRuleEditor({
  rule,
  mode,
  onChange,
}: ReminderRuleEditorProps) {
  const unitOptions =
    mode === 'timed' ? TIMED_UNIT_OPTIONS : ALL_DAY_UNIT_OPTIONS;
  const visibleItems = rule.items.map((item) =>
    normalizeEntryForMode(item, mode),
  );
  const currentCount = visibleItems.length;

  function handleSelectCount(targetCount: number) {
    if (targetCount === currentCount) {
      return;
    }
    if (targetCount < currentCount) {
      onChange({
        ...rule,
        items: visibleItems.slice(0, targetCount),
      });
      return;
    }

    const nextItems = [...visibleItems];
    while (nextItems.length < targetCount) {
      nextItems.push(pickNextPreset(nextItems, mode));
    }
    onChange({
      ...rule,
      items: nextItems,
    });
  }

  function handleChangeEntryValue(index: number, rawValue: string) {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const nextItems = visibleItems.map((item, idx) =>
      idx === index
        ? {
            ...item,
            leadTimeValue: clampLeadTimeValue(parsed, item.leadTimeUnit),
          }
        : item,
    );
    onChange({ ...rule, items: nextItems });
  }

  function handleChangeEntryUnit(index: number, nextUnit: ReminderUnit) {
    const nextItems = visibleItems.map((item, idx) => {
      if (idx !== index) {
        return item;
      }
      if (nextUnit === REMINDER_UNITS.EXACT) {
        return {
          leadTimeValue: EXACT_LEAD_TIME_VALUE,
          leadTimeUnit: REMINDER_UNITS.EXACT,
        };
      }
      const nextValue =
        item.leadTimeUnit === REMINDER_UNITS.EXACT
          ? DEFAULT_LEAD_VALUE_BY_UNIT[nextUnit]
          : clampLeadTimeValue(item.leadTimeValue, nextUnit);
      return {
        leadTimeValue: nextValue,
        leadTimeUnit: nextUnit,
      };
    });
    onChange({ ...rule, items: nextItems });
  }

  return (
    <div className="reminder-editor">
      <div className="reminder-count-row">
        <span className="mini-label">Cantidad de avisos</span>
        <div
          className="count-pill-group"
          role="group"
          aria-label="Cantidad de avisos"
        >
          {REMINDER_COUNT_OPTIONS.map((countOption) => (
            <button
              key={countOption}
              type="button"
              className={`count-pill-btn ${currentCount === countOption ? 'is-active' : ''}`}
              aria-pressed={currentCount === countOption}
              aria-label={
                countOption === 1 ? '1 aviso' : `${countOption} avisos`
              }
              onClick={() => handleSelectCount(countOption)}
            >
              {countOption}
            </button>
          ))}
        </div>
      </div>

      <div className="reminder-entry-list">
        {visibleItems.map((entry, index) => {
          const itemNumber = index + 1;
          const isExact = entry.leadTimeUnit === REMINDER_UNITS.EXACT;
          const maxForUnit = MAX_LEAD_TIME_BY_UNIT[entry.leadTimeUnit];

          return (
            <div
              key={itemNumber}
              className={`reminder-entry-row ${isExact ? 'is-exact' : ''}`}
            >
              <span className="reminder-entry-badge">Aviso {itemNumber}</span>

              {!isExact && (
                <input
                  type="number"
                  className="mini-input reminder-value-input"
                  aria-label={`Valor aviso ${itemNumber}`}
                  min={MIN_LEAD_TIME_VALUE}
                  max={maxForUnit}
                  value={entry.leadTimeValue}
                  onChange={(event) =>
                    handleChangeEntryValue(index, event.target.value)
                  }
                />
              )}

              <select
                className="mini-select reminder-unit-select"
                aria-label={`Periodo aviso ${itemNumber}`}
                value={entry.leadTimeUnit}
                onChange={(event) =>
                  handleChangeEntryUnit(index, event.target.value as ReminderUnit)
                }
              >
                {unitOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
