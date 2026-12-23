use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ArtStyle {
    Pixel,
    Cartoon,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Skin {
    #[serde(alias = "curly", alias = "fuji")]
    Space,
    Fukua,
    Wedding,
    Skydiving,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum WalkMode {
    Free,
    Floor,
    Stay,
}

impl Default for WalkMode {
    fn default() -> Self {
        WalkMode::Free
    }
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PetPrefs {
    pub art_style: ArtStyle,
    pub skin: Skin,
    pub sound_enabled: bool,
    #[serde(default)]
    pub walk_mode: WalkMode,
    #[serde(default = "default_true")]
    pub auto_lyric: bool,
    #[serde(default)]
    pub poke_count: u64,
    #[serde(default)]
    pub rub_count: u64,
    #[serde(default)]
    pub throw_count: u64,
    #[serde(default)]
    pub encore_count: u64,
}

impl Default for PetPrefs {
    fn default() -> Self {
        Self {
            art_style: ArtStyle::Cartoon,
            skin: Skin::Space,
            sound_enabled: true,
            walk_mode: WalkMode::Free,
            auto_lyric: true,
            poke_count: 0,
            rub_count: 0,
            throw_count: 0,
            encore_count: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PomodoroState {
    pub active: bool,
    pub remaining_secs: u32,
    pub total_secs: u32,
}

impl Default for PomodoroState {
    fn default() -> Self {
        Self {
            active: false,
            remaining_secs: 25 * 60,
            total_secs: 25 * 60,
        }
    }
}

pub struct AppState {
    pub prefs: Mutex<PetPrefs>,
    pub pomodoro: Mutex<PomodoroState>,
    pub recent_encores: Mutex<Vec<usize>>,
    pub recent_lyrics: Mutex<Vec<usize>>,
    pub clones_active: Mutex<bool>,
    pub config_path: Option<PathBuf>,
}

impl AppState {
    pub fn load(app: &AppHandle) -> Self {
        let config_path = app
            .path()
            .app_config_dir()
            .ok()
            .map(|dir| dir.join("prefs.json"));

        let prefs = config_path
            .as_ref()
            .and_then(|p| fs::read_to_string(p).ok())
            .and_then(|s| serde_json::from_str::<PetPrefs>(&s).ok())
            .unwrap_or_default();

        Self {
            prefs: Mutex::new(prefs),
            pomodoro: Mutex::new(PomodoroState::default()),
            recent_encores: Mutex::new(Vec::new()),
            recent_lyrics: Mutex::new(Vec::new()),
            clones_active: Mutex::new(false),
            config_path,
        }
    }

    pub fn persist_prefs(&self, prefs: &PetPrefs) {
        if let Some(path) = &self.config_path {
            if let Some(parent) = path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if let Ok(json) = serde_json::to_string_pretty(prefs) {
                let _ = fs::write(path, json);
            }
        }
    }
}
