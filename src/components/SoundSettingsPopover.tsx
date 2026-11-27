import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Music, Pause, Play, Upload, Volume2, VolumeX, X, Zap } from 'lucide-react';
import type { SoundSettings, TrackEntry } from '../types/gift';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  sound: SoundSettings;
  onUpdateSound: (patch: Partial<SoundSettings>) => void;
  tracks?: TrackEntry[];
  onUploadAmbientFile?: (file: File) => Promise<void> | void;
  readOnly?: boolean;
  lightweightMode?: boolean;
  onToggleLightweightMode?: (enabled: boolean) => void;
}

export const SoundSettingsPopover: React.FC<Props> = ({
  isOpen,
  onClose,
  sound,
  onUpdateSound,
  tracks = [],
  onUploadAmbientFile,
  readOnly = false,
  lightweightMode = false,
  onToggleLightweightMode,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const audioTracks = tracks.filter((t) => t.sourceType !== 'youtube');
  const activeTitle =
    sound.backgroundTrackTitle ||
    (sound.backgroundTrackId
      ? tracks.find((t) => t.id === sound.backgroundTrackId)?.title
      : '') ||
    (sound.customAmbientUrl ? 'Custom background audio' : 'Soft gentle music-box melody');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadAmbientFile) return;
    setUploadStatus(null);
    try {
      await onUploadAmbientFile(file);
      setUploadStatus(`Uploaded "${file.name}" for background music.`);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'Unable to save MP3 file.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="sound-settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-start justify-end bg-black/35 p-4 pt-16 backdrop-blur-[1px]"
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label="Sound and music settings"
            className="vellum-card max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--t-border)] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back from sound settings"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <Music className="h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
                <h2 className="truncate font-serif text-lg sm:text-xl font-semibold text-[var(--t-accent)]">
                  Sound &amp; Ambience
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sound settings"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Background Music Play/Pause */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--t-text)]">Background Music</p>
                  <p className="truncate text-xs text-[var(--t-text-muted)]" title={activeTitle}>
                    {activeTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSound({ backgroundPlaying: !sound.backgroundPlaying })}
                  aria-label={sound.backgroundPlaying ? 'Pause background music' : 'Play background music'}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3.5 text-xs font-medium text-[var(--t-accent-contrast)] transition hover:opacity-90"
                >
                  {sound.backgroundPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Play</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mute & Volume */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="ambient-volume" className="text-xs font-medium text-[var(--t-accent)]">
                    Volume ({Math.round(sound.volume * 100)}%)
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdateSound({ muted: !sound.muted })}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                  >
                    {sound.muted ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-[var(--t-accent)]" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="ambient-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sound.muted ? 0 : sound.volume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    onUpdateSound({ volume: nextVol, muted: nextVol === 0 });
                  }}
                  className="w-full accent-[var(--t-accent)]"
                />
              </div>

              {!readOnly && (
                <>
                  {/* Enable Autoplay on Surprise Open */}
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5">
                    <div>
                      <span className="block text-xs font-semibold text-[var(--t-text)]">
                        Enable Background Music on Open
                      </span>
                      <span className="block text-[10px] text-[var(--t-text-muted)]">
                        Auto-plays gently when recipient clicks Open Your Surprise.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(sound.autoPlayEnabled)}
                      onChange={(e) => onUpdateSound({ autoPlayEnabled: e.target.checked })}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                  </label>

                  {/* Choose track from playlist */}
                  {audioTracks.length > 0 && (
                    <div>
                      <label
                        htmlFor="ambient-track-select"
                        className="block text-xs font-medium text-[var(--t-accent)]"
                      >
                        Choose Song from Music Room
                      </label>
                      <select
                        id="ambient-track-select"
                        value={sound.backgroundTrackId ?? ''}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          const matched = audioTracks.find((t) => t.id === nextId);
                          onUpdateSound({
                            backgroundTrackId: nextId,
                            backgroundTrackTitle: matched?.title || '',
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                      >
                        <option value="">Music-Box Chime / Custom URL</option>
                        {audioTracks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} ({t.artist})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Upload MP3 for background music */}
                  {onUploadAmbientFile && (
                    <div>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                      >
                        <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Upload MP3 / Audio for Background</span>
                      </button>
                      {uploadStatus && (
                        <p className="mt-1 text-[11px] text-[var(--t-accent)]">{uploadStatus}</p>
                      )}
                    </div>
                  )}

                  {/* Optional Custom Background Audio URL */}
                  <div>
                    <label htmlFor="ambient-url" className="block text-xs font-medium text-[var(--t-accent)]">
                      Optional Background Audio URL
                    </label>
                    <input
                      id="ambient-url"
                      type="url"
                      value={sound.customAmbientUrl}
                      onChange={(e) =>
                        onUpdateSound({
                          customAmbientUrl: e.target.value,
                          backgroundTrackId: '',
                          backgroundTrackTitle: e.target.value ? 'Custom Audio Link' : '',
                        })
                      }
                      placeholder="https://... (MP3 / OGG / WAV you own)"
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Click Chimes Toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5">
                <span className="text-xs font-medium text-[var(--t-text)]">Gentle Click Chimes</span>
                <input
                  type="checkbox"
                  checked={sound.chimesEnabled}
                  onChange={(e) => onUpdateSound({ chimesEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[var(--t-accent)]"
                />
              </label>

              {onToggleLightweightMode && (
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--t-gold)]" />
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-[var(--t-text)]">
                        Smooth Lightweight Mode
                      </span>
                      <span className="block text-[10px] text-[var(--t-text-muted)]">
                        Reduces particles &amp; 3D load for faster mobile battery performance
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={lightweightMode}
                    onChange={(e) => onToggleLightweightMode(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-[var(--t-accent)]"
                  />
                </label>
              )}

              <p className="text-[11px] leading-relaxed text-[var(--t-text-muted)]">
                Background music pauses automatically when you play any video, voice note, or Music Room song.
              </p>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
