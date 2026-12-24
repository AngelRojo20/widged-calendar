import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_WIDGET_DATA } from '../constants/storage';
import { applyAutoStart } from '../services/autostartService';
import { loadWidgetData, saveWidgetData } from '../services/storageService';
import {
  applyAlwaysOnTop,
  restoreWindowPosition,
  subscribeToWindowMove,
} from '../services/windowService';
import type {
  CalendarEvent,
  EventFormInput,
  NotificationPreferences,
  ThemeId,
  WidgetData,
  WindowPosition,
} from '../types/widget';
import {
  clampOpacity,
  sanitizeNotificationPreferences,
} from '../utils/validation';

const POSITION_SAVE_DEBOUNCE_MS = 350;

function generateEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface WidgetStore {
  data: WidgetData;
  isLoaded: boolean;
  storageNotice: string | null;
  clearNotice: () => void;
  addEvent: (dateKey: string, input: EventFormInput) => void;
  updateEvent: (eventId: string, input: EventFormInput) => void;
  toggleEventCompleted: (eventId: string) => void;
  deleteEvent: (eventId: string) => void;
  setTheme: (theme: ThemeId) => void;
  setOpacity: (opacity: number) => void;
  togglePinned: () => void;
  toggleAutoStart: () => void;
  updateNotificationPreferences: (
    updater: (current: NotificationPreferences) => NotificationPreferences,
  ) => void;
}

export function useWidgetStore(): WidgetStore {
  const [data, setData] = useState<WidgetData>(() =>
    structuredClone(DEFAULT_WIDGET_DATA),
  );
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const hasHydratedRef = useRef(false);
  const moveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const result = await loadWidgetData();
      if (!active) {
        return;
      }
      hasHydratedRef.current = true;
      setData(result.data);
      setStorageNotice(result.warning);
      setIsLoaded(true);

      try {
        await applyAlwaysOnTop(result.data.preferences.isPinned);
        await restoreWindowPosition(result.data.preferences.windowPosition);
        // En compilación de producción sincroniza el registro de inicio de Windows
        if (!import.meta.env.DEV) {
          await applyAutoStart(result.data.preferences.autoStart);
        }
      } catch (error) {
        if (active) {
          const message =
            error instanceof Error ? error.message : 'Error de ventana';
          setStorageNotice(`No se pudo restaurar el estado de la ventana (${message}).`);
        }
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current) {
      return;
    }
    let cancelled = false;

    async function persist() {
      try {
        await saveWidgetData(data);
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : 'Error al guardar';
          setStorageNotice(`No se pudieron guardar los cambios (${message}).`);
        }
      }
    }

    void persist();

    return () => {
      cancelled = true;
    };
  }, [data]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;

    async function attachMoveListener() {
      try {
        unlisten = await subscribeToWindowMove((position: WindowPosition) => {
          if (moveTimerRef.current !== null) {
            window.clearTimeout(moveTimerRef.current);
          }
          moveTimerRef.current = window.setTimeout(() => {
            setData((prev) => ({
              ...prev,
              preferences: {
                ...prev.preferences,
                windowPosition: position,
              },
            }));
          }, POSITION_SAVE_DEBOUNCE_MS);
        });
      } catch {
        // Fuera de Tauri o sin permiso de escucha no es un bloqueo para el uso diario
      }
    }

    void attachMoveListener();

    return () => {
      if (moveTimerRef.current !== null) {
        window.clearTimeout(moveTimerRef.current);
      }
      if (unlisten) {
        unlisten();
      }
    };
  }, []);

  const clearNotice = useCallback(() => {
    setStorageNotice(null);
  }, []);

  const addEvent = useCallback((dateKey: string, input: EventFormInput) => {
    const newEvent: CalendarEvent = {
      id: generateEventId(),
      date: dateKey,
      title: input.title,
      time: input.time,
      type: input.type,
      notes: input.notes,
      completed: false,
      createdAt: new Date().toISOString(),
      reminder: input.reminder ?? null,
    };
    setData((prev) => ({
      ...prev,
      events: [...prev.events, newEvent],
    }));
  }, []);

  const updateEvent = useCallback((eventId: string, input: EventFormInput) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === eventId
          ? {
              ...item,
              title: input.title,
              time: input.time,
              type: input.type,
              notes: input.notes,
              reminder:
                input.reminder !== undefined ? input.reminder : item.reminder,
            }
          : item,
      ),
    }));
  }, []);

  const toggleEventCompleted = useCallback((eventId: string) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((item) =>
        item.id === eventId ? { ...item, completed: !item.completed } : item,
      ),
    }));
  }, []);

  const deleteEvent = useCallback((eventId: string) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((item) => item.id !== eventId),
    }));
  }, []);

  const setTheme = useCallback((theme: ThemeId) => {
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        theme,
      },
    }));
  }, []);

  const setOpacity = useCallback((opacity: number) => {
    const safeOpacity = clampOpacity(opacity);
    setData((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        opacity: safeOpacity,
      },
    }));
  }, []);

  const togglePinned = useCallback(() => {
    setData((prev) => {
      const nextPinned = !prev.preferences.isPinned;
      void applyAlwaysOnTop(nextPinned).catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'No disponible';
        setStorageNotice(`No se pudo cambiar el fijado de ventana (${message}).`);
      });
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          isPinned: nextPinned,
        },
      };
    });
  }, []);

  const toggleAutoStart = useCallback(() => {
    setData((prev) => {
      const nextAutoStart = !prev.preferences.autoStart;
      void applyAutoStart(nextAutoStart).catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'No disponible';
        setStorageNotice(
          `No se pudo actualizar el inicio con Windows (${message}).`,
        );
      });
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          autoStart: nextAutoStart,
        },
      };
    });
  }, []);

  const updateNotificationPreferences = useCallback(
    (updater: (current: NotificationPreferences) => NotificationPreferences) => {
      setData((prev) => {
        const nextNotifications = sanitizeNotificationPreferences(
          updater(prev.preferences.notifications),
        );
        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            notifications: nextNotifications,
          },
        };
      });
    },
    [],
  );

  return {
    data,
    isLoaded,
    storageNotice,
    clearNotice,
    addEvent,
    updateEvent,
    toggleEventCompleted,
    deleteEvent,
    setTheme,
    setOpacity,
    togglePinned,
    toggleAutoStart,
    updateNotificationPreferences,
  };
}
