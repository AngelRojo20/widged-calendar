use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

pub const NOTIFICATION_CLICKED_EVENT: &str = "notification-clicked";

#[cfg(windows)]
const APP_AUMID: &str = "com.lumina.widged-calendar";
#[cfg(windows)]
const APP_DISPLAY_NAME: &str = "Lumina Calendario";
#[cfg(windows)]
const NOTIFICATION_GROUP: &str = "lumina";
#[cfg(windows)]
const MINIMUM_FUTURE_LEAD_MS: i64 = 1_500;
const WIN_EPOCH_UNIX_DIFF_MS: i64 = 11_644_473_600_000;
const TICKS_PER_MILLISECOND: i64 = 10_000;
const MAX_WINRT_TAG_LENGTH: usize = 16;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledToastPayload {
    pub tag: String,
    pub event_id: String,
    pub date_key: String,
    pub fire_at_ms: i64,
    pub title: String,
    pub body: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImmediateToastPayload {
    pub cancel_tag: Option<String>,
    pub event_id: String,
    pub date_key: String,
    pub title: String,
    pub body: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncScheduleResult {
    pub scheduled_count: usize,
    pub native_scheduling_supported: bool,
    pub warning: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationClickPayload {
    pub event_id: String,
    pub date_key: String,
}

pub fn escape_xml(input: &str) -> String {
    let mut escaped = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            '\'' => escaped.push_str("&apos;"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

pub fn truncate_winrt_tag(raw: &str) -> String {
    raw.chars().take(MAX_WINRT_TAG_LENGTH).collect()
}

pub fn unix_ms_to_winrt_universal_time(unix_ms: i64) -> i64 {
    unix_ms
        .saturating_add(WIN_EPOCH_UNIX_DIFF_MS)
        .saturating_mul(TICKS_PER_MILLISECOND)
}

pub fn build_toast_xml(title: &str, body: &str, date_key: &str, event_id: &str) -> String {
    let launch_arg = escape_xml(&format!("dateKey={}&eventId={}", date_key, event_id));
    let safe_title = escape_xml(title);
    let safe_body = escape_xml(body);

    format!(
        r#"<toast scenario="reminder" launch="{launch_arg}">
  <visual>
    <binding template="ToastGeneric">
      <text>{safe_title}</text>
      <text>{safe_body}</text>
    </binding>
  </visual>
  <actions>
    <input id="snoozeTime" type="selection" defaultInput="10">
      <selection id="5" content="5 min" />
      <selection id="10" content="10 min" />
      <selection id="15" content="15 min" />
      <selection id="30" content="30 min" />
    </input>
    <action activationType="system" arguments="snooze" hint-inputId="snoozeTime" content="Posponer" />
    <action activationType="system" arguments="dismiss" content="Descartar" />
  </actions>
</toast>"#
    )
}

pub fn focus_main_window_and_emit(app: &AppHandle, date_key: String, event_id: String) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit(
        NOTIFICATION_CLICKED_EVENT,
        NotificationClickPayload { event_id, date_key },
    );
}

#[cfg(windows)]
pub fn register_windows_aumid() {
    use windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;
    use windows_core::HSTRING;

    // Garantiza que Windows asocie las notificaciones Toast a Lumina en desarrollo y producción
    let aumid_wide = HSTRING::from(APP_AUMID);
    unsafe {
        let _ = SetCurrentProcessExplicitAppUserModelID(&aumid_wide);
    }

    let reg_path = format!(r"Software\Classes\AppUserModelId\{}", APP_AUMID);
    if let Ok(key) = windows_registry::CURRENT_USER.create(&reg_path) {
        let _ = key.set_string("DisplayName", APP_DISPLAY_NAME);
        if let Ok(exe_path) = std::env::current_exe() {
            if let Some(exe_dir) = exe_path.parent() {
                let icon_candidate = exe_dir.join("icons").join("icon.ico");
                if icon_candidate.exists() {
                    if let Some(icon_str) = icon_candidate.to_str() {
                        let _ = key.set_string("IconUri", icon_str);
                    }
                }
            }
        }
    }
}

#[cfg(not(windows))]
pub fn register_windows_aumid() {}

#[cfg(windows)]
fn create_xml_document(xml: &str) -> Result<windows::Data::Xml::Dom::XmlDocument, String> {
    use windows::Data::Xml::Dom::XmlDocument;
    use windows_core::HSTRING;

    let doc = XmlDocument::new().map_err(|err| format!("XmlDocument::new: {err}"))?;
    doc.LoadXml(&HSTRING::from(xml))
        .map_err(|err| format!("XmlDocument::LoadXml: {err}"))?;
    Ok(doc)
}

#[cfg(windows)]
fn create_toast_notifier() -> Result<windows::UI::Notifications::ToastNotifier, String> {
    use windows::UI::Notifications::ToastNotificationManager;
    use windows_core::HSTRING;

    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(APP_AUMID))
        .map_err(|err| format!("CreateToastNotifierWithId: {err}"))
}

#[cfg(windows)]
fn remove_scheduled_by_tag(
    notifier: &windows::UI::Notifications::ToastNotifier,
    target_tag: &str,
) {
    let safe_tag = truncate_winrt_tag(target_tag);
    if let Ok(scheduled_list) = notifier.GetScheduledToastNotifications() {
        let count = scheduled_list.Size().unwrap_or(0);
        for index in 0..count {
            if let Ok(item) = scheduled_list.GetAt(index) {
                let item_group = item.Group().map(|g| g.to_string()).unwrap_or_default();
                let item_tag = item.Tag().map(|t| t.to_string()).unwrap_or_default();
                if item_group == NOTIFICATION_GROUP && item_tag == safe_tag {
                    let _ = notifier.RemoveFromSchedule(&item);
                }
            }
        }
    }
}

#[cfg(windows)]
fn now_unix_ms() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

#[cfg(windows)]
#[tauri::command]
pub fn sync_scheduled_notifications(items: Vec<ScheduledToastPayload>) -> SyncScheduleResult {
    use windows::Foundation::DateTime;
    use windows::UI::Notifications::ScheduledToastNotification;
    use windows_core::HSTRING;

    let notifier = match create_toast_notifier() {
        Ok(notifier) => notifier,
        Err(err) => {
            return SyncScheduleResult {
                scheduled_count: 0,
                native_scheduling_supported: false,
                warning: Some(err),
            };
        }
    };

    // Limpiamos primero todos los avisos previos del grupo para evitar recordatorios obsoletos
    if let Ok(existing_list) = notifier.GetScheduledToastNotifications() {
        let count = existing_list.Size().unwrap_or(0);
        for index in 0..count {
            if let Ok(existing) = existing_list.GetAt(index) {
                let group = existing.Group().map(|g| g.to_string()).unwrap_or_default();
                if group == NOTIFICATION_GROUP {
                    let _ = notifier.RemoveFromSchedule(&existing);
                }
            }
        }
    }

    let min_fire_ms = now_unix_ms().saturating_add(MINIMUM_FUTURE_LEAD_MS);
    let mut scheduled_count = 0usize;
    let mut last_error: Option<String> = None;

    for item in items {
        if item.fire_at_ms <= min_fire_ms {
            continue;
        }
        let xml = build_toast_xml(&item.title, &item.body, &item.date_key, &item.event_id);
        let doc = match create_xml_document(&xml) {
            Ok(doc) => doc,
            Err(err) => {
                last_error = Some(err);
                continue;
            }
        };

        let delivery_time = DateTime {
            UniversalTime: unix_ms_to_winrt_universal_time(item.fire_at_ms),
        };
        let scheduled = match ScheduledToastNotification::CreateScheduledToastNotification(
            &doc,
            delivery_time,
        ) {
            Ok(notification) => notification,
            Err(err) => {
                last_error = Some(format!("CreateScheduledToastNotification: {err}"));
                continue;
            }
        };

        let safe_tag = truncate_winrt_tag(&item.tag);
        let _ = scheduled.SetTag(&HSTRING::from(safe_tag));
        let _ = scheduled.SetGroup(&HSTRING::from(NOTIFICATION_GROUP));

        match notifier.AddToSchedule(&scheduled) {
            Ok(()) => scheduled_count += 1,
            Err(err) => {
                last_error = Some(format!("AddToSchedule: {err}"));
            }
        }
    }

    SyncScheduleResult {
        scheduled_count,
        native_scheduling_supported: last_error.is_none() || scheduled_count > 0,
        warning: last_error,
    }
}

#[cfg(not(windows))]
#[tauri::command]
pub fn sync_scheduled_notifications(_items: Vec<ScheduledToastPayload>) -> SyncScheduleResult {
    SyncScheduleResult {
        scheduled_count: 0,
        native_scheduling_supported: false,
        warning: None,
    }
}

#[cfg(windows)]
#[tauri::command]
pub fn show_reminder_notification(
    app: AppHandle,
    payload: ImmediateToastPayload,
) -> Result<(), String> {
    use windows::Foundation::TypedEventHandler;
    use windows::UI::Notifications::ToastNotification;
    use windows_core::IInspectable;

    let notifier = create_toast_notifier()?;

    if let Some(cancel_tag) = payload.cancel_tag.as_deref() {
        remove_scheduled_by_tag(&notifier, cancel_tag);
    }

    let xml = build_toast_xml(
        &payload.title,
        &payload.body,
        &payload.date_key,
        &payload.event_id,
    );
    let doc = create_xml_document(&xml)?;
    let toast = ToastNotification::CreateToastNotification(&doc)
        .map_err(|err| format!("CreateToastNotification: {err}"))?;

    let app_handle = app.clone();
    let date_key = payload.date_key.clone();
    let event_id = payload.event_id.clone();

    let handler = TypedEventHandler::<ToastNotification, IInspectable>::new(move |_, _| {
        focus_main_window_and_emit(&app_handle, date_key.clone(), event_id.clone());
        Ok(())
    });
    let _ = toast.Activated(&handler);

    notifier
        .Show(&toast)
        .map_err(|err| format!("ToastNotifier::Show: {err}"))?;
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn show_reminder_notification(
    _app: AppHandle,
    _payload: ImmediateToastPayload,
) -> Result<(), String> {
    Err("Notificaciones nativas solo disponibles en Windows".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_unix_epoch_to_winrt_universal_time() {
        assert_eq!(unix_ms_to_winrt_universal_time(0), 116_444_736_000_000_000);
        assert_eq!(
            unix_ms_to_winrt_universal_time(1_000),
            116_444_736_010_000_000
        );
    }

    #[test]
    fn escapes_xml_and_includes_native_snooze_actions() {
        let xml = build_toast_xml(
            "Reunión: Q&A <cliente>",
            "En 15 min \"revisar\" 'agenda'",
            "2026-12-26",
            "evt-1",
        );

        assert!(xml.contains("Reunión: Q&amp;A &lt;cliente&gt;"));
        assert!(xml.contains("En 15 min &quot;revisar&quot; &apos;agenda&apos;"));
        assert!(xml.contains(r#"scenario="reminder""#));
        assert!(xml.contains(r#"arguments="snooze""#));
        assert!(xml.contains("dateKey=2026-12-26&amp;eventId=evt-1"));
    }

    #[test]
    fn truncates_winrt_tag_to_16_characters() {
        assert_eq!(truncate_winrt_tag("0123456789abcdef9999").len(), 16);
        assert_eq!(truncate_winrt_tag("short"), "short");
    }
}
