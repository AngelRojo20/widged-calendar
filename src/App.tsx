import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AgendaPanel } from './components/AgendaPanel';
import {
  CalendarMonth,
  type DayIndicatorSummary,
} from './components/CalendarMonth';
import { EventModal } from './components/EventModal';
import { NotificationPopover } from './components/NotificationPopover';
import { ThemePopover } from './components/ThemePopover';
import { TitleBar } from './components/TitleBar';
import { EVENT_TYPES } from './constants/events';
import { PERCENT_DIVISOR } from './constants/themes';
import { useAppUpdater } from './hooks/useAppUpdater';
import { useNotificationScheduler } from './hooks/useNotificationScheduler';
import { useWidgetStore } from './hooks/useWidgetStore';
import type { NotificationClickPayload } from './services/notificationService';
import {
  closeWidgetWindow,
  minimizeWidgetWindow,
} from './services/windowService';
import type { CalendarEvent, EventFormInput } from './types/widget';
import {
  buildMonthGrid,
  getTodayDateKey,
  parseDateKey,
  shiftMonth,
  sortDayEvents,
} from './utils/date';

const PREVIOUS_MONTH_DELTA = -1;
const NEXT_MONTH_DELTA = 1;

export function App() {
  const {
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
  } = useWidgetStore();
  const updater = useAppUpdater();

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const initialDate = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonthIndex, setViewMonthIndex] = useState(initialDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const navigateToDateKey = useCallback((dateKey: string) => {
    const parsed = parseDateKey(dateKey);
    if (Number.isNaN(parsed.getTime())) {
      return;
    }
    setViewYear(parsed.getFullYear());
    setViewMonthIndex(parsed.getMonth());
    setSelectedDateKey(dateKey);
  }, []);

  const handleNotificationClick = useCallback(
    (payload: NotificationClickPayload) => {
      navigateToDateKey(payload.dateKey);
    },
    [navigateToDateKey],
  );

  const notifications = useNotificationScheduler(
    data.events,
    data.preferences.notifications,
    isLoaded,
    handleNotificationClick,
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (isModalOpen) {
          setIsModalOpen(false);
          setEditingEvent(null);
        } else if (isNotificationMenuOpen) {
          setIsNotificationMenuOpen(false);
        } else if (isThemeMenuOpen) {
          setIsThemeMenuOpen(false);
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, isNotificationMenuOpen, isThemeMenuOpen]);

  const calendarCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonthIndex, todayKey),
    [viewYear, viewMonthIndex, todayKey],
  );

  const indicatorsByDate = useMemo(() => {
    const map = new Map<string, DayIndicatorSummary>();
    for (const item of data.events) {
      const current = map.get(item.date) ?? {
        hasMeeting: false,
        hasTask: false,
      };
      if (item.type === EVENT_TYPES.MEETING) {
        current.hasMeeting = true;
      } else {
        current.hasTask = true;
      }
      map.set(item.date, current);
    }
    return map;
  }, [data.events]);

  const selectedDayEvents = useMemo(
    () =>
      sortDayEvents(
        data.events.filter((item) => item.date === selectedDateKey),
      ),
    [data.events, selectedDateKey],
  );

  function handleSelectDate(dateKey: string, isCurrentMonth: boolean) {
    setSelectedDateKey(dateKey);
    if (!isCurrentMonth) {
      const parsed = parseDateKey(dateKey);
      setViewYear(parsed.getFullYear());
      setViewMonthIndex(parsed.getMonth());
    }
  }

  function handlePrevMonth() {
    const next = shiftMonth(viewYear, viewMonthIndex, PREVIOUS_MONTH_DELTA);
    setViewYear(next.year);
    setViewMonthIndex(next.monthIndex);
  }

  function handleNextMonth() {
    const next = shiftMonth(viewYear, viewMonthIndex, NEXT_MONTH_DELTA);
    setViewYear(next.year);
    setViewMonthIndex(next.monthIndex);
  }

  function handleGoToToday() {
    navigateToDateKey(getTodayDateKey());
  }

  function handleOpenCreateModal() {
    setEditingEvent(null);
    setIsThemeMenuOpen(false);
    setIsNotificationMenuOpen(false);
    setIsModalOpen(true);
  }

  function handleOpenEditModal(event: CalendarEvent) {
    setEditingEvent(event);
    setIsThemeMenuOpen(false);
    setIsNotificationMenuOpen(false);
    setIsModalOpen(true);
  }

  function handleSaveEvent(input: EventFormInput) {
    if (editingEvent) {
      updateEvent(editingEvent.id, input);
    } else {
      addEvent(selectedDateKey, input);
    }
    setIsModalOpen(false);
    setEditingEvent(null);
  }

  const widgetStyle = {
    '--widget-alpha': String(data.preferences.opacity / PERCENT_DIVISOR),
  } as CSSProperties;

  return (
    <main className="widget-viewport">
      <div
        className="widget-card"
        data-theme={data.preferences.theme}
        style={widgetStyle}
      >
        <TitleBar
          isPinned={data.preferences.isPinned}
          isThemeMenuOpen={isThemeMenuOpen}
          isNotificationMenuOpen={isNotificationMenuOpen}
          notificationsEnabled={data.preferences.notifications.enabled}
          minimizeToTrayOnClose={
            data.preferences.notifications.minimizeToTrayOnClose
          }
          onToggleNotificationMenu={() => {
            setIsThemeMenuOpen(false);
            setIsNotificationMenuOpen((prev) => !prev);
          }}
          onToggleThemeMenu={() => {
            setIsNotificationMenuOpen(false);
            setIsThemeMenuOpen((prev) => !prev);
          }}
          onTogglePin={togglePinned}
          onMinimize={() => void minimizeWidgetWindow()}
          onClose={() =>
            void closeWidgetWindow(
              data.preferences.notifications.minimizeToTrayOnClose,
            )
          }
        />

        {notifications.activeToast && (
          <div className="reminder-toast-banner" role="status">
            <button
              type="button"
              className="reminder-toast-content"
              onClick={() => {
                navigateToDateKey(notifications.activeToast!.dateKey);
                notifications.dismissToast();
              }}
            >
              <span className="reminder-toast-title">
                {notifications.activeToast.title}
              </span>
              <span className="reminder-toast-body">
                {notifications.activeToast.body}
              </span>
            </button>
            <button
              type="button"
              className="update-pill-btn"
              onClick={notifications.dismissToast}
            >
              OK
            </button>
          </div>
        )}

        {updater.isBannerVisible && (
          <div className="update-banner" role="status">
            <span className="update-banner-text">
              {updater.status === 'downloading'
                ? updater.downloadProgress !== null
                  ? `Actualizando (${updater.downloadProgress}%)...`
                  : 'Descargando actualización...'
                : `Nueva versión v${updater.availableVersion}`}
            </span>
            {updater.status === 'available' && (
              <div className="update-banner-actions">
                <button
                  type="button"
                  className="update-pill-btn is-accent"
                  onClick={() => void updater.installUpdate()}
                >
                  Actualizar
                </button>
                <button
                  type="button"
                  className="update-pill-btn"
                  onClick={updater.dismissBanner}
                >
                  Después
                </button>
              </div>
            )}
          </div>
        )}

        {storageNotice && (
          <div className="storage-notice" role="status">
            <span>{storageNotice}</span>
            <button type="button" onClick={clearNotice}>
              OK
            </button>
          </div>
        )}

        {isNotificationMenuOpen && (
          <NotificationPopover
            preferences={data.preferences.notifications}
            testFeedback={notifications.testFeedback}
            nativeSchedulingSupported={notifications.nativeSchedulingSupported}
            onUpdatePreferences={updateNotificationPreferences}
            onTestNotification={() =>
              void notifications.sendTestReminder(selectedDateKey)
            }
            onClose={() => setIsNotificationMenuOpen(false)}
          />
        )}

        {isThemeMenuOpen && (
          <ThemePopover
            currentTheme={data.preferences.theme}
            opacity={data.preferences.opacity}
            autoStart={data.preferences.autoStart}
            updaterStatus={updater.status}
            availableVersion={updater.availableVersion}
            updaterError={updater.errorMessage}
            onSelectTheme={setTheme}
            onChangeOpacity={setOpacity}
            onToggleAutoStart={toggleAutoStart}
            onCheckForUpdates={() => void updater.checkManually()}
            onInstallUpdate={() => void updater.installUpdate()}
            onClose={() => setIsThemeMenuOpen(false)}
          />
        )}

        <CalendarMonth
          year={viewYear}
          monthIndex={viewMonthIndex}
          cells={calendarCells}
          selectedDateKey={selectedDateKey}
          indicatorsByDate={indicatorsByDate}
          onSelectDate={handleSelectDate}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onGoToToday={handleGoToToday}
        />

        <AgendaPanel
          selectedDateKey={selectedDateKey}
          events={selectedDayEvents}
          notificationPreferences={data.preferences.notifications}
          onAddClick={handleOpenCreateModal}
          onEditClick={handleOpenEditModal}
          onToggleComplete={toggleEventCompleted}
          onDelete={deleteEvent}
        />

        {isModalOpen && (
          <EventModal
            key={editingEvent?.id ?? 'new-event'}
            selectedDateKey={selectedDateKey}
            initialEvent={editingEvent}
            notificationPreferences={data.preferences.notifications}
            onSave={handleSaveEvent}
            onClose={() => {
              setIsModalOpen(false);
              setEditingEvent(null);
            }}
          />
        )}
      </div>
    </main>
  );
}
export default App;
