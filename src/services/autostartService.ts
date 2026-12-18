import { isTauriRuntime } from './storageService';

export async function applyAutoStart(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }
  const { disable, enable, isEnabled } = await import(
    '@tauri-apps/plugin-autostart'
  );
  const currentlyEnabled = await isEnabled();
  if (enabled && !currentlyEnabled) {
    await enable();
  } else if (!enabled && currentlyEnabled) {
    await disable();
  }
}

export async function readAutoStartStatus(): Promise<boolean | null> {
  if (!isTauriRuntime()) {
    return null;
  }
  const { isEnabled } = await import('@tauri-apps/plugin-autostart');
  return isEnabled();
}
