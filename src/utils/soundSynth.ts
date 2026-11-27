import type { SoundEffectId } from '../types/gift';

export const SOUND_EFFECT_OPTIONS: Array<{
  id: SoundEffectId;
  label: string;
  hint: string;
}> = [
  { id: 'chime', label: 'Music Box Chime', hint: 'Gentle golden chord' },
  { id: 'sparkle', label: 'Magic Sparkle', hint: 'Shimmering fairy arpeggio' },
  { id: 'confetti-pop', label: 'Confetti Pop', hint: 'Bright celebratory burst' },
  { id: 'fireworks', label: 'Firework Bloom', hint: 'Crisp launch + starry sparkle' },
  { id: 'romantic-harp', label: 'Romantic Harp', hint: 'Warm sweeping strings' },
  { id: 'playful-boing', label: 'Funny Pop & Boing', hint: 'Cheerful comedic bounce' },
  { id: 'cartoon-laugh', label: 'Cartoon Chuckle', hint: 'Bouncy laughing rhythm' },
  { id: 'drum-roll', label: 'Comedy Drum Roll', hint: 'Suspense roll + bright crash' },
  { id: 'cartoon-whistle', label: 'Slide Whistle', hint: 'Playful cartoon up-down whistle' },
  { id: 'comical-surprise', label: 'Comical Ta-Da!', hint: 'Boink + cheeky celebration chord' },
  { id: 'warm-applause', label: 'Warm Fanfare', hint: 'Uplifting brass-like chord' },
  { id: 'page-unfold', label: 'Paper Unseal', hint: 'Soft parchment rustle' },
  { id: 'horror-creak', label: 'Mysterious Chest Creak', hint: 'Theatrical spooky creak & chord' },
  { id: 'spooky-whoosh', label: 'Moonlit Whoosh', hint: 'Airy mystery reveal sweep' },
  { id: 'drone-buzz', label: 'Quad-Rotor Liftoff', hint: 'Crisp hovering drone propeller hum' },
  { id: 'car-rev', label: 'Supercar Rev', hint: 'Playful turbo engine rev chime' },
  { id: 'fairy-dust', label: 'Enchanted Fairy Dust', hint: 'Celestial shimmering harp cascade' },
  { id: 'custom', label: 'Custom Uploaded / Recorded Audio', hint: 'Use your own funny sound or voice note' },
  { id: 'none', label: 'Silent (No Sound)', hint: 'Visual animation only' },
];

class SoundSynth {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private stepIndex = 0;
  private activeSfxAudio: HTMLAudioElement | null = null;
  private activeGainNode: GainNode | null = null;
  private lastSfxTimestamp = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  stopAllSfx(): void {
    if (this.activeSfxAudio) {
      try {
        this.activeSfxAudio.pause();
        this.activeSfxAudio.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      this.activeSfxAudio = null;
    }
    if (this.activeGainNode && this.ctx) {
      try {
        this.activeGainNode.gain.cancelScheduledValues(this.ctx.currentTime);
        this.activeGainNode.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      } catch {
        // Ignore cleanup errors
      }
      this.activeGainNode = null;
    }
  }

  private playToneSequence(
    notes: number[],
    options: {
      volume: number;
      type: OscillatorType;
      stepSec: number;
      durationSec: number;
      slideMultiplier?: number;
      maxGain?: number;
    },
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopAllSfx();

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(1, ctx.currentTime);
    masterGain.connect(ctx.destination);
    this.activeGainNode = masterGain;

    const now = ctx.currentTime;
    const peak = Math.min(options.maxGain ?? 0.14, options.volume * (options.maxGain ?? 0.16));

    notes.forEach((freq, i) => {
      const start = now + i * options.stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = options.type;
      osc.frequency.setValueAtTime(freq, start);
      if (options.slideMultiplier && options.slideMultiplier !== 1) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(80, freq * options.slideMultiplier),
          start + options.durationSec * 0.7,
        );
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.002, peak), start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + options.durationSec);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(start);
      osc.stop(start + options.durationSec + 0.04);
    });
  }

  playChime(volume = 0.4, muted = false): void {
    if (muted || volume <= 0) return;
    this.playToneSequence([523.25, 659.25, 783.99, 1046.5], {
      volume,
      type: 'sine',
      stepSec: 0.055,
      durationSec: 0.65,
      maxGain: 0.12,
    });
  }

  playGiftReveal(volume = 0.5, muted = false): void {
    if (muted || volume <= 0) return;
    this.playToneSequence([392.0, 493.88, 587.33, 783.99, 987.77, 1174.66], {
      volume,
      type: 'triangle',
      stepSec: 0.075,
      durationSec: 0.9,
      maxGain: 0.14,
    });
  }

  playEffectSound(
    effectId: SoundEffectId | undefined,
    volume = 0.65,
    muted = false,
    customAudioUrl?: string,
  ): void {
    if (muted || volume <= 0 || !effectId || effectId === 'none') return;

    // Debounce rapid double-triggers within 90ms so audio stays crisp & non-overlapping
    const nowMs = Date.now();
    if (nowMs - this.lastSfxTimestamp < 90) return;
    this.lastSfxTimestamp = nowMs;

    if (effectId === 'custom' && customAudioUrl && typeof Audio !== 'undefined') {
      this.stopAllSfx();
      const audio = new Audio(customAudioUrl);
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.setAttribute('playsinline', '');
      this.activeSfxAudio = audio;
      audio.onended = () => {
        if (this.activeSfxAudio === audio) {
          this.activeSfxAudio = null;
        }
      };
      void audio.play().catch(() => {
        // Fallback to gentle chime if custom URL failed to decode
        this.playChime(volume, muted);
      });
      return;
    }

    switch (effectId) {
      case 'chime':
        this.playChime(volume, muted);
        break;
      case 'sparkle':
        this.playToneSequence([880, 1046.5, 1318.5, 1567.98, 2093], {
          volume,
          type: 'sine',
          stepSec: 0.045,
          durationSec: 0.45,
          maxGain: 0.11,
        });
        break;
      case 'confetti-pop':
        this.playToneSequence([240, 580, 740, 987.77], {
          volume,
          type: 'triangle',
          stepSec: 0.035,
          durationSec: 0.28,
          slideMultiplier: 1.35,
          maxGain: 0.15,
        });
        break;
      case 'fireworks':
        this.playToneSequence([220, 440, 880, 1174.66, 1567.98], {
          volume,
          type: 'sawtooth',
          stepSec: 0.06,
          durationSec: 0.42,
          slideMultiplier: 1.25,
          maxGain: 0.08,
        });
        break;
      case 'romantic-harp':
        this.playToneSequence([329.63, 392.0, 493.88, 659.25, 783.99, 987.77], {
          volume,
          type: 'sine',
          stepSec: 0.075,
          durationSec: 0.95,
          maxGain: 0.13,
        });
        break;
      case 'playful-boing':
        this.playToneSequence([260, 390, 310, 520], {
          volume,
          type: 'sine',
          stepSec: 0.065,
          durationSec: 0.26,
          slideMultiplier: 1.45,
          maxGain: 0.15,
        });
        break;
      case 'cartoon-laugh':
        this.playToneSequence([460, 540, 440, 520, 410, 490, 390], {
          volume,
          type: 'triangle',
          stepSec: 0.09,
          durationSec: 0.14,
          slideMultiplier: 0.85,
          maxGain: 0.14,
        });
        break;
      case 'drum-roll':
        this.playToneSequence(
          [160, 170, 165, 175, 170, 180, 175, 185, 587.33, 783.99],
          {
            volume,
            type: 'triangle',
            stepSec: 0.055,
            durationSec: 0.18,
            slideMultiplier: 1.08,
            maxGain: 0.15,
          },
        );
        break;
      case 'cartoon-whistle':
        this.playToneSequence([520, 980], {
          volume,
          type: 'sine',
          stepSec: 0.18,
          durationSec: 0.28,
          slideMultiplier: 1.55,
          maxGain: 0.12,
        });
        break;
      case 'comical-surprise':
        this.playToneSequence([240, 620, 523.25, 659.25, 783.99, 1046.5], {
          volume,
          type: 'triangle',
          stepSec: 0.07,
          durationSec: 0.34,
          slideMultiplier: 1.15,
          maxGain: 0.14,
        });
        break;
      case 'warm-applause':
        this.playToneSequence([392.0, 493.88, 587.33, 783.99], {
          volume,
          type: 'triangle',
          stepSec: 0.06,
          durationSec: 0.72,
          maxGain: 0.14,
        });
        break;
      case 'page-unfold':
        this.playToneSequence([349.23, 440, 523.25], {
          volume,
          type: 'sine',
          stepSec: 0.05,
          durationSec: 0.32,
          slideMultiplier: 0.96,
          maxGain: 0.09,
        });
        break;
      case 'horror-creak':
        this.playToneSequence([146.83, 138.59, 130.81, 196.0, 293.66], {
          volume,
          type: 'sawtooth',
          stepSec: 0.11,
          durationSec: 0.42,
          slideMultiplier: 0.88,
          maxGain: 0.08,
        });
        break;
      case 'spooky-whoosh':
        this.playToneSequence([220, 293.66, 261.63, 196.0], {
          volume,
          type: 'sine',
          stepSec: 0.09,
          durationSec: 0.48,
          slideMultiplier: 0.78,
          maxGain: 0.11,
        });
        break;
      case 'drone-buzz':
        this.playToneSequence([190, 240, 310, 380, 440], {
          volume,
          type: 'triangle',
          stepSec: 0.06,
          durationSec: 0.3,
          slideMultiplier: 1.25,
          maxGain: 0.11,
        });
        break;
      case 'car-rev':
        this.playToneSequence([110, 155, 220, 310, 240, 360], {
          volume,
          type: 'sawtooth',
          stepSec: 0.065,
          durationSec: 0.25,
          slideMultiplier: 1.38,
          maxGain: 0.09,
        });
        break;
      case 'fairy-dust':
        this.playToneSequence([783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32], {
          volume,
          type: 'sine',
          stepSec: 0.05,
          durationSec: 0.55,
          maxGain: 0.11,
        });
        break;
      default:
        this.playChime(volume, muted);
    }
  }

  startAmbientMusicBox(getVolume: () => number, isMuted: () => boolean): void {
    this.stopAmbientMusicBox();
    const melody = [
      523.25, 659.25, 783.99, 659.25,
      587.33, 698.46, 880.0, 698.46,
      493.88, 587.33, 783.99, 587.33,
      523.25, 659.25, 1046.5, 783.99,
    ];

    const playNext = () => {
      if (!isMuted()) {
        const vol = getVolume();
        const ctx = this.ensureContext();
        if (ctx && vol > 0) {
          const now = ctx.currentTime;
          const freq = melody[this.stepIndex % melody.length];
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(Math.min(0.08, vol * 0.09), now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.9);
        }
      }
      this.stepIndex += 1;
    };

    playNext();
    this.loopTimer = window.setInterval(playNext, 620);
  }

  stopAmbientMusicBox(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }
}

export const soundSynth = new SoundSynth();
