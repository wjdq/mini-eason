import type { ArtStyle, PetPose, Skin } from "./types";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: "heart" | "note" | "snow" | "sweat" | "spark" | "bolt" | "dust" | "petal";
  text?: string;
  size: number;
}

export interface RenderState {
  artStyle: ArtStyle;
  skin: Skin;
  pose: PetPose;
  facing: 1 | -1;
  facingVisual: number;
  walkIntensity: number;
  walkPhase: number;
  time: number;
  hairSquish: number;
  hairWind: number;
  bodySquash: number;
  shakeIntensity: number;
  airHeight: number;
}

type SpriteKey = `${ArtStyle}_${Skin}`;

const SPRITE_KEYS: SpriteKey[] = [
  "cartoon_space",
  "cartoon_fukua",
  "cartoon_wedding",
  "cartoon_skydiving",
  "pixel_space",
  "pixel_fukua",
  "pixel_wedding",
  "pixel_skydiving",
];

const CANVAS_W = 160;
const CANVAS_H = 150;
const CENTER_X = 80;
const GROUND_Y = 138;
const DRAW_SIZE = 132;

export class PetRenderer {
  private ctx: CanvasRenderingContext2D;
  private sprites = new Map<SpriteKey, HTMLImageElement>();
  private particles: Particle[] = [];
  private ambientTimer = 0;
  private lastStepIndex = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CANVAS_W * dpr;
    this.canvas.height = CANVAS_H * dpr;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.ctx.scale(dpr, dpr);

    this.preloadSprites();
  }

  private preloadSprites() {
    for (const key of SPRITE_KEYS) {
      const img = new Image();
      img.src = `/sprites/${key}.png`;
      this.sprites.set(key, img);
    }
  }

  public spawnParticles(
    kind: Particle["kind"],
    count: number,
    originX = CENTER_X,
    originY = 62
  ) {
    const notes = ["♪", "♫", "♬", "🎤"];
    for (let i = 0; i < count; i++) {
      if (kind === "dust") {
        this.particles.push({
          x: originX + (Math.random() - 0.5) * 10,
          y: originY + (Math.random() - 0.5) * 3,
          vx: (Math.random() - 0.5) * 14,
          vy: -6 - Math.random() * 10,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.2,
          kind: "dust",
          size: 2 + Math.random() * 1.8,
        });
        continue;
      }

      if (kind === "petal") {
        this.particles.push({
          x: originX + (Math.random() - 0.5) * 110,
          y: 8,
          vx: (Math.random() - 0.5) * 16,
          vy: 14 + Math.random() * 14,
          life: 0,
          maxLife: 2.3 + Math.random() * 1.2,
          kind: "petal",
          size: 3 + Math.random() * 2,
        });
        continue;
      }

      const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const speed = kind === "snow" ? 8 + Math.random() * 12 : 30 + Math.random() * 48;
      this.particles.push({
        x: originX + (Math.random() - 0.5) * 36,
        y: originY + (Math.random() - 0.5) * 16,
        vx: kind === "snow" ? (Math.random() - 0.5) * 14 : Math.cos(angle) * speed,
        vy: kind === "snow" ? 16 + Math.random() * 16 : Math.sin(angle) * speed - 16,
        life: 0,
        maxLife: kind === "snow" ? 2.2 + Math.random() * 1.2 : 0.8 + Math.random() * 0.45,
        kind,
        text: kind === "note" ? notes[i % notes.length] : undefined,
        size: kind === "snow" ? 2 + Math.random() * 1.8 : 10 + Math.random() * 4,
      });
    }
  }

  private resolveVisualSkin(state: RenderState): Skin {
    if (state.pose === "drag" || state.pose === "fall" || state.hairWind > 0.35) {
      return "skydiving";
    }
    if (state.pose === "fukua") {
      return "fukua";
    }
    return state.skin;
  }

  public render(state: RenderState, dt: number) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    const visualSkin = this.resolveVisualSkin(state);
    const t = state.time;

    // Subtle skin-specific ambient magic!
    this.ambientTimer += dt;
    if (visualSkin === "space" && this.ambientTimer > 0.42) {
      this.ambientTimer = 0;
      this.spawnParticles("spark", 1, CENTER_X + (Math.random() - 0.5) * 100, 18 + Math.random() * 75);
    } else if (visualSkin === "wedding" && this.ambientTimer > 0.38) {
      this.ambientTimer = 0;
      this.spawnParticles("petal", 1, CENTER_X, 8);
    }

    if (state.pose === "hot" && Math.random() < dt * 5) {
      this.spawnParticles("sweat", 1, CENTER_X + (Math.random() > 0.5 ? 24 : -24), 48);
    }

    if (state.pose === "fukua" && Math.random() < dt * 12) {
      this.spawnParticles(Math.random() > 0.35 ? "note" : "bolt", 1, CENTER_X, 50);
    }

    // Subtle footstep dust puff right when a stride foot plants
    if (state.walkIntensity > 0.35) {
      const stepIdx = Math.floor(state.walkPhase / Math.PI);
      if (stepIdx !== this.lastStepIndex) {
        this.lastStepIndex = stepIdx;
        const heelX = CENTER_X - state.facing * 12;
        this.spawnParticles("dust", 2, heelX, GROUND_Y - 2);
      }
    }

    // Soft ground shadow
    const strideLift =
      state.walkIntensity > 0.02 ? Math.abs(Math.sin(state.walkPhase)) * 3.8 * state.walkIntensity : 0;
    const shadowScale = Math.max(0.28, 1 - (state.airHeight + strideLift * 3) / 220);
    ctx.save();
    ctx.fillStyle = `rgba(10, 8, 20, ${0.28 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(CENTER_X, GROUND_Y + 2, 32 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Concert spotlight aura for DUO Fukua roar
    if (visualSkin === "fukua") {
      const pulse = 0.5 + 0.5 * Math.sin(t * (state.pose === "fukua" ? 24 : 4));
      const grad = ctx.createRadialGradient(CENTER_X, 78, 10, CENTER_X, 78, 62 + pulse * 10);
      grad.addColorStop(
        0,
        state.pose === "fukua" ? "rgba(255, 52, 136, 0.44)" : "rgba(162, 68, 255, 0.22)"
      );
      grad.addColorStop(0.62, "rgba(110, 32, 204, 0.1)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(CENTER_X, 78, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.pose === "rub") {
      const grad = ctx.createRadialGradient(CENTER_X, 56, 8, CENTER_X, 56, 52);
      grad.addColorStop(0, "rgba(255, 146, 176, 0.34)");
      grad.addColorStop(1, "rgba(255, 146, 176, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(CENTER_X, 56, 52, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wind rush speed lines during skydiving / throwing
    if (visualSkin === "skydiving") {
      ctx.save();
      ctx.strokeStyle = "rgba(220, 242, 255, 0.72)";
      ctx.lineWidth = state.artStyle === "pixel" ? 2.5 : 1.8;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const wy = 16 + ((t * 150 + i * 32) % 112);
        const wx = i % 2 === 0 ? 18 + i * 6 : 142 - i * 6;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx, wy + 16);
        ctx.stroke();
      }
      ctx.restore();
    }

    const spriteKey: SpriteKey = `${state.artStyle}_${visualSkin}`;
    const sprite = this.sprites.get(spriteKey);

    const shakeX = state.shakeIntensity > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    const shakeY = state.shakeIntensity > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;

    // Natural breathing + gentle 2-beat walking gait
    const w = state.walkIntensity;
    const breath = Math.sin(t * 2.8);
    // Space suit gets a subtle zero-gravity float feel when idle!
    const floatAmp = visualSkin === "space" ? 3.4 : 1.7;
    let bobY = breath * floatAmp * (1 - w * 0.7);
    let tilt = Math.sin(t * 1.9) * 0.015 * (1 - w);
    let skewX = 0;
    let scaleX = 1 - breath * 0.01 * (1 - w);
    let scaleY = 1 + breath * 0.014 * (1 - w);

    if (w > 0.01) {
      const stepWave = Math.sin(state.walkPhase);
      const stepArc = Math.abs(stepWave);
      const footPlant = Math.max(0, 1 - stepArc * 3.2);
      bobY -= stepArc * 3.8 * w;
      tilt += (0.04 + stepWave * 0.034) * w;
      skewX = (-0.044 - Math.cos(state.walkPhase) * 0.024) * w;
      scaleX *= 1 + footPlant * 0.03 * w;
      scaleY *= 1 - footPlant * 0.026 * w + stepArc * 0.018 * w;
    }

    if (state.pose === "celebrate") {
      bobY = -Math.abs(Math.sin(t * 13)) * 12;
      tilt = Math.sin(t * 13) * 0.075;
    } else if (state.pose === "fukua") {
      bobY = Math.sin(t * 34) * 2.6;
      tilt = Math.sin(t * 26) * 0.06;
      scaleX = 1.04 + Math.sin(t * 28) * 0.03;
      scaleY = 1.04 - Math.sin(t * 28) * 0.024;
    } else if (state.pose === "drag" || state.pose === "fall") {
      bobY = -4 + Math.sin(t * 17) * 2.8;
      tilt = Math.sin(t * 15) * 0.12;
    } else if (state.pose === "rub") {
      tilt = Math.sin(t * 14) * 0.06;
    } else if (state.pose === "low_battery") {
      bobY = 9;
      tilt = 0.25;
    }

    scaleX *= 1 + state.bodySquash * 0.2 + state.hairSquish * 0.18;
    scaleY *= 1 - state.bodySquash * 0.18 - state.hairSquish * 0.2;

    const flipX =
      Math.abs(state.facingVisual) < 0.08
        ? state.facingVisual >= 0
          ? 0.08
          : -0.08
        : state.facingVisual;

    ctx.save();
    ctx.translate(CENTER_X + shakeX, GROUND_Y + bobY + shakeY);
    ctx.rotate(tilt * state.facing);
    ctx.scale(scaleX * flipX, scaleY);
    if (Math.abs(skewX) > 0.001) {
      ctx.transform(1, 0, skewX, 1, 0, 0);
    }

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = state.artStyle !== "pixel";
      ctx.drawImage(sprite, -DRAW_SIZE / 2, -DRAW_SIZE + 3, DRAW_SIZE, DRAW_SIZE);
    }

    // Dynamic comic props for high CPU / low battery
    if (state.pose === "hot") {
      ctx.save();
      ctx.translate(40, -52);
      ctx.rotate(-0.4 + Math.sin(t * 28) * 0.55);
      ctx.fillStyle = "#fff1c7";
      ctx.strokeStyle = "#d9753b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 18, -1.25, 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (state.pose === "low_battery") {
      ctx.save();
      ctx.translate(-38, -54);
      ctx.rotate(-0.2 + Math.sin(t * 5) * 0.15);
      ctx.strokeStyle = "#e6e6e6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(0, -10);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-17, -10, 17, 11);
      ctx.restore();
    }

    ctx.restore();

    this.updateAndDrawParticles(ctx, state.artStyle, dt);
  }

  private updateAndDrawParticles(ctx: CanvasRenderingContext2D, style: ArtStyle, dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === "sweat") {
        pt.vy += 170 * dt;
      }
      const alpha = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);

      if (pt.kind === "dust") {
        ctx.fillStyle = "rgba(235, 228, 218, 0.65)";
        const r = pt.size * (0.7 + (pt.life / pt.maxLife) * 0.8);
        if (style === "pixel") {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.round(r * 1.4), Math.round(r * 1.4));
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pt.kind === "petal") {
        ctx.fillStyle = "#fff8fb";
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.life * 2.5);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === "heart") {
        ctx.fillStyle = "#ff6b8b";
        if (style === "pixel") {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 5, 5);
          ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 2), 4, 4);
          ctx.fillRect(Math.round(pt.x + 3), Math.round(pt.y - 2), 4, 4);
        } else {
          ctx.font = `bold ${Math.round(pt.size)}px sans-serif`;
          ctx.fillText("♥", pt.x, pt.y);
        }
      } else if (pt.kind === "note") {
        ctx.fillStyle = "#ffd66b";
        ctx.font = `bold ${Math.round(pt.size + 2)}px sans-serif`;
        ctx.fillText(pt.text || "♪", pt.x, pt.y);
      } else if (pt.kind === "bolt") {
        ctx.fillStyle = "#ff5cc4";
        ctx.font = `bold ${Math.round(pt.size + 2)}px sans-serif`;
        ctx.fillText("⚡", pt.x, pt.y);
      } else if (pt.kind === "snow") {
        ctx.fillStyle = "#eef7ff";
        if (style === "pixel") {
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pt.kind === "sweat") {
        ctx.fillStyle = "#76d4ff";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === "spark") {
        ctx.fillStyle = "#ffe58a";
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3.5, 3.5);
      }
      ctx.restore();
    }
  }
}
