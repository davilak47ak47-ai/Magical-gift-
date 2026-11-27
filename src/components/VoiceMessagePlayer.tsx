import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Mic, Pause, Play, RotateCcw, X } from 'lucide-react';
import { formatAudioTime } from '../utils/giftLogic';
import { getLocalAudioBlob } from '../utils/mediaDb';
import { useMediaPlaybackSync } from '../utils/mediaCoordinator';

interface Props {
  messageId: string;
  src?: string;
  hasLocalBlob?: boolean;
  durationSec?: number;
  voiceStyle?: 'classic-wave' | 'pulse-bars' | 'heart-beat';
  compact?: boolean;
  accentColor?: string;
  onClose?: () => void;
}

const WAVE_BARS = [16, 26, 12, 30, 22, 14, 28, 18, 24, 32, 15, 25, 29, 13, 21, 27, 16, 23];

export const VoiceMessagePlayer: React.FC<Props> = ({
  messageId,
  src,
  hasLocalBlob,
  durationSec,
  voiceStyle = 'classic-wave',
  compact = false,
  accentColor,
  onClose,
}) => {
  const reactId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [resolvedSrc, setResolvedSrc] = useState<string>(src || '');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec || 0);
  const [loadError, setLoadError] = useState('');

  const { notifyPlay } = useMediaPlaybackSync(`voice-${messageId || reactId}`, audioRef);

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    const load = async () => {
      setLoadError('');
      if (hasLocalBlob || (!src && messageId)) {
        const blob = await getLocalAudioBlob(messageId);
        if (blob && active) {
          objectUrl = URL.createObjectURL(blob);
          setResolvedSrc(objectUrl);
          return;
        }
      }
      if (active) {
        setResolvedSrc(src || '');
      }
    };

    void load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [messageId, src, hasLocalBlob]);

  const progressRatio = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !resolvedSrc) {
      setLoadError('Voice recording file is not available.');
      return;
    }
    try {
      if (playing) {
        audio.pause();
        setPlaying(false);
      } else {
        setLoadError('');
        notifyPlay();
        await audio.play();
        setPlaying(true);
      }
    } catch {
      setLoadError('Tap Play again to enable audio playback.');
      setPlaying(false);
    }
  };

  const handleSeekBarClick = (ev: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * totalDuration;
    setCurrentTime(audio.currentTime);
  };

  const handleReplay = async () => {
    const audio = audioRef.current;
    if (!audio || !resolvedSrc) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    notifyPlay();
    await audio.play().catch(() => {});
    setPlaying(true);
  };

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-black/10 bg-black/[0.04] px-3 py-2.5">
      <audio
        ref={audioRef}
        src={resolvedSrc || undefined}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotalDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setLoadError('Unable to play this voice clip.');
        }}
      />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={playing ? 'Pause voice message' : 'Play voice message'}
          style={accentColor ? { backgroundColor: accentColor } : undefined}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-sm transition-transform active:scale-95"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
        </button>

        {/* Animated Waveform + Scrubber */}
        <div
          onClick={handleSeekBarClick}
          role="slider"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalDuration || 0)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          className="flex flex-1 cursor-pointer items-center gap-[3px] h-8 select-none"
        >
          {WAVE_BARS.map((height, idx) => {
            const barRatio = idx / WAVE_BARS.length;
            const passed = barRatio <= progressRatio;
            return (
              <motion.span
                key={idx}
                animate={
                  playing
                    ? {
                        scaleY:
                          voiceStyle === 'heart-beat'
                            ? [0.65, 1.35, 0.75]
                            : voiceStyle === 'pulse-bars'
                              ? [0.5, 1.4, 0.65]
                              : [0.7, 1.25, 0.8],
                      }
                    : { scaleY: 1 }
                }
                transition={{
                  duration: 0.55 + (idx % 4) * 0.12,
                  repeat: playing ? Infinity : 0,
                  delay: (idx % 5) * 0.06,
                }}
                style={{
                  height: `${Math.round(height * (compact ? 0.72 : 0.85))}px`,
                  backgroundColor: passed
                    ? accentColor || 'var(--t-accent)'
                    : 'rgba(100, 100, 110, 0.35)',
                }}
                className="w-[3px] flex-1 origin-center rounded-full transition-colors"
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleReplay()}
          aria-label="Replay voice message"
          title="Replay voice message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--t-text-muted)] hover:bg-black/5 hover:text-[var(--t-accent)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {onClose && (
          <button
            type="button"
            onClick={() => {
              audioRef.current?.pause();
              onClose();
            }}
            aria-label="Close voice player"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--t-text-muted)] hover:bg-black/5 hover:text-[var(--t-accent)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between text-[10px] font-medium opacity-75">
        <span className="inline-flex items-center gap-1">
          <Mic className="h-3 w-3" />
          <span>Voice Note</span>
        </span>
        <span className="tabular-nums font-mono">
          {formatAudioTime(currentTime)} / {formatAudioTime(totalDuration)}
        </span>
      </div>

      {loadError && <p className="text-[10px] text-rose-600 font-medium">{loadError}</p>}
    </div>
  );
};
