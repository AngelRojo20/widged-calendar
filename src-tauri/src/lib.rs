mod notifications;

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State, WindowEvent};

const TRAY_OPEN_MENU_ID: &str = "open-widget";
const TRAY_QUIT_MENU_ID: &str = "quit-widget";
const TRAY_TOOLTIP: &str = "Lumina Calendario";

struct TrayBehaviorState {
    minimize_to_tray_on_close: AtomicBool,
    is_quitting: AtomicBool,
}

impl Default for TrayBehaviorState {
    fn default() -> Self {
        Self {
            minimize_to_tray_on_close: AtomicBool::new(true),
            is_quitting: AtomicBool::new(false),
        }
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn set_minimize_to_tray(state: State<'_, TrayBehaviorState>, enabled: bool) {
    state
        .minimize_to_tray_on_close
        .store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn hide_widget_to_tray(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

#[tauri::command]
fn quit_app(app: AppHandle, state: State<'_, TrayBehaviorState>) {
    state.is_quitting.store(true, Ordering::Relaxed);
    app.exit(0);
}

#[cfg(windows)]
fn enable_low_memory_mode(app: &tauri::App) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    };
    use windows_core::Interface;

    // Reduce agresivamente cachés internas de WebView2 sin romper transparencia
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.with_webview(|webview| unsafe {
            if let Ok(core) = webview.controller().CoreWebView2() {
                if let Ok(core19) = core.cast::<ICoreWebView2_19>() {
                    let _ = core19.SetMemoryUsageTargetLevel(
                        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
                    );
                }
            }
        });
    }
}

fn setup_system_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, TRAY_OPEN_MENU_ID, "Abrir Lumina", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(
        app,
        TRAY_QUIT_MENU_ID,
        "Salir completamente",
        true,
        None::<&str>,
    )?;
    let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

    let mut tray_builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip(TRAY_TOOLTIP)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            TRAY_OPEN_MENU_ID => show_main_window(app),
            TRAY_QUIT_MENU_ID => {
                if let Some(state) = app.try_state::<TrayBehaviorState>() {
                    state.is_quitting.store(true, Ordering::Relaxed);
                }
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }

    let _tray = tray_builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(TrayBehaviorState::default())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .invoke_handler(tauri::generate_handler![
            set_minimize_to_tray,
            hide_widget_to_tray,
            quit_app,
            notifications::sync_scheduled_notifications,
            notifications::show_reminder_notification,
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                if let Some(state) = app.try_state::<TrayBehaviorState>() {
                    let is_quitting = state.is_quitting.load(Ordering::Relaxed);
                    let hide_to_tray = state.minimize_to_tray_on_close.load(Ordering::Relaxed);
                    if !is_quitting && hide_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .setup(|app| {
            notifications::register_windows_aumid();
            setup_system_tray(app)?;
            #[cfg(windows)]
            enable_low_memory_mode(app);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
