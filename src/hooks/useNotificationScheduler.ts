import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DELIVERED_NOTIFICATIONS_STORAGE_KEY,
  DELIVERED_RETENTION_MS,
  FALLBACK_MISSED_WINDOW_MS,
  INTERACTIVE_DISPATCH_GRACE_MS,
  SCHEDULER_POLL_INTERVAL_MS,
} from '../constants/notifications';
import {
  showImmediateNotification,
  subscribeToNotificationClicks,
  syncNativeScheduledNotifications,
  type NotificationClickPayload,
} from '../services/notificationService';
import { syncMinimizeToTrayPreference } from '../services/windowService';
import type { CalendarEvent, NotificationPreferences } from '../types/widget';
import {
  buildScheduledReminders,
  type ScheduledReminderItem,
} from '../utils/notifications';

const MAX_SET_TIMEOUT_MS = 2_147_483_647;
const TEST_EVENT_ID = 'lumina-test-notification';

export interface InAppReminderToast {
  id: string;
  eventId: string;
  dateKey: string;
  title: string;
  body: string;
}

export interface NotificationSchedulerState {
  activeToast: InAppReminderToast | null;
  dismissToast: () => void;
  testFeedback: string | null;
  sendTestReminder: (dateKey: string) => Promise<void>;
  nativeSchedulingSupported: boolean;
}

function loadDeliveredMap(nowMs: number): Record<string, number> {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(DELIVERED_NOTIFICATIONS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {};
    }
    const cleaned: Record<string, number> = {};
    for (const [key, timestamp] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (
        typeof timestamp === 'number' &&
        Number.isFinite(timestamp) &&
        nowMs - timestamp < DELIVERED_RETENTION_MS
      ) {
        cleaned[key] = timestamp;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function saveDeliveredMap(map: Record<string, number>): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(
      DELIVERED_NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(map),
    );
  } catch {
    // Evitar fallos bloqueantes si el almacenamiento temporal no está disponible
  }
}

export function useNotificationScheduler(
  events: readonly CalendarEvent[],
  preferences: NotificationPreferences,
  isLoaded: boolean,
  onNotificationClick: (payload: NotificationClickPayload) => void,
): NotificationSchedulerState {
  const [activeToast, setActiveToast] = useState<InAppReminderToast | null>(null);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);
  const [nativeSchedulingSupported, setNativeSchedulingSupported] =
    useState(false);

  const deliveredRef = useRef<Record<string, number>>(loadDeliveredMap(Date.now()));
  const nativeSupportedRef = useRef(false);
  const onClickRef = useRef(onNotificationClick);
  onClickRef.current = onNotificationClick;

  // Sincronizamos el comportamiento del botón cerrar con el backend de bandeja en Rust
  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    void syncMinimizeToTrayPreference(preferences.minimizeToTrayOnClose).catch(
      () => {
        // Fuera de Windows/Tauri no aplica la bandeja del sistema
      },
    );
  }, [isLoaded, preferences.minimizeToTrayOnClose]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let active = true;

    async function attachClickListener() {
      try {
        const stop = await subscribeToNotificationClicks((payload) => {
          onClickRef.current(payload);
        });
        if (!active) {
          stop();
          return;
        }
        unlisten = stop;
      } catch {
        // Sin runtime de eventos Tauri en entorno web
      }
    }

    void attachClickListener();

    return () => {
      active = false;
      if (unlisten) {
        unlisten();
      }
    };
  }, []);

  const upcomingReminders = useMemo(() => {
    if (!isLoaded || !preferences.enabled) {
      return [];
    }
    const lookbackStart = Date.now() - FALLBACK_MISSED_WINDOW_MS;
    return buildScheduledReminders(events, preferences, lookbackStart);
  }, [events, isLoaded, preferences]);

  // Sincroniza la cola nativa de Windows para que los avisos lleguen incluso con la app cerrada
  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    let cancelled = false;
    const nowMs = Date.now();
    const futureUndelivered = preferences.enabled
      ? upcomingReminders.filter(
          (item) =>
            item.fireAtMs > nowMs && !(item.id in deliveredRef.current),
        )
      : [];

    async function syncToOs() {
      try {
        const result = await syncNativeScheduledNotifications(futureUndelivered);
        if (!cancelled) {
          nativeSupportedRef.current = result.nativeSchedulingSupported;
          setNativeSchedulingSupported(result.nativeSchedulingSupported);
        }
      } catch {
        if (!cancelled) {
          nativeSupportedRef.current = false;
          setNativeSchedulingSupported(false);
        }
      }
    }

    void syncToOs();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, preferences.enabled, upcomingReminders]);

  const dispatchReminder = useCallback(async (item: ScheduledReminderItem) => {
    const result = await showImmediateNotification({
      cancelTag: item.tag,
      eventId: item.eventId,
      dateKey: item.dateKey,
      title: item.title,
      body: item.body,
    });

    // Mostramos un aviso discreto dentro del widget cuando corremos sin toast nativo
    if (!result.deliveredNatively) {
      setActiveToast({
        id: item.id,
        eventId: item.eventId,
        dateKey: item.dateKey,
        title: item.title,
        body: item.body,
      });
    }
  }, []);

  useEffect(() => {
    if (!isLoaded || !preferences.enabled || upcomingReminders.length === 0) {
      return;
    }

    let timeoutId: number | null = null;

    const processDueAndScheduleNext = () => {
      const nowMs = Date.now();
      let nextFireAtMs: number | null = null;
      let mutatedDelivered = false;

      for (const item of upcomingReminders) {
        if (item.id in deliveredRef.current) {
          continue;
        }

        if (item.fireAtMs <= nowMs) {
          const lagMs = nowMs - item.fireAtMs;
          deliveredRef.current[item.id] = nowMs;
          mutatedDelivered = true;

          // Si el respaldo de Windows ya se disparó durante suspensión, evitamos duplicar el aviso
          const handledByOsBackup =
            nativeSupportedRef.current && lagMs > INTERACTIVE_DISPATCH_GRACE_MS;
          const expiredInFallback =
            !nativeSupportedRef.current && lagMs > FALLBACK_MISSED_WINDOW_MS;

          if (!handledByOsBackup && !expiredInFallback) {
            void dispatchReminder(item);
          }
          continue;
        }

        if (nextFireAtMs === null || item.fireAtMs < nextFireAtMs) {
          nextFireAtMs = item.fireAtMs;
        }
      }

      if (mutatedDelivered) {
        saveDeliveredMap(deliveredRef.current);
      }

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }

      if (nextFireAtMs !== null) {
        const delayMs = Math.min(
          MAX_SET_TIMEOUT_MS,
          Math.max(0, nextFireAtMs - Date.now()),
        );
        timeoutId = window.setTimeout(processDueAndScheduleNext, delayMs);
      }
    };

    processDueAndScheduleNext();
    const pollId = window.setInterval(
      processDueAndScheduleNext,
      SCHEDULER_POLL_INTERVAL_MS,
    );

    return () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      window.clearInterval(pollId);
    };
  }, [dispatchReminder, isLoaded, preferences.enabled, upcomingReminders]);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const sendTestReminder = useCallback(async (dateKey: string) => {
    setTestFeedback('Enviando prueba...');
    const payload = {
      cancelTag: null,
      eventId: TEST_EVENT_ID,
      dateKey,
      title: 'Lumina Calendario',
      body: 'Notificación de prueba: tus recordatorios están listos.',
    };
    const result = await showImmediateNotification(payload, true);
    if (result.deliveredNatively) {
      setTestFeedback('Notificación enviada');
      return;
    }
    setActiveToast({
      id: `${TEST_EVENT_ID}-${Date.now()}`,
      eventId: TEST_EVENT_ID,
      dateKey,
      title: payload.title,
      body: payload.body,
    });
    setTestFeedback(
      result.error
        ? `Aviso en widget (${result.error})`
        : 'Aviso mostrado en el widget',
    );
  }, []);

  return {
    activeToast,
    dismissToast,
    testFeedback,
    sendTestReminder,
    nativeSchedulingSupported,
  };
}
