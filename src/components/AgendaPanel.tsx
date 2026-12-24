import { useState } from 'react';
import { EVENT_TYPES, EVENT_TYPE_LABELS } from '../constants/events';
import type { CalendarEvent, NotificationPreferences } from '../types/widget';
import { formatSelectedDateHeading } from '../utils/date';
import {
  formatReminderSummary,
  resolveEffectiveReminderRule,
} from '../utils/notifications';
import {
  BellIcon,
  CalendarClockIcon,
  CheckIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from './Icons';

interface AgendaPanelProps {
  selectedDateKey: string;
  events: readonly CalendarEvent[];
  notificationPreferences: NotificationPreferences;
  onAddClick: () => void;
  onEditClick: (event: CalendarEvent) => void;
  onToggleComplete: (eventId: string) => void;
  onDelete: (eventId: string) => void;
}

function buildDaySummary(events: readonly CalendarEvent[]): string {
  if (events.length === 0) {
    return 'Día libre de actividades';
  }
  const meetings = events.filter(
    (item) => item.type === EVENT_TYPES.MEETING,
  ).length;
  const tasks = events.length - meetings;
  const parts: string[] = [];
  if (meetings > 0) {
    parts.push(`${meetings} ${meetings === 1 ? 'reunión' : 'reuniones'}`);
  }
  if (tasks > 0) {
    parts.push(`${tasks} ${tasks === 1 ? 'pendiente' : 'pendientes'}`);
  }
  return parts.join(' · ');
}

export function AgendaPanel({
  selectedDateKey,
  events,
  notificationPreferences,
  onAddClick,
  onEditClick,
  onToggleComplete,
  onDelete,
}: AgendaPanelProps) {
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );

  return (
    <section className="agenda-section" aria-label="Agenda del día">
      <div className="agenda-header">
        <div className="agenda-date-block">
          <h2 className="agenda-date-title">
            {formatSelectedDateHeading(selectedDateKey)}
          </h2>
          <p className="agenda-summary">{buildDaySummary(events)}</p>
        </div>

        <button type="button" className="add-event-btn" onClick={onAddClick}>
          <PlusIcon />
          <span>Nuevo</span>
        </button>
      </div>

      {events.length === 0 ? (
        <div className="agenda-empty">
          <p className="agenda-empty-title">Sin reuniones ni pendientes</p>
          <p className="agenda-empty-hint">
            Toca &ldquo;Nuevo&rdquo; para organizar este día.
          </p>
        </div>
      ) : (
        <div className="agenda-list">
          {events.map((item) => {
            const isTask = item.type === EVENT_TYPES.TASK;
            const isConfirming = confirmingDeleteId === item.id;
            const effectiveReminder = resolveEffectiveReminderRule(
              item,
              notificationPreferences,
            );
            const reminderTitle = effectiveReminder
              ? formatReminderSummary(effectiveReminder, item.time.length > 0)
              : '';

            return (
              <article
                key={item.id}
                className={`event-card ${item.completed ? 'is-completed' : ''}`}
              >
                {isTask ? (
                  <button
                    type="button"
                    className={`event-check-btn ${item.completed ? 'is-checked' : ''}`}
                    aria-label={
                      item.completed
                        ? `Marcar ${item.title} como pendiente`
                        : `Marcar ${item.title} como completado`
                    }
                    aria-pressed={item.completed}
                    onClick={() => onToggleComplete(item.id)}
                  >
                    {item.completed && <CheckIcon />}
                  </button>
                ) : (
                  <span className="event-meeting-marker" aria-hidden="true">
                    <CalendarClockIcon />
                  </span>
                )}

                <div className="event-body">
                  <div className="event-top-row">
                    <span
                      className={`event-type-pill ${isTask ? 'is-task' : 'is-meeting'}`}
                    >
                      {EVENT_TYPE_LABELS[item.type]}
                    </span>
                    {item.time && <span className="event-time">{item.time}</span>}
                    {effectiveReminder && (
                      <span
                        className="event-reminder-badge"
                        title={reminderTitle}
                        aria-label={reminderTitle}
                      >
                        <BellIcon width="10" height="10" />
                        <span>{effectiveReminder.items.length}</span>
                      </span>
                    )}
                  </div>
                  <p className="event-title">{item.title}</p>
                  {item.notes && <p className="event-notes">{item.notes}</p>}
                </div>

                <div className="event-actions">
                  {isConfirming ? (
                    <div className="confirm-delete-row">
                      <button
                        type="button"
                        className="confirm-chip is-danger"
                        aria-label={`Confirmar eliminar ${item.title}`}
                        onClick={() => {
                          onDelete(item.id);
                          setConfirmingDeleteId(null);
                        }}
                      >
                        Sí
                      </button>
                      <button
                        type="button"
                        className="confirm-chip is-neutral"
                        onClick={() => setConfirmingDeleteId(null)}
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="event-action-btn"
                        aria-label={`Editar ${item.title}`}
                        title="Editar"
                        onClick={() => onEditClick(item)}
                      >
                        <EditIcon />
                      </button>
                      <button
                        type="button"
                        className="event-action-btn is-danger"
                        aria-label={`Eliminar ${item.title}`}
                        title="Eliminar"
                        onClick={() => setConfirmingDeleteId(item.id)}
                      >
                        <TrashIcon />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
