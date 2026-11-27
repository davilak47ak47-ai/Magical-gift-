import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { mediaCoordinator } from '../utils/mediaCoordinator';
import {
  formatRecordingDuration,
  requestMicrophonePermissionStream,
  stopMediaStream,
  type MediaPermissionGuide,
} from '../utils/mediaPermissions';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

export type VoiceRecorderStage = 'intro' | 'denied' | 'ready' | 'recording' | 'paused' | 'preview';

interface Props {
  onSaveRecording: (blob: Blob, durationSec: number, previewUrl: string) => void | Promise<void>;
  onCancel?: () => void;
  onStateChange?: (state: {
    stage: VoiceRecorderStage;
    isRecording: boolean;
    hasUnsavedRecording: boolean;
  }) => void;
  title?: string;
  subtitle?: string;
  saveLabel?: string;
  compact?: boolean;
  showCloseButton?: boolean;
}

export const VoiceRecorderControl: React.FC<Props> = ({
  onSaveRecording,
  onCancel,
  onStateChange,
  title = 'Record Voice Message',
  subtitle = 'Share a heartfelt voice note or funny greeting. Microphone turns on only after you allow it and press Record.',
  saveLabel = 'Save Voice Note',
  compact = false,
  showCloseButton = false,
}) => {
  const reactId = useId();
  const sourceId = `voice-recorder-${reactId}`;

  const [stage, setStage] = useState<VoiceRecorderStage>('intro');
  const [permissionGuide, setPermissionGuide] = useState<MediaPermissionGuide | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string>('');
  const [recorderError, setRecorderError] = useState('');
  const [showSettingsSteps, setShowSettingsSteps] = useState(true);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const recordedUrlRef = useRef('');
  const savingFromStopRef = useRef(false);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      setDurationSec(elapsedRef.current);
    }, 1000);
  }, [stopTimer]);

  const cleanupRecordingHardware = useCallback(() => {
    stopTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        savingFromStopRef.current = false;
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;
  }, [stopTimer]);

  const revokePreviewUrl = useCallback(() => {
    if (recordedUrlRef.current && recordedUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(recordedUrlRef.current);
    }
    recordedUrlRef.current = '';
    setRecordedUrl('');
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      cleanupRecordingHardware();
      if (recordedUrlRef.current && recordedUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
    };
  }, [cleanupRecordingHardware]);

  // Register recorder with mediaCoordinator so starting recording pauses background music/videos
  useEffect(() => {
    return mediaCoordinator.registerSource(sourceId, () => {
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        try {
          recorderRef.current.pause();
          stopTimer();
          setStage('paused');
        } catch {
          // Ignore pause failure
        }
      }
    });
  }, [sourceId, stopTimer]);

  // Notify parent of unsaved recording / active status
  useEffect(() => {
    onStateChange?.({
      stage,
      isRecording: stage === 'recording' || stage === 'paused',
      hasUnsavedRecording:
        stage === 'recording' || stage === 'paused' || Boolean(recordedBlob),
    });
  }, [stage, recordedBlob, onStateChange]);

  const handleRequestPermission = async () => {
    setRequesting(true);
    setRecorderError('');
    setPermissionGuide(null);
    const result = await requestMicrophonePermissionStream();
    setRequesting(false);

    if (!result.ok) {
      setPermissionGuide(result.guide);
      setStage('denied');
      return;
    }

    // Hold ready stream cleanly (do NOT auto-record!)
    stopMediaStream(streamRef.current);
    streamRef.current = result.stream;
    setStage('ready');
  };

  const ensureActiveStream = async (): Promise<MediaStream | null> => {
    const existing = streamRef.current;
    if (existing && existing.getAudioTracks().some((t) => t.readyState === 'live')) {
      return existing;
    }
    const result = await requestMicrophonePermissionStream();
    if (!result.ok) {
      setPermissionGuide(result.guide);
      setStage('denied');
      return null;
    }
    streamRef.current = result.stream;
    return result.stream;
  };

  const handleStartRecording = async () => {
    setRecorderError('');
    if (typeof MediaRecorder === 'undefined') {
      setRecorderError('Voice recording is not supported in this browser.');
      return;
    }

    const stream = await ensureActiveStream();
    if (!stream) return;

    mediaCoordinator.notifyPlay(sourceId);
    revokePreviewUrl();
    setRecordedBlob(null);
    chunksRef.current = [];
    elapsedRef.current = 0;
    setDurationSec(0);

    const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported?.(m));
    const recorder = supportedMime
      ? new MediaRecorder(stream, { mimeType: supportedMime })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };

    recorder.onerror = () => {
      stopTimer();
      setRecorderError('Recording was interrupted. Please tap Record to try again.');
      setStage('ready');
    };

    recorder.onstop = () => {
      stopTimer();
      if (!savingFromStopRef.current) {
        return;
      }
      savingFromStopRef.current = false;
      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: mimeType });
      if (blob.size === 0) {
        setRecorderError('No audio was captured. Please tap Record and speak clearly.');
        setStage('ready');
        return;
      }
      const nextUrl = URL.createObjectURL(blob);
      recordedUrlRef.current = nextUrl;
      setRecordedBlob(blob);
      setRecordedUrl(nextUrl);
      setStage('preview');
    };

    recorderRef.current = recorder;
    recorder.start(250);
    startTimer();
    setStage('recording');
  };

  const handlePauseRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'recording') return;
    try {
      rec.pause();
      stopTimer();
      setStage('paused');
    } catch {
      setRecorderError('Pause is not supported on this device; use Stop when finished.');
    }
  };

  const handleResumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state !== 'paused') return;
    try {
      mediaCoordinator.notifyPlay(sourceId);
      rec.resume();
      startTimer();
      setStage('recording');
    } catch {
      setRecorderError('Unable to resume recording.');
    }
  };

  const handleStopRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') return;
    savingFromStopRef.current = true;
    rec.stop();
  };

  const handleDiscardRecording = () => {
    cleanupRecordingHardware();
    revokePreviewUrl();
    setRecordedBlob(null);
    chunksRef.current = [];
    elapsedRef.current = 0;
    setDurationSec(0);
    setRecorderError('');
    setStage('intro');
    onCancel?.();
  };

  const handleRerecord = async () => {
    revokePreviewUrl();
    setRecordedBlob(null);
    chunksRef.current = [];
    elapsedRef.current = 0;
    setDurationSec(0);
    setRecorderError('');
    const stream = await ensureActiveStream();
    if (stream) {
      setStage('ready');
    }
  };

  const handleConfirmSave = async () => {
    if (!recordedBlob || !recordedUrl) return;
    setSaving(true);
    setRecorderError('');
    try {
      await onSaveRecording(recordedBlob, Math.max(1, durationSec), recordedUrl);
      cleanupRecordingHardware();
      setRecordedBlob(null);
      chunksRef.current = [];
      elapsedRef.current = 0;
      setDurationSec(0);
      setStage('intro');
    } catch (err) {
      setRecorderError(
        err instanceof Error ? err.message : 'Could not save voice recording. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } shadow-xs`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--t-surface-soft)] text-[var(--t-accent)]">
              <Mic className="h-3.5 w-3.5" />
            </span>
            <h4 className="font-serif text-sm font-semibold text-[var(--t-accent)] sm:text-base">
              {title}
            </h4>
            {stage === 'ready' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                Microphone Ready
              </span>
            )}
            {stage === 'recording' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                Recording · {formatRecordingDuration(durationSec)}
              </span>
            )}
            {stage === 'paused' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                Paused · {formatRecordingDuration(durationSec)}
              </span>
            )}
          </div>
          {!compact && (
            <p className="mt-1 text-xs leading-relaxed text-[var(--t-text-muted)]">{subtitle}</p>
          )}
        </div>

        {showCloseButton && onCancel && (
          <button
            type="button"
            onClick={handleDiscardRecording}
            aria-label="Close voice recorder"
            className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Stage 1: Explanation + Explicit Allow Microphone Button */}
      {stage === 'intro' && (
        <div className="mt-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-3.5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
            <p className="text-xs leading-relaxed text-[var(--t-text-muted)]">
              Moja App only accesses your microphone after you tap <strong>Allow Microphone</strong> and wait until you tap <strong>Record</strong>.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRequestPermission()}
              disabled={requesting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs hover:opacity-95 disabled:opacity-60"
            >
              <Mic className="h-4 w-4" />
              <span>{requesting ? 'Checking Microphone...' : 'Allow Microphone'}</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={handleDiscardRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stage 2: Denied / Permanently Denied / Settings Help + Retry */}
      {stage === 'denied' && permissionGuide && (
        <div className="mt-3 space-y-3 rounded-xl border border-rose-300 bg-rose-50/90 p-3.5 text-rose-950">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="text-xs font-semibold">{permissionGuide.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-rose-900">{permissionGuide.reason}</p>
            </div>
          </div>

          {showSettingsSteps && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-rose-200 bg-white/80 p-2.5">
                <p className="text-[11px] font-semibold text-rose-950">Android App Settings</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-[11px] text-rose-900">
                  {permissionGuide.androidSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
              <div className="rounded-lg border border-rose-200 bg-white/80 p-2.5">
                <p className="text-[11px] font-semibold text-rose-950">Mobile / Desktop Browser</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-[11px] text-rose-900">
                  {permissionGuide.browserSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRequestPermission()}
              disabled={requesting}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${requesting ? 'animate-spin' : ''}`} />
              <span>Retry Permission</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSettingsSteps((s) => !s)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-medium text-rose-900 hover:bg-rose-100"
            >
              <span>{showSettingsSteps ? 'Hide Help' : 'Settings Instructions'}</span>
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={handleDiscardRecording}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-900"
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Stage 3: Microphone Ready -> User clicks Record explicitly */}
      {stage === 'ready' && (
        <div className="mt-3 rounded-xl border border-emerald-300/70 bg-emerald-50/60 p-3.5">
          <p className="text-xs font-medium text-emerald-950">
            Microphone Ready — press <strong>Record</strong> when you want to begin speaking.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
            >
              <Mic className="h-4 w-4" />
              <span>Record</span>
            </button>
            <button
              type="button"
              onClick={handleDiscardRecording}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage 4: Active Recording / Paused */}
      {(stage === 'recording' || stage === 'paused') && (
        <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`h-3 w-3 rounded-full ${
                  stage === 'recording' ? 'animate-ping bg-rose-600' : 'bg-amber-500'
                }`}
              />
              <span className="text-xs font-semibold text-rose-950">
                {stage === 'recording' ? 'Recording in progress...' : 'Recording paused'}
              </span>
            </div>
            <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-rose-700 shadow-2xs">
              {formatRecordingDuration(durationSec)}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {stage === 'recording' ? (
              <button
                type="button"
                onClick={handlePauseRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400 bg-amber-100 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-200"
              >
                <Pause className="h-4 w-4" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResumeRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Play className="h-4 w-4" />
                <span>Resume</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStopRecording}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs hover:opacity-95"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop &amp; Preview</span>
            </button>

            <button
              type="button"
              onClick={handleDiscardRecording}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Discard</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage 5: Recorded Preview + Discard / Re-record / Save */}
      {stage === 'preview' && recordedUrl && (
        <div className="mt-3 space-y-3 rounded-xl border border-[var(--t-gold)]/70 bg-[var(--t-surface-soft)] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--t-accent)]">
              Preview Voice Recording ({formatRecordingDuration(durationSec)})
            </span>
          </div>
          <VoiceMessagePlayer
            messageId={sourceId}
            src={recordedUrl}
            durationSec={durationSec}
            compact
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRerecord()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Re-record</span>
              </button>
              <button
                type="button"
                onClick={handleDiscardRecording}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Discard</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleConfirmSave()}
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? 'Saving...' : saveLabel}</span>
            </button>
          </div>
        </div>
      )}

      {recorderError && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{recorderError}</span>
        </p>
      )}
    </div>
  );
};
