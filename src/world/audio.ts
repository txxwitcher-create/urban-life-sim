import type { CharacterId } from '../characters/types';
import type { SurfaceType, TimeOfDayPreset } from './types';

export interface AudioMixLevels {
  masterVolume: number;
  musicVolume: number;
  environmentVolume: number;
  sfxVolume: number;
  voiceVolume: number;
}

export type CharacterVoiceEventKind =
  | 'greeting'
  | 'conversation'
  | 'laugh'
  | 'sigh'
  | 'surprise'
  | 'frustration'
  | 'warm_reaction'
  | 'whisper'
  | 'breath'
  | 'kiss';

export type FurnitureAudioKind =
  | 'seat'
  | 'stand'
  | 'ceramic'
  | 'cooking'
  | 'cleaning'
  | 'phone'
  | 'garden'
  | 'soft';

interface CharacterVoiceProfile {
  /** Base vocal fundamental frequency (Hz) */
  f0: number;
  /** Primary & secondary vowel formant centers (Hz) */
  formant1: number;
  formant2: number;
  /** Speech synthesis pitch & rate for distinct conversational delivery */
  speechPitch: number;
  speechRate: number;
  /** Breathiness / softness factor (0..1) */
  softness: number;
}

const CHARACTER_VOICE_PROFILES: Record<CharacterId, CharacterVoiceProfile> = {
  protagonist: {
    f0: 122,
    formant1: 520,
    formant2: 1280,
    speechPitch: 0.88,
    speechRate: 0.96,
    softness: 0.35,
  },
  neighbor: {
    // Claire: poised warm alto
    f0: 215,
    formant1: 680,
    formant2: 1750,
    speechPitch: 1.04,
    speechRate: 0.94,
    softness: 0.55,
  },
  resident: {
    // Hannah: bright expressive mezzo
    f0: 248,
    formant1: 760,
    formant2: 1960,
    speechPitch: 1.16,
    speechRate: 1.02,
    softness: 0.42,
  },
  housekeeper: {
    // Nadia: soft calm soprano
    f0: 268,
    formant1: 720,
    formant2: 2050,
    speechPitch: 1.2,
    speechRate: 0.92,
    softness: 0.68,
  },
};

/**
 * Centralized event-based Web Audio & Character Voice engine for Alder Lane:
 * - Five independent gain buses: Master, Music, Ambient/Environment, SFX, and Voice
 * - Character-specific vocal timbre profiles (Daniel, Claire, Hannah, Nadia) with formant vocalizations
 *   and optional natural SpeechSynthesis conversational delivery
 * - Context-sensitive non-graphic romantic audio (soft breathing, whisper, gentle kiss, warm ambient music swell)
 * - Animation-synchronized footsteps, doors, furniture sit/stand contact, cooking, cleaning, phone, and ambience
 * - Built-in cooldown gating and distance attenuation so audio never spams, clips, or plays out of context
 */
export class WorldAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private breezeGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private indoorToneGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;

  private muted = false;
  private mix: AudioMixLevels = {
    masterVolume: 0.85,
    musicVolume: 0.45,
    environmentVolume: 0.65,
    sfxVolume: 0.85,
    voiceVolume: 0.85,
  };

  private noiseBuffer: AudioBuffer | null = null;
  private stepToggle = false;
  private natureEventTimer = 2.6;
  private musicChordTimer = 4.2;
  private musicChordIndex = 0;
  private romanticAmbienceBoost = 0;
  private currentIsIndoor = false;
  private currentPreset: TimeOfDayPreset = 'afternoon';
  private lastVoiceTimestamps = new Map<string, number>();

  public setMixLevels(levels: Partial<AudioMixLevels>): void {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    this.mix = {
      masterVolume:
        levels.masterVolume !== undefined ? clamp01(levels.masterVolume) : this.mix.masterVolume,
      musicVolume:
        levels.musicVolume !== undefined ? clamp01(levels.musicVolume) : this.mix.musicVolume,
      environmentVolume:
        levels.environmentVolume !== undefined
          ? clamp01(levels.environmentVolume)
          : this.mix.environmentVolume,
      sfxVolume: levels.sfxVolume !== undefined ? clamp01(levels.sfxVolume) : this.mix.sfxVolume,
      voiceVolume:
        levels.voiceVolume !== undefined ? clamp01(levels.voiceVolume) : this.mix.voiceVolume,
    };
    this.syncGainNodes();
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx, 2.0);

      // Build Master -> Music / Environment / SFX / Voice bus graph
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientBeds();
      this.syncGainNodes();
    }
    if (!this.muted && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.envGain || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const breezeFilter = this.ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 340;
    breezeFilter.Q.value = 0.7;

    const breezeGain = this.ctx.createGain();
    breezeGain.gain.value = 0.025;

    src.connect(breezeFilter).connect(breezeGain).connect(this.envGain);

    const roomFilter = this.ctx.createBiquadFilter();
    roomFilter.type = 'lowpass';
    roomFilter.frequency.value = 180;

    const roomGain = this.ctx.createGain();
    roomGain.gain.value = 0.0;

    src.connect(roomFilter).connect(roomGain).connect(this.envGain);
    src.start();

    this.ambientSource = src;
    this.breezeFilter = breezeFilter;
    this.breezeGain = breezeGain;
    this.indoorToneGain = roomGain;
  }

  private syncGainNodes(): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.musicGain ||
      !this.envGain ||
      !this.sfxGain ||
      !this.voiceGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const effectiveMaster = this.muted ? 0 : this.mix.masterVolume;
    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.06);
    this.musicGain.gain.setTargetAtTime(this.mix.musicVolume, now, 0.12);
    this.envGain.gain.setTargetAtTime(this.mix.environmentVolume, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.mix.sfxVolume, now, 0.04);
    this.voiceGain.gain.setTargetAtTime(this.mix.voiceVolume, now, 0.04);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech cancel errors
      }
    }
    this.syncGainNodes();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  /**
   * Gently swells warm romantic acoustic ambience during affectionate adult moments.
   */
  public triggerRomanticAmbience(durationScale = 1.0): void {
    this.romanticAmbienceBoost = Math.min(1.0, Math.max(this.romanticAmbienceBoost, 0.85 * durationScale));
    this.playWarmAcousticChord(true);
  }

  /**
   * Smoothly adapts outdoor breeze, birdsong, nighttime crickets, indoor room tone,
   * and understated atmospheric acoustic chords as time & location evolve.
   */
  public updateAmbience(dt: number, isIndoor: boolean, preset: TimeOfDayPreset): void {
    this.currentIsIndoor = isIndoor;
    this.currentPreset = preset;
    if (this.romanticAmbienceBoost > 0) {
      this.romanticAmbienceBoost = Math.max(0, this.romanticAmbienceBoost - dt * 0.08);
    }

    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    if (this.mix.masterVolume <= 0.01) return;

    const now = this.ctx.currentTime;
    if (this.breezeGain && this.breezeFilter && this.indoorToneGain) {
      const windLevel = isIndoor
        ? 0.004
        : preset === 'night'
          ? 0.015
          : preset === 'sunset'
            ? 0.02
            : 0.026;
      const windFreq = isIndoor ? 190 : preset === 'night' ? 280 : 380;
      this.breezeGain.gain.setTargetAtTime(windLevel, now, 0.45);
      this.breezeFilter.frequency.setTargetAtTime(windFreq, now, 0.45);
      this.indoorToneGain.gain.setTargetAtTime(isIndoor ? 0.022 : 0.0, now, 0.45);
    }

    // Subtle non-looping atmospheric acoustic piano/pad moments (respects Music slider)
    if (this.mix.musicVolume > 0.02) {
      this.musicChordTimer -= dt;
      if (this.musicChordTimer <= 0) {
        this.playWarmAcousticChord(this.romanticAmbienceBoost > 0.2);
        this.musicChordTimer = this.romanticAmbienceBoost > 0.2 ? 6.5 : 13.5 + Math.random() * 8.0;
      }
    }

    if (this.mix.environmentVolume <= 0.01) return;

    this.natureEventTimer -= dt;
    if (this.natureEventTimer <= 0) {
      if (!isIndoor) {
        if (preset === 'morning' || preset === 'afternoon') {
          this.playSubtleBirdChirp(preset === 'morning' ? 1.0 : 0.72);
          this.natureEventTimer = (preset === 'morning' ? 4.0 : 6.2) + Math.random() * 5.0;
        } else {
          this.playSubtleCricket(preset === 'night' ? 1.0 : 0.6);
          this.natureEventTimer = 3.2 + Math.random() * 4.0;
        }
      } else {
        this.natureEventTimer = 4.0;
      }
    }
  }

  private playWarmAcousticChord(romantic: boolean): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Warm modern cinema maj7 / add9 voicings (calm, understated, never cheesy or loud)
    const chords = romantic
      ? [
          [220.0, 277.18, 329.63, 415.3], // Amaj7
          [196.0, 246.94, 293.66, 369.99], // Gmaj7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
        ]
      : [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
        ];
    const notes = chords[this.musicChordIndex % chords.length];
    this.musicChordIndex += 1;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = romantic ? 920 : 760;
    filter.connect(this.musicGain);

    const amp = romantic ? 0.022 : 0.014;
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(amp, start + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 4.4);
      osc.connect(gain).connect(filter);
      osc.start(start);
      osc.stop(start + 4.5);
    });
  }

  /**
   * Event-based character voice & vocal reaction system:
   * - Distinct vocal timbre per character (Daniel / Claire / Hannah / Nadia)
   * - Cooldown-protected & distance-attenuated so voices never spam or clip
   */
  public playCharacterVoice(
    characterId: CharacterId,
    event: CharacterVoiceEventKind,
    distanceMeters = 1.5,
  ): void {
    if (this.muted || !this.ctx || !this.voiceGain || this.ctx.state !== 'running') return;
    if (this.mix.masterVolume <= 0.01 || this.mix.voiceVolume <= 0.01) return;
    const safeDist = Number.isFinite(distanceMeters) ? distanceMeters : 1.5;
    if (safeDist > 11) return;

    const cooldownKey = `${characterId}:${event}`;
    const nowMs = Date.now();
    const minCooldownMs = event === 'breath' ? 2400 : event === 'conversation' ? 1400 : 900;
    const prevMs = this.lastVoiceTimestamps.get(cooldownKey) ?? 0;
    if (nowMs - prevMs < minCooldownMs) return;
    this.lastVoiceTimestamps.set(cooldownKey, nowMs);

    const profile = CHARACTER_VOICE_PROFILES[characterId];
    const atten = Math.max(0.18, Math.min(1, 1 - Math.max(0, safeDist - 1.5) / 10));
    const now = this.ctx.currentTime;

    if (event === 'kiss') {
      // Soft, realistic, non-graphic gentle lip-contact & quiet exhale cue
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1650, now);
        bp.frequency.exponentialRampToValueAtTime(920, now + 0.09);
        bp.Q.value = 3.2;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.052 * atten, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.12);
        src.connect(bp).connect(g).connect(this.voiceGain);
        src.start(now, Math.random() * 0.4, 0.14);
      }
      // Subtle soft breath right after
      this.playFormantBreath(profile, atten * 0.72, now + 0.14, 0.42);
      return;
    }

    if (event === 'breath' || event === 'sigh' || event === 'whisper') {
      const dur = event === 'sigh' ? 0.56 : event === 'whisper' ? 0.46 : 0.38;
      this.playFormantBreath(profile, atten * (event === 'sigh' ? 0.95 : 0.75), now, dur);
      if (event === 'sigh' || event === 'whisper') {
        this.playFormantSyllable(
          profile,
          profile.f0 * (event === 'sigh' ? 0.96 : 0.92),
          profile.f0 * 0.82,
          dur * 0.72,
          0.03 * atten,
          now + 0.03,
        );
      }
      return;
    }

    if (event === 'laugh') {
      // Natural warm 3-syllable soft chuckle (never cartoonish)
      for (let i = 0; i < 3; i++) {
        const start = now + i * 0.13;
        const fStart = profile.f0 * (1.14 - i * 0.04);
        this.playFormantSyllable(profile, fStart, fStart * 0.88, 0.095, 0.042 * atten, start);
      }
      return;
    }

    if (event === 'surprise') {
      this.playFormantSyllable(profile, profile.f0 * 1.05, profile.f0 * 1.28, 0.16, 0.044 * atten, now);
      return;
    }

    if (event === 'frustration') {
      this.playFormantSyllable(profile, profile.f0 * 0.94, profile.f0 * 0.78, 0.24, 0.04 * atten, now);
      this.playFormantBreath(profile, atten * 0.65, now + 0.18, 0.28);
      return;
    }

    if (event === 'greeting' || event === 'warm_reaction') {
      // Gentle two-note warm conversational inflection ("Mm-hm" / warm greeting cadence)
      this.playFormantSyllable(profile, profile.f0 * 0.96, profile.f0 * 1.12, 0.14, 0.044 * atten, now);
      this.playFormantSyllable(
        profile,
        profile.f0 * 1.1,
        profile.f0 * 1.02,
        0.18,
        0.038 * atten,
        now + 0.14,
      );
      return;
    }

    // Default conversational vocal inflection synced to dialogue start
    this.playFormantSyllable(profile, profile.f0 * 0.98, profile.f0 * 1.07, 0.15, 0.036 * atten, now);
    this.playFormantSyllable(
      profile,
      profile.f0 * 1.04,
      profile.f0 * 0.95,
      0.16,
      0.032 * atten,
      now + 0.16,
    );
  }

  /**
   * Optional subtle spoken dialogue delivery using browser Web Speech API when available,
   * paired with our Web Audio formant cue so characters have distinct speaking cadences
   * while remaining safe and silent when muted or unsupported.
   */
  public speakDialogueLine(characterId: CharacterId, line: string): void {
    this.playCharacterVoice(characterId, 'conversation', 1.4);
    if (this.muted || this.mix.masterVolume <= 0.02 || this.mix.voiceVolume <= 0.02) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = line.replace(/\([^)]*\)/g, '').trim();
    if (!clean) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(clean.slice(0, 180));
      const profile = CHARACTER_VOICE_PROFILES[characterId];
      utter.pitch = profile.speechPitch;
      utter.rate = profile.speechRate;
      utter.volume = Math.max(0, Math.min(1, this.mix.masterVolume * this.mix.voiceVolume * 0.72));
      const voices = synth.getVoices();
      if (voices.length > 0) {
        const isFemale = characterId !== 'protagonist';
        const enVoices = voices.filter((v) => /^en/i.test(v.lang));
        const pool = enVoices.length > 0 ? enVoices : voices;
        const preferred = pool.find((v) =>
          isFemale
            ? /female|samantha|victoria|karen|aria|jenny|sara|google us english/i.test(v.name)
            : /male|daniel|alex|david|guy|google uk english male/i.test(v.name),
        );
        if (preferred) utter.voice = preferred;
      }
      synth.speak(utter);
    } catch {
      // Graceful fallback to Web Audio formant voice cues only
    }
  }

  private playFormantSyllable(
    profile: CharacterVoiceProfile,
    fStart: number,
    fEnd: number,
    duration: number,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.voiceGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(fStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), startTime + duration);

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = profile.formant1;
    f1.Q.value = 4.2;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = profile.formant2;
    f2.Q.value = 5.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.04, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(gain);
    f2.connect(gain);
    gain.connect(this.voiceGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playFormantBreath(
    profile: CharacterVoiceProfile,
    atten: number,
    startTime: number,
    duration: number,
  ): void {
    if (!this.ctx || !this.voiceGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(profile.formant2 * 0.72, startTime);
    bp.frequency.exponentialRampToValueAtTime(profile.formant1 * 1.15, startTime + duration);
    bp.Q.value = 1.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.032 * atten * (0.65 + profile.softness * 0.45), startTime + duration * 0.32);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(bp).connect(gain).connect(this.voiceGain);
    src.start(startTime, Math.random() * 0.5, duration + 0.04);
  }

  private playSubtleBirdChirp(intensity: number): void {
    if (!this.ctx || !this.envGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const baseFreq = 2400 + Math.random() * 950;
    const notes = Math.random() > 0.45 ? 2 : 3;

    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = baseFreq * (1 + i * 0.07);
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f0 * (i % 2 === 0 ? 1.24 : 0.86), start + 0.085);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.015 * intensity, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

      osc.connect(gain).connect(this.envGain);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  private playSubtleCricket(intensity: number): void {
    if (!this.ctx || !this.envGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const carrier = 4150 + Math.random() * 260;

    for (let p = 0; p < 3; p++) {
      const start = now + p * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(carrier, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.009 * intensity, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.048);
      osc.connect(gain).connect(this.envGain);
      osc.start(start);
      osc.stop(start + 0.052);
    }
  }

  private buildNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    return buffer;
  }

  public playFootstep(surface: SurfaceType, isRunning: boolean): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    this.stepToggle = !this.stepToggle;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const volScale = isRunning ? 0.14 : 0.085;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (surface === 'grass') {
      filter.type = 'bandpass';
      filter.frequency.value = 1100 * pitchJitter;
      filter.Q.value = 1.1;
      gain.gain.setValueAtTime(volScale * 0.72, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else if (surface === 'wood') {
      filter.type = 'lowpass';
      filter.frequency.value = 520 * pitchJitter;
      gain.gain.setValueAtTime(volScale * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((this.stepToggle ? 124 : 112) * pitchJitter, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.065);
      oscGain.gain.setValueAtTime(volScale * 0.62, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
      osc.connect(oscGain).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (surface === 'tile') {
      filter.type = 'highpass';
      filter.frequency.value = 1550 * pitchJitter;
      gain.gain.setValueAtTime(volScale * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 820 * pitchJitter;
      filter.Q.value = 0.8;
      gain.gain.setValueAtTime(volScale * 0.88, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    }

    src.connect(filter).connect(gain).connect(this.sfxGain);
    src.start(now, Math.random() * 0.4, 0.11);
  }

  public playDoorToggle(opening: boolean): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 340 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 170 : 120, now + 0.085);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);

    const wood = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(opening ? 96 : 115, now + 0.04);
    wood.frequency.exponentialRampToValueAtTime(opening ? 132 : 78, now + 0.2);
    wGain.gain.setValueAtTime(0.06, now + 0.04);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    wood.connect(wGain).connect(this.sfxGain);
    wood.start(now + 0.04);
    wood.stop(now + 0.23);
  }

  /**
   * Synchronized interaction Foley: sitting/standing weight shift, ceramic mugs,
   * cooking sizzle, cleaning rustle, phone tap, or garden soil/leaves.
   */
  public playFurnitureAction(kind: FurnitureAudioKind): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (kind === 'ceramic') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    if (kind === 'phone') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.06);
      g.gain.setValueAtTime(0.028, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      if (kind === 'cooking') {
        filter.type = 'highpass';
        filter.frequency.value = 2600;
        g.gain.setValueAtTime(0.042, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      } else if (kind === 'cleaning') {
        filter.type = 'bandpass';
        filter.frequency.value = 1850;
        filter.Q.value = 1.2;
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      } else if (kind === 'garden') {
        filter.type = 'bandpass';
        filter.frequency.value = 1450;
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      } else {
        // 'seat' / 'stand' / 'soft' fabric + cushion settle
        filter.type = 'lowpass';
        filter.frequency.value = kind === 'stand' ? 420 : 320;
        g.gain.setValueAtTime(kind === 'seat' ? 0.095 : 0.072, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      }
      src.connect(filter).connect(g).connect(this.sfxGain);
      src.start(now, Math.random() * 0.5, 0.44);
    }
  }

  public playUiCue(kind: 'tap' | 'confirm' | 'milestone'): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (kind === 'milestone') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const start = now + idx * 0.09;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.0005, start);
        g.gain.linearRampToValueAtTime(0.045, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0005, start + 0.38);
        osc.connect(g).connect(this.sfxGain);
        osc.start(start);
        osc.stop(start + 0.4);
      });
      return;
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f = kind === 'confirm' ? 540 : 420;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.82, now + 0.045);
    g.gain.setValueAtTime(kind === 'confirm' ? 0.036 : 0.024, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public getDebugState(): { isIndoor: boolean; preset: TimeOfDayPreset; mix: AudioMixLevels } {
    return {
      isIndoor: this.currentIsIndoor,
      preset: this.currentPreset,
      mix: { ...this.mix },
    };
  }

  public dispose(): void {
    try {
      this.ambientSource?.stop();
    } catch {
      // ignore if not started
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.ambientSource = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
