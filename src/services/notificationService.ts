import { OS_BACKUP_DELAY_MS } from '../constants/notifications';
import type { ScheduledReminderItem } from '../utils/notifications';
import { isTauriRuntime } from './storageService';

export const NOTIFICATION_CLICKED_EVENT = 'notification-clicked';

export interface SyncScheduleResult {
  scheduledCount: number;
  nativeSchedulingSupported: boolean;
  warning: string | null;
}

export interface NotificationClickPayload {
  eventId: string;
  dateKey: string;
}

export interface ImmediateNotificationRequest {
  cancelTag: string | null;
  eventId: string;
  dateKey: string;
  title: string;
  body: string;
}

export interface DeliveryResult {
  deliveredNatively: boolean;
  error: string | null;
}

export async function syncNativeScheduledNotifications(
  items: readonly ScheduledReminderItem[],
): Promise<SyncScheduleResult> {
  if (!isTauriRuntime()) {
    return {
      scheduledCount: 0,
      nativeSchedulingSupported: false,
      warning: null,
    };
  }

  const { invoke } = await import('@tauri-apps/api/core');
  // Desfasamos el respaldo nativo unos segundos para que la app activa despache primero sin duplicados
  const payload = items.map((item) => ({
    tag: item.tag,
    eventId: item.eventId,
    dateKey: item.dateKey,
    fireAtMs: item.fireAtMs + OS_BACKUP_DELAY_MS,
    title: item.title,
    body: item.body,
  }));

  return invoke<SyncScheduleResult>('sync_scheduled_notifications', {
    items: payload,
  });
}

export async function showImmediateNotification(
  request: ImmediateNotificationRequest,
  requestWebPermission: boolean = false,
): Promise<DeliveryResult> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('show_reminder_notification', {
        payload: {
          cancelTag: request.cancelTag,
          eventId: request.eventId,
          dateKey: request.dateKey,
          title: request.title,
          body: request.body,
        },
      });
      return { deliveredNatively: true, error: null };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error de notificación nativa';
      return { deliveredNatively: false, error: message };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(request.title, { body: request.body });
        return { deliveredNatively: true, error: null };
      }
      if (requestWebPermission && Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          new Notification(request.title, { body: request.body });
          return { deliveredNatively: true, error: null };
        }
      }
    } catch {
      // En entornos restringidos o pruebas usamos el aviso interno del widget
    }
  }

  return { deliveredNatively: false, error: null };
}

export async function subscribeToNotificationClicks(
  onClick: (payload: NotificationClickPayload) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  const { listen } = await import('@tauri-apps/api/event');
  return listen<NotificationClickPayload>(NOTIFICATION_CLICKED_EVENT, (event) => {
    if (event.payload && typeof event.payload.dateKey === 'string') {
      onClick(event.payload);
    }
  });
}
