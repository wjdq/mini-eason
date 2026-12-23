use chrono::{Datelike, Local, Timelike, Weekday};
use serde::Serialize;
use sysinfo::System;

#[derive(Debug, Clone, Serialize)]
pub struct SystemTelemetry {
    pub cpu_usage: f32,
    pub memory_percent: f32,
    pub battery_percent: Option<u8>,
    pub is_charging: Option<bool>,
    pub hour: u32,
    pub time_period: String,
    pub is_friday_afternoon: bool,
    pub platform: String,
}

pub struct TelemetryCollector {
    sys: System,
}

impl TelemetryCollector {
    pub fn new() -> Self {
        let mut sys = System::new();
        sys.refresh_cpu_usage();
        sys.refresh_memory();
        Self { sys }
    }

    pub fn sample(&mut self) -> SystemTelemetry {
        self.sys.refresh_cpu_usage();
        self.sys.refresh_memory();

        let cpu_usage = self.sys.global_cpu_usage();
        let total_mem = self.sys.total_memory().max(1) as f64;
        let used_mem = self.sys.used_memory() as f64;
        let memory_percent = ((used_mem / total_mem) * 100.0) as f32;

        let (battery_percent, is_charging) = read_battery_status();

        let now = Local::now();
        let hour = now.hour();
        let time_period = match hour {
            6..=10 => "morning",
            11..=13 => "lunch",
            14..=17 => "afternoon",
            18..=22 => "offwork",
            _ => "late_night",
        }
        .to_string();

        let is_friday_afternoon = now.weekday() == Weekday::Fri && (15..=19).contains(&hour);

        let platform = if cfg!(target_os = "macos") {
            "macos"
        } else if cfg!(target_os = "windows") {
            "windows"
        } else {
            "other"
        }
        .to_string();

        SystemTelemetry {
            cpu_usage,
            memory_percent,
            battery_percent,
            is_charging,
            hour,
            time_period,
            is_friday_afternoon,
            platform,
        }
    }
}

#[cfg(target_os = "macos")]
fn read_battery_status() -> (Option<u8>, Option<bool>) {
    use std::process::Command;
    let Ok(output) = Command::new("pmset").args(["-g", "batt"]).output() else {
        return (None, None);
    };
    let text = String::from_utf8_lossy(&output.stdout);
    let mut percent = None;
    for token in text.split_whitespace() {
        if let Some(num_str) = token.trim_end_matches(';').strip_suffix('%') {
            if let Ok(val) = num_str.parse::<u8>() {
                percent = Some(val);
                break;
            }
        }
    }
    let charging = if text.contains("AC Power") || text.contains("charging;") || text.contains("charged;") {
        Some(true)
    } else if text.contains("Battery Power") || text.contains("discharging") {
        Some(false)
    } else {
        None
    };
    (percent, charging)
}

#[cfg(target_os = "windows")]
fn read_battery_status() -> (Option<u8>, Option<bool>) {
    use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut status = SYSTEM_POWER_STATUS {
        ACLineStatus: 255,
        BatteryFlag: 255,
        BatteryLifePercent: 255,
        SystemStatusFlag: 0,
        BatteryLifeTime: 0,
        BatteryFullLifeTime: 0,
    };
    let ok = unsafe { GetSystemPowerStatus(&mut status) };
    if ok == 0 {
        return (None, None);
    }
    let percent = if status.BatteryLifePercent <= 100 {
        Some(status.BatteryLifePercent)
    } else {
        None
    };
    let charging = match status.ACLineStatus {
        1 => Some(true),
        0 => Some(false),
        _ => None,
    };
    (percent, charging)
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn read_battery_status() -> (Option<u8>, Option<bool>) {
    (None, None)
}
