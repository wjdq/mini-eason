mod eason_brain;
mod state;
mod telemetry;
mod tray;

use eason_brain::{BanterReply, EncoreSong};
use serde::Serialize;
use state::{AppState, ArtStyle, PetPrefs, PomodoroState, Skin, WalkMode};
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, Manager, Monitor, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use telemetry::{SystemTelemetry, TelemetryCollector};

const PET_LOGICAL_W: f64 = 264.0;
const PET_LOGICAL_H: f64 = 300.0;

/// Unified global desktop monitor bounds:
/// - macOS: Cocoa global logical points (shared continuously across mixed-DPI displays)
/// - Windows: Win32 virtual screen physical pixels (shared continuously across mixed-DPI displays)
#[derive(Debug, Clone, Serialize)]
pub struct MonitorBounds {
    pub index: usize,
    pub name: String,
    pub work_x: f64,
    pub work_y: f64,
    pub work_w: f64,
    pub work_h: f64,
    pub scale_factor: f64,
    pub win_w: f64,
    pub win_h: f64,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct PetPos {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct InteractionResult {
    pub banter: BanterReply,
    pub prefs: PetPrefs,
}

fn monitor_to_bounds(m: &Monitor, index: usize, is_primary: bool) -> MonitorBounds {
    let scale = m.scale_factor();
    let area = m.work_area();
    let name = m
        .name()
        .cloned()
        .unwrap_or_else(|| format!("显示器 {}", index + 1));

    #[cfg(target_os = "macos")]
    {
        MonitorBounds {
            index,
            name,
            work_x: area.position.x as f64 / scale,
            work_y: area.position.y as f64 / scale,
            work_w: area.size.width as f64 / scale,
            work_h: area.size.height as f64 / scale,
            scale_factor: scale,
            win_w: PET_LOGICAL_W,
            win_h: PET_LOGICAL_H,
            is_primary,
        }
    }

    #[cfg(not(target_os = "macos"))]
    {
        MonitorBounds {
            index,
            name,
            work_x: area.position.x as f64,
            work_y: area.position.y as f64,
            work_w: area.size.width as f64,
            work_h: area.size.height as f64,
            scale_factor: scale,
            win_w: PET_LOGICAL_W * scale,
            win_h: PET_LOGICAL_H * scale,
            is_primary,
        }
    }
}

fn collect_all_monitors(window: &WebviewWindow) -> Vec<MonitorBounds> {
    let primary_pos = window
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| (*m.position(), *m.size()));

    let raw = window.available_monitors().unwrap_or_default();
    let mut list: Vec<MonitorBounds> = raw
        .iter()
        .enumerate()
        .map(|(i, m)| {
            let is_primary = primary_pos
                .map(|(p, s)| *m.position() == p && *m.size() == s)
                .unwrap_or(i == 0);
            monitor_to_bounds(m, i, is_primary)
        })
        .collect();

    // Sort left-to-right (then top-to-bottom) for intuitive cross-screen order
    list.sort_by(|a, b| {
        a.work_x
            .partial_cmp(&b.work_x)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| {
                a.work_y
                    .partial_cmp(&b.work_y)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
    });
    for (idx, item) in list.iter_mut().enumerate() {
        item.index = idx;
    }
    list
}

fn set_window_global_pos(window: &WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        window
            .set_position(tauri::LogicalPosition::new(x, y))
            .map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        window
            .set_position(tauri::PhysicalPosition::new(
                x.round() as i32,
                y.round() as i32,
            ))
            .map_err(|e| e.to_string())
    }
}

fn get_window_global_pos(window: &WebviewWindow) -> Result<PetPos, String> {
    let pos = window.outer_position().map_err(|e| e.to_string())?;
    #[cfg(target_os = "macos")]
    {
        let scale = window.scale_factor().unwrap_or(1.0);
        Ok(PetPos {
            x: pos.x as f64 / scale,
            y: pos.y as f64 / scale,
        })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(PetPos {
            x: pos.x as f64,
            y: pos.y as f64,
        })
    }
}

#[tauri::command]
fn get_prefs(state: State<'_, AppState>) -> PetPrefs {
    state.prefs.lock().map(|p| p.clone()).unwrap_or_default()
}

#[tauri::command]
fn update_prefs(
    state: State<'_, AppState>,
    art_style: Option<ArtStyle>,
    skin: Option<Skin>,
    sound_enabled: Option<bool>,
    walk_mode: Option<WalkMode>,
    auto_lyric: Option<bool>,
) -> PetPrefs {
    let mut prefs = state.prefs.lock().unwrap();
    if let Some(v) = art_style {
        prefs.art_style = v;
    }
    if let Some(v) = skin {
        prefs.skin = v;
    }
    if let Some(v) = sound_enabled {
        prefs.sound_enabled = v;
    }
    if let Some(v) = walk_mode {
        prefs.walk_mode = v;
    }
    if let Some(v) = auto_lyric {
        prefs.auto_lyric = v;
    }
    let cloned = prefs.clone();
    drop(prefs);
    state.persist_prefs(&cloned);
    cloned
}

#[tauri::command]
fn get_random_lyric(state: State<'_, AppState>) -> BanterReply {
    let mut recent = state.recent_lyrics.lock().unwrap();
    eason_brain::pick_random_lyric(&mut recent)
}

#[tauri::command]
fn get_banter(state: State<'_, AppState>, kind: String) -> BanterReply {
    let poke_count = state.prefs.lock().map(|p| p.poke_count).unwrap_or(0);
    eason_brain::pick_banter(&kind, poke_count)
}

#[tauri::command]
fn record_interaction(state: State<'_, AppState>, kind: String) -> InteractionResult {
    let mut prefs = state.prefs.lock().unwrap();
    match kind.as_str() {
        "poke" | "fukua_meltdown" => prefs.poke_count += 1,
        "hair_rub" => prefs.rub_count += 1,
        "skydiving_drag" | "landing" => prefs.throw_count += 1,
        _ => {}
    }
    let poke_count = prefs.poke_count;
    let cloned = prefs.clone();
    drop(prefs);
    state.persist_prefs(&cloned);

    let banter = eason_brain::pick_banter(&kind, poke_count);
    InteractionResult {
        banter,
        prefs: cloned,
    }
}

#[tauri::command]
fn draw_encore(state: State<'_, AppState>) -> EncoreSong {
    let song = {
        let mut recent = state.recent_encores.lock().unwrap();
        eason_brain::draw_encore(&mut recent)
    };
    let cloned = {
        let mut prefs = state.prefs.lock().unwrap();
        prefs.encore_count += 1;
        prefs.clone()
    };
    state.persist_prefs(&cloned);
    song
}

#[tauri::command]
fn get_all_monitors(window: WebviewWindow) -> Vec<MonitorBounds> {
    collect_all_monitors(&window)
}

#[tauri::command]
fn get_pet_position(window: WebviewWindow) -> Result<PetPos, String> {
    get_window_global_pos(&window)
}

#[tauri::command]
fn set_pet_position(window: WebviewWindow, x: f64, y: f64) -> Result<(), String> {
    set_window_global_pos(&window, x, y)
}

#[tauri::command]
fn get_cursor_pos(window: WebviewWindow) -> Result<PetPos, String> {
    let pos = window.cursor_position().map_err(|e| e.to_string())?;
    #[cfg(target_os = "macos")]
    {
        // On macOS tao scales NSEvent::mouseLocation by primary_monitor().scale_factor()
        let primary_scale = window
            .primary_monitor()
            .ok()
            .flatten()
            .map(|m| m.scale_factor())
            .unwrap_or_else(|| window.scale_factor().unwrap_or(1.0));
        Ok(PetPos {
            x: pos.x / primary_scale,
            y: pos.y / primary_scale,
        })
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(PetPos { x: pos.x, y: pos.y })
    }
}

#[tauri::command]
fn hide_pet(app: AppHandle) -> Result<(), String> {
    for (_label, window) in app.webview_windows() {
        let _ = window.hide();
    }
    Ok(())
}

#[tauri::command]
fn toggle_clones(app: AppHandle) -> Result<bool, String> {
    toggle_multi_screen_clones_inner(&app)
}

pub fn toggle_multi_screen_clones_inner(app: &AppHandle) -> Result<bool, String> {
    let state = app.state::<AppState>();
    let mut active_guard = state.clones_active.lock().unwrap();

    // If clones exist or active, close all clones
    let existing_clones: Vec<WebviewWindow> = app
        .webview_windows()
        .into_iter()
        .filter(|(label, _)| label.starts_with("clone-"))
        .map(|(_, w)| w)
        .collect();

    if *active_guard || !existing_clones.is_empty() {
        for w in existing_clones {
            let _ = w.close();
        }
        *active_guard = false;
        drop(active_guard);
        let _ = app.emit("clones-changed", false);
        return Ok(false);
    }

    let Some(main_win) = app.get_webview_window("main") else {
        return Err("main window not found".to_string());
    };
    let monitors = collect_all_monitors(&main_win);
    if monitors.len() <= 1 {
        let _ = app.emit("single-monitor-hint", ());
        return Ok(false);
    }

    // Find which monitor currently holds `main`
    let main_pos = get_window_global_pos(&main_win).unwrap_or(PetPos { x: 0.0, y: 0.0 });
    #[cfg(target_os = "macos")]
    let main_scale = 1.0;
    #[cfg(not(target_os = "macos"))]
    let main_scale = main_win.scale_factor().unwrap_or(1.0);
    let main_cx = main_pos.x + PET_LOGICAL_W * main_scale * 0.5;
    let main_cy = main_pos.y + PET_LOGICAL_H * main_scale * 0.5;
    let main_mon_idx = monitors
        .iter()
        .find(|m| {
            main_cx >= m.work_x
                && main_cx <= m.work_x + m.work_w
                && main_cy >= m.work_y
                && main_cy <= m.work_y + m.work_h
        })
        .map(|m| m.index)
        .unwrap_or(0);

    let clone_skins = ["fukua", "wedding", "space", "skydiving"];
    let mut skin_cursor = 0usize;

    for mon in monitors.iter() {
        if mon.index == main_mon_idx {
            continue;
        }
        let skin = clone_skins[skin_cursor % clone_skins.len()];
        skin_cursor += 1;
        let label = format!("clone-{}", mon.index);
        let url = format!("index.html?clone=1&skin={}&mon={}", skin, mon.index + 1);

        let builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
            .title(format!("迷你吹神 · {}号屏", mon.index + 1))
            .inner_size(PET_LOGICAL_W, PET_LOGICAL_H)
            .resizable(false)
            .decorations(false)
            .transparent(true)
            .always_on_top(true)
            .shadow(false)
            .skip_taskbar(true)
            .focused(false);

        if let Ok(clone_win) = builder.build() {
            let _ = clone_win.set_visible_on_all_workspaces(true);
            #[cfg(target_os = "windows")]
            {
                let _ = clone_win.set_size(tauri::PhysicalSize::new(
                    (PET_LOGICAL_W * mon.scale_factor).round() as u32,
                    (PET_LOGICAL_H * mon.scale_factor).round() as u32,
                ));
            }
            let x = mon.work_x + mon.work_w - mon.win_w - 36.0;
            let y = mon.work_y + mon.work_h - mon.win_h - 10.0;
            let _ = set_window_global_pos(&clone_win, x.max(mon.work_x), y.max(mon.work_y));
        }
    }

    *active_guard = true;
    drop(active_guard);
    let _ = app.emit("clones-changed", true);
    Ok(true)
}

#[tauri::command]
fn toggle_pomodoro(app: AppHandle, state: State<'_, AppState>) -> PomodoroState {
    let mut pomo = state.pomodoro.lock().unwrap();
    if pomo.active {
        pomo.active = false;
        pomo.remaining_secs = pomo.total_secs;
    } else {
        pomo.active = true;
        pomo.remaining_secs = pomo.total_secs;
    }
    let snapshot = pomo.clone();
    drop(pomo);
    let _ = app.emit("pomodoro-tick", &snapshot);
    snapshot
}

#[tauri::command]
fn get_telemetry() -> SystemTelemetry {
    let mut collector = TelemetryCollector::new();
    std::thread::sleep(Duration::from_millis(120));
    collector.sample()
}

fn position_window_primary_bottom_right(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let monitors = collect_all_monitors(&window);
    let target = monitors
        .iter()
        .find(|m| m.is_primary)
        .or_else(|| monitors.first());
    if let Some(m) = target {
        let x = m.work_x + m.work_w - m.win_w - 28.0;
        let y = m.work_y + m.work_h - m.win_h - 8.0;
        let _ = set_window_global_pos(&window, x.max(m.work_x), y.max(m.work_y));
    }
}

fn spawn_background_loop(app: AppHandle) {
    std::thread::spawn(move || {
        let mut collector = TelemetryCollector::new();
        let mut tick_count: u64 = 0;

        loop {
            std::thread::sleep(Duration::from_secs(1));
            tick_count += 1;

            let state = app.state::<AppState>();
            let mut finished = false;
            let mut tick_payload: Option<PomodoroState> = None;
            {
                if let Ok(mut pomo) = state.pomodoro.lock() {
                    if pomo.active {
                        if pomo.remaining_secs > 1 {
                            pomo.remaining_secs -= 1;
                            tick_payload = Some(pomo.clone());
                        } else {
                            pomo.active = false;
                            pomo.remaining_secs = pomo.total_secs;
                            finished = true;
                            tick_payload = Some(pomo.clone());
                        }
                    }
                }
            }
            if let Some(payload) = tick_payload {
                let _ = app.emit("pomodoro-tick", &payload);
            }
            if finished {
                let _ = app.emit("pomodoro-done", ());
            }

            if tick_count == 3 || tick_count % 15 == 0 {
                let sample = collector.sample();
                let _ = app.emit("telemetry-update", &sample);
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            let app_state = AppState::load(&handle);
            app.manage(app_state);

            position_window_primary_bottom_right(&handle);
            if let Some(main_win) = handle.get_webview_window("main") {
                let _ = main_win.set_visible_on_all_workspaces(true);
                #[cfg(target_os = "windows")]
                {
                    let scale = main_win.scale_factor().unwrap_or(1.0);
                    let _ = main_win.set_size(tauri::PhysicalSize::new(
                        (PET_LOGICAL_W * scale).round() as u32,
                        (PET_LOGICAL_H * scale).round() as u32,
                    ));
                }
            }
            tray::setup_tray(&handle)?;
            spawn_background_loop(handle);

            #[cfg(target_os = "macos")]
            {
                let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            }

            Ok(())
        })
        .on_window_event(|_window, _event| {
            #[cfg(target_os = "windows")]
            if let tauri::WindowEvent::ScaleFactorChanged { scale_factor, .. } = _event {
                let _ = _window.set_size(tauri::PhysicalSize::new(
                    (PET_LOGICAL_W * scale_factor).round() as u32,
                    (PET_LOGICAL_H * scale_factor).round() as u32,
                ));
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_prefs,
            update_prefs,
            get_banter,
            get_random_lyric,
            record_interaction,
            draw_encore,
            get_all_monitors,
            get_pet_position,
            set_pet_position,
            get_cursor_pos,
            hide_pet,
            toggle_clones,
            toggle_pomodoro,
            get_telemetry,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Mini Eason desktop pet");
}
