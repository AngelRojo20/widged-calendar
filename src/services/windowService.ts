import type { WindowPosition } from '../types/widget';
import { isTauriRuntime } from './storageService';

/** Límite mínimo para evitar posicionar la ventana fuera del área visible */
const MIN_SAFE_COORDINATE = -100;
const MAX_SAFE_COORDINATE = 10000;

function isSafePosition(position: WindowPosition): boolean {
  return (
    position.x >= MIN_SAFE_COORDINATE &&
    position.y >= MIN_SAFE_COORDINATE &&
    position.x <= MAX_SAFE_COORDINATE &&
    position.y <= MAX_SAFE_COORDINATE
  );
}

export async function applyAlwaysOnTop(isPinned: boolean): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().setAlwaysOnTop(isPinned);
}

export async function minimizeWidgetWindow(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().minimize();
}

export async function syncMinimizeToTrayPreference(
  enabled: boolean,
): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('set_minimize_to_tray', { enabled });
}

export async function closeWidgetWindow(
  minimizeToTray: boolean = false,
): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  const { invoke } = await import('@tauri-apps/api/core');
  if (minimizeToTray) {
    await invoke('hide_widget_to_tray');
    return;
  }
  await invoke('quit_app');
}

export async function readWindowPosition(): Promise<WindowPosition | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const position = await getCurrentWindow().outerPosition();
  return { x: position.x, y: position.y };
}

export async function restoreWindowPosition(
  position: WindowPosition | null,
): Promise<void> {
  if (!isTauriRuntime() || !position || !isSafePosition(position)) {
    return;
  }
  const { getCurrentWindow, PhysicalPosition } = await import(
    '@tauri-apps/api/window'
  );
  await getCurrentWindow().setPosition(
    new PhysicalPosition(position.x, position.y),
  );
}

export async function subscribeToWindowMove(
  onMove: (position: WindowPosition) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const unlisten = await getCurrentWindow().onMoved(({ payload }) => {
    onMove({ x: payload.x, y: payload.y });
  });
  return unlisten;
}
