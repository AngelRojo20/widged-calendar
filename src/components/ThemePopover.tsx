import type { UpdaterStatus } from '../hooks/useAppUpdater';
import {
  MAX_OPACITY_PERCENT,
  MIN_OPACITY_PERCENT,
  OPACITY_STEP_PERCENT,
  THEME_OPTIONS,
} from '../constants/themes';
import type { ThemeId } from '../types/widget';
import { CloseIcon } from './Icons';

interface ThemePopoverProps {
  currentTheme: ThemeId;
  opacity: number;
  autoStart: boolean;
  updaterStatus: UpdaterStatus;
  availableVersion: string | null;
  updaterError: string | null;
  onSelectTheme: (theme: ThemeId) => void;
  onChangeOpacity: (opacity: number) => void;
  onToggleAutoStart: () => void;
  onCheckForUpdates: () => void;
  onInstallUpdate: () => void;
  onClose: () => void;
}

function getUpdateStatusLabel(
  status: UpdaterStatus,
  availableVersion: string | null,
  updaterError: string | null,
): string {
  if (status === 'checking') return 'Buscando...';
  if (status === 'downloading') return 'Descargando actualización...';
  if (status === 'available' && availableVersion) {
    return `Disponible v${availableVersion}`;
  }
  if (status === 'up-to-date') return 'Tienes la última versión';
  if (status === 'error') return updaterError ?? 'Sin conexión';
  return 'Buscar nueva versión';
}

export function ThemePopover({
  currentTheme,
  opacity,
  autoStart,
  updaterStatus,
  availableVersion,
  updaterError,
  onSelectTheme,
  onChangeOpacity,
  onToggleAutoStart,
  onCheckForUpdates,
  onInstallUpdate,
  onClose,
}: ThemePopoverProps) {
  return (
    <section
      className="theme-popover"
      role="dialog"
      aria-label="Personalización de tema y opacidad"
    >
      <div className="popover-heading">
        <span>Estilo del widget</span>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cerrar selector de temas"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <div className="theme-list" role="radiogroup" aria-label="Temas disponibles">
        {THEME_OPTIONS.map((option) => {
          const isSelected = option.id === currentTheme;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`theme-option ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectTheme(option.id)}
            >
              <span className="theme-option-text">
                <span className="theme-option-name">{option.label}</span>
                <span className="theme-option-sub">{option.subtitle}</span>
              </span>
              <span className="theme-swatches" aria-hidden="true">
                {option.swatches.map((color) => (
                  <span
                    key={color}
                    className="swatch-dot"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="opacity-control">
        <div className="opacity-header">
          <label htmlFor="widget-opacity-slider">Opacidad del fondo</label>
          <span className="opacity-value">{opacity}%</span>
        </div>
        <input
          id="widget-opacity-slider"
          type="range"
          className="opacity-slider"
          min={MIN_OPACITY_PERCENT}
          max={MAX_OPACITY_PERCENT}
          step={OPACITY_STEP_PERCENT}
          value={opacity}
          aria-label="Opacidad del fondo"
          onChange={(event) => onChangeOpacity(Number(event.target.value))}
        />
      </div>

      <div className="autostart-control">
        <div className="autostart-text">
          <span className="autostart-label">Iniciar con Windows</span>
          <span className="autostart-hint">Abrir al encender el PC</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoStart}
          aria-label="Iniciar con Windows"
          className={`toggle-switch ${autoStart ? 'is-on' : ''}`}
          onClick={onToggleAutoStart}
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className="autostart-control">
        <div className="autostart-text">
          <span className="autostart-label">Actualizaciones</span>
          <span className="autostart-hint">
            {getUpdateStatusLabel(updaterStatus, availableVersion, updaterError)}
          </span>
        </div>
        {updaterStatus === 'available' ? (
          <button
            type="button"
            className="update-pill-btn is-accent"
            onClick={onInstallUpdate}
          >
            Instalar
          </button>
        ) : (
          <button
            type="button"
            className="update-pill-btn"
            disabled={
              updaterStatus === 'checking' || updaterStatus === 'downloading'
            }
            onClick={onCheckForUpdates}
          >
            Buscar
          </button>
        )}
      </div>
    </section>
  );
}
