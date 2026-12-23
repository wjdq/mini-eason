// Pure Web Audio API procedural sound synthesizer — zero external files, macOS & Windows ready.

class SoundSynth {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = "sine",
    gainPeak = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPoke() {
    this.tone(440, 680, 0.11, "triangle", 0.14);
    this.tone(680, 560, 0.08, "sine", 0.09, 0.07);
  }

  public playRub() {
    this.tone(360, 520, 0.12, "sine", 0.1);
    this.tone(520, 740, 0.14, "sine", 0.09, 0.09);
  }

  public playDrag() {
    this.tone(320, 920, 0.22, "sine", 0.11);
  }

  public playLand() {
    this.tone(240, 110, 0.14, "triangle", 0.16);
    this.tone(160, 290, 0.12, "sine", 0.1, 0.09);
  }

  public playFukua() {
    // Dramatic rock chord + soaring vibrato note!
    this.tone(220, 220, 0.35, "sawtooth", 0.08, 0);
    this.tone(330, 330, 0.35, "sawtooth", 0.07, 0.02);
    this.tone(440, 880, 0.42, "square", 0.08, 0.05);
    this.tone(880, 940, 0.25, "triangle", 0.1, 0.24);
  }

  public playSlotTick() {
    this.tone(760, 420, 0.04, "square", 0.06);
  }

  public playJackpot() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.02, 0.18, "triangle", 0.12, idx * 0.075);
    });
  }

  public playSwitch() {
    this.tone(520, 780, 0.08, "triangle", 0.1);
  }

  public playPomodoroDone() {
    const chime = [587.33, 739.99, 880, 1174.66];
    chime.forEach((f, idx) => {
      this.tone(f, f, 0.26, "sine", 0.14, idx * 0.11);
    });
  }
}

export const sound = new SoundSynth();
