import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { PetRenderer, type RenderState } from "./renderer";
import { sound } from "./sound";
import type {
  ArtStyle,
  BanterReply,
  EncoreSong,
  InteractionResult,
  MonitorBounds,
  PetPos,
  PetPrefs,
  PomodoroState,
  Skin,
  SystemTelemetry,
  WalkMode,
} from "./types";
import "./style.css";

const SKINS: Skin[] = ["space", "fukua", "wedding", "skydiving"];
const WALK_MODES: WalkMode[] = ["free", "floor", "stay"];

// Clone window metadata from query params (?clone=1&skin=fukua&mon=2)
const urlParams = new URLSearchParams(window.location.search);
const isClone = urlParams.get("clone") === "1";
const cloneSkinParam = urlParams.get("skin") as Skin | null;
const cloneMonLabel = urlParams.get("mon");

// DOM references (all controls now live cleanly in the OS System Tray / Menu Bar!)
const bubbleEl = document.getElementById("bubble")!;
const bubbleTagEl = document.getElementById("bubble-tag")!;
const bubbleCopyEl = document.getElementById("bubble-copy")!;
const bubbleTextEl = document.getElementById("bubble-text")!;
const bubbleSubEl = document.getElementById("bubble-sub")!;

const pomoBadgeEl = document.getElementById("pomodoro-badge")!;
const pomoTimeEl = document.getElementById("pomodoro-time")!;

const encoreCardEl = document.getElementById("encore-card")!;
const encoreYearEl = document.getElementById("encore-year")!;
const encoreLangEl = document.getElementById("encore-lang")!;
const encoreTitleEl = document.getElementById("encore-title")!;
const encoreMetaEl = document.getElementById("encore-meta")!;
const encoreTwinEl = document.getElementById("encore-twin")!;
const encoreQuoteEl = document.getElementById("encore-quote")!;
const encoreTriviaEl = document.getElementById("encore-trivia")!;
const encoreCloseBtn = document.getElementById("encore-close")!;
const encoreRerollBtn = document.getElementById("encore-reroll")!;
const encoreCopyBtn = document.getElementById("encore-copy")!;

const stageEl = document.getElementById("pet-stage")!;
const canvasEl = document.getElementById("pet-canvas") as HTMLCanvasElement;

const renderer = new PetRenderer(canvasEl);

let prefs: PetPrefs = {
  art_style: "cartoon",
  skin: "space",
  sound_enabled: true,
  walk_mode: "free",
  auto_lyric: true,
  poke_count: 0,
  rub_count: 0,
  throw_count: 0,
  encore_count: 0,
};

let localSkin: Skin = cloneSkinParam && SKINS.includes(cloneSkinParam) ? cloneSkinParam : "space";
let clonesActive = false;

let monitors: MonitorBounds[] = [
  {
    index: 0,
    name: "主屏",
    work_x: 0,
    work_y: 0,
    work_w: 1440,
    work_h: 900,
    scale_factor: 2,
    win_w: 248,
    win_h: 292,
    is_primary: true,
  },
];
let currentMonitorIdx = 0;
let winPos: PetPos = { x: 900, y: 460 };

const renderState: RenderState = {
  artStyle: "cartoon",
  skin: localSkin,
  pose: "idle",
  facing: 1,
  facingVisual: 1,
  walkIntensity: 0,
  walkPhase: 0,
  time: 0,
  hairSquish: 0,
  hairWind: 0,
  bodySquash: 0,
  shakeIntensity: 0,
  airHeight: 0,
};

let bubbleTimeout: number | null = null;
let poseResetTimeout: number | null = null;
let currentEncore: EncoreSong | null = null;
let encoreSpinning = false;

let clickTimestamps: number[] = [];

// Hair rub detection (scaled to 160x150 compact stage)
let rubLastX = 0;
let rubDir = 0;
let rubReversals = 0;
let rubWindowStart = 0;
let lastRubTrigger = 0;

// Native-cursor cross-monitor drag & throw physics
let isPointerDown = false;
let isDragging = false;
let dragAnchorCursorX = 0;
let dragAnchorCursorY = 0;
let dragOffsetX = 0;
let dragOffsetY = 0;
let lastCursorX = 0;
let lastCursorY = 0;
let lastDragTime = 0;
let dragVelX = 0;
let dragVelY = 0;
let dragBanterFired = false;
let dragPollInFlight = false;

let isGliding = false;
let glideVx = 0;
let glideVy = 0;
let glideUsesGravity = false;
let bounceCount = 0;

// Natural smooth walking / free-roaming state
let roamActive = false;
let roamWaypoints: PetPos[] = [];
let roamTargetX = 0;
let roamTargetY = 0;
let roamCurVx = 0;
let roamCurVy = 0;
let roamLastProgressTime = 0;
let roamLastProgressX = 0;
let roamLastProgressY = 0;
let nextRoamDecisionTime = performance.now() + 2200;
let nextIdleBanterTime = performance.now() + (isClone ? 28000 + Math.random() * 22000 : 12000);
let lastCrossScreenBubble = 0;
let lastLyricCopyText = "";

let moveIpcInFlight = false;
let lastSentX = NaN;
let lastSentY = NaN;

let lastCpuAlert = 0;
let lastBattAlert = 0;
let lateNightHandled = false;
let fridayHandled = false;

// =========================================================================
// Multi-Monitor Geometry Helpers (macOS & Windows Mixed-DPI + L-Shape Safe)
// =========================================================================
function findMonitorForPos(x: number, y: number): MonitorBounds {
  for (const m of monitors) {
    const cx = x + m.win_w * 0.5;
    const cy = y + m.win_h * 0.5;
    if (cx >= m.work_x && cx <= m.work_x + m.work_w && cy >= m.work_y && cy <= m.work_y + m.work_h) {
      return m;
    }
  }
  let best = monitors[0];
  let bestDist = Infinity;
  for (const m of monitors) {
    const mcx = m.work_x + m.work_w * 0.5;
    const mcy = m.work_y + m.work_h * 0.5;
    const d = Math.hypot(x + m.win_w * 0.5 - mcx, y + m.win_h * 0.5 - mcy);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best;
}

function clampToMonitor(x: number, y: number, m: MonitorBounds): PetPos {
  const minX = m.work_x;
  const maxX = Math.max(m.work_x, m.work_x + m.work_w - m.win_w);
  const minY = m.work_y;
  const maxY = Math.max(m.work_y, m.work_y + m.work_h - m.win_h - 4);
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

function overlap1D(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

interface NeighborLink {
  monitor: MonitorBounds;
  side: "left" | "right" | "top" | "bottom";
  overlapStart: number;
  overlapEnd: number;
}

function getWalkableNeighbors(m: MonitorBounds): NeighborLink[] {
  const seamTol = 140;
  const links: NeighborLink[] = [];
  const mRight = m.work_x + m.work_w;
  const mBottom = m.work_y + m.work_h;

  for (const o of monitors) {
    if (o.index === m.index) continue;
    const oRight = o.work_x + o.work_w;
    const oBottom = o.work_y + o.work_h;

    const yOverlap = overlap1D(m.work_y, mBottom, o.work_y, oBottom);
    const xOverlap = overlap1D(m.work_x, mRight, o.work_x, oRight);

    if (yOverlap >= 240) {
      if (Math.abs(oRight - m.work_x) <= seamTol) {
        links.push({
          monitor: o,
          side: "left",
          overlapStart: Math.max(m.work_y, o.work_y),
          overlapEnd: Math.min(mBottom, oBottom),
        });
      } else if (Math.abs(o.work_x - mRight) <= seamTol) {
        links.push({
          monitor: o,
          side: "right",
          overlapStart: Math.max(m.work_y, o.work_y),
          overlapEnd: Math.min(mBottom, oBottom),
        });
      }
    }

    if (xOverlap >= 240) {
      if (Math.abs(oBottom - m.work_y) <= seamTol) {
        links.push({
          monitor: o,
          side: "top",
          overlapStart: Math.max(m.work_x, o.work_x),
          overlapEnd: Math.min(mRight, oRight),
        });
      } else if (Math.abs(o.work_y - mBottom) <= seamTol) {
        links.push({
          monitor: o,
          side: "bottom",
          overlapStart: Math.max(m.work_x, o.work_x),
          overlapEnd: Math.min(mRight, oRight),
        });
      }
    }
  }
  return links;
}

function clampToDesktopUnion(x: number, y: number): { pos: PetPos; monitor: MonitorBounds } {
  const seamPad = 75;
  for (const m of monitors) {
    const cx = x + m.win_w * 0.5;
    const cy = y + m.win_h * 0.5;
    if (
      cx >= m.work_x - seamPad &&
      cx <= m.work_x + m.work_w + seamPad &&
      cy >= m.work_y - seamPad &&
      cy <= m.work_y + m.work_h + seamPad
    ) {
      const neighbors = getWalkableNeighbors(m);
      const canCrossLeft = neighbors.some(
        (n) => n.side === "left" && cy >= n.overlapStart - 20 && cy <= n.overlapEnd + 20
      );
      const canCrossRight = neighbors.some(
        (n) => n.side === "right" && cy >= n.overlapStart - 20 && cy <= n.overlapEnd + 20
      );
      const canCrossTop = neighbors.some(
        (n) => n.side === "top" && cx >= n.overlapStart - 20 && cx <= n.overlapEnd + 20
      );
      const canCrossBottom = neighbors.some(
        (n) => n.side === "bottom" && cx >= n.overlapStart - 20 && cx <= n.overlapEnd + 20
      );

      const minX = canCrossLeft ? m.work_x - m.win_w * 0.65 : m.work_x;
      const maxX = canCrossRight
        ? m.work_x + m.work_w - m.win_w * 0.35
        : Math.max(m.work_x, m.work_x + m.work_w - m.win_w);
      const minY = canCrossTop ? m.work_y - m.win_h * 0.65 : m.work_y;
      const maxY = canCrossBottom
        ? m.work_y + m.work_h - m.win_h * 0.35
        : Math.max(m.work_y, m.work_y + m.work_h - m.win_h - 4);

      return {
        pos: {
          x: Math.max(minX, Math.min(maxX, x)),
          y: Math.max(minY, Math.min(maxY, y)),
        },
        monitor: m,
      };
    }
  }
  const nearest = findMonitorForPos(x, y);
  return { pos: clampToMonitor(x, y, nearest), monitor: nearest };
}

function monitorFloorY(m: MonitorBounds): number {
  return Math.max(m.work_y, m.work_y + m.work_h - m.win_h - 4);
}

async function moveWindowAcrossDesktop(x: number, y: number, force = false) {
  const { pos, monitor } = clampToDesktopUnion(x, y);
  winPos.x = pos.x;
  winPos.y = pos.y;

  const prevMonitorIdx = currentMonitorIdx;
  currentMonitorIdx = monitor.index;
  renderState.airHeight =
    isDragging || isGliding ? Math.max(0, monitorFloorY(monitor) - pos.y) : 0;

  if (
    !isDragging &&
    !isGliding &&
    prevMonitorIdx !== currentMonitorIdx &&
    performance.now() - lastCrossScreenBubble > 14000 &&
    encoreCardEl.classList.contains("hidden")
  ) {
    lastCrossScreenBubble = performance.now();
    showBubble(
      {
        tag: `📺 跨屏串门 · ${currentMonitorIdx + 1} 号屏`,
        text: `溜达到 ${currentMonitorIdx + 1} 号显示器巡视啦，这块屏视野真不错～`,
        sub: null,
      },
      3600
    );
  }

  const rx = Math.round(pos.x);
  const ry = Math.round(pos.y);
  if (!force && (moveIpcInFlight || (rx === lastSentX && ry === lastSentY))) {
    return;
  }

  moveIpcInFlight = true;
  lastSentX = rx;
  lastSentY = ry;
  try {
    await invoke("set_pet_position", { x: pos.x, y: pos.y });
  } catch {
    // Ignore transient errors
  } finally {
    moveIpcInFlight = false;
  }
}

async function refreshMonitorsOnly() {
  try {
    const list = await invoke<MonitorBounds[]>("get_all_monitors");
    if (list.length > 0) monitors = list;
  } catch {
    // Fallback
  }
}

async function refreshMonitorsAndPos() {
  await refreshMonitorsOnly();
  try {
    winPos = await invoke<PetPos>("get_pet_position");
    const m = findMonitorForPos(winPos.x, winPos.y);
    currentMonitorIdx = m.index;
  } catch {
    // Fallback
  }
}

// =========================================================================
// UI Helpers & State Sync
// =========================================================================
function showBubble(reply: BanterReply, durationMs = 5000, isLyric = false) {
  if (!encoreCardEl.classList.contains("hidden")) {
    encoreCardEl.classList.add("hidden");
  }
  bubbleEl.classList.toggle("lyric-mode", isLyric);
  if (reply.tag) {
    bubbleTagEl.textContent = reply.tag;
    bubbleTagEl.classList.remove("hidden");
  } else {
    bubbleTagEl.classList.add("hidden");
  }
  if (isLyric) {
    lastLyricCopyText = `${reply.text} —— 陈奕迅 ${reply.tag?.replace("🎵 ", "") || ""} (${reply.sub || ""})`;
    bubbleCopyEl.textContent = "📋";
    bubbleCopyEl.classList.remove("hidden");
  } else {
    bubbleCopyEl.classList.add("hidden");
  }
  bubbleTextEl.textContent = reply.text;
  if (reply.sub) {
    bubbleSubEl.textContent = reply.sub;
    bubbleSubEl.classList.remove("hidden");
  } else {
    bubbleSubEl.classList.add("hidden");
  }
  bubbleEl.classList.remove("hidden");

  if (bubbleTimeout) window.clearTimeout(bubbleTimeout);
  bubbleTimeout = window.setTimeout(() => {
    bubbleEl.classList.add("hidden");
  }, durationMs);
}

function setPose(pose: RenderState["pose"], durationMs?: number) {
  renderState.pose = pose;
  if (poseResetTimeout) {
    window.clearTimeout(poseResetTimeout);
    poseResetTimeout = null;
  }
  if (durationMs) {
    poseResetTimeout = window.setTimeout(() => {
      if (!isDragging && !isGliding) {
        renderState.pose = roamActive ? "walk" : "idle";
        renderState.shakeIntensity = 0;
      }
    }, durationMs);
  }
}

function syncVisualState() {
  renderState.artStyle = prefs.art_style;
  renderState.skin = localSkin;
  sound.enabled = prefs.sound_enabled;
}

async function persistPartial(
  patch: Partial<Pick<PetPrefs, "art_style" | "skin" | "sound_enabled" | "walk_mode" | "auto_lyric">>
) {
  if (isClone) {
    if (patch.art_style) prefs.art_style = patch.art_style;
    if (patch.skin) localSkin = patch.skin;
    if (patch.sound_enabled !== undefined) prefs.sound_enabled = patch.sound_enabled;
    if (patch.walk_mode) prefs.walk_mode = patch.walk_mode;
    if (patch.auto_lyric !== undefined) prefs.auto_lyric = patch.auto_lyric;
    syncVisualState();
    return;
  }
  if (patch.skin) localSkin = patch.skin;
  prefs = await invoke<PetPrefs>("update_prefs", {
    artStyle: patch.art_style ?? null,
    skin: patch.skin ?? null,
    soundEnabled: patch.sound_enabled ?? null,
    walkMode: patch.walk_mode ?? null,
    autoLyric: patch.auto_lyric ?? null,
  });
  localSkin = prefs.skin;
  syncVisualState();
}

// =========================================================================
// Actions (Driven cleanly from System Tray Menu + Direct Pet Interactions)
// =========================================================================
async function toggleArtStyle() {
  const next: ArtStyle = prefs.art_style === "pixel" ? "cartoon" : "pixel";
  await persistPartial({ art_style: next });
  sound.playSwitch();
  renderState.bodySquash = 0.6;
  renderer.spawnParticles("spark", 8, 80, 72);
  const reply = await invoke<BanterReply>("get_banter", {
    kind: next === "pixel" ? "style_pixel" : "style_cartoon",
  });
  showBubble(reply, 3600);
}

async function setSkin(skin: Skin) {
  await persistPartial({ skin });
  sound.playSwitch();
  renderState.bodySquash = 0.58;
  renderer.spawnParticles(skin === "wedding" ? "petal" : "spark", 8, 80, 65);
  const reply = await invoke<BanterReply>("get_banter", { kind: `skin_${skin}` });
  showBubble(reply, 4000);
}

async function dropRandomLyric(withSound = false) {
  try {
    const reply = await invoke<BanterReply>("get_random_lyric");
    if (!encoreCardEl.classList.contains("hidden")) return;
    showBubble(reply, 6800, true);
    renderState.bodySquash = 0.25;
    renderer.spawnParticles("note", 4, 80, 50);
    if (withSound) sound.playPoke();
  } catch {
    // Ignore
  }
}

async function toggleAutoLyric() {
  const next = !prefs.auto_lyric;
  await persistPartial({ auto_lyric: next });
  sound.playSwitch();
  if (next) {
    nextIdleBanterTime = performance.now() + 14000;
    void dropRandomLyric(false);
  } else {
    showBubble(
      {
        tag: "💬 自动冒歌词已关闭",
        text: "收到，我先闭麦静音，想看歌词随时在状态栏托盘叫我！",
        sub: null,
      },
      3200
    );
  }
}

async function cycleWalkMode() {
  const idx = WALK_MODES.indexOf(prefs.walk_mode);
  const next = WALK_MODES[(idx + 1) % WALK_MODES.length];
  await persistPartial({ walk_mode: next });
  sound.playSwitch();
  roamActive = false;
  roamWaypoints = [];
  roamCurVx = 0;
  roamCurVy = 0;

  if (next === "floor") {
    const mon = findMonitorForPos(winPos.x, winPos.y);
    isGliding = true;
    glideUsesGravity = true;
    glideVx = 0;
    glideVy = 0;
    bounceCount = 0;
    nextRoamDecisionTime = performance.now() + 2400;
    if (winPos.y >= monitorFloorY(mon) - 6) {
      isGliding = false;
    }
  } else if (next === "free") {
    nextRoamDecisionTime = performance.now() + 1200;
  } else {
    renderState.pose = "idle";
  }

  const desc: Record<WalkMode, BanterReply> = {
    free: {
      tag: "🌍 全屏自由漫游",
      text: "解封啦！桌面上中下、主屏副屏我都能自己溜达，轻放哪就停哪～",
      sub: "用力甩飞触发跳伞滑翔",
    },
    floor: {
      tag: "⬇️ 贴底巡逻模式",
      text: "收到，回到屏幕底边乖乖巡逻（依然支持左右跨屏）！",
      sub: null,
    },
    stay: {
      tag: "🛋️ 原地待命模式",
      text: "好嘞，我就安安静静蹲在这里陪你干活。",
      sub: null,
    },
  };
  showBubble(desc[next], 4000);
}

async function teleportNextMonitor() {
  await refreshMonitorsAndPos();
  if (monitors.length <= 1) {
    showBubble(
      {
        tag: "📺 单屏提示",
        text: "目前只检测到 1 块显示器，接上副屏我就能满场跨屏飞啦！",
        sub: null,
      },
      3600
    );
    return;
  }
  const nextIdx = (currentMonitorIdx + 1) % monitors.length;
  const target = monitors[nextIdx];
  isGliding = false;
  roamActive = false;
  roamWaypoints = [];
  roamCurVx = 0;
  roamCurVy = 0;

  const targetX = target.work_x + target.work_w * 0.5 - target.win_w * 0.5;
  const targetY =
    prefs.walk_mode === "floor"
      ? monitorFloorY(target)
      : target.work_y + target.work_h * 0.55 - target.win_h * 0.5;

  await moveWindowAcrossDesktop(targetX, targetY, true);
  sound.playSwitch();
  renderState.bodySquash = 0.7;
  renderer.spawnParticles("spark", 10, 80, 76);
  showBubble(
    {
      tag: `📺 瞬移至 ${nextIdx + 1} / ${monitors.length} 号屏`,
      text: `咻——瞬移到 ${nextIdx + 1} 号显示器报到！`,
      sub: null,
    },
    3400
  );
}

async function openEncoreBlindBox() {
  if (encoreSpinning) return;
  encoreSpinning = true;
  roamActive = false;
  bubbleEl.classList.add("hidden");
  encoreCardEl.classList.remove("hidden");

  const song = await invoke<EncoreSong>("draw_encore");
  currentEncore = song;

  const spinYears = [1996, 1998, 2000, 2002, 2003, 2005, 2006, 2007, 2009, 2010, 2011, 2013, 2018, 2021, 2023];
  encoreTitleEl.textContent = "安可盲盒抽取中…";
  encoreMetaEl.textContent = "FEAR AND DREAMS 巡演歌单旋转中";
  encoreTwinEl.classList.add("hidden");
  encoreQuoteEl.textContent = "“今晚红馆安可会唱哪一年的歌呢？”";
  encoreTriviaEl.textContent = "";

  let step = 0;
  const totalSteps = 12;
  const timer = window.setInterval(() => {
    encoreYearEl.textContent = String(spinYears[step % spinYears.length]);
    sound.playSlotTick();
    step++;
    if (step >= totalSteps) {
      window.clearInterval(timer);
      encoreYearEl.textContent = String(song.year);
      encoreLangEl.textContent = song.lang;
      encoreTitleEl.textContent = `《${song.title}》`;
      encoreMetaEl.textContent = `专辑《${song.album}》 · 词：${song.lyricist}`;
      if (song.twin) {
        encoreTwinEl.textContent = `✨ ${song.twin}`;
        encoreTwinEl.classList.remove("hidden");
      } else {
        encoreTwinEl.classList.add("hidden");
      }
      encoreQuoteEl.textContent = `“${song.quote}”`;
      encoreTriviaEl.textContent = song.trivia;

      encoreSpinning = false;
      sound.playJackpot();
      setPose("celebrate", 1500);
      renderer.spawnParticles("note", 8, 80, 56);
      renderer.spawnParticles("spark", 9, 80, 66);
    }
  }, 65);
}

async function togglePomodoro() {
  const state = await invoke<PomodoroState>("toggle_pomodoro");
  renderPomodoro(state);
  sound.playSwitch();
  const reply = await invoke<BanterReply>("get_banter", {
    kind: state.active ? "pomodoro_start" : "pomodoro_stop",
  });
  showBubble(reply, 4500);
}

function renderPomodoro(state: PomodoroState) {
  if (state.active) {
    const mins = Math.floor(state.remaining_secs / 60)
      .toString()
      .padStart(2, "0");
    const secs = (state.remaining_secs % 60).toString().padStart(2, "0");
    pomoTimeEl.textContent = `${mins}:${secs}`;
    pomoBadgeEl.classList.remove("hidden");
  } else {
    pomoBadgeEl.classList.add("hidden");
  }
}

async function toggleSound() {
  const next = !prefs.sound_enabled;
  await persistPartial({ sound_enabled: next });
  if (next) sound.playSwitch();
  showBubble(
    {
      tag: next ? "🔊 魔性音效已开启" : "🔇 静音摸鱼模式",
      text: next ? "嘀嘀嘀～互动音效上线！" : "嘘——已全程静音，放心上班摸鱼。",
      sub: null,
    },
    2600
  );
}

async function resetBottomRight() {
  await refreshMonitorsAndPos();
  isGliding = false;
  roamActive = false;
  roamWaypoints = [];
  roamCurVx = 0;
  roamCurVy = 0;
  const primary = monitors.find((m) => m.is_primary) || monitors[0];
  await moveWindowAcrossDesktop(
    primary.work_x + primary.work_w - primary.win_w - 28,
    monitorFloorY(primary),
    true
  );
  sound.playLand();
  renderState.bodySquash = 0.7;
  showBubble({ tag: "📍 吹神归位", text: "瞬移回主屏右下角啦！", sub: null }, 2600);
}

// =========================================================================
// Direct Pet Interactions: Poke, DUO Fukua Roar Combo, Hair Rub, Drag/Throw
// =========================================================================
async function handlePokeClick() {
  const now = performance.now();
  clickTimestamps = clickTimestamps.filter((ts) => now - ts < 2200);
  clickTimestamps.push(now);

  if (clickTimestamps.length >= 5) {
    clickTimestamps = [];
    setPose("fukua", 3600);
    renderState.shakeIntensity = 7.5;
    renderState.bodySquash = 0.8;
    sound.playFukua();
    renderer.spawnParticles("note", 12, 80, 48);
    renderer.spawnParticles("bolt", 7, 80, 48);

    const res = await invoke<InteractionResult>("record_interaction", { kind: "fukua_meltdown" });
    prefs = res.prefs;
    showBubble(res.banter, 4800);
    return;
  }

  sound.playPoke();
  setPose("poke", 850);
  renderState.bodySquash = 0.5;
  renderer.spawnParticles("note", 3, 80, 52);

  const res = await invoke<InteractionResult>("record_interaction", { kind: "poke" });
  prefs = res.prefs;
  showBubble(res.banter, 4400);
}

async function handleHairRub() {
  const now = performance.now();
  if (now - lastRubTrigger < 2400) return;
  lastRubTrigger = now;

  sound.playRub();
  setPose("rub", 1800);
  renderState.hairSquish = 0.34;
  renderer.spawnParticles("heart", 5, 80, 38);

  const res = await invoke<InteractionResult>("record_interaction", { kind: "hair_rub" });
  prefs = res.prefs;
  showBubble(res.banter, 4400);
}

stageEl.addEventListener("pointerdown", async (e) => {
  if (e.button !== 0) return;
  isPointerDown = true;
  isDragging = false;
  dragBanterFired = false;
  isGliding = false;
  roamActive = false;
  roamWaypoints = [];
  roamCurVx = 0;
  roamCurVy = 0;

  await refreshMonitorsAndPos();
  try {
    const cursor = await invoke<PetPos>("get_cursor_pos");
    dragAnchorCursorX = cursor.x;
    dragAnchorCursorY = cursor.y;
    lastCursorX = cursor.x;
    lastCursorY = cursor.y;
    dragOffsetX = cursor.x - winPos.x;
    dragOffsetY = cursor.y - winPos.y;
  } catch {
    dragAnchorCursorX = e.screenX;
    dragAnchorCursorY = e.screenY;
    lastCursorX = e.screenX;
    lastCursorY = e.screenY;
    dragOffsetX = e.screenX - winPos.x;
    dragOffsetY = e.screenY - winPos.y;
  }
  lastDragTime = performance.now();
  dragVelX = 0;
  dragVelY = 0;
  stageEl.setPointerCapture(e.pointerId);
});

stageEl.addEventListener("pointermove", async (e) => {
  const rect = stageEl.getBoundingClientRect();
  const localX = e.clientX - rect.left;
  const localY = e.clientY - rect.top;

  if (!isPointerDown) {
    // Hair rub gesture across his head zone (compact 160x150 stage)
    if (localX > 42 && localX < 118 && localY > 14 && localY < 72 && !isGliding) {
      const dx = localX - rubLastX;
      if (Math.abs(dx) > 4) {
        const dir = dx > 0 ? 1 : -1;
        const now = performance.now();
        if (now - rubWindowStart > 900) {
          rubWindowStart = now;
          rubReversals = 0;
        }
        if (rubDir !== 0 && dir !== rubDir) {
          rubReversals++;
          renderState.hairSquish = 0.28;
        }
        rubDir = dir;
        rubLastX = localX;
        if (rubReversals >= 4) {
          rubReversals = 0;
          void handleHairRub();
        }
      }
    }
    return;
  }

  if (dragPollInFlight) return;
  dragPollInFlight = true;
  try {
    const cursor = await invoke<PetPos>("get_cursor_pos");
    const totalDist = Math.hypot(cursor.x - dragAnchorCursorX, cursor.y - dragAnchorCursorY);

    if (!isDragging && totalDist > 7) {
      isDragging = true;
      stageEl.classList.add("dragging");
      setPose("drag");
      renderState.hairWind = 1.0;
      sound.playDrag();
    }

    if (isDragging) {
      const now = performance.now();
      const dt = Math.max(0.01, (now - lastDragTime) / 1000);
      const stepDx = cursor.x - lastCursorX;
      const stepDy = cursor.y - lastCursorY;
      const instVx = Math.max(-1100, Math.min(1100, stepDx / dt));
      const instVy = Math.max(-1100, Math.min(1100, stepDy / dt));
      dragVelX = dragVelX * 0.45 + instVx * 0.55;
      dragVelY = dragVelY * 0.45 + instVy * 0.55;

      lastCursorX = cursor.x;
      lastCursorY = cursor.y;
      lastDragTime = now;

      if (Math.abs(stepDx) > 2) {
        renderState.facing = stepDx > 0 ? 1 : -1;
      }

      await moveWindowAcrossDesktop(cursor.x - dragOffsetX, cursor.y - dragOffsetY, true);

      const speed = Math.hypot(dragVelX, dragVelY);
      if (!dragBanterFired && (totalDist > 72 || speed > 440)) {
        dragBanterFired = true;
        const res = await invoke<InteractionResult>("record_interaction", { kind: "skydiving_drag" });
        prefs = res.prefs;
        showBubble(res.banter, 3800);
      }
    }
  } finally {
    dragPollInFlight = false;
  }
});

stageEl.addEventListener("pointerup", async (e) => {
  if (!isPointerDown) return;
  isPointerDown = false;
  stageEl.classList.remove("dragging");
  try {
    stageEl.releasePointerCapture(e.pointerId);
  } catch {
    // Ignore
  }

  if (!isDragging) {
    await handlePokeClick();
    return;
  }

  isDragging = false;
  const releaseSpeed = Math.hypot(dragVelX, dragVelY);
  const mon = findMonitorForPos(winPos.x, winPos.y);

  if (prefs.walk_mode === "floor") {
    if (winPos.y < monitorFloorY(mon) - 6 || releaseSpeed > 140) {
      isGliding = true;
      glideUsesGravity = true;
      glideVx = dragVelX * 0.48;
      glideVy = Math.min(240, dragVelY * 0.35);
      bounceCount = 0;
      setPose("fall");
      renderState.hairWind = 1.0;
    } else {
      renderState.hairWind = 0;
      setPose("idle");
    }
  } else if (releaseSpeed > 340) {
    isGliding = true;
    glideUsesGravity = false;
    glideVx = dragVelX * 0.72;
    glideVy = dragVelY * 0.72;
    bounceCount = 0;
    setPose("fall");
    renderState.hairWind = 1.0;
  } else {
    renderState.hairWind = 0;
    renderState.bodySquash = 0.52;
    sound.playLand();
    setPose("land", 650);
    nextRoamDecisionTime = performance.now() + 4200;
  }
});

stageEl.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  void openEncoreBlindBox();
});

bubbleEl.addEventListener("click", () => bubbleEl.classList.add("hidden"));
bubbleCopyEl.addEventListener("click", async (e) => {
  e.stopPropagation();
  if (!lastLyricCopyText) return;
  try {
    await navigator.clipboard.writeText(lastLyricCopyText);
    bubbleCopyEl.textContent = "✅";
    sound.playSwitch();
  } catch {
    bubbleCopyEl.textContent = "❌";
  }
});
pomoBadgeEl.addEventListener("click", () => void togglePomodoro());
encoreCloseBtn.addEventListener("click", () => encoreCardEl.classList.add("hidden"));
encoreRerollBtn.addEventListener("click", () => void openEncoreBlindBox());
encoreCopyBtn.addEventListener("click", async () => {
  if (!currentEncore) return;
  const lines = [
    `🎰 FEAR & DREAMS 今日安可签 (${currentEncore.year})`,
    `🎵 《${currentEncore.title}》 — 陈奕迅`,
    `📀 专辑：《${currentEncore.album}》 | 词：${currentEncore.lyricist}`,
    currentEncore.twin ? `✨ ${currentEncore.twin}` : "",
    `💬 “${currentEncore.quote}”`,
  ].filter(Boolean);
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    encoreCopyBtn.textContent = "✅ 已复制！";
    sound.playSwitch();
    window.setTimeout(() => {
      encoreCopyBtn.textContent = "📋 复制签文";
    }, 1600);
  } catch {
    encoreCopyBtn.textContent = "复制失败";
  }
});

// =========================================================================
// Natural Autonomous Roaming Planner
// =========================================================================
function setActiveWaypoint(pt: PetPos) {
  roamTargetX = pt.x;
  roamTargetY = pt.y;
  roamLastProgressTime = performance.now();
  roamLastProgressX = winPos.x;
  roamLastProgressY = winPos.y;
}

function pickNextRoamDestination(forceStayCurrentMonitor = false) {
  const curMon = findMonitorForPos(winPos.x, winPos.y);
  const padX = Math.max(40, Math.min(120, curMon.work_w * 0.05));
  const padY = Math.max(24, Math.min(90, curMon.work_h * 0.05));

  roamWaypoints = [];

  const neighbors = getWalkableNeighbors(curMon).filter((n) =>
    prefs.walk_mode === "floor" ? n.side === "left" || n.side === "right" : true
  );

  if (!forceStayCurrentMonitor && !isClone && !clonesActive && neighbors.length > 0 && Math.random() < 0.24) {
    const link = neighbors[Math.floor(Math.random() * neighbors.length)];
    const targetMon = link.monitor;
    const tMinX = targetMon.work_x + padX;
    const tMaxX = Math.max(tMinX, targetMon.work_x + targetMon.work_w - targetMon.win_w - padX);
    const tMinY = targetMon.work_y + padY;
    const tMaxY = monitorFloorY(targetMon);

    let seamX = winPos.x;
    let seamY = winPos.y;
    let destX = tMinX + Math.random() * Math.max(10, tMaxX - tMinX);
    let destY =
      prefs.walk_mode === "floor"
        ? tMaxY
        : tMinY + Math.random() * Math.max(10, tMaxY - tMinY);

    if (link.side === "left" || link.side === "right") {
      const safeMinY = Math.max(curMon.work_y + 20, link.overlapStart + 40);
      const safeMaxY = Math.max(safeMinY, Math.min(monitorFloorY(curMon), link.overlapEnd - curMon.win_h * 0.6));
      seamY =
        prefs.walk_mode === "floor"
          ? monitorFloorY(curMon)
          : safeMinY + Math.random() * Math.max(10, safeMaxY - safeMinY);
      seamX =
        link.side === "left"
          ? curMon.work_x - curMon.win_w * 0.55
          : curMon.work_x + curMon.work_w - curMon.win_w * 0.45;
      destX =
        link.side === "left"
          ? Math.max(tMinX, tMaxX - targetMon.work_w * (0.15 + Math.random() * 0.35))
          : Math.min(tMaxX, tMinX + targetMon.work_w * (0.15 + Math.random() * 0.35));
    } else {
      const safeMinX = Math.max(curMon.work_x + 40, link.overlapStart + 40);
      const safeMaxX = Math.max(safeMinX, Math.min(curMon.work_x + curMon.work_w - curMon.win_w - 40, link.overlapEnd - curMon.win_w - 40));
      seamX = safeMinX + Math.random() * Math.max(10, safeMaxX - safeMinX);
      seamY =
        link.side === "top"
          ? curMon.work_y - curMon.win_h * 0.58
          : curMon.work_y + curMon.work_h - curMon.win_h * 0.42;
      destX = Math.max(tMinX, Math.min(tMaxX, seamX + (Math.random() - 0.5) * 420));
      destY =
        link.side === "top"
          ? Math.max(tMinY, tMaxY - targetMon.work_h * (0.18 + Math.random() * 0.45))
          : Math.min(tMaxY, tMinY + targetMon.work_h * (0.18 + Math.random() * 0.45));
    }

    roamWaypoints.push({ x: seamX, y: seamY }, { x: destX, y: destY });
  } else {
    const minTX = curMon.work_x + padX;
    const maxTX = Math.max(minTX, curMon.work_x + curMon.work_w - curMon.win_w - padX);
    const minTY = curMon.work_y + padY;
    const maxTY = monitorFloorY(curMon);

    const spanX = Math.max(260, curMon.work_w * 0.42);
    const spanY = Math.max(200, curMon.work_h * 0.38);

    const normX = (winPos.x - minTX) / Math.max(1, maxTX - minTX);
    const normY = (winPos.y - minTY) / Math.max(1, maxTY - minTY);
    const dirX = normX < 0.22 ? 1 : normX > 0.78 ? -1 : Math.random() > 0.5 ? 1 : -1;
    const dirY = normY < 0.22 ? 1 : normY > 0.78 ? -1 : Math.random() > 0.5 ? 1 : -1;

    let destX = Math.max(minTX, Math.min(maxTX, winPos.x + dirX * (spanX * (0.45 + Math.random() * 0.75))));
    let destY =
      prefs.walk_mode === "floor"
        ? maxTY
        : Math.max(minTY, Math.min(maxTY, winPos.y + dirY * (spanY * (0.35 + Math.random() * 0.75))));

    if (Math.hypot(destX - winPos.x, destY - winPos.y) < 160) {
      destX = minTX + Math.random() * Math.max(10, maxTX - minTX);
      destY = prefs.walk_mode === "floor" ? maxTY : minTY + Math.random() * Math.max(10, maxTY - minTY);
    }

    roamWaypoints.push({ x: destX, y: destY });
  }

  const first = roamWaypoints.shift()!;
  setActiveWaypoint(first);
  roamActive = true;
  renderState.pose = "walk";
}

// =========================================================================
// Main 60fps Animation Loop
// =========================================================================
let lastFrameTime = performance.now();

function tick(now: number) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  renderState.time += dt;

  const flipRate = 1 - Math.pow(0.0005, dt);
  renderState.facingVisual += (renderState.facing - renderState.facingVisual) * flipRate;

  renderState.hairSquish *= Math.pow(0.015, dt);
  renderState.bodySquash *= Math.pow(0.008, dt);
  if (!isDragging && !isGliding) {
    renderState.hairWind = Math.max(0, renderState.hairWind - dt * 2.6);
  }
  if (renderState.pose !== "fukua") {
    renderState.shakeIntensity = Math.max(0, renderState.shakeIntensity - dt * 20);
  }

  if (isGliding) {
    const mon = findMonitorForPos(winPos.x, winPos.y);
    if (glideUsesGravity) {
      glideVy += 1500 * dt;
      const nextX = winPos.x + glideVx * dt;
      let nextY = winPos.y + glideVy * dt;
      const floor = monitorFloorY(mon);

      if (nextY >= floor) {
        nextY = floor;
        if (bounceCount === 0 && Math.abs(glideVy) > 250) {
          bounceCount = 1;
          glideVy = -glideVy * 0.34;
          glideVx *= 0.6;
          renderState.bodySquash = 0.78;
          sound.playLand();
          renderer.spawnParticles("spark", 6, 80, 134);
        } else {
          isGliding = false;
          glideVx = 0;
          glideVy = 0;
          renderState.hairWind = 0;
          renderState.bodySquash = 0.6;
          sound.playLand();
          setPose("land", 950);
          if (dragBanterFired) {
            void invoke<BanterReply>("get_banter", { kind: "landing" }).then((reply) =>
              showBubble(reply, 4000)
            );
          }
        }
      }
      void moveWindowAcrossDesktop(nextX, nextY);
    } else {
      const dragFactor = Math.pow(0.14, dt);
      glideVx *= dragFactor;
      glideVy *= dragFactor;
      const nextX = winPos.x + glideVx * dt;
      const nextY = winPos.y + glideVy * dt;
      const clamped = clampToDesktopUnion(nextX, nextY);
      if (Math.abs(clamped.pos.x - nextX) > 2) glideVx = -glideVx * 0.5;
      if (Math.abs(clamped.pos.y - nextY) > 2) glideVy = -glideVy * 0.5;

      void moveWindowAcrossDesktop(clamped.pos.x, clamped.pos.y);

      if (Math.hypot(glideVx, glideVy) < 35) {
        isGliding = false;
        glideVx = 0;
        glideVy = 0;
        renderState.hairWind = 0;
        renderState.bodySquash = 0.56;
        sound.playLand();
        setPose("land", 900);
        nextRoamDecisionTime = now + 4200;
        if (dragBanterFired) {
          void invoke<BanterReply>("get_banter", { kind: "landing" }).then((reply) =>
            showBubble(reply, 4000)
          );
        }
      }
    }
    renderState.walkIntensity *= Math.pow(0.01, dt);
  } else if (
    !isDragging &&
    prefs.walk_mode !== "stay" &&
    encoreCardEl.classList.contains("hidden") &&
    (renderState.pose === "idle" || renderState.pose === "walk")
  ) {
    if (!roamActive && now >= nextRoamDecisionTime) {
      pickNextRoamDestination();
    }

    if (roamActive) {
      const dx = roamTargetX - winPos.x;
      const dy = roamTargetY - winPos.y;
      const dist = Math.hypot(dx, dy);

      if (Math.hypot(winPos.x - roamLastProgressX, winPos.y - roamLastProgressY) > 20) {
        roamLastProgressTime = now;
        roamLastProgressX = winPos.x;
        roamLastProgressY = winPos.y;
      } else if (now - roamLastProgressTime > 1200) {
        roamWaypoints = [];
        pickNextRoamDestination(true);
      }

      if (dist < 16) {
        if (roamWaypoints.length > 0) {
          setActiveWaypoint(roamWaypoints.shift()!);
        } else {
          roamActive = false;
          renderState.pose = "idle";
          nextRoamDecisionTime = now + 3200 + Math.random() * 4800;
          if (Math.random() < 0.45) {
            renderer.spawnParticles("note", 2, 80, 50);
          }
        }
      } else {
        const curMon = findMonitorForPos(winPos.x, winPos.y);
        const screenScale = Math.max(1.0, Math.min(2.2, curMon.work_w / 1500));
        const maxSpeed = 82 * screenScale;
        const desiredSpeed = Math.min(maxSpeed, Math.max(24, dist * 1.45));
        const targetVx = (dx / dist) * desiredSpeed;
        const targetVy = (dy / dist) * desiredSpeed;

        const accel = 1 - Math.pow(0.015, dt);
        roamCurVx += (targetVx - roamCurVx) * accel;
        roamCurVy += (targetVy - roamCurVy) * accel;

        if (Math.abs(roamCurVx) > 4) {
          renderState.facing = roamCurVx > 0 ? 1 : -1;
        }

        void moveWindowAcrossDesktop(winPos.x + roamCurVx * dt, winPos.y + roamCurVy * dt);
      }
    } else {
      const decel = Math.pow(0.004, dt);
      roamCurVx *= decel;
      roamCurVy *= decel;
    }

    const actualSpeed = Math.hypot(roamCurVx, roamCurVy);
    const curMonForAnim = findMonitorForPos(winPos.x, winPos.y);
    const refSpeed = 68 * Math.max(1.0, Math.min(2.2, curMonForAnim.work_w / 1500));
    const targetIntensity = Math.min(1, actualSpeed / refSpeed);
    renderState.walkIntensity += (targetIntensity - renderState.walkIntensity) * (1 - Math.pow(0.002, dt));
    renderState.walkPhase += dt * (3.2 + (actualSpeed / refSpeed) * 5.2) * renderState.walkIntensity;
  } else {
    roamCurVx = 0;
    roamCurVy = 0;
    renderState.walkIntensity *= Math.pow(0.005, dt);
  }

  // Automatic random Eason lyric drops
  if (
    prefs.auto_lyric &&
    !isDragging &&
    !isGliding &&
    now >= nextIdleBanterTime &&
    bubbleEl.classList.contains("hidden") &&
    encoreCardEl.classList.contains("hidden")
  ) {
    nextIdleBanterTime = isClone
      ? now + 34000 + Math.random() * 24000
      : now + 16000 + Math.random() * 11000;

    if (isClone || Math.random() < 0.78) {
      void dropRandomLyric(false);
    } else {
      void invoke<BanterReply>("get_banter", { kind: "idle" }).then((reply) => {
        if (encoreCardEl.classList.contains("hidden")) {
          showBubble(reply, 5200);
        }
      });
    }
  }

  renderer.render(renderState, dt);
  requestAnimationFrame(tick);
}

// =========================================================================
// Boot & Tray Event Wiring
// =========================================================================
async function boot() {
  try {
    prefs = await invoke<PetPrefs>("get_prefs");
    if (!isClone) {
      localSkin = SKINS.includes(prefs.skin) ? prefs.skin : "space";
    }
    syncVisualState();
    await refreshMonitorsAndPos();
  } catch {
    syncVisualState();
  }

  window.setInterval(() => {
    if (!isDragging && !isGliding) void refreshMonitorsOnly();
  }, 10000);

  await listen<boolean>("clones-changed", (event) => {
    clonesActive = event.payload;
  });

  await listen("single-monitor-hint", () => {
    if (!isClone) {
      showBubble(
        {
          tag: "👯 多屏分身提示",
          text: "当前只检测到 1 块显示器，接上外接屏就能每块屏各派一只吹神啦！",
          sub: null,
        },
        3800
      );
    }
  });

  await listen<string>("tray-action", (event) => {
    switch (event.payload) {
      case "toggle_style":
        void toggleArtStyle();
        break;
      case "skin_space":
        if (!isClone) void setSkin("space");
        break;
      case "skin_fukua":
        if (!isClone) void setSkin("fukua");
        break;
      case "skin_wedding":
        if (!isClone) void setSkin("wedding");
        break;
      case "skin_skydiving":
        if (!isClone) void setSkin("skydiving");
        break;
      case "cycle_walk":
        void cycleWalkMode();
        break;
      case "next_monitor":
        if (!isClone) void teleportNextMonitor();
        break;
      case "draw_encore":
        if (!isClone) void openEncoreBlindBox();
        break;
      case "drop_lyric":
        if (!isClone) void dropRandomLyric(true);
        break;
      case "toggle_auto_lyric":
        void toggleAutoLyric();
        break;
      case "toggle_pomo":
        if (!isClone) void togglePomodoro();
        break;
      case "toggle_sound":
        void toggleSound();
        break;
      case "reset_pos":
        if (!isClone) void resetBottomRight();
        break;
    }
  });

  await listen<PomodoroState>("pomodoro-tick", (event) => {
    renderPomodoro(event.payload);
  });

  await listen("pomodoro-done", async () => {
    if (isClone) return;
    sound.playPomodoroDone();
    setPose("celebrate", 4500);
    renderer.spawnParticles("note", 8, 80, 52);
    renderer.spawnParticles("spark", 10, 80, 62);
    const reply = await invoke<BanterReply>("get_banter", { kind: "pomodoro_done" });
    showBubble(reply, 8000);
  });

  await listen<SystemTelemetry>("telemetry-update", async (event) => {
    if (isClone) return;
    const t = event.payload;
    const now = performance.now();

    if (t.battery_percent !== null && t.battery_percent <= 20 && t.is_charging === false) {
      if (now - lastBattAlert > 180000) {
        lastBattAlert = now;
        setPose("low_battery", 8000);
        const reply = await invoke<BanterReply>("get_banter", { kind: "low_battery" });
        showBubble(reply, 7000);
      }
      return;
    }

    if (t.cpu_usage >= 75) {
      if (now - lastCpuAlert > 120000) {
        lastCpuAlert = now;
        setPose("hot", 7000);
        const reply = await invoke<BanterReply>("get_banter", { kind: "cpu_hot" });
        showBubble(reply, 6000);
      }
      return;
    }

    if (t.time_period === "late_night" && !lateNightHandled) {
      lateNightHandled = true;
      const reply = await invoke<BanterReply>("get_banter", { kind: "late_night" });
      showBubble(reply, 7000);
      return;
    }

    if (t.is_friday_afternoon && !fridayHandled) {
      fridayHandled = true;
      setPose("celebrate", 2600);
      const reply = await invoke<BanterReply>("get_banter", { kind: "friday_offwork" });
      showBubble(reply, 6500);
    }
  });

  // Startup greeting
  try {
    if (isClone) {
      showBubble(
        {
          tag: `👯 ${cloneMonLabel || "副"}号屏分身报到`,
          text: "哈喽！我来这块大屏驻场演出啦～",
          sub: null,
        },
        4200
      );
      setPose("celebrate", 900);
    } else {
      const greeting = await invoke<BanterReply>("get_banter", { kind: "greeting" });
      greeting.sub = "已瘦身去按钮，换造型/画风/多屏分身都在顶部状态栏托盘里哦～";
      showBubble(greeting, 5800);
      setPose("celebrate", 900);
    }
    renderer.spawnParticles("note", 5, 80, 56);
  } catch {
    // Ignore
  }

  requestAnimationFrame(tick);
}

void boot();
