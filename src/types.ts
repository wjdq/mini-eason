export type ArtStyle = "pixel" | "cartoon";
export type Skin = "space" | "fukua" | "wedding" | "skydiving";
export type WalkMode = "free" | "floor" | "stay";

export type PetPose =
  | "idle"
  | "walk"
  | "poke"
  | "rub"
  | "fukua"
  | "drag"
  | "fall"
  | "land"
  | "hot"
  | "low_battery"
  | "celebrate";

export interface PetPrefs {
  art_style: ArtStyle;
  skin: Skin;
  sound_enabled: boolean;
  walk_mode: WalkMode;
  auto_lyric: boolean;
  poke_count: number;
  rub_count: number;
  throw_count: number;
  encore_count: number;
}

export interface PomodoroState {
  active: boolean;
  remaining_secs: number;
  total_secs: number;
}

export interface EncoreSong {
  year: number;
  title: string;
  album: string;
  lyricist: string;
  lang: string;
  twin: string | null;
  quote: string;
  trivia: string;
}

export interface BanterReply {
  tag: string | null;
  text: string;
  sub: string | null;
}

export interface SystemTelemetry {
  cpu_usage: number;
  memory_percent: number;
  battery_percent: number | null;
  is_charging: boolean | null;
  hour: number;
  time_period: string;
  is_friday_afternoon: boolean;
  platform: string;
}

export interface MonitorBounds {
  index: number;
  name: string;
  work_x: number;
  work_y: number;
  work_w: number;
  work_h: number;
  scale_factor: number;
  win_w: number;
  win_h: number;
  is_primary: boolean;
}

export interface PetPos {
  x: number;
  y: number;
}

export interface InteractionResult {
  banter: BanterReply;
  prefs: PetPrefs;
}
