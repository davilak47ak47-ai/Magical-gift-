import React, { useState } from 'react';
import { Music, Upload, Volume2, VolumeX } from 'lucide-react';
import type { MagicalEffectType, SoundSettings, TrackEntry } from '../types/gift';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../utils/soundSynth';
import { MusicRoomView } from './sections/MusicRoomView';

interface Props {
  tracks: TrackEntry[];
  sound: SoundSettings;
  onUpdateSound: (patch: Partial<SoundSettings>) => void;
  onUploadAmbientFile: (file: File) => Promise<void>;
  onSaveTrack: (track: TrackEntry) => void;
  onDeleteTrack: (id: string) => void;
  onBackHome: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onMediaPlaybackStart: () => void;
}

export const AudioStudioView: React.FC<Props> = ({
  tracks,
  sound,
  onUpdateSound,
  onUploadAmbientFile,
  onSaveTrack,
  onDeleteTrack,
  onBackHome,
  triggerEffect,
  onMediaPlaybackStart,
}) => {
  const [ambientError, setAmbientError] = useState('');

  const handleAmbientFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAmbientError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onUploadAmbientFile(file);
    } catch (err) {
      setAmbientError(err instanceof Error ? err.message : 'Unable to save audio file.');
    }
    e.target.value = '';
  };

  return (
    <div>
      <div className="mx-auto max-w-6xl space-y-4 px-4 pt-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-800">
              <Music className="h-5 w-5 text-[var(--t-gold)]" />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                Audio Studio &amp; Ambient Soundtrack
              </h1>
              <p className="mt-0.5 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                Configure background music, upload custom MP3/WAV soundtracks, and preview synthesized sound effects.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateSound({ muted: !sound.muted })}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
            >
              {sound.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{sound.muted ? 'Unmute Audio' : 'Mute Audio'}</span>
            </button>
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Ambient Track</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => void handleAmbientFileChange(e)}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {ambientError && <p className="text-xs font-medium text-red-600">{ambientError}</p>}

        {/* Quick Volume & Sound Effect Preview Strip */}
        <div className="grid gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
              <span>Background Music Volume</span>
              <span className="tabular-nums">{Math.round(sound.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={sound.volume}
              onChange={(e) => onUpdateSound({ volume: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--t-accent)]"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
              Preview Gift Sound Effects
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SOUND_EFFECT_OPTIONS.slice(0, 6).map((fx) => (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() =>
                    soundSynth.playEffectSound(fx.id, sound.sfxVolume ?? 0.75, sound.muted)
                  }
                  className="rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                >
                  {fx.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <MusicRoomView
        tracks={tracks}
        onSaveTrack={onSaveTrack}
        onDeleteTrack={onDeleteTrack}
        onClose={onBackHome}
        triggerEffect={triggerEffect}
        onMediaPlaybackStart={onMediaPlaybackStart}
      />
    </div>
  );
};
