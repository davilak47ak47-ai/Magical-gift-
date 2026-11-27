import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Film,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MagicalEffectType, VideoEntry } from '../../types/gift';
import {
  formatAudioTime,
  isAcceptedVideoFile,
  isServerMediaPath,
  validateVideoInput,
} from '../../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../../utils/mediaCoordinator';
import { deleteLocalVideoBlob, getLocalVideoBlob, saveLocalVideoBlob } from '../../utils/mediaDb';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { SectionFrame } from '../SectionFrame';
import { UniversalMediaPlayer } from '../UniversalMediaPlayer';

interface Props {
  videos: VideoEntry[];
  onSaveVideo: (video: VideoEntry) => void;
  onDeleteVideo: (id: string) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onMediaPlaybackStart?: () => void;
  readOnly?: boolean;
}

export const VideoGalleryView: React.FC<Props> = ({
  videos,
  onSaveVideo,
  onDeleteVideo,
  onClose,
  triggerEffect,
  onMediaPlaybackStart,
  readOnly = false,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Memories');
  const [url, setUrl] = useState('');
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  // Hydrated object URLs and lookup status from IndexedDB for uploaded local video files
  const [localBlobUrls, setLocalBlobUrls] = useState<Record<string, string>>({});
  const [localPosters, setLocalPosters] = useState<Record<string, string>>({});
  const [missingLocalIds, setMissingLocalIds] = useState<Record<string, true>>({});
  const [hydratingLocalIds, setHydratingLocalIds] = useState<Record<string, true>>({});

  // Custom Player Controls State
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState('');
  const [youtubeAutoPlay, setYoutubeAutoPlay] = useState(false);
  const [ytReplayNonce, setYtReplayNonce] = useState(0);
  const [confirmDiscardAdd, setConfirmDiscardAdd] = useState(false);

  const playerStageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const blobUrlsRef = useRef<Record<string, string>>({});
  const unsubmittedPreviewRef = useRef('');
  const pendingAutoPlayRef = useRef(false);
  const loadedVideoKeyRef = useRef('');
  const activePlayableRef = useRef<{ id: string; url: string } | null>(null);
  const playSeqRef = useRef(0);

  blobUrlsRef.current = localBlobUrls;
  unsubmittedPreviewRef.current = localPreviewUrl;

  useMediaPlaybackSync('video-gallery-html5', videoRef, () => {
    pendingAutoPlayRef.current = false;
    if (videoRef.current && !videoRef.current.paused) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignore pause error
      }
    }
    setIsPlaying(false);
  });

  useMediaPlaybackSync('video-gallery-yt', undefined, () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
        '*',
      );
    }
    setIsPlaying(false);
  });

  const isAddFormDirty = Boolean(
    showAdd && (title.trim() || url.trim() || localFile || description.trim()),
  );

  const capturePosterFrame = (vidId: string, mediaUrl: string) => {
    if (typeof document === 'undefined' || !mediaUrl) return;
    const tempVid = document.createElement('video');
    tempVid.muted = true;
    tempVid.playsInline = true;
    tempVid.preload = 'metadata';

    let finished = false;
    let timer = 0;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      tempVid.onloadeddata = null;
      tempVid.onseeked = null;
      tempVid.onerror = null;
      tempVid.removeAttribute('src');
      tempVid.load();
    };

    const drawFrame = () => {
      try {
        const w = tempVid.videoWidth || 320;
        const h = tempVid.videoHeight || 180;
        if (w > 0 && h > 0) {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 360 / w);
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(tempVid, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
            if (dataUrl.startsWith('data:image/')) {
              setLocalPosters((prev) => ({ ...prev, [vidId]: dataUrl }));
            }
          }
        }
      } catch {
        // Cross-origin URLs without CORS canvas headers simply keep fallback poster icon
      } finally {
        cleanup();
      }
    };

    timer = window.setTimeout(cleanup, 2000);
    tempVid.onloadeddata = () => {
      if (tempVid.duration && Number.isFinite(tempVid.duration) && tempVid.duration > 0.1) {
        try {
          tempVid.currentTime = Math.min(0.15, tempVid.duration / 2);
          return;
        } catch {
          // Fall through to immediate draw
        }
      }
      drawFrame();
    };
    tempVid.onseeked = drawFrame;
    tempVid.onerror = cleanup;
    tempVid.src = mediaUrl;
  };

  // Hydrate persisted local video files from IndexedDB (when no cloud/serverUrl exists)
  useEffect(() => {
    let cancelled = false;

    const hydrateBlobs = async () => {
      const serverVideosNeedingPoster = videos.filter(
        (v) => v.serverUrl && isServerMediaPath(v.serverUrl) && !v.thumbnailUrl && !localPosters[v.id],
      );
      for (const vid of serverVideosNeedingPoster) {
        if (vid.serverUrl) capturePosterFrame(vid.id, vid.serverUrl);
      }

      const localVideos = videos.filter(
        (v) =>
          (v.sourceType === 'local' || Boolean(v.hasLocalBlob) || v.url.startsWith('blob:')) &&
          !v.serverUrl &&
          !isServerMediaPath(v.url),
      );
      for (const vid of localVideos) {
        if (blobUrlsRef.current[vid.id]) continue;

        setHydratingLocalIds((prev) => (prev[vid.id] ? prev : { ...prev, [vid.id]: true }));
        const blob = await getLocalVideoBlob(vid.id);
        if (cancelled) return;

        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          blobUrlsRef.current = { ...blobUrlsRef.current, [vid.id]: objUrl };
          setLocalBlobUrls((prev) => ({ ...prev, [vid.id]: objUrl }));
          capturePosterFrame(vid.id, objUrl);
          setMissingLocalIds((prev) => {
            if (!prev[vid.id]) return prev;
            const next = { ...prev };
            delete next[vid.id];
            return next;
          });
        } else if (!vid.url.startsWith('data:video/')) {
          setMissingLocalIds((prev) => ({ ...prev, [vid.id]: true }));
        }

        setHydratingLocalIds((prev) => {
          if (!prev[vid.id]) return prev;
          const next = { ...prev };
          delete next[vid.id];
          return next;
        });
      }
    };

    void hydrateBlobs();
    return () => {
      cancelled = true;
    };
  }, [videos]);

  // Stop any playing video and release blob object URLs on unmount
  useEffect(() => {
    return () => {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
      Object.values(blobUrlsRef.current).forEach((objUrl) => {
        if (objUrl.startsWith('blob:')) URL.revokeObjectURL(objUrl);
      });
      if (unsubmittedPreviewRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(unsubmittedPreviewRef.current);
      }
    };
  }, []);

  // Keep activeVideoId valid if videos change externally (e.g., deleted in Content Manager)
  useEffect(() => {
    if (activeVideoId && !videos.some((v) => v.id === activeVideoId)) {
      activePlayableRef.current = null;
      loadedVideoKeyRef.current = '';
      pendingAutoPlayRef.current = false;
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
      setActiveVideoId(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackError('');
    }
  }, [videos, activeVideoId]);

  const resolvePlayableVideoUrl = (v: VideoEntry): string => {
    if (blobUrlsRef.current[v.id]) return blobUrlsRef.current[v.id];
    if (v.serverUrl && isServerMediaPath(v.serverUrl)) return v.serverUrl;
    const isLocal = v.sourceType === 'local' || Boolean(v.hasLocalBlob) || v.url.startsWith('blob:');
    if (isLocal) {
      if (isServerMediaPath(v.url) || v.url.startsWith('data:video/') || v.url.startsWith('http')) {
        return v.url;
      }
      return '';
    }
    return v.url;
  };

  const resolvedVideos = useMemo(
    () =>
      videos.map((v) => {
        const isLocal = v.sourceType === 'local' || Boolean(v.hasLocalBlob) || v.url.startsWith('blob:');
        const serverFallback =
          (v.serverUrl && isServerMediaPath(v.serverUrl) ? v.serverUrl : '') ||
          (isServerMediaPath(v.url) || v.url.startsWith('data:video/') ? v.url : '');
        const hydrated = localBlobUrls[v.id] ?? serverFallback;
        return {
          ...v,
          playableUrl: isLocal ? hydrated : v.serverUrl || v.url,
          posterUrl: v.thumbnailUrl || localPosters[v.id] || '',
          isHydrating: isLocal && !hydrated && Boolean(hydratingLocalIds[v.id]),
          isMissingLocal: isLocal && !hydrated && Boolean(missingLocalIds[v.id]),
        };
      }),
    [videos, localBlobUrls, localPosters, hydratingLocalIds, missingLocalIds],
  );

  const activeVideo = useMemo(
    () => resolvedVideos.find((v) => v.id === activeVideoId) ?? null,
    [resolvedVideos, activeVideoId],
  );

  const activeYouTubeSrc = useMemo(() => {
    if (!activeVideo || activeVideo.sourceType !== 'youtube' || !activeVideo.embedUrl) {
      return '';
    }
    const base = activeVideo.embedUrl;
    const originPart =
      typeof window !== 'undefined' && window.location?.origin
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    const autoPart = youtubeAutoPlay ? '&autoplay=1' : '';
    return `${base}${originPart}${autoPart}`;
  }, [activeVideo, youtubeAutoPlay]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    videos.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return Array.from(set);
  }, [videos]);

  const filteredVideos = useMemo(() => {
    if (activeCategory === 'All') return resolvedVideos;
    return resolvedVideos.filter((v) => v.category === activeCategory);
  }, [resolvedVideos, activeCategory]);

  const unloadVideoElement = () => {
    const el = videoRef.current;
    activePlayableRef.current = null;
    loadedVideoKeyRef.current = '';
    if (!el) return;
    el.pause();
    if (el.hasAttribute('src')) {
      el.removeAttribute('src');
      el.load();
    }
  };

  const loadAndPlayHtml5Video = (vidId: string, playableUrl: string, shouldPlay: boolean) => {
    const el = videoRef.current;
    if (!el || !playableUrl) return;

    const targetKey = `${vidId}|${playableUrl}`;
    activePlayableRef.current = { id: vidId, url: playableUrl };

    if (loadedVideoKeyRef.current !== targetKey) {
      el.pause();
      el.src = playableUrl;
      el.currentTime = 0;
      el.load();
      loadedVideoKeyRef.current = targetKey;
    } else if (el.ended) {
      el.currentTime = 0;
    }

    el.volume = muted ? 0 : volume;
    el.muted = muted;

    if (!shouldPlay) return;

    pendingAutoPlayRef.current = true;
    const seq = ++playSeqRef.current;
    void el
      .play()
      .then(() => {
        if (seq === playSeqRef.current) {
          pendingAutoPlayRef.current = false;
          setIsPlaying(true);
          setPlaybackError('');
        }
      })
      .catch((err: unknown) => {
        if (seq !== playSeqRef.current) return;
        const errName = err instanceof DOMException ? err.name : '';
        // If load() just started buffering, onCanPlay will fulfill pendingAutoPlayRef
        if (errName === 'AbortError') return;
        pendingAutoPlayRef.current = false;
        setIsPlaying(false);
        if (errName !== 'NotAllowedError') {
          setPlaybackError(
            'Unable to play this video source. Please verify the link is a valid MP4/WebM/OGG file or re-upload the video.',
          );
        }
      });
  };

  // Sync volume & mute to whichever active player is mounted
  useEffect(() => {
    const el = videoRef.current;
    if (el) {
      el.volume = muted ? 0 : volume;
      el.muted = muted;
    }
    if (activeVideo?.sourceType === 'youtube' && iframeRef.current?.contentWindow) {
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
  }, [volume, muted, activeVideo?.id, activeVideo?.sourceType]);

  // Keep persistent HTML5 <video> synced when a video is added or hydrated asynchronously
  useEffect(() => {
    if (!activeVideo || activeVideo.sourceType === 'youtube') {
      unloadVideoElement();
      return;
    }

    if (!activeVideo.playableUrl) {
      unloadVideoElement();
      if (activeVideo.isMissingLocal) {
        pendingAutoPlayRef.current = false;
        setIsPlaying(false);
        setPlaybackError(
          'This uploaded video file is no longer available in browser storage. Please re-upload it.',
        );
      }
      return;
    }

    const targetKey = `${activeVideo.id}|${activeVideo.playableUrl}`;
    if (loadedVideoKeyRef.current !== targetKey) {
      loadAndPlayHtml5Video(activeVideo.id, activeVideo.playableUrl, pendingAutoPlayRef.current);
    }
  }, [
    activeVideo?.id,
    activeVideo?.playableUrl,
    activeVideo?.sourceType,
    activeVideo?.isMissingLocal,
  ]);

  const stopCurrentVideoPlayback = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
        '*',
      );
    }
  };

  const closePlayerStage = () => {
    stopCurrentVideoPlayback();
    unloadVideoElement();
    pendingAutoPlayRef.current = false;
    setYoutubeAutoPlay(false);
    setActiveVideoId(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError('');
  };

  const handleLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so re-selecting the same or another file always fires onChange
    e.target.value = '';
    if (!file) return;
    if (!isAcceptedVideoFile(file)) {
      setError('Please select a valid video file (MP4, WebM, MOV, OGG).');
      return;
    }
    if (localPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalFile(file);
    setLocalPreviewUrl(objectUrl);
    setUrl('');
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenUrl = localPreviewUrl || url.trim();
    const validation = validateVideoInput({
      title,
      description,
      category,
      url: chosenUrl,
      isLocal: Boolean(localFile),
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    const entry = validation.entry;
    if (localFile && localPreviewUrl) {
      const saved = await saveLocalVideoBlob(entry.id, localFile);
      if (!saved) {
        setError('Could not save this video file in browser storage. Please try a smaller file.');
        return;
      }
      blobUrlsRef.current = { ...blobUrlsRef.current, [entry.id]: localPreviewUrl };
      setLocalBlobUrls((prev) => ({ ...prev, [entry.id]: localPreviewUrl }));
      capturePosterFrame(entry.id, localPreviewUrl);
    }

    stopCurrentVideoPlayback();
    pendingAutoPlayRef.current = false;
    setYoutubeAutoPlay(false);

    onSaveVideo(entry);
    if (activeCategory !== 'All' && entry.category !== activeCategory) {
      setActiveCategory('All');
    }

    setTitle('');
    setDescription('');
    setCategory('Memories');
    setUrl('');
    setLocalFile(null);
    setLocalPreviewUrl('');
    setError('');
    setShowAdd(false);
    setActiveVideoId(entry.id);
    setPlaybackError('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    triggerEffect('stars', 50, 40);
  };

  const selectVideoToPlay = (vidId: string) => {
    const target = videos.find((v) => v.id === vidId);
    if (!target) return;

    stopCurrentVideoPlayback();
    onMediaPlaybackStart?.();
    playSeqRef.current += 1;
    setActiveVideoId(vidId);
    setPlaybackError('');
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    if (target.sourceType === 'youtube' || target.sourceType === 'embed') {
      mediaCoordinator.notifyPlay(
        target.sourceType === 'youtube' ? 'video-gallery-yt' : 'video-gallery-embed',
      );
      unloadVideoElement();
      pendingAutoPlayRef.current = false;
      setYoutubeAutoPlay(target.sourceType === 'youtube');
      setYtReplayNonce((n) => n + 1);
      setIsPlaying(true);
    } else {
      setYoutubeAutoPlay(false);
      const urlToPlay = resolvePlayableVideoUrl(target);
      if (urlToPlay) {
        mediaCoordinator.notifyPlay('video-gallery-html5');
        loadAndPlayHtml5Video(target.id, urlToPlay, true);
      } else if (missingLocalIds[target.id]) {
        unloadVideoElement();
        pendingAutoPlayRef.current = false;
        setPlaybackError(
          'This uploaded video file is no longer available in browser storage. Please re-upload it.',
        );
      } else {
        unloadVideoElement();
        pendingAutoPlayRef.current = true;
      }
    }

    triggerEffect('stars', 50, 35);
    playerStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const togglePlayPause = () => {
    if (!activeVideo) return;
    setPlaybackError('');

    if (activeVideo.sourceType === 'youtube') {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        const nextPlaying = !isPlaying;
        if (nextPlaying) {
          mediaCoordinator.notifyPlay('video-gallery-yt');
          onMediaPlaybackStart?.();
        }
        win.postMessage(
          JSON.stringify({
            event: 'command',
            func: nextPlaying ? 'playVideo' : 'pauseVideo',
            args: [],
          }),
          '*',
        );
        setIsPlaying(nextPlaying);
      }
      return;
    }

    if (activeVideo.isMissingLocal || !activeVideo.playableUrl) {
      setPlaybackError(
        activeVideo.isMissingLocal
          ? 'This uploaded video file is no longer available in browser storage. Please re-upload it.'
          : 'Unable to load this video source.',
      );
      return;
    }

    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      mediaCoordinator.notifyPlay('video-gallery-html5');
      onMediaPlaybackStart?.();
      loadAndPlayHtml5Video(activeVideo.id, activeVideo.playableUrl, true);
    } else {
      pendingAutoPlayRef.current = false;
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = () => {
    if (!activeVideo) return;
    setPlaybackError('');
    onMediaPlaybackStart?.();

    if (activeVideo.sourceType === 'youtube') {
      mediaCoordinator.notifyPlay('video-gallery-yt');
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [0, true] }),
          '*',
        );
        win.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*',
        );
      }
      setYoutubeAutoPlay(true);
      setYtReplayNonce((n) => n + 1);
      setIsPlaying(true);
      return;
    }

    if (!activeVideo.playableUrl) {
      setPlaybackError('Unable to replay this video source.');
      return;
    }

    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    loadAndPlayHtml5Video(activeVideo.id, activeVideo.playableUrl, true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    if (videoRef.current) {
      videoRef.current.currentTime = val;
    }
  };

  const requestFullscreen = () => {
    const container = playerStageRef.current;
    const vidEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (container && container.requestFullscreen) {
      void container.requestFullscreen().catch(() => {
        vidEl?.webkitEnterFullscreen?.();
      });
    } else if (vidEl?.webkitEnterFullscreen) {
      vidEl.webkitEnterFullscreen();
    }
  };

  const handleDelete = (id: string) => {
    if (activeVideoId === id) {
      stopCurrentVideoPlayback();
      unloadVideoElement();
      pendingAutoPlayRef.current = false;
      setActiveVideoId(null);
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
    setLocalPosters((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    void deleteLocalVideoBlob(id);
    onDeleteVideo(id);
  };

  return (
    <SectionFrame
      section="video-gallery"
      title="Video Gallery"
      subtitle={
        readOnly
          ? 'Watch curated video memories with full playback controls.'
          : 'Add YouTube links, direct MP4/WebM URLs, or upload local videos with full playback controls.'
      }
      onClose={onClose}
      hasUnsavedChanges={isAddFormDirty}
      onQuickAdd={readOnly ? undefined : () => setShowAdd((prev) => !prev)}
      quickAddLabel={showAdd ? 'Hide Form' : 'Add Video'}
      triggerEffect={triggerEffect}
    >
      <ConfirmCloseDialog
        open={confirmDiscardAdd}
        title="Discard Video Draft?"
        message="You have an unsaved video draft in the form. Discard it?"
        onConfirm={() => {
          setConfirmDiscardAdd(false);
          setTitle('');
          setDescription('');
          setUrl('');
          if (localPreviewUrl.startsWith('blob:')) URL.revokeObjectURL(localPreviewUrl);
          setLocalFile(null);
          setLocalPreviewUrl('');
          setShowAdd(false);
          setError('');
        }}
        onCancel={() => setConfirmDiscardAdd(false)}
      />
      {/* Add Video Form */}
      {!readOnly && showAdd && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mb-8 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">Add a Video</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vid-title" className="block text-xs font-medium text-[var(--t-accent)]">
                Video Title
              </label>
              <input
                id="vid-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter video title"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="vid-category" className="block text-xs font-medium text-[var(--t-accent)]">
                Category
              </label>
              <input
                id="vid-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Celebrations, Travel, Moments"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vid-url" className="block text-xs font-medium text-[var(--t-accent)]">
                Video / Social Media Link (YouTube, TikTok, Instagram, Facebook, X, Pinterest, MP4, Web)
              </label>
              <input
                id="vid-url"
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (localPreviewUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(localPreviewUrl);
                  }
                  setLocalFile(null);
                  setLocalPreviewUrl('');
                  if (error) setError('');
                }}
                placeholder="Paste YouTube, TikTok, Instagram, Facebook, X, Pinterest, or .mp4 URL"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="vid-upload" className="block text-xs font-medium text-[var(--t-accent)]">
                Or Upload Local Video File
              </label>
              <label
                htmlFor="vid-upload"
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                <span className="truncate">
                  {localFile ? localFile.name : 'Choose video file (MP4, WebM, MOV)'}
                </span>
                <input
                  id="vid-upload"
                  type="file"
                  accept="video/*"
                  onChange={handleLocalFile}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="vid-desc" className="block text-xs font-medium text-[var(--t-accent)]">
              Description (optional)
            </label>
            <textarea
              id="vid-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a short description..."
              className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
            />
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
                if (isAddFormDirty) {
                  setConfirmDiscardAdd(true);
                  return;
                }
                setShowAdd(false);
                setError('');
              }}
              className="min-h-[38px] rounded-xl border border-[var(--t-border)] px-4 py-2 text-xs font-medium text-[var(--t-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[38px] rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              Save Video
            </button>
          </div>
        </form>
      )}

      {/* Responsive Video Player Stage — keeps a single persistent HTML5 <video> element for reliable playback */}
      <div
        ref={playerStageRef}
        data-testid="video-player-stage"
        data-active-video-id={activeVideo?.id ?? ''}
        className={
          activeVideo
            ? 'mb-8 overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-[#141115] text-[#FFF9F2] shadow-lg'
            : 'hidden'
        }
      >
        {activeVideo && (
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#1D171B] px-4 py-2.5">
            <button
              type="button"
              onClick={closePlayerStage}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D8B878]/40 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FFF9F2] hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#D8B878]" />
              <span>Back to Videos</span>
            </button>
            <p className="hidden truncate text-xs font-medium text-[#FFF9F2]/80 sm:block">
              {activeVideo.title}
            </p>
            <button
              type="button"
              onClick={closePlayerStage}
              aria-label="Close video player"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FFF9F2] hover:bg-white/15"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        )}
        <div className="relative aspect-video w-full bg-black">
          <video
            ref={videoRef}
            playsInline
            preload="metadata"
            controls
            onPlay={() => {
              mediaCoordinator.notifyPlay('video-gallery-html5');
              onMediaPlaybackStart?.();
              setIsPlaying(true);
              setPlaybackError('');
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0);
              setPlaybackError('');
            }}
            onCanPlay={(e) => {
              if (pendingAutoPlayRef.current && activePlayableRef.current) {
                pendingAutoPlayRef.current = false;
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
                    // Ignore autoplay policy rejections; Play button remains ready
                  });
              }
            }}
            onError={() => {
              if (!activePlayableRef.current) return;
              pendingAutoPlayRef.current = false;
              setIsPlaying(false);
              setPlaybackError(
                'Unable to play this video source. Please verify the link is a direct MP4/WebM file or re-upload the video.',
              );
            }}
            className={
              activeVideo &&
              activeVideo.sourceType !== 'youtube' &&
              activeVideo.sourceType !== 'embed' &&
              Boolean(activeVideo.playableUrl)
                ? 'h-full w-full bg-black object-contain'
                : 'hidden'
            }
          />

          {activeVideo?.sourceType === 'embed' && (
            <UniversalMediaPlayer
              url={activeVideo.url}
              embedUrl={activeVideo.embedUrl}
              sourceType={activeVideo.sourceType}
              title={activeVideo.title}
              onPlaybackStart={onMediaPlaybackStart}
              className="h-full w-full rounded-none border-0"
            />
          )}

          {activeVideo?.sourceType === 'youtube' && activeYouTubeSrc && (
            <iframe
              key={`${activeVideo.id}-${ytReplayNonce}`}
              ref={iframeRef}
              src={activeYouTubeSrc}
              title={activeVideo.title}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              className="h-full w-full border-0"
            />
          )}

          {activeVideo?.sourceType === 'youtube' && !activeYouTubeSrc && (
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-sm text-[#F6DDE5]">
              <AlertCircle className="mb-2 h-7 w-7 text-[#D8B878]" />
              <p role="alert">Unable to build a valid YouTube player for this video link.</p>
            </div>
          )}

          {activeVideo &&
            activeVideo.sourceType !== 'youtube' &&
            activeVideo.sourceType !== 'embed' &&
            !activeVideo.playableUrl &&
            activeVideo.isHydrating && (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-sm text-[#FFF9F2]/80">
                <Film className="mb-2 h-7 w-7 animate-pulse text-[#D8B878]" />
                <p>Loading saved video...</p>
              </div>
            )}

          {activeVideo &&
            activeVideo.sourceType !== 'youtube' &&
            activeVideo.sourceType !== 'embed' &&
            !activeVideo.playableUrl &&
            !activeVideo.isHydrating && (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-sm text-[#F6DDE5]">
                <AlertCircle className="mb-2 h-7 w-7 text-[#D8B878]" />
                <p role="alert">
                  {activeVideo.isMissingLocal
                    ? 'This uploaded video file is no longer available in browser storage. Please re-upload it.'
                    : 'Unable to load this video source.'}
                </p>
              </div>
            )}
        </div>

        {activeVideo && (
          <div className="space-y-3 bg-[#1D171B] px-4 py-4 sm:px-6">
            {/* Unified Responsive Playback Controls Bar */}
            {activeVideo.sourceType !== 'youtube' && (
              <div className="flex items-center gap-3">
                <span className="text-[11px] tabular-nums text-[#FFF9F2]/75">
                  {formatAudioTime(currentTime)}
                </span>
                <input
                  type="range"
                  aria-label="Video progress"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  disabled={!activeVideo.playableUrl}
                  onChange={handleSeek}
                  className="flex-1 accent-[#D8B878]"
                />
                <span className="text-[11px] tabular-nums text-[#FFF9F2]/75">
                  {formatAudioTime(duration)}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-wider uppercase text-[#D8B878]">
                  {activeVideo.category} ·{' '}
                  {activeVideo.sourceType === 'youtube'
                    ? 'YouTube'
                    : activeVideo.sourceType === 'local'
                      ? 'Uploaded File'
                      : 'Direct Video'}
                </p>
                <h3 className="mt-0.5 truncate font-serif text-xl font-semibold sm:text-2xl">
                  {activeVideo.title}
                </h3>
                {activeVideo.description && (
                  <p className="mt-0.5 text-xs text-[#FFF9F2]/75">{activeVideo.description}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  disabled={activeVideo.sourceType !== 'youtube' && !activeVideo.playableUrl}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D8B878] px-3.5 py-1.5 text-xs font-semibold text-[#1D171B] disabled:opacity-40 hover:opacity-90"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  disabled={activeVideo.sourceType !== 'youtube' && !activeVideo.playableUrl}
                  aria-label="Replay video"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D8B878]/50 px-3 py-1.5 text-xs font-medium text-[#FFF9F2] disabled:opacity-40 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>

                <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute video' : 'Mute video'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#FFF9F2] hover:bg-white/10"
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5 text-[#D8B878]" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <input
                    type="range"
                    aria-label="Video volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      const nextVol = Number(e.target.value);
                      setVolume(nextVol);
                      setMuted(nextVol === 0);
                    }}
                    className="w-16 accent-[#D8B878] sm:w-20"
                  />
                </div>

                <button
                  type="button"
                  onClick={requestFullscreen}
                  aria-label="Fullscreen video"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D8B878]/50 px-3.5 py-1.5 text-xs font-medium text-[#FFF9F2] hover:bg-white/10"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Fullscreen</span>
                </button>
              </div>
            </div>

            {playbackError && (
              <p role="alert" className="text-xs font-medium text-[#F6DDE5]">
                {playbackError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      {videos.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-[var(--t-surface-soft)] p-1.5 w-fit">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeCategory === cat
                  ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                  : 'text-[var(--t-text)] hover:bg-[var(--t-surface)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Empty State or Responsive Video Cards */}
      {videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--t-surface-alt)] text-[var(--t-accent)]">
            <Film className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-serif text-2xl font-semibold text-[var(--t-accent)]">
            Your Video Gallery is empty
          </h3>
          <p className="mt-1 max-w-md text-sm text-[var(--t-text-muted)]">
            {readOnly
              ? 'No videos have been added to this keepsake yet.'
              : 'Add YouTube links, direct MP4/WebM URLs, or upload personal video files whenever you are ready.'}
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Video</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((vid) => {
            const isSelected = vid.id === activeVideoId;
            return (
              <article
                key={vid.id}
                data-video-id={vid.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[var(--t-surface)] shadow-xs transition hover:shadow-md ${
                  isSelected
                    ? 'border-[var(--t-gold)] ring-2 ring-[var(--t-gold)]/40'
                    : 'border-[var(--t-border)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectVideoToPlay(vid.id)}
                  aria-label={`Play ${vid.title}`}
                  className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#2B2027] via-[#46353B] to-[#653B4A]"
                >
                  {vid.posterUrl ? (
                    <img
                      src={vid.posterUrl}
                      alt={vid.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-[#FFF9F2]/85">
                      <Film className="h-8 w-8 text-[#D8B878]" />
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/40">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#D8B878] bg-[#FFF9F2]/95 text-[#653B4A] shadow-md transition-transform group-hover:scale-105">
                      <Play className="ml-0.5 h-5 w-5" />
                    </span>
                  </div>
                </button>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-xs font-medium text-[var(--t-secondary)]">{vid.category}</p>
                    <h3 className="mt-0.5 font-serif text-xl font-semibold text-[var(--t-accent)]">
                      {vid.title}
                    </h3>
                    {vid.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--t-text-muted)]">
                        {vid.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--t-border)] pt-3">
                    <button
                      type="button"
                      onClick={() => selectVideoToPlay(vid.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-accent)] hover:underline"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{isSelected ? 'Selected' : 'Play Video'}</span>
                    </button>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => handleDelete(vid.id)}
                        aria-label={`Delete video ${vid.title}`}
                        className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SectionFrame>
  );
};
