use serde::Deserialize;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Listener, Manager};

const ICON_IDLE: &[u8] = include_bytes!("../icons/tray/tray-dark-16.png");
const ICON_OK: &[u8] = include_bytes!("../icons/tray/tray-dark-16-ok.png");
const ICON_WARN: &[u8] = include_bytes!("../icons/tray/tray-dark-16-warn.png");
const ICON_ERROR: &[u8] = include_bytes!("../icons/tray/tray-dark-16-error.png");

const TRAY_ID: &str = "drmfixer-tray";

pub struct AutoRepairState(pub AtomicBool);

#[derive(Deserialize)]
struct TrayStatusPayload {
    status: String,
    tooltip: Option<String>,
    #[serde(rename = "autoRepair")]
    auto_repair: Option<bool>,
}

fn load_png_icon(bytes: &[u8]) -> tauri::Result<Image<'static>> {
    let decoder = png::Decoder::new(std::io::Cursor::new(bytes));
    let mut reader = decoder.read_info().map_err(|e| tauri::Error::AssetNotFound(e.to_string()))?;
    let mut buf = vec![0; reader.output_buffer_size().unwrap_or(0)];
    let info = reader
        .next_frame(&mut buf)
        .map_err(|e| tauri::Error::AssetNotFound(e.to_string()))?;
    buf.truncate(info.buffer_size());
    Ok(Image::new_owned(buf, info.width, info.height))
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let check_item = MenuItem::with_id(app, "check-now", "Проверить сейчас", true, None::<&str>)?;
    let open_item = MenuItem::with_id(app, "open", "Открыть DRMfixer", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Выход", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&check_item, &open_item, &quit_item])?;

    let initial_icon = load_png_icon(ICON_IDLE)?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon(initial_icon)
        .tooltip("DRMfixer")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "check-now" => {
                let _ = app.emit("tray:check-now", ());
            }
            "open" => {
                show_main_window(app);
            }
            "quit" => {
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
        })
        .build(app)?;

    let app_handle = app.clone();
    app.listen("tray-status", move |event| {
        let Ok(payload) = serde_json::from_str::<TrayStatusPayload>(event.payload()) else {
            return;
        };

        if let Some(auto_repair) = payload.auto_repair {
            let state = app_handle.state::<AutoRepairState>();
            state.0.store(auto_repair, Ordering::Relaxed);
        }

        if let Some(tray) = app_handle.tray_by_id(TRAY_ID) {
            let bytes = match payload.status.as_str() {
                "ok" => ICON_OK,
                "warn" => ICON_WARN,
                "error" => ICON_ERROR,
                _ => ICON_IDLE,
            };
            if let Ok(icon) = load_png_icon(bytes) {
                let _ = tray.set_icon(Some(icon));
            }
            if let Some(tip) = payload.tooltip {
                let _ = tray.set_tooltip(Some(tip));
            }
        }
    });

    Ok(())
}
