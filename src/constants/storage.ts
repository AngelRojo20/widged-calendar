import { DEFAULT_NOTIFICATION_PREFERENCES } from './notifications';
import { DEFAULT_OPACITY_PERCENT, DEFAULT_THEME_ID } from './themes';
import type { WidgetData } from '../types/widget';

export const STORAGE_SCHEMA_VERSION = 1;
export const LOCAL_STORAGE_KEY = 'lumina_calendar_widget_data_v1';
export const TAURI_DATA_FILENAME = 'widget-data.json';
export const DEFAULT_AUTO_START = true;

export const DEFAULT_WIDGET_DATA: WidgetData = {
  version: STORAGE_SCHEMA_VERSION,
  events: [],
  preferences: {
    theme: DEFAULT_THEME_ID,
    opacity: DEFAULT_OPACITY_PERCENT,
    isPinned: false,
    autoStart: DEFAULT_AUTO_START,
    windowPosition: null,
    notifications: structuredClone(DEFAULT_NOTIFICATION_PREFERENCES),
  },
};
