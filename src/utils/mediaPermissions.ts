export type MediaPermissionKind = 'microphone' | 'camera';

export type MediaAccessStatus =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'permanently-denied'
  | 'no-device'
  | 'in-use'
  | 'unsupported';

export interface MediaPermissionGuide {
  status: MediaAccessStatus;
  title: string;
  reason: string;
  androidSteps: string[];
  browserSteps: string[];
}

export async function checkMediaPermissionState(
  kind: MediaPermissionKind,
): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> {
  if (typeof navigator === 'undefined') return 'unknown';
  try {
    if (!navigator.permissions?.query) return 'unknown';
    const result = await navigator.permissions.query({
      name: kind as PermissionName,
    });
    if (result.state === 'granted' || result.state === 'denied' || result.state === 'prompt') {
      return result.state;
    }
    return 'unknown';
  } catch {
    // Older Android WebViews, iOS Safari, or Firefox may throw on 'camera'/'microphone' queries
    return 'unknown';
  }
}

export function buildPermissionGuide(
  kind: MediaPermissionKind,
  status: MediaAccessStatus,
  customMessage?: string,
): MediaPermissionGuide {
  const label = kind === 'microphone' ? 'Microphone' : 'Camera';
  const actionLabel = kind === 'microphone' ? 'voice recording' : 'recording or taking photos';

  if (status === 'unsupported') {
    return {
      status,
      title: `${label} Not Supported`,
      reason:
        customMessage ||
        `This browser or device environment does not support live ${label.toLowerCase()} capture (HTTPS or localhost is required).`,
      androidSteps: [
        'Use the Moja App Android build or open the link over HTTPS.',
        `Or upload an existing ${kind === 'microphone' ? 'audio' : 'photo/video'} file instead.`,
      ],
      browserSteps: [
        'Make sure the page is loaded over a secure HTTPS connection.',
        'Update Chrome, Safari, or WebView to the latest version.',
      ],
    };
  }

  if (status === 'no-device') {
    return {
      status,
      title: `No ${label} Found`,
      reason:
        customMessage ||
        `No working ${label.toLowerCase()} was detected on your device. Connect one and tap Retry Permission.`,
      androidSteps: [
        `Check if another case or Bluetooth accessory is blocking your phone ${label.toLowerCase()}.`,
        'Restart the device if audio/video hardware is unresponsive.',
      ],
      browserSteps: [
        `Ensure your ${label.toLowerCase()} is plugged in and enabled in system sound/video settings.`,
      ],
    };
  }

  if (status === 'in-use') {
    return {
      status,
      title: `${label} Is Busy`,
      reason:
        customMessage ||
        `Another app or browser tab is currently using your ${label.toLowerCase()}. Close it and tap Retry Permission.`,
      androidSteps: [
        'Close background call, camera, or voice recorder apps from Recent Apps.',
        'Return to Moja App and tap Retry Permission.',
      ],
      browserSteps: [
        'Close any other browser tabs running video calls or audio recorders.',
        'Tap Retry Permission below.',
      ],
    };
  }

  if (status === 'permanently-denied') {
    return {
      status,
      title: `${label} Permission Is Blocked`,
      reason:
        customMessage ||
        `${label} access was denied or blocked in your device/browser settings. Please enable it in Settings, then return and tap Retry Permission.`,
      androidSteps: [
        'Open your phone Settings -> Apps -> Moja App (or your browser app).',
        `Tap Permissions -> ${label} -> Select "Allow only while using the app".`,
        'Come back to Moja App and tap Retry Permission.',
      ],
      browserSteps: [
        'Tap the Lock or Site Settings (tune) icon next to the website address bar.',
        `Open Permissions -> Turn ON ${label} (or set to Allow).`,
        'Refresh or tap Retry Permission below.',
      ],
    };
  }

  return {
    status,
    title: `${label} Access Needed`,
    reason:
      customMessage ||
      `Permission was not granted for ${actionLabel}. Tap Retry Permission and choose "Allow" when prompted.`,
    androidSteps: [
      'When the Android dialog appears, tap "While using the app" or "Allow".',
      `If no prompt appears, open Android Settings -> Apps -> Moja App -> Permissions -> ${label} -> Allow.`,
    ],
    browserSteps: [
      `When your browser asks for ${label.toLowerCase()} access, click "Allow".`,
      `If blocked, tap the Lock/Tune icon in the address bar -> Permissions -> Allow ${label}.`,
    ],
  };
}

export function classifyMediaError(
  err: unknown,
  kind: MediaPermissionKind,
  priorPermissionState: 'granted' | 'denied' | 'prompt' | 'unknown',
): MediaPermissionGuide {
  const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || '';
  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return buildPermissionGuide(kind, 'no-device', message);
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return buildPermissionGuide(kind, 'in-use', message);
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    const isPermDenied = priorPermissionState === 'denied';
    return buildPermissionGuide(kind, isPermDenied ? 'permanently-denied' : 'denied');
  }
  if (name === 'TypeError' && !navigator?.mediaDevices?.getUserMedia) {
    return buildPermissionGuide(kind, 'unsupported', message);
  }
  return buildPermissionGuide(kind, 'denied', message || undefined);
}

export async function requestMicrophonePermissionStream(): Promise<
  | { ok: true; stream: MediaStream }
  | { ok: false; guide: MediaPermissionGuide }
> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      guide: buildPermissionGuide('microphone', 'unsupported'),
    };
  }

  const priorState = await checkMediaPermissionState('microphone');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { ok: true, stream };
  } catch (err) {
    return {
      ok: false,
      guide: classifyMediaError(err, 'microphone', priorState),
    };
  }
}

export async function requestCameraPermissionStream(options: {
  audio: boolean;
  facingMode: 'user' | 'environment';
}): Promise<
  | { ok: true; stream: MediaStream; audioIncluded: boolean }
  | { ok: false; guide: MediaPermissionGuide }
> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      guide: buildPermissionGuide('camera', 'unsupported'),
    };
  }

  const priorState = await checkMediaPermissionState('camera');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: options.facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: options.audio,
    });
    return { ok: true, stream, audioIncluded: options.audio };
  } catch (err) {
    if (options.audio) {
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: options.facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        return { ok: true, stream: videoOnly, audioIncluded: false };
      } catch (videoErr) {
        return {
          ok: false,
          guide: classifyMediaError(videoErr, 'camera', priorState),
        };
      }
    }
    return {
      ok: false,
      guide: classifyMediaError(err, 'camera', priorState),
    };
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore cleanup failures
    }
  });
}

export function formatRecordingDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
