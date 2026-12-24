import { DATE_KEY_REGEX, EVENT_TYPES, TIME_24H_REGEX } from '../constants/events';
import {
  DEFAULT_AUTO_START,
  DEFAULT_WIDGET_DATA,
  LOCAL_STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
  TAURI_DATA_FILENAME,
} from '../constants/storage';
import type {
  CalendarEvent,
  WidgetData,
  WindowPosition,
} from '../types/widget';
import {
  clampOpacity,
  normalizeThemeId,
  sanitizeNotificationPreferences,
  sanitizeReminderRule,
} from '../utils/validation';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function sanitizePosition(raw: unknown): WindowPosition | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.x === 'number' &&
    typeof candidate.y === 'number' &&
    Number.isFinite(candidate.x) &&
    Number.isFinite(candidate.y)
  ) {
    return { x: Math.round(candidate.x), y: Math.round(candidate.y) };
  }
  return null;
}

function sanitizeEvent(raw: unknown): CalendarEvent | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string' ||
    candidate.id.trim().length === 0 ||
    typeof candidate.date !== 'string' ||
    !DATE_KEY_REGEX.test(candidate.date) ||
    typeof candidate.title !== 'string' ||
    candidate.title.trim().length === 0
  ) {
    return null;
  }

  const rawTime = typeof candidate.time === 'string' ? candidate.time.trim() : '';
  const time = TIME_24H_REGEX.test(rawTime) ? rawTime : '';
  const type =
    candidate.type === EVENT_TYPES.MEETING
      ? EVENT_TYPES.MEETING
      : EVENT_TYPES.TASK;

  return {
    id: candidate.id,
    date: candidate.date,
    title: candidate.title.trim(),
    time,
    type,
    notes: typeof candidate.notes === 'string' ? candidate.notes.trim() : '',
    completed: Boolean(candidate.completed),
    createdAt:
      typeof candidate.createdAt === 'string'
        ? candidate.createdAt
        : new Date().toISOString(),
    reminder: sanitizeReminderRule(candidate.reminder),
  };
}

export function parseWidgetData(rawJson: string): WidgetData {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object') {
    return structuredClone(DEFAULT_WIDGET_DATA);
  }
  const record = parsed as Record<string, unknown>;
  const rawEvents = Array.isArray(record.events) ? record.events : [];
  const events = rawEvents
    .map(sanitizeEvent)
    .filter((item): item is CalendarEvent => item !== null);

  const rawPrefs =
    record.preferences && typeof record.preferences === 'object'
      ? (record.preferences as Record<string, unknown>)
      : {};

  return {
    version: STORAGE_SCHEMA_VERSION,
    events,
    preferences: {
      theme: normalizeThemeId(rawPrefs.theme),
      opacity: clampOpacity(
        typeof rawPrefs.opacity === 'number'
          ? rawPrefs.opacity
          : DEFAULT_WIDGET_DATA.preferences.opacity,
      ),
      isPinned: Boolean(rawPrefs.isPinned),
      autoStart:
        typeof rawPrefs.autoStart === 'boolean'
          ? rawPrefs.autoStart
          : DEFAULT_AUTO_START,
      windowPosition: sanitizePosition(rawPrefs.windowPosition),
      notifications: sanitizeNotificationPreferences(rawPrefs.notifications),
    },
  };
}

export interface StorageLoadResult {
  data: WidgetData;
  warning: string | null;
}

async function loadFromTauriAppData(): Promise<StorageLoadResult> {
  const { BaseDirectory, exists, readTextFile } = await import(
    '@tauri-apps/plugin-fs'
  );
  const fileExists = await exists(TAURI_DATA_FILENAME, {
    baseDir: BaseDirectory.AppData,
  });
  if (!fileExists) {
    return { data: structuredClone(DEFAULT_WIDGET_DATA), warning: null };
  }
  const content = await readTextFile(TAURI_DATA_FILENAME, {
    baseDir: BaseDirectory.AppData,
  });
  return { data: parseWidgetData(content), warning: null };
}

async function saveToTauriAppData(data: WidgetData): Promise<void> {
  const { BaseDirectory, exists, mkdir, writeTextFile } = await import(
    '@tauri-apps/plugin-fs'
  );
  const dirExists = await exists('', { baseDir: BaseDirectory.AppData });
  if (!dirExists) {
    await mkdir('', { baseDir: BaseDirectory.AppData, recursive: true });
  }
  await writeTextFile(TAURI_DATA_FILENAME, JSON.stringify(data, null, 2), {
    baseDir: BaseDirectory.AppData,
  });
}

function loadFromLocalStorage(): StorageLoadResult {
  const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!raw) {
    return { data: structuredClone(DEFAULT_WIDGET_DATA), warning: null };
  }
  return { data: parseWidgetData(raw), warning: null };
}

function saveToLocalStorage(data: WidgetData): void {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

export async function loadWidgetData(): Promise<StorageLoadResult> {
  if (isTauriRuntime()) {
    try {
      return await loadFromTauriAppData();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido de lectura';
      // Respaldo en localStorage para no perder continuidad si falla AppData
      try {
        const fallback = loadFromLocalStorage();
        return {
          data: fallback.data,
          warning: `No se pudo leer AppData (${message}). Se cargó el respaldo local.`,
        };
      } catch {
        return {
          data: structuredClone(DEFAULT_WIDGET_DATA),
          warning: `No se pudieron recuperar los datos previos (${message}).`,
        };
      }
    }
  }

  try {
    return loadFromLocalStorage();
  } catch {
    return {
      data: structuredClone(DEFAULT_WIDGET_DATA),
      warning: 'Los datos locales estaban dañados y se restablecieron.',
    };
  }
}

export async function saveWidgetData(data: WidgetData): Promise<void> {
  // Siempre sincronizamos localStorage como copia rápida de respaldo
  try {
    saveToLocalStorage(data);
  } catch (error) {
    if (!isTauriRuntime()) {
      throw error;
    }
  }

  if (isTauriRuntime()) {
    await saveToTauriAppData(data);
  }
}
