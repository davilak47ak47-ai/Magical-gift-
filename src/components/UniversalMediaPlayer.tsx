import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Globe,
  Info,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatAudioTime } from '../utils/giftLogic';
import { resolveUniversalMedia, type ResolvedMediaTarget } from '../utils/embedResolver';
import { useMediaPlaybackSync } from '../utils/mediaCoordinator';

interface Props {
  url: string;
  title: string;
  sourceType?: 'url' | 'local' | 'youtube' | 'embed';
  embedUrl?: string;
  onPlaybackStart?: () => void;
  onBack?: () => void;
  onClose?: () => void;
  allowAddressEdit?: boolean;
  onChangeUrl?: (nextUrl: string) => void;
  className?: string;
}

export const UniversalMediaPlayer: React.FC<Props> = ({
  url,
  title,
  sourceType,
  embedUrl,
  onPlaybackStart,
  onBack,
  onClose,
  allowAddressEdit = false,
  onChangeUrl,
  className = '',
}) => {
  const reactId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [urlHistory, setUrlHistory] = useState<string[]>([url]);
  const activeUrl = urlHistory[urlHistory.length - 1] ?? url;
  const [addressInput, setAddressInput] = useState(activeUrl);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoadingFrame, setIsLoadingFrame] = useState(true);
  const [frameTimedOut, setFrameTimedOut] = useState(false);
  const [frameBlockedFallback, setFrameBlockedFallback] = useState(false);

  // HTML5 Video custom control states
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoError, setVideoError] = useState('');

  const { notifyPlay: notifyVideoPlay } = useMediaPlaybackSync(
    `universal-video-${reactId}`,
    videoRef,
  );
  const { notifyPlay: notifyAudioPlay } = useMediaPlaybackSync(
    `universal-audio-${reactId}`,
    audioRef,
  );
  const { notifyPlay: notifyEmbedPlay } = useMediaPlaybackSync(
    `universal-embed-${reactId}`,
    undefined,
    () => {
      // Ask YouTube iframe to pause via postMessage if another player starts
      try {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }),
          '*',
        );
      } catch {
        // Ignore cross-origin frame pause attempts
      }
    },
  );

  useEffect(() => {
    setUrlHistory([url]);
    setAddressInput(url);
    setVideoError('');
    setFrameBlockedFallback(false);
    setFrameTimedOut(false);
    setIsLoadingFrame(true);
  }, [url]);

  const resolved: ResolvedMediaTarget | null = useMemo(() => {
    if (sourceType === 'local' && activeUrl) {
      return {
        ok: true,
        platform: 'local-media',
        platformLabel: 'Uploaded Video',
        normalizedUrl: activeUrl,
        embedUrl: null,
        playbackMode: 'html5-video',
        aspectRatio: '16:9',
      };
    }
    const targetUrl = activeUrl || embedUrl || '';
    const r = resolveUniversalMedia(targetUrl);
    if (!r.ok) return null;
    if (sourceType === 'youtube' && embedUrl && !r.embedUrl) {
      return {
        ...r,
        embedUrl,
        playbackMode: 'iframe-embed',
      };
    }
    return r;
  }, [activeUrl, embedUrl, sourceType]);

  // Timeout notice for frames that refuse to fire load or stay blank due to X-Frame-Options
  useEffect(() => {
    if (!resolved || resolved.playbackMode === 'html5-video' || resolved.playbackMode === 'html5-audio') {
      setIsLoadingFrame(false);
      return;
    }
    setIsLoadingFrame(true);
    setFrameTimedOut(false);
    const timer = window.setTimeout(() => {
      setIsLoadingFrame(false);
      if (resolved.playbackMode === 'web-frame-with-fallback') {
        setFrameTimedOut(true);
      }
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [resolved, reloadNonce]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError('');
    if (v.paused || v.ended) {
      notifyVideoPlay();
      onPlaybackStart?.();
      void v.play().catch(() => {
        setVideoError('Browser prevented playback. Tap Play again or Reload Media.');
      });
    } else {
      v.pause();
    }
  };

  const seekBy = (deltaSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const nextTime = Math.max(0, Math.min(v.duration || Number.MAX_SAFE_INTEGER, v.currentTime + deltaSec));
    v.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Fallback: try video webkit fullscreen on iOS Safari
      const vid = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      vid?.webkitEnterFullscreen?.();
    }
  };

  const handleBrowserBack = () => {
    if (urlHistory.length > 1) {
      const nextHist = urlHistory.slice(0, -1);
      const prevUrl = nextHist[nextHist.length - 1];
      setUrlHistory(nextHist);
      setAddressInput(prevUrl);
      onChangeUrl?.(prevUrl);
      return;
    }
    (onBack ?? onClose)?.();
  };

  if (!resolved) {
    return (
      <div className={`rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-6 text-center ${className}`}>
        {(onBack || onClose) && (
          <div className="mb-3 flex items-center justify-between gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="ml-auto inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>
        )}
        <AlertCircle className="mx-auto h-7 w-7 text-[var(--t-accent)]" />
        <p className="mt-2 text-sm font-medium text-[var(--t-accent)]">
          Media link unavailable or invalid URL
        </p>
        <p className="mt-1 text-xs text-[var(--t-text-muted)]">
          Paste a valid YouTube, TikTok, Instagram, Facebook, X, Pinterest, direct .mp4/.webm URL, or upload a file.
        </p>
      </div>
    );
  }

  const isPortraitFrame = resolved.aspectRatio === '9:16';

  return (
    <div
      ref={containerRef}
      className={`flex flex-col overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[#140F12] text-white shadow-md ${className}`}
    >
      {/* In-App Browser Header Bar with Back, Platform Badge, Retry, Fullscreen & Close */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/55 px-3 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          {(urlHistory.length > 1 || onBack) && (
            <button
              type="button"
              onClick={handleBrowserBack}
              aria-label="Go back"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#F4D895]" />
          <span className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F4D895]">
            {resolved.platformLabel}
          </span>
          <span className="truncate font-medium text-white/90">{title}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFrameBlockedFallback(false);
              setVideoError('');
              setReloadNonce((n) => n + 1);
            }}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media player"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#D8B36A] px-2.5 py-1 text-[11px] font-semibold text-[#2A1B20] hover:opacity-95"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close</span>
            </button>
          )}
        </div>
      </div>

      {allowAddressEdit && onChangeUrl && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const next = addressInput.trim();
            if (next) {
              setUrlHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
              onChangeUrl(next);
            }
          }}
          className="flex items-center gap-2 border-b border-white/10 bg-black/30 px-3 py-1.5"
        >
          <input
            type="url"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder="Paste YouTube, TikTok, Instagram, Facebook, X, Pinterest, .mp4, or web URL..."
            className="min-w-0 flex-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-1 focus:ring-[#F4D895]"
          />
          <button
            type="submit"
            className="min-h-[36px] rounded-lg bg-[#D8B36A] px-3 py-1 text-[11px] font-semibold text-[#2A1B20]"
          >
            Load
          </button>
        </form>
      )}

      {/* Player Surface */}
      {resolved.playbackMode === 'html5-video' && (
        <div className="relative bg-black">
          <div className="relative aspect-video w-full">
            <video
              key={`${resolved.normalizedUrl}_${reloadNonce}`}
              ref={videoRef}
              src={resolved.normalizedUrl}
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onLoadStart={() => setIsBuffering(true)}
              onCanPlay={() => setIsBuffering(false)}
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => {
                setIsBuffering(false);
                setIsPlaying(true);
                onPlaybackStart?.();
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={() => {
                if (videoRef.current) setCurrentTime(videoRef.current.currentTime || 0);
              }}
              onLoadedMetadata={() => {
                if (videoRef.current) {
                  setDuration(videoRef.current.duration || 0);
                  videoRef.current.volume = volume;
                  videoRef.current.muted = muted;
                }
              }}
              onError={() => {
                setIsBuffering(false);
                setIsPlaying(false);
                setVideoError('Video failed to load. Check the link format or click Retry.');
              }}
              className="h-full w-full cursor-pointer object-contain"
            />

            {isBuffering && !videoError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-[#F4D895]" />
              </div>
            )}

            {videoError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-4 text-center">
                <AlertCircle className="h-7 w-7 text-rose-400" />
                <p className="mt-2 text-xs font-medium text-white">{videoError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setVideoError('');
                    setReloadNonce((n) => n + 1);
                  }}
                  className="mt-3 rounded-lg bg-[#D8B36A] px-3 py-1.5 text-xs font-semibold text-[#2A1B20]"
                >
                  Retry Video
                </button>
              </div>
            )}
          </div>

          {/* Mobile-friendly Custom Touch Video Controls */}
          <div className="space-y-2 border-t border-white/10 bg-[#1B1317] px-3 py-2.5">
            <input
              type="range"
              aria-label="Seek video progress"
              min={0}
              max={duration || 100}
              step={0.1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (videoRef.current) {
                  videoRef.current.currentTime = next;
                }
                setCurrentTime(next);
              }}
              className="h-2 w-full cursor-pointer accent-[#D8B36A]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl bg-[#D8B36A] text-[#2A1B20] shadow"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  aria-label="Rewind 10 seconds"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>-10s</span>
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  aria-label="Forward 10 seconds"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-[11px] hover:bg-white/20"
                >
                  <span>+10s</span>
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <span className="ml-1 font-mono text-[11px] text-white/75">
                  {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !muted;
                    setMuted(nextMuted);
                    if (videoRef.current) videoRef.current.muted = nextMuted;
                  }}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
                >
                  {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    setVolume(nextVol);
                    setMuted(nextVol === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = nextVol;
                      videoRef.current.muted = nextVol === 0;
                    }
                  }}
                  className="w-20 cursor-pointer accent-[#D8B36A]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {resolved.playbackMode === 'html5-audio' && (
        <div className="bg-[#1B1317] p-4">
          <audio
            ref={audioRef}
            key={`${resolved.normalizedUrl}_${reloadNonce}`}
            src={resolved.normalizedUrl}
            controls
            onPlay={() => {
              notifyAudioPlay();
              onPlaybackStart?.();
            }}
            className="w-full"
          />
        </div>
      )}

      {(resolved.playbackMode === 'iframe-embed' || resolved.playbackMode === 'web-frame-with-fallback') && (
        <div className="relative bg-black">
          {!frameBlockedFallback ? (
            <div className={`relative mx-auto w-full ${isPortraitFrame ? 'max-w-[360px] aspect-[9/16]' : 'aspect-video'}`}>
              {isLoadingFrame && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/65">
                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/30 border-t-[#F4D895]" />
                  <p className="text-[11px] text-white/80">Loading {resolved.platformLabel} inside Moja App...</p>
                </div>
              )}

              <iframe
                ref={iframeRef}
                key={`${resolved.embedUrl}_${reloadNonce}`}
                src={resolved.embedUrl || resolved.normalizedUrl}
                title={title}
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
                allowFullScreen
                onLoad={() => {
                  setIsLoadingFrame(false);
                  notifyEmbedPlay();
                  onPlaybackStart?.();
                }}
                onError={() => {
                  setIsLoadingFrame(false);
                  setFrameBlockedFallback(true);
                }}
                className="h-full w-full border-0 bg-black"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
              <ShieldAlert className="h-8 w-8 text-[#F4D895]" />
              <p className="text-sm font-semibold text-white">
                {resolved.platformLabel} blocked inline framing in this browser
              </p>
              <p className="max-w-md text-xs leading-relaxed text-white/75">
                Some social platforms enforce X-Frame-Options or Content-Security-Policy restrictions on profile pages or private posts. Paste a public video/post URL or use Retry to reload inside Moja App.
              </p>
              <p className="max-w-full truncate rounded-lg bg-white/10 px-3 py-1.5 font-mono text-[11px] text-white/80">
                {resolved.normalizedUrl}
              </p>
            </div>
          )}

          {(resolved.embedCaveat || frameTimedOut) && (
            <div className="flex items-start justify-between gap-2 border-t border-white/10 bg-[#1B1317] px-3 py-2 text-[11px] text-white/75">
              <div className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F4D895]" />
                <span>
                  {resolved.embedCaveat ||
                    'If the embedded view appears blank, this external site may disallow in-app frames.'}
                </span>
              </div>
              {!frameBlockedFallback && (
                <button
                  type="button"
                  onClick={() => setFrameBlockedFallback(true)}
                  className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-white/20"
                >
                  Info
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
