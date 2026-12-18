// Oculta la ventana de consola en compilaciones de producción en Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    widged_calendar_lib::run()
}
