import { useState, type FormEvent } from 'react';
import {
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
} from '../constants/events';
import type { CalendarEvent, EventFormInput, EventType } from '../types/widget';
import { validateEventInput } from '../utils/validation';
import { CloseIcon } from './Icons';

interface EventModalProps {
  initialEvent: CalendarEvent | null;
  onSave: (input: EventFormInput) => void;
  onClose: () => void;
}

export function EventModal({
  initialEvent,
  onSave,
  onClose,
}: EventModalProps) {
  const [type, setType] = useState<EventType>(
    initialEvent?.type ?? EVENT_TYPES.TASK,
  );
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [time, setTime] = useState(initialEvent?.time ?? '');
  const [notes, setNotes] = useState(initialEvent?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const isEditing = initialEvent !== null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateEventInput({ title, time, type, notes });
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
