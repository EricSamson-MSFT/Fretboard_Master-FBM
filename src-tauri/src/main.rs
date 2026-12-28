// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod database;

use tauri::AppHandle;

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn restart_after_update(app: AppHandle) {
    app.request_restart();
}

fn main() {
    let app_name = fbm_core::app_name();
    tauri::Builder::default()
        .plugin(
            tauri_plugin_updater::Builder::new()
                .default_version_comparator(|current, release| {
                    release.version.pre.is_empty()
                        && release.version.cmp_precedence(&current).is_gt()
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            get_app_version,
            restart_after_update,
            database::load_profile,
            database::save_profile
        ])
        .build(tauri::generate_context!())
        .unwrap_or_else(|error| panic!("error while building {app_name}: {error}"))
        .run(|_, _| {});
}
