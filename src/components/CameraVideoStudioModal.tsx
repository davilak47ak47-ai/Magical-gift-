import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  Download,
  FlipHorizontal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Video,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { CreatorIntroVideo, GiftStoreState, PhotoEditAdjustments, PhotoFilterId } from '../types/gift';
import { DEFAULT_CHAT_EXPERIENCE } from '../utils/backgroundPresets';
import {
  createId,
  formatAudioTime,
  upsertPhoto,
  upsertVideo,
} from '../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import {
  LOCAL_INTRO_VIDEO_IDB_KEY,
  LOCAL_INTRO_VIDEO_MARKER,
  saveLocalVideoBlob,
} from '../utils/mediaDb';
import {
  requestCameraPermissionStream,
  stopMediaStream,
  type MediaPermissionGuide,
} from '../utils/mediaPermissions';
import {
  PHOTO_FILTERS,
  createDefaultPhotoRecipe,
  getPhotoFilterDef,
  renderPhotoRecipeToCanvas,
} from '../utils/photoEditorEngine';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { PhotoEditorModal } from './PhotoEditorModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  initialDestination?: CaptureDestination;
}

export type CaptureDestination =
  | 'intro-video'
  | 'video-gallery'
  | 'photo-gallery'
  | 'chat'
  | 'gift-box'
  | 'final-surprise';

type FrameStyle = CreatorIntroVideo['frameStyle'];

export const CameraVideoStudioModal: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
  initialDestination = 'intro-video',
}) => {
  const [mode, setMode] = useState<'video' | 'photo'>('video');
  const [destination, setDestination] = useState<CaptureDestination>(initialDestination);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [qualityPreset, setQualityPreset] = useState<'standard' | 'hd'>('hd');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState<boolean | null>(null);

  const [permissionState, setPermissionState] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [cameraError, setCameraError] = useState('');
  const [permissionGuide, setPermissionGuide] = useState<MediaPermissionGuide | null>(null);
  const [showPermissionHelp, setShowPermissionHelp] = useState(true);
  const [requestingCamera, setRequestingCamera] = useState(false);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<'close' | 'retake' | null>(null);

  // Live capture state
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Captured result + Personal Video Studio editor state
  const [liveFilterId, setLiveFilterId] = useState<PhotoFilterId>('natural');
  const [capturedPhotoDataUrl, setCapturedPhotoDataUrl] = useState('');
  const [capturedPhotoOriginalDataUrl, setCapturedPhotoOriginalDataUrl] = useState('');
  const [capturedPhotoRecipe, setCapturedPhotoRecipe] = useState<PhotoEditAdjustments>(
    () => createDefaultPhotoRecipe(),
  );
  const [photoEditorOpen, setPhotoEditorOpen] = useState(false);
  const [capturedVideoBlob, setCapturedVideoBlob] = useState<Blob | null>(null);
  const [capturedVideoUrl, setCapturedVideoUrl] = useState('');
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(0);
  const [titleDraft, setTitleDraft] = useState('Personal Greeting');
  const [captionOverlay, setCaptionOverlay] = useState('');
  const [frameStyle, setFrameStyle] = useState<FrameStyle>('gold-luxury');
  const [stickerBadge, setStickerBadge] = useState('');
  const [bgMusicUrl, setBgMusicUrl] = useState('');
  const [videoVolume, setVideoVolume] = useState(1);
  const [musicVolume, setMusicVolume] = useState(0.3);
  const [targetGiftId, setTargetGiftId] = useState(store.gifts[0]?.id || 'gift_box_1');
  const [savedNotice, setSavedNotice] = useState('');

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const mixAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setDestination(initialDestination);
  }, [initialDestination]);

  useMediaPlaybackSync('camera-studio-preview', previewVideoRef, () => {
    previewVideoRef.current?.pause();
    mixAudioRef.current?.pause();
  });

  const stopStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      setIsRecording(false);
      setIsPaused(false);
      setPendingConfirmAction(null);
    }
    return () => {
      stopStream();
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
    };
  }, [capturedVideoUrl]);

  const startCamera = async (requestedFacing = facingMode) => {
    setCameraError('');
    setPermissionGuide(null);
    setRequestingCamera(true);
    stopStream();

    const result = await requestCameraPermissionStream({
      audio: mode === 'video',
      facingMode: requestedFacing,
    });
    setRequestingCamera(false);

    if (!result.ok) {
      setPermissionState('denied');
      setPermissionGuide(result.guide);
      setCameraError(result.guide.reason);
      return;
    }

    const stream = result.stream;
    streamRef.current = stream;
    setPermissionState('granted');
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = stream;
      await liveVideoRef.current.play().catch(() => {});
    }

    if (!result.audioIncluded && mode === 'video') {
      setCameraError('Camera is ready (microphone unavailable — recording video only).');
    }

    const track = stream.getVideoTracks()[0];
    const caps = track?.getCapabilities ? (track.getCapabilities() as { torch?: boolean }) : {};
    setTorchSupported(Boolean(caps.torch));
    setTorchOn(false);
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (permissionState === 'granted') {
      void startCamera(nextFacing);
    }
  };

  const capturePhoto = () => {
    const video = liveVideoRef.current;
    if (!video || !video.videoWidth) return;

    // 1. Capture raw unedited frame for non-destructive Photo Studio re-editing
    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = video.videoWidth;
    rawCanvas.height = video.videoHeight;
    const rawCtx = rawCanvas.getContext('2d');
    if (!rawCtx) return;
    if (facingMode === 'user') {
      rawCtx.translate(rawCanvas.width, 0);
      rawCtx.scale(-1, 1);
    }
    rawCtx.drawImage(video, 0, 0, rawCanvas.width, rawCanvas.height);
    const originalUrl = rawCanvas.toDataURL('image/jpeg', 0.92);

    // 2. Apply active live photo filter recipe via Photo Editor Engine
    const baseRecipe: PhotoEditAdjustments = {
      ...createDefaultPhotoRecipe(),
      filterId: liveFilterId,
      filterIntensity: liveFilterId === 'natural' ? 85 : 90,
    };
    const filteredCanvas =
      liveFilterId === 'natural'
        ? rawCanvas
        : renderPhotoRecipeToCanvas(rawCanvas, baseRecipe, 1920);
    const ctx = filteredCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (frameStyle === 'gold-luxury') {
        ctx.strokeStyle = '#D8B878';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, filteredCanvas.width - 14, filteredCanvas.height - 14);
      } else if (frameStyle === 'romantic-rose') {
        ctx.strokeStyle = '#E598B2';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, filteredCanvas.width - 14, filteredCanvas.height - 14);
      }
      if (captionOverlay.trim()) {
        ctx.fillStyle = 'rgba(20, 12, 16, 0.68)';
        ctx.fillRect(0, filteredCanvas.height - 54, filteredCanvas.width, 54);
        ctx.fillStyle = '#FFF9F4';
        ctx.font = 'bold 22px serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${captionOverlay.trim()} ${stickerBadge}`.trim(),
          filteredCanvas.width / 2,
          filteredCanvas.height - 20,
        );
      }
    }

    setCapturedPhotoOriginalDataUrl(originalUrl);
    setCapturedPhotoRecipe(baseRecipe);
    setCapturedPhotoDataUrl(filteredCanvas.toDataURL('image/jpeg', 0.92));
  };

  const startRecordingVideo = () => {
    if (!streamRef.current || typeof MediaRecorder === 'undefined') {
      setCameraError('Video recording is not supported in this browser.');
      return;
    }
    mediaCoordinator.notifyPlay('camera-studio-recording');
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current);
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
      if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
      const url = URL.createObjectURL(blob);
      setCapturedVideoBlob(blob);
      setCapturedVideoUrl(url);
      setIsRecording(false);
      setIsPaused(false);
    };
    recorderRef.current = recorder;
    setElapsedSec(0);
    recorder.start(300);
    setIsRecording(true);
    setIsPaused(false);
    timerRef.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
  };

  const togglePauseRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (isPaused) {
      rec.resume();
      setIsPaused(false);
    } else {
      rec.pause();
      setIsPaused(true);
    }
  };

  const stopRecordingVideo = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleSaveIntoGift = async () => {
    if (mode === 'photo' && capturedPhotoDataUrl) {
      const picId = createId('pic');
      if (destination === 'chat') {
        const msgId = createId('cmsg');
        setStore((prev) => ({
          ...prev,
          chatExperience: {
            ...(prev.chatExperience ?? DEFAULT_CHAT_EXPERIENCE),
            enabled: true,
            messages: [
              ...(prev.chatExperience?.messages ?? []),
              {
                id: msgId,
                senderRole: 'sender',
                senderName: prev.welcome.creatorName || 'Me',
                kind: 'photo',
                text: captionOverlay.trim() || titleDraft,
                mediaUrl: capturedPhotoDataUrl,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        }));
      } else if (destination === 'gift-box') {
        setStore((prev) => ({
          ...prev,
          gifts: prev.gifts.map((g) =>
            g.id === targetGiftId
              ? { ...g, imageUrl: capturedPhotoDataUrl, message: g.message || captionOverlay.trim() }
              : g,
          ),
        }));
      } else {
        setStore((prev) => ({
          ...prev,
          photos: upsertPhoto(prev.photos, {
            id: picId,
            caption: captionOverlay.trim() || titleDraft || 'Captured Moment',
            imageUrl: capturedPhotoDataUrl,
            originalImageUrl: capturedPhotoOriginalDataUrl || capturedPhotoDataUrl,
            editRecipe: capturedPhotoRecipe,
            dateLabel: new Date().toLocaleDateString(),
          }),
        }));
      }
      setSavedNotice('Photo saved into your surprise!');
      window.setTimeout(() => {
        setSavedNotice('');
        onClose();
      }, 950);
      return;
    }

    if (mode === 'video' && capturedVideoBlob) {
      if (destination === 'intro-video') {
        await saveLocalVideoBlob(LOCAL_INTRO_VIDEO_IDB_KEY, capturedVideoBlob);
        setStore((prev) => ({
          ...prev,
          welcome: {
            ...prev.welcome,
            introVideo: {
              enabled: true,
              title: titleDraft.trim() || 'Personal Video Greeting',
              message: captionOverlay.trim() || undefined,
              url: LOCAL_INTRO_VIDEO_MARKER,
              hasLocalBlob: true,
              trimStartSec,
              trimEndSec: trimEndSec > trimStartSec ? trimEndSec : undefined,
              captionOverlay: `${captionOverlay.trim()} ${stickerBadge}`.trim() || undefined,
              frameStyle,
              musicUrl: bgMusicUrl || undefined,
              videoVolume,
              musicVolume,
            },
          },
        }));
      } else if (destination === 'chat') {
        const msgId = createId('cmsg');
        await saveLocalVideoBlob(msgId, capturedVideoBlob);
        setStore((prev) => ({
          ...prev,
          chatExperience: {
            ...(prev.chatExperience ?? DEFAULT_CHAT_EXPERIENCE),
            enabled: true,
            messages: [
              ...(prev.chatExperience?.messages ?? []),
              {
                id: msgId,
                senderRole: 'sender',
                senderName: prev.welcome.creatorName || 'Me',
                kind: 'video',
                text: captionOverlay.trim() || titleDraft,
                hasLocalMediaBlob: true,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        }));
      } else {
        const vidId = createId('vid');
        await saveLocalVideoBlob(vidId, capturedVideoBlob);
        setStore((prev) => ({
          ...prev,
          videos: upsertVideo(prev.videos, {
            id: vidId,
            title: titleDraft.trim() || 'Recorded Personal Video',
            description: captionOverlay.trim() || 'Recorded inside Moja Personal Video Studio',
            category: destination === 'final-surprise' ? 'Final Surprise' : 'Personal Recording',
            sourceType: 'local',
            url: '',
            hasLocalBlob: true,
            createdAt: new Date().toISOString(),
          }),
        }));
      }
      setSavedNotice('Personal video saved directly into your surprise!');
      window.setTimeout(() => {
        setSavedNotice('');
        onClose();
      }, 950);
    }
  };

  const frameBorderClass =
    frameStyle === 'gold-luxury'
      ? 'ring-4 ring-[#D8B878]'
      : frameStyle === 'polaroid'
        ? 'border-[10px] border-white bg-white shadow-xl'
        : frameStyle === 'romantic-rose'
          ? 'ring-4 ring-rose-400'
          : '';

  const hasUnsavedCapture = Boolean(
    isRecording || capturedPhotoDataUrl || capturedVideoBlob,
  );
  const isPostCapture = Boolean(capturedVideoUrl || capturedPhotoDataUrl);

  const resetCaptureAndRestart = () => {
    setCapturedPhotoDataUrl('');
    setCapturedPhotoOriginalDataUrl('');
    setCapturedPhotoRecipe(createDefaultPhotoRecipe());
    setCapturedVideoBlob(null);
    if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
    setCapturedVideoUrl('');
    void startCamera(facingMode);
  };

  const attemptClose = () => {
    if (hasUnsavedCapture && !savedNotice) {
      setPendingConfirmAction('close');
    } else {
      stopStream();
      onClose();
    }
  };

  const handleHeaderBack = () => {
    if (isPostCapture) {
      setPendingConfirmAction('retake');
      return;
    }
    attemptClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="vellum-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleHeaderBack}
                  aria-label={isPostCapture ? 'Back to camera' : 'Back'}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{isPostCapture ? 'Back to Camera' : 'Back'}</span>
                </button>
                <div>
                  <h2 className="font-serif text-lg sm:text-2xl font-semibold text-[var(--t-accent)] flex items-center gap-2">
                    <Camera className="h-5 w-5 text-[var(--t-gold)]" />
                    <span>Built-in Camera &amp; Personal Video Studio</span>
                  </h2>
                  <p className="text-xs text-[var(--t-text-muted)]">
                    Capture a personal greeting video or photo, trim &amp; style it, then attach it directly to your surprise
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={attemptClose}
                aria-label="Close Camera Studio"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {savedNotice && (
              <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                <span>{savedNotice}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Mode & Destination Controls */}
              <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-3.5 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('video');
                      setCapturedPhotoDataUrl('');
                      setCapturedPhotoOriginalDataUrl('');
                      if (permissionState === 'granted') void startCamera(facingMode);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-semibold ${
                      mode === 'video'
                        ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Video Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('photo');
                      setCapturedVideoBlob(null);
                      if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
                      setCapturedVideoUrl('');
                      if (permissionState === 'granted') void startCamera(facingMode);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-semibold ${
                      mode === 'photo'
                        ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Photo Camera</span>
                  </button>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
                    Attach Capture Destination
                  </label>
                  <select
                    value={destination}
                    onChange={(e) => setDestination(e.target.value as CaptureDestination)}
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
                  >
                    {mode === 'video' ? (
                      <>
                        <option value="intro-video">Welcome / Creator Intro Video</option>
                        <option value="video-gallery">Surprise Video Collection</option>
                        <option value="chat">Personal WhatsApp-Style Chat</option>
                        <option value="final-surprise">Final Surprise Reveal</option>
                      </>
                    ) : (
                      <>
                        <option value="photo-gallery">Memories Photo Collection</option>
                        <option value="gift-box">Inside a 3D Gift Box</option>
                        <option value="chat">Personal WhatsApp-Style Chat</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
                    Quality Preset
                  </label>
                  <select
                    value={qualityPreset}
                    onChange={(e) => setQualityPreset(e.target.value as 'standard' | 'hd')}
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
                  >
                    <option value="hd">HD (720p)</option>
                    <option value="standard">Compact (Fast Save &amp; Share)</option>
                  </select>
                </div>
              </div>

              {/* Camera Viewport or Post-Capture Studio */}
              {!capturedVideoUrl && !capturedPhotoDataUrl ? (
                <div className="space-y-4">
                  <div className="relative overflow-hidden rounded-3xl border border-[var(--t-border)] bg-neutral-950 min-h-[280px] flex items-center justify-center">
                    <video
                      ref={liveVideoRef}
                      muted
                      playsInline
                      style={
                        mode === 'photo' && liveFilterId !== 'natural'
                          ? { filter: getPhotoFilterDef(liveFilterId).cssFilterPreview }
                          : undefined
                      }
                      className={`max-h-[400px] w-full object-contain ${
                        facingMode === 'user' ? '-scale-x-100' : ''
                      }`}
                    />

                    {permissionState !== 'granted' && (
                      <div className="absolute inset-0 overflow-y-auto flex flex-col items-center justify-center bg-neutral-950/94 p-5 text-center text-white space-y-3">
                        {permissionState === 'denied' && permissionGuide ? (
                          <div className="w-full max-w-lg space-y-3 text-left rounded-2xl border border-rose-400/40 bg-rose-950/75 p-4">
                            <div className="flex items-start gap-2">
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                              <div>
                                <h3 className="text-sm font-semibold text-white">{permissionGuide.title}</h3>
                                <p className="mt-0.5 text-xs text-rose-100/90">{permissionGuide.reason}</p>
                              </div>
                            </div>

                            {showPermissionHelp && (
                              <div className="grid gap-2 sm:grid-cols-2 text-[11px] text-rose-100">
                                <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                                  <p className="font-semibold text-amber-200">Android App Settings</p>
                                  <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                                    {permissionGuide.androidSteps.map((s, idx) => (
                                      <li key={idx}>{s}</li>
                                    ))}
                                  </ol>
                                </div>
                                <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                                  <p className="font-semibold text-amber-200">Browser Site Settings</p>
                                  <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                                    {permissionGuide.browserSteps.map((s, idx) => (
                                      <li key={idx}>{s}</li>
                                    ))}
                                  </ol>
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void startCamera(facingMode)}
                                disabled={requestingCamera}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-gold)] px-4 py-2 text-xs font-semibold text-neutral-950 hover:opacity-95"
                              >
                                <RefreshCw className={`h-3.5 w-3.5 ${requestingCamera ? 'animate-spin' : ''}`} />
                                <span>Retry Permission</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowPermissionHelp((h) => !h)}
                                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
                              >
                                {showPermissionHelp ? 'Hide Steps' : 'How to Enable'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <ShieldCheck className="h-10 w-10 text-amber-300" />
                            <h3 className="font-serif text-lg font-semibold">
                              Ready When You Tap Enable Camera
                            </h3>
                            <p className="max-w-md text-xs text-white/75">
                              Moja App never activates your camera or microphone automatically. Tap below to allow access before recording or snapping a photo.
                            </p>
                            <button
                              type="button"
                              onClick={() => void startCamera(facingMode)}
                              disabled={requestingCamera}
                              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--t-gold)] px-6 py-2.5 text-xs font-semibold text-neutral-950 shadow-lg hover:opacity-95 disabled:opacity-60"
                            >
                              <Camera className="h-4 w-4" />
                              <span>
                                {requestingCamera
                                  ? 'Checking Camera...'
                                  : `Enable Camera ${mode === 'video' ? '& Microphone' : ''}`}
                              </span>
                            </button>
                            {cameraError && (
                              <p className="text-xs font-medium text-rose-300">{cameraError}</p>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {isRecording && (
                      <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-semibold text-white">
                        <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
                        <span>{isPaused ? 'PAUSED' : 'REC'} · {formatAudioTime(elapsedSec)}</span>
                      </div>
                    )}
                  </div>

                  {permissionState === 'granted' && mode === 'photo' && (
                    <div className="space-y-1.5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-3">
                      <p className="text-[11px] font-semibold text-[var(--t-accent)]">
                        Live Camera Filter ({getPhotoFilterDef(liveFilterId).name})
                      </p>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {PHOTO_FILTERS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setLiveFilterId(f.id)}
                            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                              liveFilterId === f.id
                                ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                            }`}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: f.badgeColor }}
                            />
                            <span>{f.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {permissionState === 'granted' && (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={flipCamera}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)]"
                      >
                        <FlipHorizontal className="h-4 w-4" />
                        <span>Flip ({facingMode === 'user' ? 'Front' : 'Rear'})</span>
                      </button>

                      {torchSupported ? (
                        <button
                          type="button"
                          onClick={() => void toggleTorch()}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                            torchOn
                              ? 'border-amber-400 bg-amber-100 text-amber-900'
                              : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)]'
                          }`}
                        >
                          <Sun className="h-4 w-4" />
                          <span>{torchOn ? 'Flash On' : 'Flash Off'}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--t-text-muted)]">
                          Hardware flash control unavailable on this camera
                        </span>
                      )}

                      {mode === 'photo' ? (
                        <button
                          type="button"
                          onClick={capturePhoto}
                          className="inline-flex items-center gap-2 rounded-full bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md"
                        >
                          <Camera className="h-4 w-4" />
                          <span>Capture Photo</span>
                        </button>
                      ) : !isRecording ? (
                        <button
                          type="button"
                          onClick={startRecordingVideo}
                          className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-2.5 text-xs font-semibold text-white shadow-md"
                        >
                          <Video className="h-4 w-4" />
                          <span>Start Recording Video</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={togglePauseRecording}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)]"
                          >
                            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                            <span>{isPaused ? 'Resume' : 'Pause'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={stopRecordingVideo}
                            className="inline-flex items-center gap-1.5 rounded-full bg-rose-700 px-5 py-2 text-xs font-semibold text-white shadow"
                          >
                            <Square className="h-4 w-4" />
                            <span>Finish Recording</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Post-Capture Personal Video / Photo Studio */
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-6 space-y-3">
                    <div className={`relative overflow-hidden rounded-2xl bg-black ${frameBorderClass}`}>
                      {mode === 'photo' && capturedPhotoDataUrl ? (
                        <img src={capturedPhotoDataUrl} alt="Captured" className="max-h-80 w-full object-contain" />
                      ) : (
                        <video
                          ref={previewVideoRef}
                          src={capturedVideoUrl}
                          controls
                          playsInline
                          onLoadedMetadata={(e) => {
                            const d = e.currentTarget.duration;
                            if (Number.isFinite(d) && d > 0) {
                              setVideoDurationSec(d);
                              setTrimEndSec(Math.round(d * 10) / 10);
                            }
                          }}
                          onTimeUpdate={(e) => {
                            const v = e.currentTarget;
                            if (trimEndSec > trimStartSec && v.currentTime >= trimEndSec) {
                              v.currentTime = trimStartSec;
                              v.pause();
                              mixAudioRef.current?.pause();
                            }
                          }}
                          onPlay={() => {
                            mediaCoordinator.notifyPlay('camera-studio-preview');
                            const v = previewVideoRef.current;
                            if (v) {
                              v.volume = videoVolume;
                              if (v.currentTime < trimStartSec) v.currentTime = trimStartSec;
                            }
                            if (mixAudioRef.current && bgMusicUrl) {
                              mixAudioRef.current.volume = musicVolume;
                              mixAudioRef.current.currentTime = 0;
                              void mixAudioRef.current.play().catch(() => {});
                            }
                          }}
                          onPause={() => mixAudioRef.current?.pause()}
                          className="max-h-80 w-full object-contain"
                        />
                      )}

                      {captionOverlay.trim() && mode === 'video' && (
                        <div className="pointer-events-none absolute inset-x-3 bottom-12 rounded-xl bg-black/60 px-3 py-1.5 text-center text-xs font-semibold text-white backdrop-blur-sm">
                          {captionOverlay.trim()} {stickerBadge}
                        </div>
                      )}
                    </div>

                    {bgMusicUrl && (
                      <audio ref={mixAudioRef} src={bgMusicUrl} preload="metadata" />
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCapturedPhotoDataUrl('');
                          setCapturedPhotoOriginalDataUrl('');
                          setCapturedVideoBlob(null);
                          if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
                          setCapturedVideoUrl('');
                          void startCamera(facingMode);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retake / Record Again</span>
                      </button>

                      {mode === 'photo' && capturedPhotoDataUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPhotoEditorOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:opacity-90"
                          >
                            <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                            <span>Edit in Photo Studio</span>
                          </button>
                          <a
                            href={capturedPhotoDataUrl}
                            download={`moja-camera-${Date.now()}.jpg`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-text)]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-6 space-y-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 text-xs">
                    <h3 className="font-serif text-base font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>Personal Studio Adjustments</span>
                    </h3>

                    <div>
                      <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">Title</label>
                      <input
                        type="text"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Text Caption Overlay
                        </label>
                        <input
                          type="text"
                          value={captionOverlay}
                          onChange={(e) => setCaptionOverlay(e.target.value)}
                          placeholder="Happy Birthday! Open this with a smile"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Frame Border Style
                        </label>
                        <select
                          value={frameStyle}
                          onChange={(e) => setFrameStyle(e.target.value as FrameStyle)}
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2"
                        >
                          <option value="none">Clean Frame</option>
                          <option value="gold-luxury">Gold Filigree Frame</option>
                          <option value="romantic-rose">Romantic Rose Frame</option>
                          <option value="polaroid">Classic Polaroid Border</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[var(--t-text-muted)] mr-1">Sticker Overlay:</span>
                      {['', '💖', '🎂', '🌹', '✨', '😂', '🥳'].map((em) => (
                        <button
                          key={em || 'none'}
                          type="button"
                          onClick={() => setStickerBadge(em)}
                          className={`rounded-lg border px-2 py-1 text-sm ${
                            stickerBadge === em
                              ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)]'
                              : 'border-[var(--t-border)]'
                          }`}
                        >
                          {em || 'None'}
                        </button>
                      ))}
                    </div>

                    {mode === 'video' && videoDurationSec > 1 && (
                      <div className="space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3">
                        <p className="font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                          <Scissors className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                          <span>Trim Playback Segment ({trimStartSec.toFixed(1)}s – {trimEndSec.toFixed(1)}s)</span>
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="space-y-1">
                            <span>Start ({trimStartSec.toFixed(1)}s)</span>
                            <input
                              type="range"
                              min={0}
                              max={Math.max(0.5, videoDurationSec - 0.5)}
                              step={0.5}
                              value={trimStartSec}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setTrimStartSec(Math.min(val, trimEndSec - 0.5));
                              }}
                              className="w-full accent-[var(--t-accent)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>End ({trimEndSec.toFixed(1)}s)</span>
                            <input
                              type="range"
                              min={0.5}
                              max={Math.max(1, videoDurationSec)}
                              step={0.5}
                              value={trimEndSec}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setTrimEndSec(Math.max(val, trimStartSec + 0.5));
                              }}
                              className="w-full accent-[var(--t-accent)]"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {mode === 'video' && (
                      <div className="space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3">
                        <p className="font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                          <Volume2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                          <span>Background Song Mix (Optional)</span>
                        </p>
                        <select
                          value={bgMusicUrl}
                          onChange={(e) => setBgMusicUrl(e.target.value)}
                          className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
                        >
                          <option value="">Original video audio only</option>
                          {store.tracks
                            .filter((t) => t.sourceType !== 'youtube' && (t.serverUrl || t.audioUrl))
                            .map((t) => (
                              <option key={t.id} value={t.serverUrl || t.audioUrl}>
                                {t.title} — {t.artist}
                              </option>
                            ))}
                        </select>
                        {bgMusicUrl && (
                          <div className="grid gap-3 sm:grid-cols-2 pt-1">
                            <label className="space-y-1">
                              <span>Video Audio ({Math.round(videoVolume * 100)}%)</span>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={videoVolume}
                                onChange={(e) => setVideoVolume(Number(e.target.value))}
                                className="w-full accent-[var(--t-accent)]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span>Music Volume ({Math.round(musicVolume * 100)}%)</span>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={musicVolume}
                                onChange={(e) => setMusicVolume(Number(e.target.value))}
                                className="w-full accent-[var(--t-accent)]"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )}

                    {mode === 'photo' && destination === 'gift-box' && (
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Select Gift Box
                        </label>
                        <select
                          value={targetGiftId}
                          onChange={(e) => setTargetGiftId(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                        >
                          {store.gifts.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleSaveIntoGift()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-95"
                    >
                      <Check className="h-4 w-4" />
                      <span>Save &amp; Add to Surprise</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={pendingConfirmAction !== null}
            title={
              pendingConfirmAction === 'retake'
                ? 'Discard this capture and retake?'
                : 'Discard unsaved photo or video?'
            }
            message={
              isRecording
                ? 'A video recording is currently in progress. Closing now will stop and discard it.'
                : 'You have an unsaved photo or recorded video. Continuing without saving will discard it.'
            }
            confirmLabel={pendingConfirmAction === 'retake' ? 'Yes, Retake' : 'Yes, Discard & Close'}
            cancelLabel="Keep Capture"
            onConfirm={() => {
              const action = pendingConfirmAction;
              setPendingConfirmAction(null);
              if (action === 'retake') {
                resetCaptureAndRestart();
              } else {
                stopStream();
                setCapturedPhotoDataUrl('');
                setCapturedPhotoOriginalDataUrl('');
                setCapturedVideoBlob(null);
                if (capturedVideoUrl.startsWith('blob:')) URL.revokeObjectURL(capturedVideoUrl);
                setCapturedVideoUrl('');
                onClose();
              }
            }}
            onCancel={() => setPendingConfirmAction(null)}
          />

          <PhotoEditorModal
            isOpen={photoEditorOpen && Boolean(capturedPhotoDataUrl)}
            initialImageUrl={capturedPhotoDataUrl}
            originalImageUrl={capturedPhotoOriginalDataUrl || capturedPhotoDataUrl}
            initialRecipe={capturedPhotoRecipe}
            initialCaption={captionOverlay || titleDraft}
            uploadEditedToServer={false}
            onSaveEdited={({ imageUrl, originalImageUrl, editRecipe, caption }) => {
              setCapturedPhotoDataUrl(imageUrl);
              setCapturedPhotoOriginalDataUrl(originalImageUrl);
              setCapturedPhotoRecipe(editRecipe);
              if (caption) setCaptionOverlay(caption);
            }}
            onClose={() => setPhotoEditorOpen(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
