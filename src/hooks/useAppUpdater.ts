import { useCallback, useEffect, useRef, useState } from 'react';
import { isTauriRuntime } from '../services/storageService';
import {
  checkForAppUpdate,
  type AvailableAppUpdate,
} from '../services/updaterService';

const AUTO_CHECK_DELAY_MS = 3000;

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up-to-date'
  | 'downloading'
  | 'error';

export interface AppUpdaterState {
  status: UpdaterStatus;
  availableVersion: string | null;
  downloadProgress: number | null;
  errorMessage: string | null;
  isBannerVisible: boolean;
  checkManually: () => Promise<void>;
  installUpdate: () => Promise<void>;
  dismissBanner: () => void;
}

export function useAppUpdater(): AppUpdaterState {
  const [status, setStatus] = useState<UpdaterStatus>('idle');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const pendingUpdateRef = useRef<AvailableAppUpdate | null>(null);

  const runCheck = useCallback(async (isSilent: boolean) => {
    if (!isSilent) {
      setStatus('checking');
      setErrorMessage(null);
    }

    try {
      const result = await checkForAppUpdate();
      if (result.available) {
        pendingUpdateRef.current = result;
        setAvailableVersion(result.version);
        setDismissed(false);
        setStatus('available');
      } else {
        pendingUpdateRef.current = null;
        setAvailableVersion(null);
        if (!isSilent) {
          setStatus('up-to-date');
        }
      }
    } catch (error) {
      if (!isSilent) {
        const message =
          error instanceof Error ? error.message : 'Sin conexión';
        setErrorMessage(`No se pudo verificar (${message}).`);
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => {
    // Evita consultar releases durante desarrollo o pruebas unitarias
    if (import.meta.env.DEV || !isTauriRuntime()) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runCheck(true);
    }, AUTO_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [runCheck]);

  const checkManually = useCallback(async () => {
    await runCheck(false);
  }, [runCheck]);

  const installUpdate = useCallback(async () => {
    const pending = pendingUpdateRef.current;
    if (!pending) {
      return;
    }
    setStatus('downloading');
    setDownloadProgress(0);
    setErrorMessage(null);
    try {
      await pending.install((percent) => {
        setDownloadProgress(percent);
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error durante la descarga';
      setErrorMessage(`Error al actualizar (${message}).`);
      setStatus('error');
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
  }, []);

  const isBannerVisible =
    !dismissed && (status === 'available' || status === 'downloading');

  return {
    status,
    availableVersion,
    downloadProgress,
    errorMessage,
    isBannerVisible,
    checkManually,
    installUpdate,
    dismissBanner,
  };
}
