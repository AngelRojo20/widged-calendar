import { isTauriRuntime } from './storageService';

const MAX_PERCENT = 100;

export interface AvailableAppUpdate {
  available: true;
  version: string;
  install: (onProgress?: (percent: number | null) => void) => Promise<void>;
}

export interface NoAppUpdate {
  available: false;
}

export type AppUpdateCheckResult = AvailableAppUpdate | NoAppUpdate;

export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  if (!isTauriRuntime()) {
    return { available: false };
  }

  const { check } = await import('@tauri-apps/plugin-updater');
  const update = await check();
  if (!update) {
    return { available: false };
  }

  return {
    available: true,
    version: update.version,
    install: async (onProgress) => {
      let downloadedBytes = 0;
      let totalBytes = 0;

      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          totalBytes = event.data.contentLength ?? 0;
          onProgress?.(totalBytes > 0 ? 0 : null);
        } else if (event.event === 'Progress') {
          downloadedBytes += event.data.chunkLength;
          if (totalBytes > 0) {
            const percent = Math.min(
              MAX_PERCENT,
              Math.round((downloadedBytes / totalBytes) * MAX_PERCENT),
            );
            onProgress?.(percent);
          } else {
            onProgress?.(null);
          }
        } else if (event.event === 'Finished') {
          onProgress?.(MAX_PERCENT);
        }
      });

      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    },
  };
}
