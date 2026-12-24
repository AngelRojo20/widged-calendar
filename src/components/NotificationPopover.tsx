import { useState } from 'react';
import { MIN_ACTIVE_WINDOW_SPAN_MINUTES } from '../constants/notifications';
import type { NotificationPreferences } from '../types/widget';
import { formatReminderSummary } from '../utils/notifications';
import { timeStringToMinutes } from '../utils/validation';
import { CloseIcon } from './Icons';
import { ReminderRuleEditor } from './ReminderRuleEditor';

interface NotificationPopoverProps {
  preferences: NotificationPreferences;
  testFeedback: string | null;
  nativeSchedulingSupported: boolean;
  onUpdatePreferences: (
    updater: (current: NotificationPreferences) => NotificationPreferences,
  ) => void;
  onTestNotification: () => void;
  onClose: () => void;
}

export function NotificationPopover({
  preferences,
  testFeedback,
  nativeSchedulingSupported,
  onUpdatePreferences,
  onTestNotification,
  onClose,
}: NotificationPopoverProps) {
  const [windowError, setWindowError] = useState<string | null>(null);
  const { defaultRule } = preferences;

  function handleWindowChange(
    field: 'activeWindowStart' | 'activeWindowEnd',
    value: string,
  ) {
    const nextStart =
      field === 'activeWindowStart' ? value : preferences.activeWindowStart;
    const nextEnd =
      field === 'activeWindowEnd' ? value : preferences.activeWindowEnd;

    const startMinutes = timeStringToMinutes(nextStart);
    const endMinutes = timeStringToMinutes(nextEnd);
    if (
      startMinutes === null ||
      endMinutes === null ||
      endMinutes - startMinutes < MIN_ACTIVE_WINDOW_SPAN_MINUTES
    ) {
      setWindowError('La franja diaria debe tener al menos 1 hora de duración.');
      return;
    }

    setWindowError(null);
    onUpdatePreferences((current) => ({
      ...current,
      activeWindowStart: nextStart,
      activeWindowEnd: nextEnd,
    }));
  }

  return (
    <section
      className="theme-popover notification-popover"
      role="dialog"
      aria-label="Configuración de notificaciones"
    >
      <div className="popover-heading">
        <span>Notificaciones</span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cerrar ajustes de notificaciones"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <div className="autostart-control is-top">
        <div className="autostart-text">
          <span className="autostart-label">Activar recordatorios</span>
          <span className="autostart-hint">
            {preferences.enabled ? 'Avisos activos' : 'Todos los avisos silenciados'}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={preferences.enabled}
          aria-label="Activar recordatorios"
          className={`toggle-switch ${preferences.enabled ? 'is-on' : ''}`}
          onClick={() =>
            onUpdatePreferences((current) => ({
              ...current,
              enabled: !current.enabled,
            }))
          }
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className={`notif-group ${preferences.enabled ? '' : 'is-dimmed'}`}>
        <div className="notif-group-header">
          <span className="autostart-label">Regla por defecto</span>
          <span className="notif-summary-chip">
            {formatReminderSummary(defaultRule, true)}
          </span>
        </div>

        <ReminderRuleEditor
          rule={defaultRule}
          mode="timed"
          onChange={(nextRule) =>
            onUpdatePreferences((current) => ({
              ...current,
              defaultRule: nextRule,
            }))
          }
        />
      </div>

      <div className={`notif-group ${preferences.enabled ? '' : 'is-dimmed'}`}>
        <div className="notif-group-header">
          <span className="autostart-label">Pendientes sin hora</span>
        </div>
        <span className="autostart-hint">
          Se reparten dentro de tu franja diaria activa
        </span>

        <div className="window-time-grid">
          <label className="mini-field">
            <span className="mini-label">Desde</span>
            <input
              type="time"
              className="mini-input"
              aria-label="Inicio de franja diaria"
              value={preferences.activeWindowStart}
              onChange={(event) =>
                handleWindowChange('activeWindowStart', event.target.value)
              }
            />
          </label>
          <label className="mini-field">
            <span className="mini-label">Hasta</span>
            <input
              type="time"
              className="mini-input"
              aria-label="Fin de franja diaria"
              value={preferences.activeWindowEnd}
              onChange={(event) =>
                handleWindowChange('activeWindowEnd', event.target.value)
              }
            />
          </label>
        </div>
        {windowError && (
          <p className="form-error" role="alert">
            {windowError}
          </p>
        )}
      </div>

      <div className="autostart-control">
        <div className="autostart-text">
          <span className="autostart-label">Seguir en bandeja al cerrar</span>
          <span className="autostart-hint">
            Ocultar junto al reloj al pulsar X
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={preferences.minimizeToTrayOnClose}
          aria-label="Seguir en bandeja al cerrar"
          className={`toggle-switch ${preferences.minimizeToTrayOnClose ? 'is-on' : ''}`}
          onClick={() =>
            onUpdatePreferences((current) => ({
              ...current,
              minimizeToTrayOnClose: !current.minimizeToTrayOnClose,
            }))
          }
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className="autostart-control">
        <div className="autostart-text">
          <span className="autostart-label">Comprobar avisos</span>
          <span className="autostart-hint">
            {testFeedback ??
              (nativeSchedulingSupported
                ? 'Cola nativa de Windows activa'
                : 'Envía un aviso de prueba')}
          </span>
        </div>
        <button
          type="button"
          className="update-pill-btn is-accent"
          onClick={onTestNotification}
        >
          Probar
        </button>
      </div>
    </section>
  );
}
