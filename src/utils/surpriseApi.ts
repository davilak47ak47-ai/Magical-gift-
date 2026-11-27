import type {
  GiftStoreState,
  PhotoEntry,
  SurpriseResponseDTO,
  SurpriseResponseDraft,
  TrackEntry,
  VideoEntry,
} from '../types/gift';
import {
  getLocalAssetBlob,
  getLocalAudioBlob,
  getLocalVideoBlob,
  LOCAL_BACKGROUND_IDB_KEY,
  LOCAL_BACKGROUND_MARKER,
  LOCAL_INTRO_VIDEO_IDB_KEY,
  LOCAL_INTRO_VIDEO_MARKER,
} from './mediaDb';
import {
  isServerMediaPath,
  LOCAL_AMBIENT_IDB_KEY,
  LOCAL_AMBIENT_MARKER,
  sanitizeStorageState,
} from './giftLogic';

export interface SurpriseSummaryDTO {
  id: string;
  slug?: string;
  title: string;
  recipientName: string;
  creatorName: string;
  purpose?: string;
  coverImageUrl?: string;
  theme: GiftStoreState['theme'];
  createdAt: string;
  updatedAt: string;
  responseCount: number;
  unreadResponseCount: number;
  latestResponseAt: string | null;
  counts: {
    messages: number;
    photos: number;
    videos: number;
    tracks: number;
    letters: number;
    notes: number;
    customSections?: number;
  };
}

export interface SharedSurpriseResponse {
  id: string;
  slug?: string;
  createdAt: string;
  updatedAt: string;
  surprise: GiftStoreState;
}

export interface CreatedSurpriseResponse extends SharedSurpriseResponse {
  slug: string;
  sharePath: string;
  editToken: string;
}

export interface ParsedRouteInfo {
  surpriseId: string | null;
  editToken: string | null;
  isAutostart: boolean;
  isPathShareRoute: boolean;
  isInstallPage: boolean;
}

const CSRF_HEADERS = {
  'X-Requested-With': 'MagicalGift',
};

export function parseSurpriseRoute(): ParsedRouteInfo {
  if (typeof window === 'undefined') {
    return {
      surpriseId: null,
      editToken: null,
      isAutostart: false,
      isPathShareRoute: false,
      isInstallPage: false,
    };
  }

  const url = new URL(window.location.href);
  const pathMatchId = /^\/s\/(srp_[a-zA-Z0-9_-]{8,48})\/?$/.exec(url.pathname);
  const pathMatchSlug = /^\/g\/([a-z0-9][a-z0-9-]{0,78})\/?$/i.exec(url.pathname);
  const isInstallPage =
    /^\/(install|download)\/?$/i.test(url.pathname) ||
    url.searchParams.get('page') === 'install';
  const queryId = url.searchParams.get('s');
  const validQueryId =
    queryId && (/^srp_[a-zA-Z0-9_-]{8,48}$/.test(queryId) || /^[a-z0-9][a-z0-9-]{0,78}$/i.test(queryId))
      ? queryId
      : null;

  const surpriseId = pathMatchId
    ? pathMatchId[1]
    : pathMatchSlug
      ? pathMatchSlug[1].toLowerCase()
      : validQueryId;
  const editToken = url.searchParams.get('edit')?.trim() || null;
  const isAutostart = url.searchParams.get('autostart') === '1';
  const isPathShareRoute = Boolean(pathMatchId || pathMatchSlug);

  // Immediately strip sensitive edit token from the browser URL bar once captured into memory
  if (editToken) {
    url.searchParams.delete('edit');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  return { surpriseId, editToken, isAutostart, isPathShareRoute, isInstallPage };
}

export function buildShareUrl(surpriseId: string, slug?: string | null): string {
  const path = slug ? `/g/${slug}` : `/s/${surpriseId}`;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function buildPrivateEditUrl(surpriseId: string, editToken: string): string {
  const path = `/?s=${encodeURIComponent(surpriseId)}&edit=${encodeURIComponent(editToken)}`;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const res = await fetch(dataUrl);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode local media for backup.'));
    reader.readAsDataURL(blob);
  });
}

function inferMimeType(blob: Blob, kind: 'video' | 'audio' | 'image'): string {
  if (blob.type && blob.type !== 'application/octet-stream') {
    return blob.type;
  }
  if (kind === 'video') return 'video/mp4';
  if (kind === 'audio') return 'audio/mpeg';
  return 'image/png';
}

export async function uploadMediaBlob(
  blob: Blob,
  kind: 'video' | 'audio' | 'image',
): Promise<string> {
  const mimeType = inferMimeType(blob, kind);
  const response = await fetch('/api/media', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      ...CSRF_HEADERS,
      'Content-Type': mimeType,
    },
    body: blob,
  });

  if (!response.ok) {
    let message = 'Unable to upload media file.';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) message = payload.error;
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(message);
  }

  const data = (await response.json()) as { mediaUrl: string };
  return data.mediaUrl;
}

export async function preparePublishableStore(
  store: GiftStoreState,
  onProgress?: (status: string) => void,
): Promise<{ updatedDraft: GiftStoreState; publishableState: GiftStoreState }> {
  const nextVideos = [...store.videos];
  const nextTracks = [...store.tracks];
  const nextPhotos = [...store.photos];
  const nextGifts = [...store.gifts];
  const nextCustomSections = (store.customSections ?? []).map((sec) => ({
    ...sec,
    items: [...sec.items],
  }));
  let nextAmbientUrl = store.sound.customAmbientUrl;
  let nextCoverImageUrl = store.welcome.coverImageUrl || '';
  let nextBackground = store.background ? { ...store.background } : undefined;
  let nextIntroVideo = store.welcome.introVideo ? { ...store.welcome.introVideo } : undefined;
  let nextChatExperience = store.chatExperience
    ? {
        ...store.chatExperience,
        messages: [...store.chatExperience.messages],
      }
    : undefined;

  const pendingUploads: Array<() => Promise<void>> = [];

  if (
    nextIntroVideo &&
    !(nextIntroVideo.serverUrl && isServerMediaPath(nextIntroVideo.serverUrl)) &&
    (nextIntroVideo.hasLocalBlob ||
      nextIntroVideo.url === LOCAL_INTRO_VIDEO_MARKER ||
      nextIntroVideo.url.startsWith('data:video/'))
  ) {
    pendingUploads.push(async () => {
      let blob: Blob | null = await getLocalVideoBlob(LOCAL_INTRO_VIDEO_IDB_KEY);
      if (!blob && nextIntroVideo?.url.startsWith('data:video/')) {
        blob = await dataUrlToBlob(nextIntroVideo.url);
      }
      if (blob && nextIntroVideo) {
        const uploadedUrl = await uploadMediaBlob(blob, 'video');
        nextIntroVideo = {
          ...nextIntroVideo,
          url: uploadedUrl,
          serverUrl: uploadedUrl,
          hasLocalBlob: false,
        };
      }
    });
  }

  if (nextChatExperience) {
    nextChatExperience.messages.forEach((msg, mIdx) => {
      if (
        msg.kind === 'voice' &&
        !(msg.voiceServerUrl && isServerMediaPath(msg.voiceServerUrl)) &&
        (msg.hasLocalVoiceBlob || msg.voiceUrl?.startsWith('data:audio/') || msg.voiceUrl?.startsWith('blob:'))
      ) {
        pendingUploads.push(async () => {
          let blob: Blob | null = await getLocalAudioBlob(msg.id);
          if (!blob && msg.voiceUrl?.startsWith('data:audio/')) {
            blob = await dataUrlToBlob(msg.voiceUrl);
          }
          if (blob && nextChatExperience) {
            const uploadedUrl = await uploadMediaBlob(blob, 'audio');
            nextChatExperience.messages[mIdx] = {
              ...nextChatExperience.messages[mIdx],
              voiceUrl: uploadedUrl,
              voiceServerUrl: uploadedUrl,
              hasLocalVoiceBlob: false,
            };
          }
        });
      }

      if (
        (msg.kind === 'photo' || msg.kind === 'video') &&
        !(msg.mediaServerUrl && isServerMediaPath(msg.mediaServerUrl)) &&
        (msg.hasLocalMediaBlob ||
          msg.mediaUrl?.startsWith('data:') ||
          msg.mediaUrl?.startsWith('blob:'))
      ) {
        pendingUploads.push(async () => {
          const isVid = msg.kind === 'video';
          let blob: Blob | null = isVid ? await getLocalVideoBlob(msg.id) : null;
          if (!blob && msg.mediaUrl?.startsWith('data:')) {
            blob = await dataUrlToBlob(msg.mediaUrl);
          }
          if (blob && nextChatExperience) {
            const uploadedUrl = await uploadMediaBlob(blob, isVid ? 'video' : 'image');
            nextChatExperience.messages[mIdx] = {
              ...nextChatExperience.messages[mIdx],
              mediaUrl: uploadedUrl,
              mediaServerUrl: uploadedUrl,
              hasLocalMediaBlob: false,
            };
          }
        });
      }
    });
  }

  if (nextCoverImageUrl.startsWith('data:image/')) {
    pendingUploads.push(async () => {
      const blob = await dataUrlToBlob(nextCoverImageUrl);
      if (blob) {
        nextCoverImageUrl = await uploadMediaBlob(blob, 'image');
      }
    });
  }

  if (
    nextBackground &&
    (nextBackground.mode === 'image' || nextBackground.mode === 'video') &&
    !(nextBackground.serverUrl && isServerMediaPath(nextBackground.serverUrl))
  ) {
    const bgMediaUrl = nextBackground.mediaUrl || '';
    if (
      nextBackground.hasLocalBlob ||
      bgMediaUrl === LOCAL_BACKGROUND_MARKER ||
      bgMediaUrl.startsWith('data:')
    ) {
      pendingUploads.push(async () => {
        const isVideo = nextBackground!.mode === 'video';
        let blob: Blob | null = await getLocalAssetBlob(LOCAL_BACKGROUND_IDB_KEY);
        if (!blob && bgMediaUrl.startsWith('data:')) {
          blob = await dataUrlToBlob(bgMediaUrl);
        }
        if (blob) {
          const uploadedUrl = await uploadMediaBlob(blob, isVideo ? 'video' : 'image');
          nextBackground = {
            ...nextBackground!,
            mediaUrl: uploadedUrl,
            serverUrl: uploadedUrl,
            hasLocalBlob: false,
          };
        }
      });
    }
  }

  nextCustomSections.forEach((sec) => {
    sec.items.forEach((item, itemIdx) => {
      if (item.itemType === 'photo' && item.url?.startsWith('data:image/')) {
        pendingUploads.push(async () => {
          const blob = await dataUrlToBlob(item.url!);
          if (blob) {
            const mediaUrl = await uploadMediaBlob(blob, 'image');
            sec.items[itemIdx] = { ...item, url: mediaUrl, serverUrl: mediaUrl };
          }
        });
      } else if (
        (item.itemType === 'video' || item.itemType === 'funny') &&
        item.sourceType === 'local' &&
        !(item.serverUrl && isServerMediaPath(item.serverUrl))
      ) {
        pendingUploads.push(async () => {
          let blob: Blob | null = (await getLocalVideoBlob(item.id)) || (await getLocalAudioBlob(item.id));
          if (!blob && (item.url?.startsWith('data:video/') || item.url?.startsWith('data:audio/'))) {
            blob = await dataUrlToBlob(item.url);
          }
          if (blob) {
            const kind = blob.type.startsWith('audio/') ? 'audio' : 'video';
            const mediaUrl = await uploadMediaBlob(blob, kind);
            sec.items[itemIdx] = { ...item, serverUrl: mediaUrl };
          }
        });
      } else if (
        item.itemType === 'track' &&
        item.sourceType === 'local' &&
        !(item.serverUrl && isServerMediaPath(item.serverUrl))
      ) {
        pendingUploads.push(async () => {
          let blob: Blob | null = await getLocalAudioBlob(item.id);
          if (!blob && item.url?.startsWith('data:audio/')) {
            blob = await dataUrlToBlob(item.url);
          }
          if (blob) {
            const mediaUrl = await uploadMediaBlob(blob, 'audio');
            sec.items[itemIdx] = { ...item, serverUrl: mediaUrl };
          }
        });
      }

      if (
        item.openConfig?.hasLocalAudioBlob &&
        !(item.openConfig.customAudioServerUrl && isServerMediaPath(item.openConfig.customAudioServerUrl))
      ) {
        pendingUploads.push(async () => {
          const blob = await getLocalAudioBlob(`sfx_${item.id}`);
          if (blob) {
            const mediaUrl = await uploadMediaBlob(blob, 'audio');
            sec.items[itemIdx] = {
              ...sec.items[itemIdx],
              openConfig: {
                ...sec.items[itemIdx].openConfig,
                customAudioUrl: mediaUrl,
                customAudioServerUrl: mediaUrl,
                hasLocalAudioBlob: false,
              },
            };
          }
        });
      }
    });
  });

  nextVideos.forEach((vid, idx) => {
    const hasServer = Boolean(vid.serverUrl && isServerMediaPath(vid.serverUrl));
    if (vid.sourceType === 'local' && !hasServer) {
      pendingUploads.push(async () => {
        let blob: Blob | null = await getLocalVideoBlob(vid.id);
        if (!blob && vid.url.startsWith('data:video/')) {
          blob = await dataUrlToBlob(vid.url);
        }
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'video');
          nextVideos[idx] = { ...vid, serverUrl: mediaUrl };
        }
      });
    }
  });

  nextTracks.forEach((trk, idx) => {
    const hasServer = Boolean(trk.serverUrl && isServerMediaPath(trk.serverUrl));
    if (trk.sourceType === 'local' && !hasServer) {
      pendingUploads.push(async () => {
        let blob: Blob | null = await getLocalAudioBlob(trk.id);
        if (!blob && trk.audioUrl.startsWith('data:audio/')) {
          blob = await dataUrlToBlob(trk.audioUrl);
        }
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'audio');
          nextTracks[idx] = { ...trk, serverUrl: mediaUrl };
        }
      });
    }
  });

  if (
    nextAmbientUrl === LOCAL_AMBIENT_MARKER ||
    nextAmbientUrl.startsWith('data:audio/') ||
    nextAmbientUrl.startsWith('blob:')
  ) {
    pendingUploads.push(async () => {
      let blob: Blob | null = await getLocalAudioBlob(LOCAL_AMBIENT_IDB_KEY);
      if (!blob && nextAmbientUrl.startsWith('data:audio/')) {
        blob = await dataUrlToBlob(nextAmbientUrl);
      }
      if (blob) {
        nextAmbientUrl = await uploadMediaBlob(blob, 'audio');
      } else if (!isServerMediaPath(nextAmbientUrl)) {
        nextAmbientUrl = '';
      }
    });
  }

  nextPhotos.forEach((photo, idx) => {
    if (photo.imageUrl.startsWith('data:image/')) {
      pendingUploads.push(async () => {
        const blob = await dataUrlToBlob(photo.imageUrl);
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'image');
          nextPhotos[idx] = { ...photo, imageUrl: mediaUrl };
        }
      });
    }
  });

  nextGifts.forEach((gift, idx) => {
    if (gift.imageUrl && gift.imageUrl.startsWith('data:image/')) {
      pendingUploads.push(async () => {
        const blob = await dataUrlToBlob(gift.imageUrl!);
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'image');
          nextGifts[idx] = { ...gift, imageUrl: mediaUrl };
        }
      });
    }
  });

  let nextGiftBox3D = store.giftBox3D
    ? {
        ...store.giftBox3D,
        sceneObjects: store.giftBox3D.sceneObjects
          ? store.giftBox3D.sceneObjects.map((obj) => ({ ...obj }))
          : undefined,
      }
    : undefined;
  let nextCinematicTimeline = store.cinematicTimeline
    ? store.cinematicTimeline.map((sc) => ({
        ...sc,
        objects: sc.objects.map((obj) => ({ ...obj })),
      }))
    : undefined;

  if (nextGiftBox3D?.sceneObjects) {
    nextGiftBox3D.sceneObjects.forEach((sceneObj, oIdx) => {
      if (sceneObj.customImageUrl && sceneObj.customImageUrl.startsWith('data:image/')) {
        pendingUploads.push(async () => {
          const blob = await dataUrlToBlob(sceneObj.customImageUrl!);
          if (blob && nextGiftBox3D?.sceneObjects?.[oIdx]) {
            const mediaUrl = await uploadMediaBlob(blob, 'image');
            nextGiftBox3D.sceneObjects[oIdx] = {
              ...nextGiftBox3D.sceneObjects[oIdx],
              customImageUrl: mediaUrl,
            };
          }
        });
      }
    });
  }

  if (nextCinematicTimeline) {
    nextCinematicTimeline.forEach((sc, sIdx) => {
      sc.objects.forEach((sceneObj, oIdx) => {
        if (sceneObj.customImageUrl && sceneObj.customImageUrl.startsWith('data:image/')) {
          pendingUploads.push(async () => {
            const blob = await dataUrlToBlob(sceneObj.customImageUrl!);
            if (blob && nextCinematicTimeline?.[sIdx]?.objects?.[oIdx]) {
              const mediaUrl = await uploadMediaBlob(blob, 'image');
              nextCinematicTimeline[sIdx].objects[oIdx] = {
                ...nextCinematicTimeline[sIdx].objects[oIdx],
                customImageUrl: mediaUrl,
              };
            }
          });
        }
      });
    });
  }

  for (let i = 0; i < pendingUploads.length; i += 1) {
    onProgress?.(`Uploading media file ${i + 1} of ${pendingUploads.length}...`);
    await pendingUploads[i]();
  }

  onProgress?.('Saving your personalized surprise...');

  const updatedDraft: GiftStoreState = {
    ...store,
    welcome: {
      ...store.welcome,
      coverImageUrl: nextCoverImageUrl,
      introVideo: nextIntroVideo,
    },
    background: nextBackground ?? store.background,
    chatExperience: nextChatExperience ?? store.chatExperience,
    customSections: nextCustomSections,
    videos: nextVideos,
    tracks: nextTracks,
    photos: nextPhotos,
    gifts: nextGifts,
    giftBox3D: nextGiftBox3D,
    cinematicTimeline: nextCinematicTimeline,
    sound: {
      ...store.sound,
      customAmbientUrl: nextAmbientUrl,
    },
  };

  const publishableState: GiftStoreState = {
    ...updatedDraft,
    welcome: {
      ...updatedDraft.welcome,
      introVideo: nextIntroVideo
        ? {
            ...nextIntroVideo,
            url: nextIntroVideo.serverUrl || nextIntroVideo.url,
            hasLocalBlob: false,
          }
        : undefined,
    },
    chatExperience: nextChatExperience
      ? {
          ...nextChatExperience,
          messages: nextChatExperience.messages.map((m) => ({
            ...m,
            voiceUrl: m.voiceServerUrl || m.voiceUrl,
            mediaUrl: m.mediaServerUrl || m.mediaUrl,
            hasLocalVoiceBlob: false,
            hasLocalMediaBlob: false,
          })),
        }
      : undefined,
    customSections: nextCustomSections.map((sec) => ({
      ...sec,
      items: sec.items.map((item) =>
        item.serverUrl
          ? { ...item, url: item.serverUrl, hasLocalBlob: false }
          : item,
      ),
    })),
    videos: nextVideos.map((v) =>
      v.serverUrl ? { ...v, url: v.serverUrl, hasLocalBlob: false } : v,
    ),
    tracks: nextTracks.map((t) =>
      t.serverUrl ? { ...t, audioUrl: t.serverUrl, hasLocalBlob: false } : t,
    ),
    sound: {
      ...updatedDraft.sound,
      customAmbientUrl: nextAmbientUrl,
      backgroundPlaying: false,
    },
  };

  return { updatedDraft, publishableState };
}

export async function createPublishedSurprise(
  surprise: GiftStoreState,
  passcode?: string | null,
): Promise<CreatedSurpriseResponse> {
  const res = await fetch('/api/surprises', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      ...CSRF_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ surprise, passcode: passcode || undefined }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to save surprise.');
  }

  const data = (await res.json()) as CreatedSurpriseResponse;
  return {
    ...data,
    surprise: sanitizeStorageState(data.surprise),
  };
}

export async function updatePublishedSurprise(
  id: string,
  surprise: GiftStoreState,
  editToken?: string | null,
  passcode?: string | null,
): Promise<SharedSurpriseResponse> {
  const headers: Record<string, string> = {
    ...CSRF_HEADERS,
    'Content-Type': 'application/json',
  };
  if (editToken) {
    headers.Authorization = `Bearer ${editToken}`;
  }

  const res = await fetch(`/api/surprises/${encodeURIComponent(id)}`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({ surprise, passcode: passcode || undefined }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Failed to update surprise.');
  }

  const data = (await res.json()) as SharedSurpriseResponse;
  return {
    ...data,
    surprise: sanitizeStorageState(data.surprise),
  };
}

export async function fetchPublicSurprise(
  id: string,
): Promise<
  | { status: 'found'; data: SharedSurpriseResponse }
  | {
      status: 'locked-passcode';
      title?: string;
      recipientName?: string;
      creatorName?: string;
      passcodeHint?: string;
    }
  | { status: 'locked-private'; error?: string }
  | { status: 'not-found' }
  | { status: 'error' }
> {
  try {
    const res = await fetch(`/api/surprises/${encodeURIComponent(id)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.status === 404) return { status: 'not-found' };
    if (res.status === 423) {
      const lockedData = (await res.json().catch(() => ({}))) as {
        title?: string;
        recipientName?: string;
        creatorName?: string;
        passcodeHint?: string;
      };
      return { status: 'locked-passcode', ...lockedData };
    }
    if (res.status === 403) {
      const errData = (await res.json().catch(() => ({}))) as { locked?: string; error?: string };
      if (errData.locked === 'private') {
        return { status: 'locked-private', error: errData.error };
      }
    }
    if (!res.ok) return { status: 'error' };
    const data = (await res.json()) as SharedSurpriseResponse;
    return {
      status: 'found',
      data: {
        ...data,
        surprise: sanitizeStorageState(data.surprise),
      },
    };
  } catch {
    return { status: 'error' };
  }
}

export async function unlockPublicSurprise(
  id: string,
  passcode: string,
): Promise<SharedSurpriseResponse> {
  const res = await fetch(`/api/surprises/${encodeURIComponent(id)}/unlock`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      ...CSRF_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ passcode }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Incorrect gift passcode.');
  }
  const data = (await res.json()) as SharedSurpriseResponse;
  return {
    ...data,
    surprise: sanitizeStorageState(data.surprise),
  };
}

export async function fetchOwnedSurprise(
  id: string,
  editToken?: string | null,
): Promise<SharedSurpriseResponse | null> {
  try {
    const headers: Record<string, string> = {};
    if (editToken) {
      headers.Authorization = `Bearer ${editToken}`;
    }
    const res = await fetch(`/api/surprises/${encodeURIComponent(id)}/owner`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as SharedSurpriseResponse;
    return {
      ...data,
      surprise: sanitizeStorageState(data.surprise),
    };
  } catch {
    return null;
  }
}

export async function fetchMySurprises(): Promise<SurpriseSummaryDTO[]> {
  try {
    const res = await fetch('/api/my-surprises', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { surprises?: SurpriseSummaryDTO[] };
    return Array.isArray(data.surprises) ? data.surprises : [];
  } catch {
    return [];
  }
}

export async function deletePublishedSurprise(
  id: string,
  editToken?: string | null,
): Promise<boolean> {
  try {
    const headers: Record<string, string> = { ...CSRF_HEADERS };
    if (editToken) {
      headers.Authorization = `Bearer ${editToken}`;
    }
    const res = await fetch(`/api/surprises/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

// --- Two-Way Recipient Response API Helpers ---

export interface ResponsePendingFiles {
  videos?: Record<string, File>;
  tracks?: Record<string, File>;
  photos?: Record<string, File>;
}

export async function preparePublishableResponse(
  draft: SurpriseResponseDraft,
  pendingFiles: ResponsePendingFiles,
  onProgress?: (msg: string) => void,
): Promise<SurpriseResponseDraft> {
  const nextPhotos: PhotoEntry[] = [...draft.photos];
  const nextVideos: VideoEntry[] = [...draft.videos];
  const nextTracks: TrackEntry[] = [...draft.tracks];

  const tasks: Array<() => Promise<void>> = [];

  nextPhotos.forEach((photo, idx) => {
    const file = pendingFiles.photos?.[photo.id];
    if (file && !isServerMediaPath(photo.imageUrl)) {
      tasks.push(async () => {
        const mediaUrl = await uploadMediaBlob(file, 'image');
        nextPhotos[idx] = { ...photo, imageUrl: mediaUrl };
      });
    } else if (photo.imageUrl.startsWith('data:image/')) {
      tasks.push(async () => {
        const blob = await dataUrlToBlob(photo.imageUrl);
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'image');
          nextPhotos[idx] = { ...photo, imageUrl: mediaUrl };
        }
      });
    }
  });

  nextVideos.forEach((vid, idx) => {
    const hasServer = Boolean(vid.serverUrl && isServerMediaPath(vid.serverUrl));
    if (vid.sourceType === 'local' && !hasServer) {
      const file = pendingFiles.videos?.[vid.id];
      tasks.push(async () => {
        let blob: Blob | null = file || (await getLocalVideoBlob(vid.id));
        if (!blob && vid.url.startsWith('data:video/')) {
          blob = await dataUrlToBlob(vid.url);
        }
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'video');
          nextVideos[idx] = { ...vid, url: mediaUrl, serverUrl: mediaUrl, hasLocalBlob: false };
        }
      });
    }
  });

  nextTracks.forEach((trk, idx) => {
    const hasServer = Boolean(trk.serverUrl && isServerMediaPath(trk.serverUrl));
    if (trk.sourceType === 'local' && !hasServer) {
      const file = pendingFiles.tracks?.[trk.id];
      tasks.push(async () => {
        let blob: Blob | null = file || (await getLocalAudioBlob(trk.id));
        if (!blob && trk.audioUrl.startsWith('data:audio/')) {
          blob = await dataUrlToBlob(trk.audioUrl);
        }
        if (blob) {
          const mediaUrl = await uploadMediaBlob(blob, 'audio');
          nextTracks[idx] = { ...trk, audioUrl: mediaUrl, serverUrl: mediaUrl, hasLocalBlob: false };
        }
      });
    }
  });

  for (let i = 0; i < tasks.length; i += 1) {
    onProgress?.(`Uploading response media (${i + 1} of ${tasks.length})...`);
    await tasks[i]();
  }

  onProgress?.('Sending your response...');

  return {
    ...draft,
    photos: nextPhotos,
    videos: nextVideos,
    tracks: nextTracks,
  };
}

export async function submitSurpriseResponse(
  surpriseId: string,
  responseDraft: SurpriseResponseDraft,
): Promise<{ id: string; responseEditToken: string; response: SurpriseResponseDTO }> {
  const res = await fetch(`/api/surprises/${encodeURIComponent(surpriseId)}/responses`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      ...CSRF_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ response: responseDraft }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Unable to send your response.');
  }

  return (await res.json()) as {
    id: string;
    responseEditToken: string;
    response: SurpriseResponseDTO;
  };
}

export async function updateSurpriseResponse(
  surpriseId: string,
  responseId: string,
  responseDraft: SurpriseResponseDraft,
  responseEditToken?: string | null,
): Promise<SurpriseResponseDTO> {
  const headers: Record<string, string> = {
    ...CSRF_HEADERS,
    'Content-Type': 'application/json',
  };
  if (responseEditToken) {
    headers.Authorization = `Bearer ${responseEditToken}`;
  }

  const res = await fetch(
    `/api/surprises/${encodeURIComponent(surpriseId)}/responses/${encodeURIComponent(responseId)}`,
    {
      method: 'PUT',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ response: responseDraft }),
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Unable to update your response.');
  }

  const data = (await res.json()) as { response: SurpriseResponseDTO };
  return data.response;
}

export async function fetchMySurpriseResponse(
  surpriseId: string,
  responseEditToken?: string | null,
): Promise<SurpriseResponseDTO | null> {
  try {
    const headers: Record<string, string> = {};
    if (responseEditToken) {
      headers.Authorization = `Bearer ${responseEditToken}`;
    }
    const res = await fetch(`/api/surprises/${encodeURIComponent(surpriseId)}/my-response`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { responses?: SurpriseResponseDTO[] };
    return Array.isArray(data.responses) && data.responses.length > 0 ? data.responses[0] : null;
  } catch {
    return null;
  }
}

export async function fetchCreatorResponses(
  surpriseId: string,
  editToken?: string | null,
): Promise<SurpriseResponseDTO[]> {
  try {
    const headers: Record<string, string> = {};
    if (editToken) {
      headers.Authorization = `Bearer ${editToken}`;
    }
    const res = await fetch(`/api/surprises/${encodeURIComponent(surpriseId)}/responses`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { responses?: SurpriseResponseDTO[] };
    return Array.isArray(data.responses) ? data.responses : [];
  } catch {
    return [];
  }
}

export async function markSurpriseResponsesReadApi(
  surpriseId: string,
  editToken?: string | null,
): Promise<void> {
  try {
    const headers: Record<string, string> = { ...CSRF_HEADERS };
    if (editToken) {
      headers.Authorization = `Bearer ${editToken}`;
    }
    await fetch(`/api/surprises/${encodeURIComponent(surpriseId)}/responses/mark-read`, {
      method: 'POST',
      credentials: 'same-origin',
      headers,
    });
  } catch {
    // Ignore non-critical read-receipt error
  }
}

export async function replyToSurpriseResponse(
  surpriseId: string,
  responseId: string,
  message: string,
  editToken?: string | null,
): Promise<SurpriseResponseDTO> {
  const headers: Record<string, string> = {
    ...CSRF_HEADERS,
    'Content-Type': 'application/json',
  };
  if (editToken) {
    headers.Authorization = `Bearer ${editToken}`;
  }

  const res = await fetch(
    `/api/surprises/${encodeURIComponent(surpriseId)}/responses/${encodeURIComponent(responseId)}/reply`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ message }),
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Unable to send reply.');
  }

  const data = (await res.json()) as { response: SurpriseResponseDTO };
  return data.response;
}

