pub mod icons;
pub mod test_server;
pub mod tray;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[cfg(target_os = "windows")]
fn attach_parent_console() {
    unsafe {
        let _ = windows::Win32::System::Console::AttachConsole(
            windows::Win32::System::Console::ATTACH_PARENT_PROCESS,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn attach_parent_console() {}

#[cfg(target_os = "windows")]
fn check_webview2_or_prompt() {
    if tauri::webview_version().is_ok() {
        return;
    }
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::{
        MessageBoxW, IDOK, MB_ICONWARNING, MB_OKCANCEL, SW_SHOWNORMAL,
    };

    let to_wide = |s: &str| -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    };

    let title = to_wide("DRMfixer — WebView2 Runtime");
    let body = to_wide(
        "Для работы DRMfixer требуется компонент Microsoft Edge WebView2 Runtime.\n\nОткрыть страницу загрузки?",
    );
    let url = to_wide("https://developer.microsoft.com/en-us/microsoft-edge/webview2/");
    let open_verb = to_wide("open");

    unsafe {
        let res = MessageBoxW(
            None,
            PCWSTR(body.as_ptr()),
            PCWSTR(title.as_ptr()),
            MB_OKCANCEL | MB_ICONWARNING,
        );
        if res == IDOK {
            ShellExecuteW(
                None,
                PCWSTR(open_verb.as_ptr()),
                PCWSTR(url.as_ptr()),
                None,
                None,
                SW_SHOWNORMAL,
            );
        }
    }
    std::process::exit(1);
}

#[cfg(not(target_os = "windows"))]
fn check_webview2_or_prompt() {}

#[tauri::command]
fn write_stdout(text: String) {
    println!("{text}");
}

#[tauri::command]
fn get_current_exe() -> Result<String, String> {
    std::env::current_exe()
        .map(|p| p.to_string_lossy().into_owned())
        .map_err(|e| e.to_string())
}

fn resolve_data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Some(base) = std::env::var_os("LOCALAPPDATA") {
            return PathBuf::from(base).join("DRMfixer");
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Some(home) = std::env::var_os("HOME") {
            return PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("DRMfixer");
        }
    }
    #[cfg(target_os = "linux")]
    {
        if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
            return PathBuf::from(xdg).join("DRMfixer");
        }
        if let Some(home) = std::env::var_os("HOME") {
            return PathBuf::from(home)
                .join(".local")
                .join("share")
                .join("DRMfixer");
        }
    }
    std::env::temp_dir().join("DRMfixer")
}

fn read_initial_auto_repair() -> bool {
    let cfg_path = resolve_data_dir().join("config.json");
    let Ok(raw) = std::fs::read_to_string(cfg_path) else {
        return true;
    };
    let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) else {
        return true;
    };
    val.get("settings")
        .and_then(|s| s.get("autoRepair"))
        .and_then(|v| v.as_bool())
        .unwrap_or(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let is_headless = std::env::args().any(|arg| arg == "--headless");
    if is_headless {
        attach_parent_console();
    } else {
        check_webview2_or_prompt();
    }

    let mut context = tauri::generate_context!();
    if is_headless {
        context.config_mut().app.windows.clear();
    }

    let mut builder = tauri::Builder::default();
    if !is_headless {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    let log_dir = resolve_data_dir().join("logs");
    let initial_auto_repair = read_initial_auto_repair();

    builder
        .manage(icons::IconCache::default())
        .manage(tray::AutoRepairState(AtomicBool::new(initial_auto_repair)))
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_cli::init())
        .plugin(
            tauri_plugin_log::Builder::new()
                .target(tauri_plugin_log::Target::new(
                    tauri_plugin_log::TargetKind::Folder {
                        path: log_dir,
                        file_name: Some("DRMfixer".into()),
                    },
                ))
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            icons::get_exe_icon,
            write_stdout,
            get_current_exe,
            test_server::start_test_server
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let app = window.app_handle();
                    let _ = app.emit("window-close-requested", ());
                    let auto_repair = app
                        .state::<tray::AutoRepairState>()
                        .0
                        .load(Ordering::Relaxed);
                    if auto_repair {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .setup(move |app| {
            if is_headless {
                WebviewWindowBuilder::new(
                    app,
                    "headless",
                    WebviewUrl::App("headless.html".into()),
                )
                .title("DRMfixer Headless")
                .data_directory(resolve_data_dir().join("webview-headless"))
                .visible(false)
                .skip_taskbar(true)
                .build()?;
            } else {
                tray::setup_tray(app.handle())?;
            }
            Ok(())
        })
        .run(context)
        .expect("error while running tauri application");
}
