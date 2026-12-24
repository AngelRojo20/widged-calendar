import {
  BellIcon,
  BellOffIcon,
  CloseIcon,
  MinimizeIcon,
  PaletteIcon,
  PinIcon,
} from './Icons';

interface TitleBarProps {
  isPinned: boolean;
  isThemeMenuOpen: boolean;
  isNotificationMenuOpen: boolean;
  notificationsEnabled: boolean;
  minimizeToTrayOnClose: boolean;
  onToggleNotificationMenu: () => void;
  onToggleThemeMenu: () => void;
  onTogglePin: () => void;
  onMinimize: () => void;
  onClose: () => void;
}

export function TitleBar({
  isPinned,
  isThemeMenuOpen,
  isNotificationMenuOpen,
  notificationsEnabled,
  minimizeToTrayOnClose,
  onToggleNotificationMenu,
  onToggleThemeMenu,
  onTogglePin,
  onMinimize,
  onClose,
}: TitleBarProps) {
  return (
    <header className="title-bar" data-tauri-drag-region>
      <div className="title-brand" data-tauri-drag-region>
        <span className="brand-dot" />
        <span className="brand-label">Lumina</span>
      </div>

      <div className="window-controls">
        <button
          type="button"
          className={`icon-btn ${isNotificationMenuOpen ? 'is-active' : ''}`}
          aria-label="Configurar notificaciones"
          aria-expanded={isNotificationMenuOpen}
          title={
            notificationsEnabled
              ? 'Notificaciones activas'
              : 'Notificaciones silenciadas'
          }
          onClick={onToggleNotificationMenu}
        >
          {notificationsEnabled ? <BellIcon /> : <BellOffIcon />}
        </button>

        <button
          type="button"
          className={`icon-btn ${isThemeMenuOpen ? 'is-active' : ''}`}
          aria-label="Cambiar tema y opacidad"
          aria-expanded={isThemeMenuOpen}
          title="Temas y opacidad"
          onClick={onToggleThemeMenu}
        >
          <PaletteIcon />
        </button>

        <button
          type="button"
          className={`icon-btn ${isPinned ? 'is-active' : ''}`}
          aria-label={isPinned ? 'Desfijar widget' : 'Fijar widget encima'}
          aria-pressed={isPinned}
          title={isPinned ? 'Fijado siempre encima' : 'Fijar siempre encima'}
          onClick={onTogglePin}
        >
          <PinIcon />
        </button>

        <button
          type="button"
          className="icon-btn"
          aria-label="Minimizar widget"
          title="Minimizar"
          onClick={onMinimize}
        >
          <MinimizeIcon />
        </button>

        <button
          type="button"
          className="icon-btn is-danger"
          aria-label="Cerrar widget"
          title={minimizeToTrayOnClose ? 'Ocultar en bandeja' : 'Cerrar'}
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
