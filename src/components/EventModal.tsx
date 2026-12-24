import { useMemo, useState, type FormEvent } from 'react';
import {
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
} from '../constants/events';
import {
  EXACT_LEAD_TIME_VALUE,
  REMINDER_UNITS,
} from '../constants/notifications';
import type {
  CalendarEvent,
  EventFormInput,
  EventType,
  NotificationPreferences,
  ReminderRule,
} from '../types/widget';
import {
  computeReminderTimestamps,
  formatReminderSummary,
  formatSchedulePreviewLabels,
} from '../utils/notifications';
import { validateEventInput } from '../utils/validation';
import { CloseIcon } from './Icons';
import { ReminderRuleEditor } from './ReminderRuleEditor';

type ReminderSelectionMode = 'default' | 'custom' | 'off';

interface EventModalProps {
  selectedDateKey: string;
  initialEvent: CalendarEvent | null;
  notificationPreferences: NotificationPreferences;
  onSave: (input: EventFormInput) => void;
  onClose: () => void;
}

function deriveInitialReminderMode(
  initialEvent: CalendarEvent | null,
): ReminderSelectionMode {
  if (!initialEvent || initialEvent.reminder === null) {
    return 'default';
  }
  return initialEvent.reminder.enabled ? 'custom' : 'off';
}

function cloneRuleItems(rule: ReminderRule): ReminderRule {
  return {
    enabled: true,
    items: rule.items.map((item) => ({ ...item })),
  };
}

export function EventModal({
  selectedDateKey,
  initialEvent,
  notificationPreferences,
  onSave,
  onClose,
}: EventModalProps) {
  const [type, setType] = useState<EventType>(
    initialEvent?.type ?? EVENT_TYPES.TASK,
  );
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [time, setTime] = useState(initialEvent?.time ?? '');
  const [notes, setNotes] = useState(initialEvent?.notes ?? '');
  const [reminderMode, setReminderMode] = useState<ReminderSelectionMode>(() =>
    deriveInitialReminderMode(initialEvent),
  );
  const [customRule, setCustomRule] = useState<ReminderRule>(() =>
    initialEvent?.reminder
      ? cloneRuleItems(initialEvent.reminder)
      : cloneRuleItems(notificationPreferences.defaultRule),
  );
  const [error, setError] = useState<string | null>(null);

  const isEditing = initialEvent !== null;
  const hasEventTime = time.trim().length > 0;
  const effectiveDateKey = initialEvent?.date ?? selectedDateKey;

  const resolvedRuleForSave: ReminderRule | null = useMemo(() => {
    if (reminderMode === 'default') {
      return null;
    }
    if (reminderMode === 'off') {
      return {
        enabled: false,
        items: notificationPreferences.defaultRule.items.map((item) => ({
          ...item,
        })),
      };
    }
    if (!hasEventTime) {
      return {
        enabled: true,
        items: customRule.items.map((item) =>
          item.leadTimeUnit === REMINDER_UNITS.DAYS
            ? { ...item }
            : {
                leadTimeValue: EXACT_LEAD_TIME_VALUE,
                leadTimeUnit: REMINDER_UNITS.EXACT,
              },
        ),
      };
    }
    return {
      enabled: true,
      items: customRule.items.map((item) => ({ ...item })),
    };
  }, [
    customRule,
    hasEventTime,
    notificationPreferences.defaultRule.items,
    reminderMode,
  ]);

  const previewLabels = useMemo(() => {
    const previewDates = computeReminderTimestamps(
      {
        date: effectiveDateKey,
        time: time.trim(),
        completed: false,
        reminder: resolvedRuleForSave,
      },
      { ...notificationPreferences, enabled: true },
    );
    return formatSchedulePreviewLabels(previewDates, effectiveDateKey);
  }, [effectiveDateKey, notificationPreferences, resolvedRuleForSave, time]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateEventInput({
      title,
      time,
      type,
      notes,
      reminder: resolvedRuleForSave,
    });
    if (!validation.valid) {
      setError(validation.error);
      return;
    }
    onSave(validation.sanitized);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Editar actividad' : 'Nueva actividad'}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">
            {isEditing ? 'Editar actividad' : 'Nueva actividad'}
          </h3>
          <button
            type="button"
            className="icon-btn"
            aria-label="Cerrar formulario"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <form className="event-form" onSubmit={handleSubmit} noValidate>
          <div className="segmented-control" role="group" aria-label="Tipo de actividad">
            <button
              type="button"
              className={`segment-btn ${type === EVENT_TYPES.MEETING ? 'is-active' : ''}`}
              aria-pressed={type === EVENT_TYPES.MEETING}
              onClick={() => setType(EVENT_TYPES.MEETING)}
            >
              {EVENT_TYPE_LABELS.meeting}
            </button>
            <button
              type="button"
              className={`segment-btn ${type === EVENT_TYPES.TASK ? 'is-active' : ''}`}
              aria-pressed={type === EVENT_TYPES.TASK}
              onClick={() => setType(EVENT_TYPES.TASK)}
            >
              {EVENT_TYPE_LABELS.task}
            </button>
          </div>

          <div className="form-field">
            <label htmlFor="event-title-input" className="form-label">
              Título
            </label>
            <input
              id="event-title-input"
              type="text"
              className="form-input"
              placeholder={
                type === EVENT_TYPES.MEETING
                  ? 'Ej. Reunión de seguimiento'
                  : 'Ej. Enviar informe semanal'
              }
              maxLength={MAX_TITLE_LENGTH}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-time-input" className="form-label">
              {type === EVENT_TYPES.MEETING
                ? 'Hora (opcional, recomendada)'
                : 'Hora (opcional)'}
            </label>
            <input
              id="event-time-input"
              type="time"
              className="form-input"
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                if (error) setError(null);
              }}
            />
          </div>

          <div className="form-field">
            <span className="form-label">Recordatorios (máx. 3)</span>
            <div
              className="segmented-control is-triple"
              role="group"
              aria-label="Modo de recordatorio"
            >
              <button
                type="button"
                className={`segment-btn is-compact ${reminderMode === 'default' ? 'is-active' : ''}`}
                aria-pressed={reminderMode === 'default'}
                onClick={() => setReminderMode('default')}
              >
                Por defecto
              </button>
              <button
                type="button"
                className={`segment-btn is-compact ${reminderMode === 'custom' ? 'is-active' : ''}`}
                aria-pressed={reminderMode === 'custom'}
                onClick={() => setReminderMode('custom')}
              >
                Personalizar
              </button>
              <button
                type="button"
                className={`segment-btn is-compact ${reminderMode === 'off' ? 'is-active' : ''}`}
                aria-pressed={reminderMode === 'off'}
                onClick={() => setReminderMode('off')}
              >
                Sin avisos
              </button>
            </div>

            {reminderMode === 'custom' && (
              <div className="reminder-box">
                <ReminderRuleEditor
                  rule={customRule}
                  mode={hasEventTime ? 'timed' : 'all-day'}
                  onChange={(nextRule) => {
                    setCustomRule(nextRule);
                    if (error) setError(null);
                  }}
                />
                {!hasEventTime && (
                  <span className="reminder-hint">
                    Franja diaria: {notificationPreferences.activeWindowStart}–
                    {notificationPreferences.activeWindowEnd}
                  </span>
                )}
              </div>
            )}

            {reminderMode !== 'off' && (
              <div className="reminder-preview" aria-live="polite">
                {!notificationPreferences.enabled ? (
                  <span className="reminder-hint">
                    Las notificaciones globales están silenciadas.
                  </span>
                ) : previewLabels.length > 0 ? (
                  <>
                    <span className="reminder-preview-label">
                      {reminderMode === 'default'
                        ? `${formatReminderSummary(notificationPreferences.defaultRule, hasEventTime)}:`
                        : 'Horarios:'}
                    </span>
                    <span className="reminder-preview-times">
                      {previewLabels.join(' · ')}
                    </span>
                  </>
                ) : (
                  <span className="reminder-hint">Sin avisos programados.</span>
                )}
              </div>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="event-notes-input" className="form-label">
              Notas breves
            </label>
            <textarea
              id="event-notes-input"
              className="form-textarea"
              placeholder="Detalles, enlace o recordatorio rápido..."
              maxLength={MAX_NOTES_LENGTH}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              {isEditing ? 'Guardar cambios' : 'Agregar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
