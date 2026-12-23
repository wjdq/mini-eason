use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

/// 加载陈奕迅专属 32x32 状态栏托盘图标（跨 macOS / Windows 通用）
fn load_eason_tray_icon() -> tauri::Result<Image<'static>> {
    Image::from_bytes(include_bytes!("../icons/32x32.png"))
}

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle_show = MenuItem::with_id(app, "toggle_show", "👀 显示 / 隐藏迷你吹神 (老板键)", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let toggle_style = MenuItem::with_id(app, "toggle_style", "🎨 切换画风 (复古像素 / Q版卡通)", true, None::<&str>)?;
    let skin_space = MenuItem::with_id(app, "skin_space", "🧑‍🚀 造型：FNDS《2001太空漫游》宇航服", true, None::<&str>)?;
    let skin_fukua = MenuItem::with_id(app, "skin_fukua", "🎤 造型：DUO《浮夸》阴阳头怒吼", true, None::<&str>)?;
    let skin_wedding = MenuItem::with_id(app, "skin_wedding", "👰 造型：Moving On《白玫瑰》婚纱头纱", true, None::<&str>)?;
    let skin_skydiving = MenuItem::with_id(app, "skin_skydiving", "🪂 造型：跳伞发际线世界名画", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let cycle_walk = MenuItem::with_id(app, "cycle_walk", "🌍 切换行走模式 (自由漫游 / 贴底 / 待命)", true, None::<&str>)?;
    let next_monitor = MenuItem::with_id(app, "next_monitor", "📺 传送到下一块显示器", true, None::<&str>)?;
    let toggle_clones = MenuItem::with_id(app, "toggle_clones", "👯 多屏分身 (每块屏各派一只 / 收回)", true, None::<&str>)?;
    let reset_pos = MenuItem::with_id(app, "reset_pos", "📍 召回主屏右下角", true, None::<&str>)?;
    let sep3 = PredefinedMenuItem::separator(app)?;
    let draw_encore = MenuItem::with_id(app, "draw_encore", "🎰 抽 FEAR & DREAMS 安可盲盒", true, None::<&str>)?;
    let drop_lyric = MenuItem::with_id(app, "drop_lyric", "🎵 立刻冒一句陈奕迅歌词", true, None::<&str>)?;
    let toggle_auto_lyric = MenuItem::with_id(app, "toggle_auto_lyric", "💬 开启 / 关闭 定时随机冒歌词", true, None::<&str>)?;
    let toggle_pomo = MenuItem::with_id(app, "toggle_pomo", "🍅 开启 / 停止 25分钟番茄钟", true, None::<&str>)?;
    let toggle_sound = MenuItem::with_id(app, "toggle_sound", "🔊 开启 / 关闭 魔性音效", true, None::<&str>)?;
    let sep4 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "退出迷你吹神", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &toggle_show,
            &sep1,
            &toggle_style,
            &skin_space,
            &skin_fukua,
            &skin_wedding,
            &skin_skydiving,
            &sep2,
            &cycle_walk,
            &next_monitor,
            &toggle_clones,
            &reset_pos,
            &sep3,
            &draw_encore,
            &drop_lyric,
            &toggle_auto_lyric,
            &toggle_pomo,
            &toggle_sound,
            &sep4,
            &quit,
        ],
    )?;

    let icon = load_eason_tray_icon()?;

    TrayIconBuilder::with_id("mini-eason-tray")
        .icon(icon)
        .tooltip("迷你吹神 Mini Eason")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                for (_label, window) in app.webview_windows() {
                    let visible = window.is_visible().unwrap_or(true);
                    if !visible {
                        let _ = window.show();
                    }
                    let _ = window.set_focus();
                }
            }
        })
        .on_menu_event(|app, event| {
            let id = event.id.as_ref();
            match id {
                "quit" => {
                    app.exit(0);
                }
                "toggle_show" => {
                    let any_visible = app
                        .webview_windows()
                        .values()
                        .any(|w| w.is_visible().unwrap_or(false));
                    for (_label, window) in app.webview_windows() {
                        if any_visible {
                            let _ = window.hide();
                        } else {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                }
                "toggle_clones" => {
                    let _ = crate::toggle_multi_screen_clones_inner(app);
                }
                other => {
                    for (_label, window) in app.webview_windows() {
                        if !window.is_visible().unwrap_or(true) {
                            let _ = window.show();
                        }
                    }
                    let _ = app.emit("tray-action", other);
                }
            }
        })
        .build(app)?;

    Ok(())
}
