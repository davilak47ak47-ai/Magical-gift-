import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Disc3,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MagicalEffectType, TrackEntry } from '../../types/gift';
import {
  formatAudioTime,
  getYouTubeEmbedUrl,
  isAcceptedAudioFile,
  isServerMediaPath,
  nextTrackIndex,
  prevTrackIndex,
  validateTrackInput,
} from '../../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../../utils/mediaCoordinator';
import {
  deleteLocalAudioBlob,
  getLocalAudioBlob,
  saveLocalAudioBlob,
} from '../../utils/mediaDb';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { SectionFrame } from '../SectionFrame';

interface Props {
  tracks: TrackEntry[];
  onSaveTrack: (track: TrackEntry) => void;
  onDeleteTrack: (id: string) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onMediaPlaybackStart?: () => void;
  readOnly?: boolean;
}

const VISUALIZER_BARS = [0.42, 0.78, 0.55, 0.92, 0.64, 0.85, 0.48, 0.72, 0.95, 0.6, 0.82, 0.5];

export const MusicRoomView: React.FC<Props> = ({
  tracks,
  onSaveTrack,
  onDeleteTrack,
  onClose,
  triggerEffect,
  onMediaPlaybackStart,
  readOnly = false,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [localAudioFile, setLocalAudioFile] = useState<File | null>(null);
  const [localAudioUrl, setLocalAudioUrl] = useState('');
  const [error, setError] = useState('');

  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => tracks[0]?.id ?? null);
  const [localBlobUrls, setLocalBlobUrls] = useState<Record<string, string>>({});
  const [hydratingLocalIds, setHydratingLocalIds] = useState<Record<string, true>>({});
  const [missingLocalIds, setMissingLocalIds] = useState<Record<string, true>>({});

  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState('');
  const [youtubeAutoPlay, setYoutubeAutoPlay] = useState(false);
  const [ytReplayNonce, setYtReplayNonce] = useState(0);
  const [confirmCancelFormOpen, setConfirmCancelFormOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const blobUrlsRef = useRef<Record<string, string>>({});
  const unsubmittedPreviewRef = useRef('');
  const pendingPlayRef = useRef(false);
  const loadedTrackKeyRef = useRef('');
  const activePlayableRef = useRef<{ id: string; url: string } | null>(null);
  const playSeqRef = useRef(0);

  blobUrlsRef.current = localBlobUrls;
  unsubmittedPreviewRef.current = localAudioUrl;

  const hasUnsavedSongDraft = Boolean(
    showAdd && (title.trim() || artist.trim() || audioUrl.trim() || localAudioFile),
  );

  useMediaPlaybackSync('music-room-audio', audioRef, () => {
    pendingPlayRef.current = false;
    audioRef.current?.pause();
    setIsPlaying(false);
  });

  useMediaPlaybackSync('music-room-youtube', undefined, () => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      '*',
    );
    setYoutubeAutoPlay(false);
    setIsPlaying(false);
  });

  const unloadAudioElement = () => {
    const el = audioRef.current;
    activePlayableRef.current = null;
    loadedTrackKeyRef.current = '';
    if (!el) return;
    el.pause();
    if (el.hasAttribute('src')) {
      el.removeAttribute('src');
      el.load();
    }
  };

  // Keep activeTrackId valid without shifting unexpectedly when tracks are added/removed
  useEffect(() => {
    if (tracks.length === 0) {
      unloadAudioElement();
      pendingPlayRef.current = false;
      setActiveTrackId(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackError('');
      return;
    }

    if (!activeTrackId || !tracks.some((t) => t.id === activeTrackId)) {
      unloadAudioElement();
      pendingPlayRef.current = false;
      setActiveTrackId(tracks[0].id);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackError('');
    }
  }, [tracks, activeTrackId]);

  // Hydrate persisted local audio files from IndexedDB (when no cloud/serverUrl exists)
  useEffect(() => {
    let cancelled = false;

    const hydrateAudio = async () => {
      const localTracks = tracks.filter(
        (t) =>
          (t.sourceType === 'local' || Boolean(t.hasLocalBlob) || t.audioUrl.startsWith('blob:')) &&
          !t.serverUrl &&
          !isServerMediaPath(t.audioUrl),
      );
      for (const trk of localTracks) {
        if (blobUrlsRef.current[trk.id]) continue;

        setHydratingLocalIds((prev) => (prev[trk.id] ? prev : { ...prev, [trk.id]: true }));
        const blob = await getLocalAudioBlob(trk.id);
        if (cancelled) return;

        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          blobUrlsRef.current = { ...blobUrlsRef.current, [trk.id]: objUrl };
          setLocalBlobUrls((prev) => ({ ...prev, [trk.id]: objUrl }));
          setMissingLocalIds((prev) => {
            if (!prev[trk.id]) return prev;
            const next = { ...prev };
            delete next[trk.id];
            return next;
          });
        } else if (!trk.audioUrl.startsWith('data:')) {
          setMissingLocalIds((prev) => ({ ...prev, [trk.id]: true }));
        }

        setHydratingLocalIds((prev) => {
          if (!prev[trk.id]) return prev;
          const next = { ...prev };
          delete next[trk.id];
          return next;
        });
      }
    };

    void hydrateAudio();
    return () => {
      cancelled = true;
    };
  }, [tracks]);

  // Clean up audio element and object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
      Object.values(blobUrlsRef.current).forEach((objUrl) => {
        if (objUrl.startsWith('blob:')) URL.revokeObjectURL(objUrl);
      });
      if (unsubmittedPreviewRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(unsubmittedPreviewRef.current);
      }
    };
  }, []);

  const currentIndex = useMemo(
    () => (activeTrackId ? tracks.findIndex((t) => t.id === activeTrackId) : -1),
    [tracks, activeTrackId],
  );

  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] : null;
  const isYouTubeTrack = Boolean(currentTrack && currentTrack.sourceType === 'youtube');

  const activeYouTubeSrc = useMemo(() => {
    if (!currentTrack || currentTrack.sourceType !== 'youtube') return '';
    const base = currentTrack.embedUrl || getYouTubeEmbedUrl(currentTrack.audioUrl);
    if (!base) return '';
    const originPart =
      typeof window !== 'undefined' && window.location?.origin
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    const autoPart = youtubeAutoPlay ? '&autoplay=1' : '';
    return `${base}${originPart}${autoPart}`;
  }, [currentTrack, youtubeAutoPlay]);

  const isLocalTrack = Boolean(
    currentTrack &&
      !isYouTubeTrack &&
      (currentTrack.sourceType === 'local' ||
        currentTrack.hasLocalBlob ||
        currentTrack.audioUrl.startsWith('blob:')) &&
      !currentTrack.serverUrl &&
      !isServerMediaPath(currentTrack.audioUrl),
  );

  const playableAudioUrl = useMemo(() => {
    if (!currentTrack || isYouTubeTrack) return '';
    if (localBlobUrls[currentTrack.id]) return localBlobUrls[currentTrack.id];
    if (currentTrack.serverUrl && isServerMediaPath(currentTrack.serverUrl)) {
      return currentTrack.serverUrl;
    }
    if (isLocalTrack) {
      return currentTrack.audioUrl.startsWith('data:') || isServerMediaPath(currentTrack.audioUrl)
        ? currentTrack.audioUrl
        : '';
    }
    return currentTrack.audioUrl;
  }, [currentTrack, isYouTubeTrack, isLocalTrack, localBlobUrls]);

  const isHydratingCurrent = Boolean(
    currentTrack && isLocalTrack && !playableAudioUrl && hydratingLocalIds[currentTrack.id],
  );
  const isMissingCurrentLocal = Boolean(
    currentTrack && isLocalTrack && !playableAudioUrl && missingLocalIds[currentTrack.id],
  );

  const resolvePlayableAudioUrl = (track: TrackEntry): string => {
    if (blobUrlsRef.current[track.id]) return blobUrlsRef.current[track.id];
    if (track.serverUrl && isServerMediaPath(track.serverUrl)) return track.serverUrl;
    const local =
      track.sourceType === 'local' ||
      Boolean(track.hasLocalBlob) ||
      track.audioUrl.startsWith('blob:');
    if (local) {
      return track.audioUrl.startsWith('data:') || isServerMediaPath(track.audioUrl) || track.audioUrl.startsWith('http')
        ? track.audioUrl
        : '';
    }
    return track.audioUrl;
  };

  const loadAndPlayTrack = (trackId: string, urlToPlay: string, shouldPlay: boolean) => {
    const el = audioRef.current;
    if (!el || !urlToPlay) return;

    const targetKey = `${trackId}|${urlToPlay}`;
    activePlayableRef.current = { id: trackId, url: urlToPlay };

    if (loadedTrackKeyRef.current !== targetKey) {
      el.pause();
      el.src = urlToPlay;
      el.currentTime = 0;
      el.load();
      loadedTrackKeyRef.current = targetKey;
    } else if (el.ended) {
      el.currentTime = 0;
    }

    el.volume = muted ? 0 : volume;
    el.muted = muted;

    if (!shouldPlay) return;

    pendingPlayRef.current = true;
    const seq = ++playSeqRef.current;
    void el
      .play()
      .then(() => {
        if (seq === playSeqRef.current) {
          pendingPlayRef.current = false;
          setIsPlaying(true);
          setPlaybackError('');
        }
      })
      .catch((err: unknown) => {
        if (seq !== playSeqRef.current) return;
        const errName = err instanceof DOMException ? err.name : '';
        // If load() just started buffering, onCanPlay will complete playback cleanly
        if (errName === 'AbortError') return;
        pendingPlayRef.current = false;
        setIsPlaying(false);
        if (errName === 'NotAllowedError') {
          setPlaybackError('Click Play to start this song.');
        } else {
          setPlaybackError(
            'Unable to play this audio source. Please verify the link is a valid MP3/WAV/OGG file or re-upload the file.',
          );
        }
      });
  };

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.volume = muted ? 0 : volume;
      el.muted = muted;
    }
    if (isYouTubeTrack && iframeRef.current?.contentWindow) {
      const win = iframeRef.current.contentWindow;
      win.postMessage(
        JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }),
        '*',
      );
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'setVolume', args: [Math.round(volume * 100)] }),
        '*',
      );
    }
  }, [volume, muted, currentTrack?.id, isYouTubeTrack]);

  // Keep persistent <audio> synced when non-YouTube tracks load or hydrate asynchronously
  useEffect(() => {
    if (!currentTrack || isYouTubeTrack) {
      unloadAudioElement();
      return;
    }

    if (!playableAudioUrl) {
      unloadAudioElement();
      if (isMissingCurrentLocal) {
        pendingPlayRef.current = false;
        setIsPlaying(false);
        setPlaybackError(
          'This uploaded audio file is no longer available in browser storage. Please re-upload it.',
        );
      }
      return;
    }

    const targetKey = `${currentTrack.id}|${playableAudioUrl}`;
    if (loadedTrackKeyRef.current !== targetKey) {
      loadAndPlayTrack(currentTrack.id, playableAudioUrl, pendingPlayRef.current);
    }
  }, [currentTrack?.id, isYouTubeTrack, playableAudioUrl, isMissingCurrentLocal]);

  const handleLocalAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAcceptedAudioFile(file)) {
      setError('Please select a valid audio file (MP3, WAV, OGG, AAC, M4A).');
      return;
    }
    if (localAudioUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localAudioUrl);
    }
    const objUrl = URL.createObjectURL(file);
    setLocalAudioFile(file);
    setLocalAudioUrl(objUrl);
    setAudioUrl('');
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    setError('');
  };

  const handleAddTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = localAudioUrl || audioUrl.trim();
    const validation = validateTrackInput({
      title,
      artist,
      audioUrl: chosen,
      isLocal: Boolean(localAudioFile),
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    const entry = validation.entry;
    if (localAudioFile && localAudioUrl) {
      const saved = await saveLocalAudioBlob(entry.id, localAudioFile);
      if (!saved) {
        setError('Could not save this audio file in browser storage. Please try a smaller file.');
        return;
      }
      blobUrlsRef.current = { ...blobUrlsRef.current, [entry.id]: localAudioUrl };
      setLocalBlobUrls((prev) => ({ ...prev, [entry.id]: localAudioUrl }));
    }

    onSaveTrack(entry);
    // Keep any currently playing song uninterrupted; otherwise focus the newly added song ready to play
    if (!isPlaying) {
      pendingPlayRef.current = false;
      setActiveTrackId(entry.id);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackError('');
    }

    setTitle('');
    setArtist('');
    setAudioUrl('');
    setLocalAudioFile(null);
    setLocalAudioUrl('');
    setError('');
    setShowAdd(false);
    triggerEffect('light', 50, 45);
  };

  const selectTrackById = (trackId: string, autoPlay = true) => {
    const target = tracks.find((t) => t.id === trackId);
    if (!target) return;

    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
        '*',
      );
    }

    if (autoPlay) {
      mediaCoordinator.notifyPlay(
        target.sourceType === 'youtube' ? 'music-room-youtube' : 'music-room-audio',
      );
      onMediaPlaybackStart?.();
    }
    playSeqRef.current += 1;
    setActiveTrackId(trackId);
    setPlaybackError('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    if (target.sourceType === 'youtube') {
      unloadAudioElement();
      pendingPlayRef.current = false;
      setYoutubeAutoPlay(autoPlay);
      setIsPlaying(autoPlay);
      return;
    }

    setYoutubeAutoPlay(false);
    const urlToPlay = resolvePlayableAudioUrl(target);
    if (urlToPlay) {
      loadAndPlayTrack(target.id, urlToPlay, autoPlay);
    } else if (missingLocalIds[target.id]) {
      unloadAudioElement();
      pendingPlayRef.current = false;
      setPlaybackError(
        'This uploaded audio file is no longer available in browser storage. Please re-upload it.',
      );
    } else {
      unloadAudioElement();
      pendingPlayRef.current = autoPlay;
    }
  };

  const togglePlay = () => {
    if (!currentTrack) return;

    if (isYouTubeTrack) {
      setPlaybackError('');
      if (!activeYouTubeSrc) {
        setPlaybackError('This YouTube song link is invalid or cannot be embedded.');
        return;
      }
      if (!isPlaying) {
        mediaCoordinator.notifyPlay('music-room-youtube');
        onMediaPlaybackStart?.();
        setYoutubeAutoPlay(true);
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*',
        );
        setIsPlaying(true);
      } else {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
          '*',
        );
        setIsPlaying(false);
      }
      return;
    }

    if (isMissingCurrentLocal) {
      setPlaybackError(
        'This uploaded audio file could not be found in browser storage. Please re-upload it.',
      );
      return;
    }

    const el = audioRef.current;
    if (!el || !playableAudioUrl) {
      if (isHydratingCurrent) {
        setPlaybackError('Audio file is still loading. Please try again in a moment.');
      } else {
        setPlaybackError('Audio source is unavailable or invalid.');
      }
      return;
    }

    setPlaybackError('');
    if (el.paused || el.ended) {
      mediaCoordinator.notifyPlay('music-room-audio');
      onMediaPlaybackStart?.();
      loadAndPlayTrack(currentTrack.id, playableAudioUrl, true);
    } else {
      pendingPlayRef.current = false;
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = () => {
    if (!currentTrack) return;

    if (isYouTubeTrack) {
      setPlaybackError('');
      mediaCoordinator.notifyPlay('music-room-youtube');
      onMediaPlaybackStart?.();
      setYoutubeAutoPlay(true);
      setYtReplayNonce((n) => n + 1);
      setIsPlaying(true);
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'seekTo', args: [0, true] }),
        '*',
      );
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*',
      );
      return;
    }

    const el = audioRef.current;
    if (!el || !playableAudioUrl) {
      setPlaybackError('Audio source is unavailable for replay.');
      return;
    }
    setPlaybackError('');
    mediaCoordinator.notifyPlay('music-room-audio');
    onMediaPlaybackStart?.();
    el.currentTime = 0;
    setCurrentTime(0);
    loadAndPlayTrack(currentTrack.id, playableAudioUrl, true);
  };

  const handleStopTrack = () => {
    pendingPlayRef.current = false;
    setIsPlaying(false);
    setCurrentTime(0);
    if (isYouTubeTrack) {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
        '*',
      );
      setYoutubeAutoPlay(false);
      return;
    }
    const el = audioRef.current;
    if (el) {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek reset if audio isn't loaded yet
      }
    }
  };

  const handlePrev = () => {
    if (tracks.length === 0) return;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const targetIdx = prevTrackIndex(baseIndex, tracks.length);
    if (targetIdx >= 0 && tracks[targetIdx]) {
      selectTrackById(tracks[targetIdx].id, true);
    }
  };

  const handleNext = () => {
    if (tracks.length === 0) return;
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    const targetIdx = nextTrackIndex(baseIndex, tracks.length);
    if (targetIdx >= 0 && tracks[targetIdx]) {
      selectTrackById(tracks[targetIdx].id, true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
    }
  };

  const handleDelete = (id: string) => {
    if (activeTrackId === id) {
      unloadAudioElement();
      pendingPlayRef.current = false;
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackError('');
    }
    const existingObjUrl = blobUrlsRef.current[id];
    if (existingObjUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(existingObjUrl);
    }
    setLocalBlobUrls((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    void deleteLocalAudioBlob(id);
    onDeleteTrack(id);
  };

  const activeAlertMessage =
    playbackError ||
    (isMissingCurrentLocal
      ? 'This uploaded audio file is no longer available in browser storage. Please re-upload it.'
      : '');

  return (
    <SectionFrame
      section="music-room"
      title="Music Room"
      subtitle={
        readOnly
          ? 'Listen to the soundtrack curated specially for this keepsake.'
          : 'Build your authorized soundtrack with album aesthetics, playback controls, and visualizer.'
      }
      onClose={onClose}
      hasUnsavedChanges={hasUnsavedSongDraft}
      unsavedMessage="You have an unsaved song draft in Add Song. Leave Music Room and discard the form?"
      onQuickAdd={readOnly ? undefined : () => setShowAdd((prev) => !prev)}
      quickAddLabel={showAdd ? 'Hide Form' : 'Add Song'}
      triggerEffect={triggerEffect}
    >
      {/* Persistent Hidden Audio Element — avoids remounting across track changes so user-gesture play succeeds */}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => {
          mediaCoordinator.notifyPlay('music-room-audio');
          onMediaPlaybackStart?.();
          setIsPlaying(true);
          setPlaybackError('');
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0);
        }}
        onCanPlay={(e) => {
          if (pendingPlayRef.current && activePlayableRef.current) {
            pendingPlayRef.current = false;
            const seq = ++playSeqRef.current;
            void e.currentTarget
              .play()
              .then(() => {
                if (seq === playSeqRef.current) {
                  setIsPlaying(true);
                  setPlaybackError('');
                }
              })
              .catch(() => {
                // Handled gracefully if autoplay is blocked; user can click Play
              });
          }
        }}
        onEnded={() => {
          if (tracks.length > 1 && currentIndex >= 0) {
            const nextIdx = nextTrackIndex(currentIndex, tracks.length);
            if (nextIdx >= 0 && tracks[nextIdx]) {
              selectTrackById(tracks[nextIdx].id, true);
              return;
            }
          }
          setIsPlaying(false);
        }}
        onError={() => {
          if (!activePlayableRef.current) return;
          pendingPlayRef.current = false;
          setIsPlaying(false);
          setPlaybackError(
            'Unable to load or play this audio source. Please check that the link points to a valid MP3/WAV/OGG file or re-upload the song.',
          );
        }}
      />

      {/* Add Song Form */}
      {!readOnly && showAdd && (
        <form
          onSubmit={handleAddTrack}
          noValidate
          className="mb-8 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">Add a Song</h2>
            <span className="text-xs text-[var(--t-text-muted)]">
              Only add music links or files you are authorized to use.
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="song-title" className="block text-xs font-medium text-[var(--t-accent)]">
                Song Title
              </label>
              <input
                id="song-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter song title"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
            <div>
              <label htmlFor="song-artist" className="block text-xs font-medium text-[var(--t-accent)]">
                Artist
              </label>
              <input
                id="song-artist"
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="Enter artist name"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="song-url" className="block text-xs font-medium text-[var(--t-accent)]">
                Audio Link (MP3 / WAV / OGG) or YouTube Song URL
              </label>
              <input
                id="song-url"
                type="text"
                value={audioUrl}
                onChange={(e) => {
                  setAudioUrl(e.target.value);
                  if (localAudioUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(localAudioUrl);
                  }
                  setLocalAudioFile(null);
                  setLocalAudioUrl('');
                  if (error) setError('');
                }}
                placeholder="https://youtube.com/... or https://.../song.mp3"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
            <div>
              <label htmlFor="song-file" className="block text-xs font-medium text-[var(--t-accent)]">
                Or Upload Authorized Audio File
              </label>
              <label
                htmlFor="song-file"
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                <span className="truncate">
                  {localAudioFile ? localAudioFile.name : 'Choose audio file (MP3, WAV, OGG, M4A)'}
                </span>
                <input
                  id="song-file"
                  type="file"
                  accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                  onChange={handleLocalAudio}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--t-secondary)] bg-[var(--t-surface-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--t-accent)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (hasUnsavedSongDraft) {
                  setConfirmCancelFormOpen(true);
                } else {
                  setShowAdd(false);
                  setError('');
                }
              }}
              className="rounded-xl border border-[var(--t-border)] px-4 py-2 text-xs font-medium text-[var(--t-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              Save Song
            </button>
          </div>
        </form>
      )}

      {/* Main Music Player + Playlist Layout */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Luxury Vinyl & Controls */}
        <div className="lg:col-span-7">
          <div
            data-testid="music-player-card"
            data-active-track-id={currentTrack?.id ?? ''}
            className="vellum-card rounded-3xl p-6 sm:p-8 shadow-sm"
          >
            {isYouTubeTrack && activeYouTubeSrc ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium tracking-widest uppercase text-[var(--t-secondary)]">
                      {isPlaying ? 'Now Playing · YouTube Song' : 'Now Selected · YouTube Song'}
                    </p>
                    <h2 className="mt-0.5 font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                      {currentTrack?.title}
                    </h2>
                    <p className="text-xs text-[var(--t-text-muted)]">{currentTrack?.artist}</p>
                  </div>
                  <span className="rounded-full border border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-1 text-[11px] font-medium text-[var(--t-accent)]">
                    Embedded YouTube Player
                  </span>
                </div>
                <div className="aspect-video w-full overflow-hidden rounded-2xl border border-[var(--t-gold)]/70 bg-black shadow-md">
                  <iframe
                    key={`${currentTrack?.id}-${ytReplayNonce}`}
                    ref={iframeRef}
                    src={activeYouTubeSrc}
                    title={currentTrack?.title || 'YouTube song'}
                    onLoad={() => onMediaPlaybackStart?.()}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center gap-6 sm:flex-row">
                  {/* Bespoke Album Artwork Placeholder */}
                  <div className="relative flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl border border-[var(--t-gold)] bg-gradient-to-br from-[#653B4A] via-[#7A4B5C] to-[#46353B] shadow-md">
                    <div
                      className={`flex h-28 w-28 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[#2A1D22] ${
                        isPlaying ? 'animate-slow-spin' : ''
                      }`}
                    >
                      <Disc3 className="h-20 w-20 text-[var(--t-gold)]" />
                    </div>
                    <div className="pointer-events-none absolute inset-2 rounded-xl border border-white/15" />
                  </div>

                  <div className="flex-1 text-center sm:text-left">
                    <p className="text-xs font-medium tracking-widest uppercase text-[var(--t-secondary)]">
                      {currentTrack
                        ? `${isPlaying ? 'Now Playing' : 'Now Selected'} · ${
                            currentTrack.sourceType === 'local' ? 'Uploaded Audio' : 'Direct Audio'
                          }`
                        : 'Music Box Ready'}
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)]">
                      {currentTrack ? currentTrack.title : 'Playlist Empty'}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--t-text-muted)]">
                      {currentTrack ? currentTrack.artist : 'Add a song you are authorized to play'}
                    </p>

                    {/* Animated Sound Visualizer */}
                    <div
                      data-testid="sound-visualizer"
                      className="mt-5 flex h-10 items-end justify-center gap-1.5 sm:justify-start"
                      aria-hidden="true"
                    >
                      {VISUALIZER_BARS.map((heightRatio, idx) => (
                        <span
                          key={idx}
                          style={{
                            height: isPlaying ? `${Math.round(heightRatio * 36)}px` : '6px',
                            transitionDelay: `${idx * 35}ms`,
                          }}
                          className={`w-1.5 rounded-full transition-all duration-300 ${
                            isPlaying ? 'animate-pulse bg-[var(--t-gold)]' : 'bg-[var(--t-border)]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-6">
                  <input
                    type="range"
                    aria-label="Audio progress"
                    min={0}
                    max={duration || 100}
                    value={currentTime}
                    disabled={!currentTrack || !playableAudioUrl}
                    onChange={handleSeek}
                    className="w-full accent-[var(--t-accent)]"
                  />
                  <div className="mt-1 flex justify-between text-xs tabular-nums text-[var(--t-text-muted)]">
                    <span>{formatAudioTime(currentTime)}</span>
                    <span>{formatAudioTime(duration)}</span>
                  </div>
                </div>
              </>
            )}

            {/* Transport & Volume Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={tracks.length === 0}
                  aria-label="Previous song"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] disabled:opacity-40 hover:bg-[var(--t-surface-soft)]"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!currentTrack || isHydratingCurrent}
                  aria-label={isPlaying ? 'Pause song' : 'Play song'}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-md disabled:opacity-40 hover:opacity-90"
                >
                  {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={tracks.length === 0}
                  aria-label="Next song"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] disabled:opacity-40 hover:bg-[var(--t-surface-soft)]"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleReplay}
                  disabled={!currentTrack || (!playableAudioUrl && !activeYouTubeSrc)}
                  aria-label="Replay song"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 text-xs font-medium text-[var(--t-accent)] disabled:opacity-40 hover:bg-[var(--t-surface-soft)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopTrack}
                  disabled={!currentTrack || (!isPlaying && currentTime === 0)}
                  aria-label="Stop song"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 text-xs font-medium text-[var(--t-accent)] disabled:opacity-40 hover:bg-[var(--t-surface-soft)]"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute music player' : 'Mute music player'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)]"
                >
                  {muted ? (
                    <VolumeX className="h-4 w-4 text-[var(--t-secondary)]" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  aria-label="Music volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    setMuted(v === 0);
                  }}
                  className="w-24 accent-[var(--t-accent)]"
                />
              </div>
            </div>

            {activeAlertMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--t-secondary)] bg-[var(--t-surface-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--t-accent)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{activeAlertMessage}</span>
              </div>
            )}
          </div>
        </div>

        {/* Playlist Column */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6">
            <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">Playlist</h3>
            <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} {readOnly ? 'in soundtrack' : 'saved'}
            </p>

            {tracks.length === 0 ? (
              <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--t-border)] p-6 text-center">
                <Music className="h-7 w-7 text-[var(--t-secondary)]" />
                <p className="mt-3 text-sm font-medium text-[var(--t-accent)]">No songs added yet</p>
                <p className="mt-1 text-xs text-[var(--t-text-muted)]">
                  {readOnly
                    ? 'No songs have been added to this keepsake yet.'
                    : 'Add authorized music links or local audio files to build your soundtrack.'}
                </p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowAdd(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add First Song</span>
                  </button>
                )}
              </div>
            ) : (
              <ul className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {tracks.map((track, idx) => {
                  const active = track.id === currentTrack?.id;
                  return (
                    <li
                      key={track.id}
                      data-track-id={track.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                        active
                          ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]/40'
                          : 'border-[var(--t-border)] bg-[var(--t-bg)] hover:bg-[var(--t-surface-soft)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectTrackById(track.id, true)}
                        aria-label={`Select ${track.title}`}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--t-accent)] text-xs font-medium text-[var(--t-accent-contrast)]">
                          {idx + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-[var(--t-accent)]">
                            {track.title}
                          </span>
                          <span className="block truncate text-xs text-[var(--t-text-muted)]">
                            {track.artist}
                          </span>
                        </span>
                      </button>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleDelete(track.id)}
                          aria-label={`Delete song ${track.title}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
      <ConfirmCloseDialog
        isOpen={confirmCancelFormOpen}
        title="Discard unsaved song details?"
        message="You entered song information that has not been saved yet. Discard this draft?"
        confirmLabel="Yes, Discard"
        cancelLabel="Keep Editing"
        onConfirm={() => {
          setConfirmCancelFormOpen(false);
          setTitle('');
          setArtist('');
          setAudioUrl('');
          if (localAudioUrl.startsWith('blob:')) URL.revokeObjectURL(localAudioUrl);
          setLocalAudioFile(null);
          setLocalAudioUrl('');
          setError('');
          setShowAdd(false);
        }}
        onCancel={() => setConfirmCancelFormOpen(false)}
      />
    </SectionFrame>
  );
};
