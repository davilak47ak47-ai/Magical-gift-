import type {
  AudioSourceType,
  BackupBundle,
  CustomGiftSection,
  CustomSectionItem,
  CustomSectionItemType,
  CustomSectionType,
  FinalSurpriseSettings,
  GiftBoxEntry,
  GiftStoreState,
  PersonalNoteEntry,
  PhotoEntry,
  SecretLetterEntry,
  SingleItemBackupPayload,
  SoundSettings,
  SurpriseResponseDraft,
  SurpriseStepItem,
  SurpriseStepKind,
  TextEntry,
  ThemeId,
  TrackEntry,
  VideoEntry,
  VideoSourceType,
  WelcomeSettings,
} from '../types/gift';
import {
  DEFAULT_APP_BRANDING,
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_CELEBRATION_EFFECTS,
  DEFAULT_CHAT_EXPERIENCE,
  DEFAULT_FUNNY_MODE_CONFIG,
  DEFAULT_GIFT_3D_CONFIG,
  DEFAULT_LETTER_DESIGN,
} from './backgroundPresets';
import { resolveUniversalMedia } from './embedResolver';
import {
  sanitizeAppBrandingConfig,
  sanitizeBackgroundConfig,
  sanitizeCelebrationEffects,
  sanitizeChatExperienceConfig,
  sanitizeCinematicSettings,
  sanitizeCinematicTimeline,
  sanitizeCreatorIntroVideo,
  sanitizeFunnyEffectsConfig,
  sanitizeGiftBox3DConfig,
  sanitizeGiftPrivacy,
  sanitizeItemOpenConfig,
  sanitizeLetterDesign,
  sanitizePhotoEditRecipe,
  sanitizePhotoViewerBackground,
  sanitizeStickerPlacements,
} from './studioSanitizers';

export const GIFT_PURPOSE_SUGGESTIONS: string[] = [
  'Happy Birthday',
  'Best Wishes',
  'Congratulations',
  'Friendship',
  'Love',
  'Anniversary',
  'Thank You',
  'Special Surprise',
];

export const CUSTOM_SECTION_TYPE_OPTIONS: Array<{
  id: CustomSectionType;
  label: string;
  hint: string;
}> = [
  { id: 'mixed', label: 'Everything (Photos, Videos, Audio, Notes)', hint: 'Add any mix of messages, photos, videos & songs' },
  { id: 'messages', label: 'Messages & Wishes', hint: 'Heartfelt messages, birthday wishes, or quotes' },
  { id: 'photos', label: 'Photo Gallery', hint: 'Personal photographs with captions' },
  { id: 'videos', label: 'Video Memories', hint: 'Uploaded clips or YouTube videos' },
  { id: 'music', label: 'Music & Songs', hint: 'MP3/audio files or YouTube songs' },
  { id: 'notes', label: 'Notes & Poetry', hint: 'Long letters, stories, or poems' },
  { id: 'gifts', label: 'Special Gift Moments', hint: 'Surprise reveals and tokens' },
];

export const CUSTOM_SECTION_NAME_SUGGESTIONS: string[] = [
  'Love Letter',
  'Birthday Wishes',
  'Memories',
  'Funny Moments',
  'Special Messages',
  'Wedding Wishes',
  'Personal Gallery',
];

export function slugifyGiftSegment(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function buildPreviewSlug(welcome?: Partial<WelcomeSettings>): string {
  const preferred = slugifyGiftSegment(welcome?.preferredSlug || '');
  if (preferred) {
    return preferred.slice(0, 56).replace(/-+$/g, '') || 'magical-gift';
  }
  const recipient = slugifyGiftSegment(welcome?.recipientName || '');
  const purpose = slugifyGiftSegment(welcome?.purpose || '');
  const creator = slugifyGiftSegment(welcome?.creatorName || '');
  const title = slugifyGiftSegment(welcome?.title || '');

  let combined = '';
  if (recipient && purpose) {
    combined = `${recipient}-${purpose}`;
  } else if (recipient && title && title !== 'the-magical-gift' && title !== 'magical-gift') {
    combined = `${recipient}-${title}`;
  } else if (recipient) {
    combined = `${recipient}-gift`;
  } else if (purpose && creator) {
    combined = `${creator}-${purpose}`;
  } else if (purpose) {
    combined = purpose;
  } else if (title && title !== 'the-magical-gift') {
    combined = title;
  } else if (creator) {
    combined = `${creator}-gift`;
  } else {
    combined = 'magical-gift';
  }

  return combined.slice(0, 52).replace(/-+$/g, '') || 'magical-gift';
}

export const CURATED_STICKERS: { id: string; symbol: string; label: string; anim: 'pulse' | 'float' | 'spin' }[] = [
  { id: 'heart-spark', symbol: '💖', label: 'Sparkling Heart', anim: 'pulse' },
  { id: 'red-heart', symbol: '❤️', label: 'Classic Heart', anim: 'pulse' },
  { id: 'rose', symbol: '🌹', label: 'Velvet Rose', anim: 'float' },
  { id: 'bouquet', symbol: '💐', label: 'Flower Bouquet', anim: 'float' },
  { id: 'blossom', symbol: '🌸', label: 'Cherry Blossom', anim: 'float' },
  { id: 'sparkles', symbol: '✨', label: 'Golden Sparkles', anim: 'spin' },
  { id: 'butterfly', symbol: '🦋', label: 'Butterfly', anim: 'float' },
  { id: 'celebration', symbol: '🎉', label: 'Celebration', anim: 'pulse' },
  { id: 'hug', symbol: '🥰', label: 'Warm Smile', anim: 'pulse' },
  { id: 'letter', symbol: '💌', label: 'Love Letter', anim: 'float' },
  { id: 'star', symbol: '💫', label: 'Shooting Star', anim: 'spin' },
  { id: 'tulip', symbol: '🌷', label: 'Pastel Tulip', anim: 'float' },
];

export const DIGITAL_GIFT_OPTIONS: { id: string; label: string; emoji: string; description: string }[] = [
  {
    id: 'gift_bouquet',
    label: 'Eternal Rose Bouquet',
    emoji: '💐',
    description: 'Handpicked blooms wrapped in cream ribbon.',
  },
  {
    id: 'gift_gem',
    label: 'Starlight Keepsake Charm',
    emoji: '💎',
    description: 'A luminous little treasure to remember this day.',
  },
  {
    id: 'gift_tea',
    label: 'Warm Tea & Sweet Pastry',
    emoji: '🍵',
    description: 'A cozy treat for a peaceful afternoon.',
  },
  {
    id: 'gift_hug',
    label: 'Golden Hug Voucher',
    emoji: '🤗',
    description: 'Redeemable anytime, near or far.',
  },
  {
    id: 'gift_crown',
    label: 'Crown of Appreciation',
    emoji: '👑',
    description: 'For making someone feel truly cherished.',
  },
  {
    id: 'gift_melody',
    label: 'Music Box Wish',
    emoji: '🎵',
    description: 'A chime of warmth and gratitude.',
  },
];

export function createEmptyResponseDraft(): SurpriseResponseDraft {
  return {
    responderName: '',
    rating: null,
    reviewMessage: '',
    thankYouMessage: '',
    stickers: [],
    poetryOrJokes: [],
    photos: [],
    videos: [],
    tracks: [],
    digitalGift: null,
  };
}

export const STORAGE_KEY = 'the_magical_gift_store_v1';
export const LOCAL_AMBIENT_IDB_KEY = 'ambient_bg';
export const LOCAL_AMBIENT_MARKER = 'idb://ambient_bg';

const VALID_THEMES: ThemeId[] = [
  'classic-blush',
  'celestial-dreams',
  'enchanted-forest',
  'art-deco-romance',
];

export const VALID_STEP_KINDS: SurpriseStepKind[] = [
  'custom-section',
  'chat',
  'message',
  'photo',
  'video',
  'track',
  'funny',
  'joke',
  'gift',
  'letter',
  'note',
  'stickers',
];

const DIRECT_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.ogv', '.mov', '.m4v', '.m3u8'];
const UPLOAD_VIDEO_EXTENSIONS = [...DIRECT_VIDEO_EXTENSIONS, '.mkv', '.avi'];
const UPLOAD_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.flac', '.opus', '.weba'];

export function isAcceptedVideoFile(file: { name: string; type: string }): boolean {
  const lowerType = (file.type || '').toLowerCase();
  if (lowerType.startsWith('video/')) return true;
  if (!lowerType || lowerType === 'application/octet-stream') {
    const lowerName = (file.name || '').toLowerCase();
    return UPLOAD_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  }
  return false;
}

export function isAcceptedAudioFile(file: { name: string; type: string }): boolean {
  const lowerType = (file.type || '').toLowerCase();
  if (lowerType.startsWith('audio/')) return true;
  if (!lowerType || lowerType === 'application/octet-stream') {
    const lowerName = (file.name || '').toLowerCase();
    return UPLOAD_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  }
  return false;
}

let monotonicCounter = 0;

export function createId(prefix = 'item'): string {
  monotonicCounter += 1;
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${monotonicCounter.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultGiftState(): GiftStoreState {
  return {
    theme: 'classic-blush',
    welcome: {
      title: 'The Magical Gift',
      subtitle: 'A curated keepsake waiting for your own words, memories, and surprises.',
      recipientName: '',
      creatorName: '',
      purpose: '',
      coverImageUrl: '',
      preferredSlug: '',
    },
    customSections: [],
    messages: [],
    funnyQuestions: [],
    jokes: [],
    photos: [],
    videos: [],
    tracks: [],
    gifts: [
      {
        id: 'gift_box_1',
        label: 'Gift Box I',
        theme: 'blush',
        message: '',
        imageUrl: '',
      },
      {
        id: 'gift_box_2',
        label: 'Gift Box II',
        theme: 'burgundy',
        message: '',
        imageUrl: '',
      },
      {
        id: 'gift_box_3',
        label: 'Gift Box III',
        theme: 'lavender',
        message: '',
        imageUrl: '',
      },
      {
        id: 'gift_box_4',
        label: 'Gift Box IV',
        theme: 'ivory',
        message: '',
        imageUrl: '',
      },
    ],
    secretLetters: [],
    personalNotes: [],
    stickers: [],
    finalSurprise: {
      headline: 'The Final Surprise',
      message: '',
      closingMessage: '',
      allowReplay: true,
    },
    sound: {
      volume: 0.65,
      muted: false,
      chimesEnabled: true,
      backgroundPlaying: false,
      customAmbientUrl: '',
      autoPlayEnabled: false,
      backgroundTrackId: '',
      backgroundTrackTitle: '',
      sfxVolume: 0.75,
    },
    stepOrder: [],
    background: DEFAULT_BACKGROUND_CONFIG,
    giftBox3D: DEFAULT_GIFT_3D_CONFIG,
    effects: DEFAULT_CELEBRATION_EFFECTS,
    letterStudioDefault: DEFAULT_LETTER_DESIGN,
    funnyMode: DEFAULT_FUNNY_MODE_CONFIG,
    chatExperience: DEFAULT_CHAT_EXPERIENCE,
    appBranding: DEFAULT_APP_BRANDING,
  };
}

export function normalizeVideoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:|blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com)\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function parseYouTubeId(rawUrl: string): string | null {
  const normalized = normalizeVideoUrl(rawUrl);
  if (!normalized) return null;

  try {
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0];
      return candidate && /^[a-zA-Z0-9_-]{6,15}$/.test(candidate) ? candidate : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,15}$/.test(vParam)) {
        return vParam;
      }

      const parts = url.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')
      ) {
        const candidate = parts[1];
        return /^[a-zA-Z0-9_-]{6,15}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function getYouTubeEmbedUrl(rawUrl: string): string | null {
  const id = parseYouTubeId(rawUrl);
  return id ? `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&enablejsapi=1` : null;
}

export function getYouTubeThumbnailUrl(rawUrl: string): string | null {
  const id = parseYouTubeId(rawUrl);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

const SERVER_MEDIA_PATH_REGEX = /^\/api\/media\/med_[a-zA-Z0-9_-]{6,64}\.[a-z0-9]{2,5}$/i;

export function isServerMediaPath(rawUrl: string): boolean {
  return SERVER_MEDIA_PATH_REGEX.test(rawUrl.trim());
}

export function isDirectVideoFileUrl(rawUrl: string): boolean {
  const normalized = normalizeVideoUrl(rawUrl);
  if (!normalized) return false;
  if (normalized.startsWith('blob:') || normalized.startsWith('data:video/')) {
    return true;
  }
  if (isServerMediaPath(normalized)) {
    const lowerPath = normalized.toLowerCase();
    return DIRECT_VIDEO_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const lowerPath = parsed.pathname.toLowerCase();
    return DIRECT_VIDEO_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
  } catch {
    return false;
  }
}

export function isValidMediaUrl(rawUrl: string): boolean {
  const trimmed = normalizeVideoUrl(rawUrl);
  if (!trimmed) return false;
  if (isServerMediaPath(trimmed) || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateVideoInput(input: {
  id?: string;
  title: string;
  description: string;
  category: string;
  url: string;
  isLocal?: boolean;
}): { ok: true; entry: VideoEntry } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: 'Please enter a video title.' };
  }

  const normalizedUrl = normalizeVideoUrl(input.url);
  if (!normalizedUrl) {
    return {
      ok: false,
      error: 'Please enter a YouTube URL, a direct MP4/WebM video link, or upload a video file.',
    };
  }

  if (input.isLocal || normalizedUrl.startsWith('blob:') || normalizedUrl.startsWith('data:video/')) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('vid'),
        title,
        description: input.description.trim(),
        category: input.category.trim() || 'General',
        sourceType: 'local',
        // IndexedDB stores uploaded local blobs by entry.id; avoid persisting stale blob: URLs
        url: normalizedUrl.startsWith('data:video/') ? normalizedUrl : '',
        hasLocalBlob: true,
        createdAt: new Date().toISOString(),
      },
    };
  }

  const ytId = parseYouTubeId(normalizedUrl);
  if (ytId) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('vid'),
        title,
        description: input.description.trim(),
        category: input.category.trim() || 'General',
        sourceType: 'youtube',
        url: normalizedUrl,
        embedUrl: getYouTubeEmbedUrl(normalizedUrl) ?? undefined,
        thumbnailUrl: getYouTubeThumbnailUrl(normalizedUrl) ?? undefined,
        createdAt: new Date().toISOString(),
      },
    };
  }

  if (isDirectVideoFileUrl(normalizedUrl)) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('vid'),
        title,
        description: input.description.trim(),
        category: input.category.trim() || 'General',
        sourceType: 'url',
        embedPlatform: 'direct-video',
        url: normalizedUrl,
        createdAt: new Date().toISOString(),
      },
    };
  }

  const universal = resolveUniversalMedia(normalizedUrl);
  if (universal.ok) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('vid'),
        title,
        description: input.description.trim(),
        category: input.category.trim() || universal.platformLabel || 'Web Media',
        sourceType: universal.platform === 'youtube' ? 'youtube' : universal.playbackMode === 'html5-video' ? 'url' : 'embed',
        embedPlatform: universal.platform,
        url: universal.normalizedUrl,
        embedUrl: universal.embedUrl ?? undefined,
        thumbnailUrl: universal.thumbnailUrl ?? undefined,
        createdAt: new Date().toISOString(),
      },
    };
  }

  return {
    ok: false,
    error: universal.error,
  };
}

export function resolveVideoEntry(input: {
  id?: string;
  title: string;
  description: string;
  category: string;
  url: string;
  sourceType?: VideoSourceType;
}): VideoEntry {
  const cleanUrl = normalizeVideoUrl(input.url);
  const ytId = parseYouTubeId(cleanUrl);
  const detectedType: VideoSourceType =
    input.sourceType === 'local' || cleanUrl.startsWith('blob:') || cleanUrl.startsWith('data:')
      ? 'local'
      : ytId
        ? 'youtube'
        : 'url';

  return {
    id: input.id ?? createId('vid'),
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim() || 'General',
    sourceType: detectedType,
    url: cleanUrl,
    embedUrl: detectedType === 'youtube' ? getYouTubeEmbedUrl(cleanUrl) ?? undefined : undefined,
    thumbnailUrl: detectedType === 'youtube' ? getYouTubeThumbnailUrl(cleanUrl) ?? undefined : undefined,
    hasLocalBlob: detectedType === 'local',
    createdAt: new Date().toISOString(),
  };
}

export function validateTrackInput(input: {
  id?: string;
  title: string;
  artist: string;
  audioUrl: string;
  isLocal?: boolean;
}): { ok: true; entry: TrackEntry } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: 'Please enter a song title.' };
  }

  const trimmedUrl = input.audioUrl.trim();
  if (!trimmedUrl) {
    return {
      ok: false,
      error: 'Please enter a valid audio link (MP3/WAV/OGG), a YouTube song link, or upload a local audio file.',
    };
  }

  const isLocalSource = Boolean(
    input.isLocal || trimmedUrl.startsWith('blob:') || trimmedUrl.startsWith('data:audio/'),
  );

  if (isLocalSource) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('trk'),
        title,
        artist: input.artist.trim() || 'Personal Selection',
        // Avoid persisting ephemeral blob: URLs in localStorage; IndexedDB holds the blob keyed by id.
        audioUrl: trimmedUrl.startsWith('data:') ? trimmedUrl : '',
        sourceType: 'local',
        hasLocalBlob: true,
        createdAt: new Date().toLocaleDateString(),
      },
    };
  }

  const normalizedUrl = normalizeVideoUrl(trimmedUrl);
  const ytId = parseYouTubeId(normalizedUrl);
  if (ytId) {
    return {
      ok: true,
      entry: {
        id: input.id ?? createId('trk'),
        title,
        artist: input.artist.trim() || 'YouTube Selection',
        audioUrl: normalizedUrl,
        embedUrl: getYouTubeEmbedUrl(normalizedUrl) ?? undefined,
        thumbnailUrl: getYouTubeThumbnailUrl(normalizedUrl) ?? undefined,
        sourceType: 'youtube',
        hasLocalBlob: false,
        createdAt: new Date().toLocaleDateString(),
      },
    };
  }

  if (!isValidMediaUrl(normalizedUrl)) {
    return {
      ok: false,
      error: 'Please enter a valid audio link (MP3/WAV/OGG), YouTube link, or upload a local audio file.',
    };
  }

  return {
    ok: true,
    entry: {
      id: input.id ?? createId('trk'),
      title,
      artist: input.artist.trim() || 'Personal Selection',
      audioUrl: normalizedUrl,
      sourceType: 'url',
      hasLocalBlob: false,
      createdAt: new Date().toLocaleDateString(),
    },
  };
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function nextTrackIndex(current: number, length: number): number {
  if (length <= 0) return -1;
  return (current + 1) % length;
}

export function prevTrackIndex(current: number, length: number): number {
  if (length <= 0) return -1;
  return (current - 1 + length) % length;
}

function sanitizeTextEntryList(raw: unknown): TextEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TextEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<TextEntry>;
    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('txt');
    const id = seen.has(rawId) ? createId('txt') : rawId;
    seen.add(id);
    const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Untitled';
    const body = typeof obj.body === 'string' ? obj.body : '';
    const createdAt = typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt : new Date().toLocaleDateString();
    out.push({
      id,
      title,
      body,
      tag: typeof obj.tag === 'string' ? obj.tag : undefined,
      stickers: obj.stickers ? sanitizeStickerPlacements(obj.stickers) : undefined,
      openConfig: obj.openConfig ? sanitizeItemOpenConfig(obj.openConfig) : undefined,
      createdAt,
    });
  }
  return out;
}

function sanitizeLetterList(raw: unknown): SecretLetterEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SecretLetterEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const l = item as Partial<SecretLetterEntry>;
    const rawId = typeof l.id === 'string' && l.id.trim() ? l.id.trim() : createId('ltr');
    const id = seen.has(rawId) ? createId('ltr') : rawId;
    seen.add(id);
    out.push({
      id,
      title: typeof l.title === 'string' && l.title.trim() ? l.title : 'Sealed Letter',
      recipient: typeof l.recipient === 'string' ? l.recipient : '',
      sender: typeof l.sender === 'string' ? l.sender : '',
      body: typeof l.body === 'string' ? l.body : '',
      dateLabel: typeof l.dateLabel === 'string' ? l.dateLabel : '',
      sealInitials: typeof l.sealInitials === 'string' ? l.sealInitials.slice(0, 4) : '',
      stickers: l.stickers ? sanitizeStickerPlacements(l.stickers) : undefined,
      letterStyle: l.letterStyle ? sanitizeLetterDesign(l.letterStyle) : undefined,
      openConfig: l.openConfig ? sanitizeItemOpenConfig(l.openConfig) : undefined,
    });
  }
  return out;
}

function sanitizeStepOrderList(raw: unknown): SurpriseStepItem[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: SurpriseStepItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<SurpriseStepItem>;
    if (typeof s.kind !== 'string' || !VALID_STEP_KINDS.includes(s.kind as SurpriseStepKind)) continue;
    if (typeof s.targetId !== 'string' || !s.targetId.trim()) continue;
    const id = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `${s.kind}:${s.targetId.trim()}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    out.push({
      id,
      kind: s.kind as SurpriseStepKind,
      targetId: s.targetId.trim(),
      enabled: typeof s.enabled === 'boolean' ? s.enabled : true,
    });
  }
  return out;
}

const VALID_CUSTOM_SECTION_TYPES: CustomSectionType[] = [
  'mixed',
  'messages',
  'photos',
  'videos',
  'music',
  'notes',
  'gifts',
];

const VALID_CUSTOM_ITEM_TYPES: CustomSectionItemType[] = [
  'message',
  'photo',
  'video',
  'track',
  'note',
  'embed',
  'funny',
];

export function sanitizeCustomSectionList(raw: unknown): CustomGiftSection[] {
  if (!Array.isArray(raw)) return [];
  const seenSecIds = new Set<string>();
  const out: CustomGiftSection[] = [];

  for (const rawSec of raw) {
    if (!rawSec || typeof rawSec !== 'object') continue;
    const sec = rawSec as Partial<CustomGiftSection>;
    const rawId = typeof sec.id === 'string' && sec.id.trim() ? sec.id.trim() : createId('sec');
    const id = seenSecIds.has(rawId) ? createId('sec') : rawId;
    seenSecIds.add(id);

    const sectionType: CustomSectionType =
      typeof sec.sectionType === 'string' &&
      VALID_CUSTOM_SECTION_TYPES.includes(sec.sectionType as CustomSectionType)
        ? (sec.sectionType as CustomSectionType)
        : 'mixed';

    const seenItemIds = new Set<string>();
    const items: CustomSectionItem[] = Array.isArray(sec.items)
      ? sec.items
          .filter((it): it is CustomSectionItem => Boolean(it && typeof it === 'object'))
          .map((it) => {
            const rawItemId =
              typeof it.id === 'string' && it.id.trim() ? it.id.trim() : createId('csi');
            const itemId = seenItemIds.has(rawItemId) ? createId('csi') : rawItemId;
            seenItemIds.add(itemId);

            const itemType: CustomSectionItemType =
              typeof it.itemType === 'string' &&
              VALID_CUSTOM_ITEM_TYPES.includes(it.itemType as CustomSectionItemType)
                ? (it.itemType as CustomSectionItemType)
                : 'message';

            const rawUrl = typeof it.url === 'string' ? it.url.trim() : '';
            const rawServerUrl =
              typeof it.serverUrl === 'string' && isServerMediaPath(it.serverUrl)
                ? it.serverUrl
                : undefined;

            const isMediaItem =
              itemType === 'video' || itemType === 'track' || itemType === 'embed' || itemType === 'funny';
            const isLocal =
              isMediaItem &&
              it.sourceType !== 'youtube' &&
              it.sourceType !== 'embed' &&
              (it.sourceType === 'local' ||
                Boolean(it.hasLocalBlob) ||
                rawUrl.startsWith('blob:') ||
                Boolean(rawServerUrl));
            const ytId = isMediaItem && !isLocal ? parseYouTubeId(rawUrl || it.embedUrl || '') : null;
            const normalizedYt = ytId ? normalizeVideoUrl(rawUrl || `https://www.youtube.com/watch?v=${ytId}`) : '';
            const resolvedUniversal =
              isMediaItem && !isLocal && !ytId && rawUrl ? resolveUniversalMedia(rawUrl) : null;

            return {
              id: itemId,
              itemType,
              title: typeof it.title === 'string' && it.title.trim() ? it.title.trim() : 'Untitled',
              body: typeof it.body === 'string' ? it.body : undefined,
              url: ytId
                ? normalizedYt
                : isLocal && rawUrl.startsWith('blob:')
                  ? ''
                  : isValidMediaUrl(rawUrl)
                    ? rawUrl
                    : rawServerUrl || undefined,
              serverUrl: ytId
                ? undefined
                : rawServerUrl ?? (isServerMediaPath(rawUrl) ? rawUrl : undefined),
              embedUrl: ytId
                ? getYouTubeEmbedUrl(normalizedYt) ?? it.embedUrl
                : resolvedUniversal && resolvedUniversal.ok && resolvedUniversal.embedUrl
                  ? resolvedUniversal.embedUrl
                  : it.embedUrl,
              embedPlatform:
                resolvedUniversal && resolvedUniversal.ok ? resolvedUniversal.platform : it.embedPlatform,
              thumbnailUrl: ytId
                ? getYouTubeThumbnailUrl(normalizedYt) ?? it.thumbnailUrl
                : typeof it.thumbnailUrl === 'string' && isValidMediaUrl(it.thumbnailUrl)
                  ? it.thumbnailUrl
                  : undefined,
              sourceType: isMediaItem
                ? ytId
                  ? 'youtube'
                  : isLocal
                    ? 'local'
                    : itemType === 'embed' || (resolvedUniversal && resolvedUniversal.ok && resolvedUniversal.playbackMode === 'iframe-embed')
                      ? 'embed'
                      : 'url'
                : undefined,
              artist: typeof it.artist === 'string' ? it.artist : undefined,
              hasLocalBlob: isMediaItem ? isLocal || Boolean(it.hasLocalBlob) : undefined,
              stickers: it.stickers ? sanitizeStickerPlacements(it.stickers) : undefined,
              openConfig: it.openConfig ? sanitizeItemOpenConfig(it.openConfig) : undefined,
              originalImageUrl:
                itemType === 'photo' && typeof it.originalImageUrl === 'string' && isValidMediaUrl(it.originalImageUrl)
                  ? it.originalImageUrl
                  : undefined,
              editRecipe: itemType === 'photo' && it.editRecipe ? sanitizePhotoEditRecipe(it.editRecipe) : undefined,
              viewerBackground:
                itemType === 'photo' && it.viewerBackground
                  ? sanitizePhotoViewerBackground(it.viewerBackground)
                  : undefined,
              createdAt:
                typeof it.createdAt === 'string' && it.createdAt.trim()
                  ? it.createdAt
                  : new Date().toISOString(),
            };
          })
      : [];

    out.push({
      id,
      name: typeof sec.name === 'string' && sec.name.trim() ? sec.name.trim() : 'Custom Section',
      description: typeof sec.description === 'string' ? sec.description : '',
      sectionType,
      items,
      enabled: typeof sec.enabled === 'boolean' ? sec.enabled : true,
      createdAt:
        typeof sec.createdAt === 'string' && sec.createdAt.trim()
          ? sec.createdAt
          : new Date().toISOString(),
    });
  }
  return out;
}

export function sanitizeStorageState(raw: unknown): GiftStoreState {
  const fallback = createDefaultGiftState();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<GiftStoreState>;

  const safeTheme: ThemeId =
    typeof obj.theme === 'string' && VALID_THEMES.includes(obj.theme as ThemeId)
      ? (obj.theme as ThemeId)
      : fallback.theme;

  const rawCover = typeof obj.welcome?.coverImageUrl === 'string' ? obj.welcome.coverImageUrl.trim() : '';

  const safeWelcome: WelcomeSettings = {
    title:
      typeof obj.welcome?.title === 'string' && obj.welcome.title.trim()
        ? obj.welcome.title
        : fallback.welcome.title,
    subtitle:
      typeof obj.welcome?.subtitle === 'string'
        ? obj.welcome.subtitle
        : fallback.welcome.subtitle,
    recipientName: typeof obj.welcome?.recipientName === 'string' ? obj.welcome.recipientName : '',
    creatorName: typeof obj.welcome?.creatorName === 'string' ? obj.welcome.creatorName : '',
    purpose: typeof obj.welcome?.purpose === 'string' ? obj.welcome.purpose : '',
    coverImageUrl: rawCover && isValidMediaUrl(rawCover) ? rawCover : '',
    preferredSlug:
      typeof obj.welcome?.preferredSlug === 'string'
        ? slugifyGiftSegment(obj.welcome.preferredSlug).slice(0, 56)
        : '',
    introVideo: obj.welcome?.introVideo ? sanitizeCreatorIntroVideo(obj.welcome.introVideo) : undefined,
  };

  const safeGifts: GiftBoxEntry[] =
    Array.isArray(obj.gifts) && obj.gifts.length > 0
      ? obj.gifts.map((g, idx) => ({
          id: typeof g?.id === 'string' && g.id.trim() ? g.id : `gift_box_${idx + 1}`,
          label: typeof g?.label === 'string' && g.label.trim() ? g.label : `Gift Box ${idx + 1}`,
          theme:
            g?.theme === 'blush' || g?.theme === 'burgundy' || g?.theme === 'lavender' || g?.theme === 'ivory'
              ? g.theme
              : fallback.gifts[idx % fallback.gifts.length].theme,
          message: typeof g?.message === 'string' ? g.message : '',
          imageUrl: typeof g?.imageUrl === 'string' && isValidMediaUrl(g.imageUrl) ? g.imageUrl : '',
          stickers: g?.stickers ? sanitizeStickerPlacements(g.stickers) : undefined,
          openConfig: g?.openConfig ? sanitizeItemOpenConfig(g.openConfig) : undefined,
        }))
      : fallback.gifts;

  const rawAmbient = typeof obj.sound?.customAmbientUrl === 'string' ? obj.sound.customAmbientUrl.trim() : '';
  const safeAmbientUrl =
    rawAmbient === LOCAL_AMBIENT_MARKER || isValidMediaUrl(rawAmbient) ? rawAmbient : '';

  const safeSound: SoundSettings = {
    volume:
      typeof obj.sound?.volume === 'number' && obj.sound.volume >= 0 && obj.sound.volume <= 1
        ? obj.sound.volume
        : fallback.sound.volume,
    muted: typeof obj.sound?.muted === 'boolean' ? obj.sound.muted : fallback.sound.muted,
    chimesEnabled:
      typeof obj.sound?.chimesEnabled === 'boolean' ? obj.sound.chimesEnabled : fallback.sound.chimesEnabled,
    backgroundPlaying: false, // Never autoplay without explicit click or user interaction
    customAmbientUrl: safeAmbientUrl,
    autoPlayEnabled: typeof obj.sound?.autoPlayEnabled === 'boolean' ? obj.sound.autoPlayEnabled : false,
    backgroundTrackId: typeof obj.sound?.backgroundTrackId === 'string' ? obj.sound.backgroundTrackId : '',
    backgroundTrackTitle:
      typeof obj.sound?.backgroundTrackTitle === 'string' ? obj.sound.backgroundTrackTitle : '',
  };

  const safeFinal: FinalSurpriseSettings = {
    headline:
      typeof obj.finalSurprise?.headline === 'string' && obj.finalSurprise.headline.trim()
        ? obj.finalSurprise.headline
        : fallback.finalSurprise.headline,
    message: typeof obj.finalSurprise?.message === 'string' ? obj.finalSurprise.message : '',
    closingMessage: typeof obj.finalSurprise?.closingMessage === 'string' ? obj.finalSurprise.closingMessage : '',
    allowReplay:
      typeof obj.finalSurprise?.allowReplay === 'boolean' ? obj.finalSurprise.allowReplay : true,
  };

  // Re-normalize persisted videos so embedUrl / thumbnailUrl / serverUrl stay valid and every ID is unique & stable
  const seenVideoIds = new Set<string>();
  const safeVideos: VideoEntry[] = Array.isArray(obj.videos)
    ? obj.videos
        .filter((v): v is VideoEntry => Boolean(v && typeof v === 'object' && typeof v.title === 'string'))
        .map((v) => {
          const id =
            typeof v.id === 'string' && v.id.trim() && !seenVideoIds.has(v.id)
              ? v.id
              : createId('vid');
          seenVideoIds.add(id);

          const rawUrl = typeof v.url === 'string' ? v.url : '';
          const rawServerUrl =
            typeof v.serverUrl === 'string' && isServerMediaPath(v.serverUrl) ? v.serverUrl : undefined;
          const isLocal =
            v.sourceType === 'local' ||
            Boolean(v.hasLocalBlob) ||
            rawUrl.startsWith('blob:') ||
            Boolean(rawServerUrl);
          if (isLocal && v.sourceType !== 'youtube' && v.sourceType !== 'url') {
            return {
              ...v,
              id,
              sourceType: 'local',
              url: rawUrl.startsWith('blob:') ? '' : rawUrl,
              serverUrl: rawServerUrl ?? (isServerMediaPath(rawUrl) ? rawUrl : undefined),
              hasLocalBlob: true,
            };
          }

          if (v.sourceType === 'youtube') {
            return {
              ...v,
              id,
              serverUrl: undefined,
              embedUrl: getYouTubeEmbedUrl(rawUrl) ?? v.embedUrl,
              thumbnailUrl: getYouTubeThumbnailUrl(rawUrl) ?? v.thumbnailUrl,
            };
          }
          return { ...v, id, serverUrl: rawServerUrl };
        })
    : [];

  // Re-normalize persisted tracks so every track has a unique stable ID and accurate sourceType (local | url | youtube)
  const seenTrackIds = new Set<string>();
  const safeTracks: TrackEntry[] = Array.isArray(obj.tracks)
    ? obj.tracks
        .filter((t): t is TrackEntry => Boolean(t && typeof t === 'object' && typeof t.title === 'string'))
        .map((t) => {
          const id =
            typeof t.id === 'string' && t.id.trim() && !seenTrackIds.has(t.id)
              ? t.id
              : createId('trk');
          seenTrackIds.add(id);

          const rawUrl = typeof t.audioUrl === 'string' ? t.audioUrl : '';
          const rawServerUrl =
            typeof t.serverUrl === 'string' && isServerMediaPath(t.serverUrl) ? t.serverUrl : undefined;
          const isLocal =
            t.sourceType !== 'youtube' &&
            (t.sourceType === 'local' ||
              Boolean(t.hasLocalBlob) ||
              rawUrl.startsWith('blob:') ||
              Boolean(rawServerUrl));
          const ytId = !isLocal ? parseYouTubeId(rawUrl) : null;
          const sourceType: AudioSourceType =
            t.sourceType === 'youtube' || ytId
              ? 'youtube'
              : isLocal
                ? 'local'
                : 'url';

          if (sourceType === 'youtube') {
            const normalizedYt = normalizeVideoUrl(rawUrl);
            return {
              ...t,
              id,
              artist: typeof t.artist === 'string' && t.artist.trim() ? t.artist : 'YouTube Selection',
              audioUrl: normalizedYt,
              serverUrl: undefined,
              embedUrl: getYouTubeEmbedUrl(normalizedYt) ?? t.embedUrl,
              thumbnailUrl: getYouTubeThumbnailUrl(normalizedYt) ?? t.thumbnailUrl,
              sourceType: 'youtube',
              hasLocalBlob: false,
            };
          }

          return {
            ...t,
            id,
            artist: typeof t.artist === 'string' && t.artist.trim() ? t.artist : 'Personal Selection',
            audioUrl: isLocal && rawUrl.startsWith('blob:') ? '' : rawUrl,
            serverUrl: rawServerUrl ?? (isServerMediaPath(rawUrl) ? rawUrl : undefined),
            sourceType,
            hasLocalBlob: isLocal || Boolean(t.hasLocalBlob),
          };
        })
    : [];

  const safeNotes: PersonalNoteEntry[] = Array.isArray(obj.personalNotes)
    ? obj.personalNotes
        .filter((n): n is PersonalNoteEntry => Boolean(n && typeof n === 'object' && typeof n.title === 'string'))
        .map((n) => ({
          ...n,
          id: typeof n.id === 'string' && n.id.trim() ? n.id : createId('note'),
          body: typeof n.body === 'string' ? n.body : '',
          designStyle:
            n.designStyle === 'blush' ||
            n.designStyle === 'lavender' ||
            n.designStyle === 'botanical' ||
            n.designStyle === 'parchment'
              ? n.designStyle
              : 'parchment',
          entryType: n.entryType === 'poetry' ? 'poetry' : 'note',
          stickers: n.stickers ? sanitizeStickerPlacements(n.stickers) : undefined,
          openConfig: n.openConfig ? sanitizeItemOpenConfig(n.openConfig) : undefined,
          updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : new Date().toLocaleDateString(),
        }))
    : [];

  const safePhotos: PhotoEntry[] = Array.isArray(obj.photos)
    ? obj.photos
        .filter(
          (p): p is PhotoEntry =>
            Boolean(p && typeof p === 'object' && typeof p.imageUrl === 'string' && isValidMediaUrl(p.imageUrl)),
        )
        .map((p) => ({
          id: typeof p.id === 'string' && p.id.trim() ? p.id : createId('pic'),
          caption: typeof p.caption === 'string' ? p.caption : '',
          imageUrl: p.imageUrl,
          originalImageUrl:
            typeof p.originalImageUrl === 'string' && isValidMediaUrl(p.originalImageUrl)
              ? p.originalImageUrl
              : undefined,
          editRecipe: p.editRecipe ? sanitizePhotoEditRecipe(p.editRecipe) : undefined,
          viewerBackground: p.viewerBackground
            ? sanitizePhotoViewerBackground(p.viewerBackground)
            : undefined,
          dateLabel: typeof p.dateLabel === 'string' ? p.dateLabel : '',
          stickers: p.stickers ? sanitizeStickerPlacements(p.stickers) : undefined,
        }))
    : [];

  const safeStickers: string[] = Array.isArray(obj.stickers)
    ? obj.stickers.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 24)
    : [];

  return {
    theme: safeTheme,
    welcome: safeWelcome,
    customSections: sanitizeCustomSectionList(obj.customSections),
    messages: sanitizeTextEntryList(obj.messages),
    funnyQuestions: sanitizeTextEntryList(obj.funnyQuestions),
    jokes: sanitizeTextEntryList(obj.jokes),
    photos: safePhotos,
    videos: safeVideos,
    tracks: safeTracks,
    gifts: safeGifts,
    secretLetters: sanitizeLetterList(obj.secretLetters),
    personalNotes: safeNotes,
    stickers: safeStickers,
    finalSurprise: safeFinal,
    sound: {
      ...safeSound,
      sfxVolume:
        typeof obj.sound?.sfxVolume === 'number' && obj.sound.sfxVolume >= 0 && obj.sound.sfxVolume <= 1
          ? obj.sound.sfxVolume
          : 0.75,
    },
    stepOrder: sanitizeStepOrderList(obj.stepOrder),
    background: obj.background ? sanitizeBackgroundConfig(obj.background) : fallback.background,
    giftBox3D: obj.giftBox3D ? sanitizeGiftBox3DConfig(obj.giftBox3D) : fallback.giftBox3D,
    effects: obj.effects ? sanitizeCelebrationEffects(obj.effects) : fallback.effects,
    letterStudioDefault: obj.letterStudioDefault
      ? sanitizeLetterDesign(obj.letterStudioDefault)
      : fallback.letterStudioDefault,
    funnyMode: obj.funnyMode ? sanitizeFunnyEffectsConfig(obj.funnyMode) : fallback.funnyMode,
    chatExperience: obj.chatExperience
      ? sanitizeChatExperienceConfig(obj.chatExperience)
      : fallback.chatExperience,
    appBranding: obj.appBranding
      ? sanitizeAppBrandingConfig(obj.appBranding)
      : fallback.appBranding,
    privacy: obj.privacy ? sanitizeGiftPrivacy(obj.privacy) : { mode: 'public-link' },
    cinematicTimeline: obj.cinematicTimeline ? sanitizeCinematicTimeline(obj.cinematicTimeline) : undefined,
    cinematicSettings: obj.cinematicSettings ? sanitizeCinematicSettings(obj.cinematicSettings) : undefined,
    lightweightMode:
      typeof obj.lightweightMode === 'boolean'
        ? obj.lightweightMode
        : Boolean(obj.giftBox3D?.lightweightMode && obj.effects?.lightweightMode),
  };
}

export function buildNaturalStepItems(state: GiftStoreState): SurpriseStepItem[] {
  const steps: SurpriseStepItem[] = [];
  for (const sec of state.customSections ?? []) {
    if (sec.enabled !== false && (sec.items.length > 0 || sec.description.trim())) {
      steps.push({ id: `custom-section:${sec.id}`, kind: 'custom-section', targetId: sec.id, enabled: true });
    }
  }
  if (state.chatExperience?.enabled && state.chatExperience.messages.length > 0) {
    steps.push({ id: 'chat:chat', kind: 'chat', targetId: 'chat', enabled: true });
  }
  for (const m of state.messages) {
    steps.push({ id: `message:${m.id}`, kind: 'message', targetId: m.id, enabled: true });
  }
  for (const p of state.photos) {
    steps.push({ id: `photo:${p.id}`, kind: 'photo', targetId: p.id, enabled: true });
  }
  for (const v of state.videos) {
    steps.push({ id: `video:${v.id}`, kind: 'video', targetId: v.id, enabled: true });
  }
  for (const t of state.tracks) {
    steps.push({ id: `track:${t.id}`, kind: 'track', targetId: t.id, enabled: true });
  }
  for (const f of state.funnyQuestions) {
    steps.push({ id: `funny:${f.id}`, kind: 'funny', targetId: f.id, enabled: true });
  }
  for (const j of state.jokes) {
    steps.push({ id: `joke:${j.id}`, kind: 'joke', targetId: j.id, enabled: true });
  }
  for (const g of state.gifts) {
    if (g.message.trim() || g.imageUrl?.trim()) {
      steps.push({ id: `gift:${g.id}`, kind: 'gift', targetId: g.id, enabled: true });
    }
  }
  for (const l of state.secretLetters) {
    steps.push({ id: `letter:${l.id}`, kind: 'letter', targetId: l.id, enabled: true });
  }
  for (const n of state.personalNotes) {
    steps.push({ id: `note:${n.id}`, kind: 'note', targetId: n.id, enabled: true });
  }
  if (state.stickers && state.stickers.length > 0) {
    steps.push({ id: 'stickers:stickers', kind: 'stickers', targetId: 'stickers', enabled: true });
  }
  return steps;
}

export function syncSurpriseSteps(state: GiftStoreState): SurpriseStepItem[] {
  const natural = buildNaturalStepItems(state);
  const naturalMap = new Map<string, SurpriseStepItem>();
  for (const item of natural) {
    naturalMap.set(item.id, item);
  }

  const savedOrder = Array.isArray(state.stepOrder) ? state.stepOrder : [];
  const merged: SurpriseStepItem[] = [];
  const seen = new Set<string>();

  for (const saved of savedOrder) {
    const key = `${saved.kind}:${saved.targetId}`;
    if (naturalMap.has(key) && !seen.has(key)) {
      merged.push({
        id: key,
        kind: saved.kind,
        targetId: saved.targetId,
        enabled: saved.enabled !== false,
      });
      seen.add(key);
    }
  }

  for (const item of natural) {
    if (!seen.has(item.id)) {
      merged.push(item);
      seen.add(item.id);
    }
  }

  return merged;
}

export function moveStepItem(
  steps: SurpriseStepItem[],
  fromIndex: number,
  toIndex: number,
): SurpriseStepItem[] {
  if (
    fromIndex < 0 ||
    fromIndex >= steps.length ||
    toIndex < 0 ||
    toIndex >= steps.length ||
    fromIndex === toIndex
  ) {
    return steps;
  }
  const next = [...steps];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function describeStepItem(
  state: GiftStoreState,
  step: SurpriseStepItem,
): { title: string; kindLabel: string; preview: string; badge: string } | null {
  switch (step.kind) {
    case 'custom-section': {
      const sec = (state.customSections ?? []).find((x) => x.id === step.targetId);
      if (!sec) return null;
      return {
        title: sec.name,
        kindLabel: 'Custom Section',
        preview:
          sec.description.slice(0, 72) ||
          `${sec.items.length} item${sec.items.length === 1 ? '' : 's'}`,
        badge: '✨',
      };
    }
    case 'chat': {
      const count = state.chatExperience?.messages?.length ?? 0;
      if (count === 0) return null;
      return {
        title: state.chatExperience?.title || 'Personal Chat Story',
        kindLabel: 'Chat Thread',
        preview: `${count} message${count === 1 ? '' : 's'} & voice notes`,
        badge: '💬',
      };
    }
    case 'message': {
      const m = state.messages.find((x) => x.id === step.targetId);
      if (!m) return null;
      return {
        title: m.title || 'Heartfelt Message',
        kindLabel: 'Message',
        preview: m.body.slice(0, 72) || 'Sweet note',
        badge: '💌',
      };
    }
    case 'photo': {
      const p = state.photos.find((x) => x.id === step.targetId);
      if (!p) return null;
      return {
        title: p.caption || 'Memory Photo',
        kindLabel: 'Photo',
        preview: p.dateLabel || 'Uploaded memory photo',
        badge: '📸',
      };
    }
    case 'video': {
      const v = state.videos.find((x) => x.id === step.targetId);
      if (!v) return null;
      return {
        title: v.title,
        kindLabel: 'Video',
        preview: v.description || (v.sourceType === 'youtube' ? 'YouTube Video' : 'Video Clip'),
        badge: '🎬',
      };
    }
    case 'track': {
      const t = state.tracks.find((x) => x.id === step.targetId);
      if (!t) return null;
      return {
        title: t.title,
        kindLabel: 'Song',
        preview: `${t.artist}${t.sourceType === 'youtube' ? ' · YouTube' : ''}`,
        badge: '🎵',
      };
    }
    case 'funny': {
      const f = state.funnyQuestions.find((x) => x.id === step.targetId);
      if (!f) return null;
      return {
        title: f.title,
        kindLabel: 'Funny Note',
        preview: f.body ? 'Includes hidden punchline' : 'Playful prompt',
        badge: '😄',
      };
    }
    case 'joke': {
      const j = state.jokes.find((x) => x.id === step.targetId);
      if (!j) return null;
      return {
        title: j.title,
        kindLabel: 'Little Joke',
        preview: j.body.slice(0, 72) || 'Tap to reveal punchline',
        badge: '✨',
      };
    }
    case 'gift': {
      const g = state.gifts.find((x) => x.id === step.targetId);
      if (!g) return null;
      return {
        title: g.label,
        kindLabel: 'Gift Box',
        preview: g.message.slice(0, 72) || 'Openable 3D gift reveal',
        badge: '🎁',
      };
    }
    case 'letter': {
      const l = state.secretLetters.find((x) => x.id === step.targetId);
      if (!l) return null;
      return {
        title: l.title,
        kindLabel: 'Secret Letter',
        preview: l.recipient ? `To ${l.recipient}` : 'Wax-sealed envelope',
        badge: '✉️',
      };
    }
    case 'note': {
      const n = state.personalNotes.find((x) => x.id === step.targetId);
      if (!n) return null;
      return {
        title: n.title,
        kindLabel: n.entryType === 'poetry' ? 'Poetry' : 'Note',
        preview: n.body.slice(0, 72) || 'Pastel keepsake card',
        badge: n.entryType === 'poetry' ? '🪶' : '📝',
      };
    }
    case 'stickers': {
      if (!state.stickers || state.stickers.length === 0) return null;
      return {
        title: 'Animated Stickers',
        kindLabel: 'Stickers',
        preview: state.stickers.slice(0, 6).join(' '),
        badge: '💖',
      };
    }
  }
}

export function buildFullBackupBundle(
  workspace: GiftStoreState,
  surprises: Array<{ id?: string; title: string; surprise: GiftStoreState }> = [],
  mediaDataUrls?: Record<string, string>,
): BackupBundle {
  return {
    kind: 'moja-full-backup',
    version: 2,
    app: 'The Magical Gift',
    exportedAt: new Date().toISOString(),
    workspace,
    surprises,
    mediaDataUrls: mediaDataUrls && Object.keys(mediaDataUrls).length > 0 ? mediaDataUrls : undefined,
  };
}

export function buildSingleSurpriseBackupBundle(
  title: string,
  surprise: GiftStoreState,
  surpriseId?: string | null,
  mediaDataUrls?: Record<string, string>,
): BackupBundle {
  return {
    kind: 'moja-single-surprise',
    version: 2,
    app: 'The Magical Gift',
    exportedAt: new Date().toISOString(),
    surpriseId: surpriseId ?? null,
    surpriseTitle: title,
    surprises: [{ id: surpriseId ?? undefined, title, surprise }],
    mediaDataUrls: mediaDataUrls && Object.keys(mediaDataUrls).length > 0 ? mediaDataUrls : undefined,
  };
}

export function buildSingleItemBackupBundle(
  item: SingleItemBackupPayload,
  mediaDataUrls?: Record<string, string>,
): BackupBundle {
  return {
    kind: 'moja-single-item',
    version: 2,
    app: 'The Magical Gift',
    exportedAt: new Date().toISOString(),
    item,
    mediaDataUrls: mediaDataUrls && Object.keys(mediaDataUrls).length > 0 ? mediaDataUrls : undefined,
  };
}

function mergeByIdPreservingExisting<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const byId = new Set(existing.map((x) => x.id));
  const additions = incoming.filter((item) => !byId.has(item.id));
  return [...existing, ...additions];
}

function mergeGiftStatesNonDestructive(current: GiftStoreState, rawIncoming: GiftStoreState): GiftStoreState {
  const incoming = sanitizeStorageState(rawIncoming);
  const currentHasCustomWelcome =
    Boolean(current.welcome.creatorName?.trim()) ||
    Boolean(current.welcome.recipientName?.trim()) ||
    current.welcome.title !== 'The Magical Gift';

  const mergedGifts = current.gifts.map((existingBox) => {
    const match = incoming.gifts.find((g) => g.id === existingBox.id);
    if (!match) return existingBox;
    const keepExisting = Boolean(existingBox.message.trim() || existingBox.imageUrl?.trim());
    if (keepExisting) return existingBox;
    return {
      ...existingBox,
      label: match.label || existingBox.label,
      message: match.message || existingBox.message,
      imageUrl: match.imageUrl || existingBox.imageUrl,
    };
  });

  const mergedStickers = Array.from(
    new Set([...(current.stickers ?? []), ...(incoming.stickers ?? [])]),
  ).slice(0, 24);

  const nextState: GiftStoreState = {
    theme: current.theme === 'classic-blush' && incoming.theme !== 'classic-blush' ? incoming.theme : current.theme,
    welcome: currentHasCustomWelcome
      ? {
          ...current.welcome,
          purpose: current.welcome.purpose || incoming.welcome.purpose || '',
          coverImageUrl: current.welcome.coverImageUrl || incoming.welcome.coverImageUrl || '',
          preferredSlug: current.welcome.preferredSlug || incoming.welcome.preferredSlug || '',
        }
      : {
          title: incoming.welcome.title || current.welcome.title,
          subtitle: incoming.welcome.subtitle || current.welcome.subtitle,
          creatorName: incoming.welcome.creatorName || current.welcome.creatorName || '',
          recipientName: incoming.welcome.recipientName || current.welcome.recipientName || '',
          purpose: incoming.welcome.purpose || current.welcome.purpose || '',
          coverImageUrl: incoming.welcome.coverImageUrl || current.welcome.coverImageUrl || '',
          preferredSlug: incoming.welcome.preferredSlug || current.welcome.preferredSlug || '',
        },
    customSections: mergeByIdPreservingExisting(
      current.customSections ?? [],
      incoming.customSections ?? [],
    ),
    messages: mergeByIdPreservingExisting(current.messages, incoming.messages),
    funnyQuestions: mergeByIdPreservingExisting(current.funnyQuestions, incoming.funnyQuestions),
    jokes: mergeByIdPreservingExisting(current.jokes, incoming.jokes),
    photos: mergeByIdPreservingExisting(current.photos, incoming.photos),
    videos: mergeByIdPreservingExisting(current.videos, incoming.videos),
    tracks: mergeByIdPreservingExisting(current.tracks, incoming.tracks),
    gifts: mergedGifts,
    secretLetters: mergeByIdPreservingExisting(current.secretLetters, incoming.secretLetters),
    personalNotes: mergeByIdPreservingExisting(current.personalNotes, incoming.personalNotes),
    stickers: mergedStickers,
    finalSurprise: {
      headline: current.finalSurprise.headline || incoming.finalSurprise.headline,
      message: current.finalSurprise.message || incoming.finalSurprise.message,
      closingMessage: current.finalSurprise.closingMessage || incoming.finalSurprise.closingMessage || '',
      allowReplay: current.finalSurprise.allowReplay ?? incoming.finalSurprise.allowReplay ?? true,
    },
    sound: {
      ...current.sound,
      customAmbientUrl: current.sound.customAmbientUrl || incoming.sound.customAmbientUrl,
      autoPlayEnabled: current.sound.autoPlayEnabled || incoming.sound.autoPlayEnabled || false,
      backgroundTrackId: current.sound.backgroundTrackId || incoming.sound.backgroundTrackId || '',
      backgroundTrackTitle: current.sound.backgroundTrackTitle || incoming.sound.backgroundTrackTitle || '',
    },
    stepOrder: current.stepOrder && current.stepOrder.length > 0 ? current.stepOrder : incoming.stepOrder,
    funnyMode: current.funnyMode ?? incoming.funnyMode,
    chatExperience:
      current.chatExperience && current.chatExperience.messages.length > 0
        ? {
            ...current.chatExperience,
            messages: mergeByIdPreservingExisting(
              current.chatExperience.messages,
              incoming.chatExperience?.messages ?? [],
            ),
          }
        : incoming.chatExperience ?? current.chatExperience,
    appBranding: current.appBranding ?? incoming.appBranding,
  };

  nextState.stepOrder = syncSurpriseSteps(nextState);
  return nextState;
}

export function mergeBackupIntoState(
  current: GiftStoreState,
  rawBackup: unknown,
):
  | {
      ok: true;
      nextState: GiftStoreState;
      summary: string;
      surprises: Array<{ id?: string; title: string; surprise: GiftStoreState }>;
      mediaEntries: Array<{ key: string; dataUrl: string }>;
    }
  | { ok: false; error: string } {
  if (!rawBackup || typeof rawBackup !== 'object') {
    return { ok: false, error: 'Invalid backup file. Expected a JSON object.' };
  }

  const obj = rawBackup as Partial<BackupBundle> & Record<string, unknown>;
  const mediaEntries: Array<{ key: string; dataUrl: string }> = [];
  if (obj.mediaDataUrls && typeof obj.mediaDataUrls === 'object') {
    for (const [key, val] of Object.entries(obj.mediaDataUrls)) {
      if (typeof val === 'string' && val.startsWith('data:')) {
        mediaEntries.push({ key, dataUrl: val });
      }
    }
  }

  // Case 1: Single Item Backup
  if (obj.kind === 'moja-single-item' && obj.item && typeof obj.item === 'object') {
    const item = obj.item as SingleItemBackupPayload;
    let nextState = { ...current };
    switch (item.itemType) {
      case 'theme': {
        if (typeof item.data === 'string' && VALID_THEMES.includes(item.data as ThemeId)) {
          nextState = { ...current, theme: item.data as ThemeId };
          return { ok: true, nextState, summary: `Restored theme setting (${item.label}).`, surprises: [], mediaEntries };
        }
        return { ok: false, error: 'Backed-up theme value is invalid.' };
      }
      case 'custom-section': {
        const sanitized = sanitizeCustomSectionList([item.data]);
        if (sanitized.length === 0) return { ok: false, error: 'Backed-up custom section is invalid.' };
        nextState = {
          ...current,
          customSections: mergeByIdPreservingExisting(current.customSections ?? [], sanitized),
        };
        break;
      }
      case 'message': {
        const sanitized = sanitizeTextEntryList([item.data]);
        if (sanitized.length === 0) return { ok: false, error: 'Backed-up message item is invalid.' };
        nextState = { ...current, messages: mergeByIdPreservingExisting(current.messages, sanitized) };
        break;
      }
      case 'funny': {
        const sanitized = sanitizeTextEntryList([item.data]);
        if (sanitized.length === 0) return { ok: false, error: 'Backed-up funny note is invalid.' };
        nextState = { ...current, funnyQuestions: mergeByIdPreservingExisting(current.funnyQuestions, sanitized) };
        break;
      }
      case 'joke': {
        const sanitized = sanitizeTextEntryList([item.data]);
        if (sanitized.length === 0) return { ok: false, error: 'Backed-up joke item is invalid.' };
        nextState = { ...current, jokes: mergeByIdPreservingExisting(current.jokes, sanitized) };
        break;
      }
      case 'photo': {
        const wrapped = sanitizeStorageState({ photos: [item.data] });
        if (wrapped.photos.length === 0) return { ok: false, error: 'Backed-up photo item is invalid.' };
        nextState = { ...current, photos: mergeByIdPreservingExisting(current.photos, wrapped.photos) };
        break;
      }
      case 'video': {
        const wrapped = sanitizeStorageState({ videos: [item.data] });
        if (wrapped.videos.length === 0) return { ok: false, error: 'Backed-up video item is invalid.' };
        nextState = { ...current, videos: mergeByIdPreservingExisting(current.videos, wrapped.videos) };
        break;
      }
      case 'track': {
        const wrapped = sanitizeStorageState({ tracks: [item.data] });
        if (wrapped.tracks.length === 0) return { ok: false, error: 'Backed-up song item is invalid.' };
        nextState = { ...current, tracks: mergeByIdPreservingExisting(current.tracks, wrapped.tracks) };
        break;
      }
      case 'gift': {
        const box = item.data as Partial<GiftBoxEntry>;
        if (!box || typeof box !== 'object' || typeof box.label !== 'string') {
          return { ok: false, error: 'Backed-up gift box is invalid.' };
        }
        const safeBox: GiftBoxEntry = {
          id: typeof box.id === 'string' && box.id.trim() ? box.id : createId('gift'),
          label: box.label,
          theme:
            box.theme === 'blush' || box.theme === 'burgundy' || box.theme === 'lavender' || box.theme === 'ivory'
              ? box.theme
              : 'blush',
          message: typeof box.message === 'string' ? box.message : '',
          imageUrl: typeof box.imageUrl === 'string' && isValidMediaUrl(box.imageUrl) ? box.imageUrl : '',
        };
        const existsIdx = current.gifts.findIndex((g) => g.id === safeBox.id);
        const nextGifts =
          existsIdx >= 0 && !current.gifts[existsIdx].message.trim() && !current.gifts[existsIdx].imageUrl?.trim()
            ? current.gifts.map((g, i) => (i === existsIdx ? safeBox : g))
            : existsIdx >= 0
              ? current.gifts
              : [...current.gifts, safeBox];
        nextState = { ...current, gifts: nextGifts };
        break;
      }
      case 'letter': {
        const sanitized = sanitizeLetterList([item.data]);
        if (sanitized.length === 0) return { ok: false, error: 'Backed-up letter is invalid.' };
        nextState = { ...current, secretLetters: mergeByIdPreservingExisting(current.secretLetters, sanitized) };
        break;
      }
      case 'note': {
        const wrapped = sanitizeStorageState({ personalNotes: [item.data] });
        if (wrapped.personalNotes.length === 0) return { ok: false, error: 'Backed-up note is invalid.' };
        nextState = { ...current, personalNotes: mergeByIdPreservingExisting(current.personalNotes, wrapped.personalNotes) };
        break;
      }
      default:
        return { ok: false, error: 'Unrecognized single-item backup type.' };
    }
    nextState.stepOrder = syncSurpriseSteps(nextState);
    return {
      ok: true,
      nextState,
      summary: `Restored "${item.label}" cleanly without removing existing content.`,
      surprises: [],
      mediaEntries,
    };
  }

  // Case 2: Single Surprise Backup or Full Backup
  if (obj.kind === 'moja-full-backup' || obj.kind === 'moja-single-surprise') {
    const surprises = Array.isArray(obj.surprises)
      ? obj.surprises
          .filter((s) => Boolean(s && typeof s === 'object' && s.surprise))
          .map((s) => ({
            id: typeof s.id === 'string' ? s.id : undefined,
            title: typeof s.title === 'string' ? s.title : 'Restored Surprise',
            surprise: sanitizeStorageState(s.surprise),
          }))
      : [];

    const primaryRaw =
      obj.workspace && typeof obj.workspace === 'object'
        ? sanitizeStorageState(obj.workspace)
        : surprises[0]?.surprise ?? null;

    if (!primaryRaw && surprises.length === 0) {
      return { ok: false, error: 'This backup file does not contain any restorable surprise data.' };
    }

    const nextState = primaryRaw ? mergeGiftStatesNonDestructive(current, primaryRaw) : current;
    const summaryParts: string[] = [];
    if (primaryRaw) summaryParts.push('merged workspace items');
    if (surprises.length > 0) summaryParts.push(`${surprises.length} surprise${surprises.length === 1 ? '' : 's'} ready`);

    return {
      ok: true,
      nextState,
      summary: `Restore complete (${summaryParts.join(', ')}). Original items preserved.`,
      surprises,
      mediaEntries,
    };
  }

  // Case 3: Legacy raw GiftStoreState JSON
  const looksLikeLegacy =
    'theme' in obj ||
    'welcome' in obj ||
    'customSections' in obj ||
    'messages' in obj ||
    'videos' in obj ||
    'tracks' in obj ||
    'photos' in obj;
  if (looksLikeLegacy) {
    const incoming = sanitizeStorageState(obj);
    const nextState = mergeGiftStatesNonDestructive(current, incoming);
    return {
      ok: true,
      nextState,
      summary: 'Restored backup non-destructively into your workspace.',
      surprises: [],
      mediaEntries,
    };
  }

  return { ok: false, error: 'Unrecognized backup file format.' };
}

export function reorderCustomSectionsWithSteps(
  state: GiftStoreState,
  fromIndex: number,
  toIndex: number,
): GiftStoreState {
  const list = [...(state.customSections ?? [])];
  if (
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return state;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);

  // Keep any existing stepOrder custom-section entries aligned with the new customSections order
  const existingSteps = Array.isArray(state.stepOrder) ? state.stepOrder : [];
  let nextSteps = existingSteps;
  if (existingSteps.length > 0) {
    const nonCustom = existingSteps.filter((s) => s.kind !== 'custom-section');
    const customStepMap = new Map(
      existingSteps
        .filter((s) => s.kind === 'custom-section')
        .map((s) => [s.targetId, s]),
    );
    const orderedCustomSteps: SurpriseStepItem[] = list
      .filter((sec) => sec.enabled !== false && (sec.items.length > 0 || sec.description.trim()))
      .map((sec) => {
        const prev = customStepMap.get(sec.id);
        return (
          prev ?? {
            id: `custom-section:${sec.id}`,
            kind: 'custom-section',
            targetId: sec.id,
            enabled: true,
          }
        );
      });
    nextSteps = [...orderedCustomSteps, ...nonCustom];
  }

  return {
    ...state,
    customSections: list,
    stepOrder: nextSteps,
  };
}

export function upsertTextEntry(list: TextEntry[], entry: TextEntry): TextEntry[] {
  const exists = list.some((item) => item.id === entry.id);
  return exists ? list.map((item) => (item.id === entry.id ? entry : item)) : [entry, ...list];
}

export function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((item) => item.id !== id);
}

export function upsertPhoto(list: PhotoEntry[], photo: PhotoEntry): PhotoEntry[] {
  const exists = list.some((item) => item.id === photo.id);
  return exists ? list.map((item) => (item.id === photo.id ? photo : item)) : [photo, ...list];
}

export function upsertVideo(list: VideoEntry[], video: VideoEntry): VideoEntry[] {
  const exists = list.some((item) => item.id === video.id);
  return exists ? list.map((item) => (item.id === video.id ? video : item)) : [video, ...list];
}

export function upsertTrack(list: TrackEntry[], track: TrackEntry): TrackEntry[] {
  const exists = list.some((item) => item.id === track.id);
  return exists ? list.map((item) => (item.id === track.id ? track : item)) : [...list, track];
}

export function upsertLetter(list: SecretLetterEntry[], letter: SecretLetterEntry): SecretLetterEntry[] {
  const exists = list.some((item) => item.id === letter.id);
  return exists ? list.map((item) => (item.id === letter.id ? letter : item)) : [letter, ...list];
}

export function upsertNote(list: PersonalNoteEntry[], note: PersonalNoteEntry): PersonalNoteEntry[] {
  const exists = list.some((item) => item.id === note.id);
  return exists ? list.map((item) => (item.id === note.id ? note : item)) : [note, ...list];
}

export function countGiftItems(state: GiftStoreState): number {
  const customCount = (state.customSections ?? []).reduce(
    (sum, sec) => sum + (sec.items?.length ?? 0),
    0,
  );
  const giftBoxPrepared = state.gifts.filter(
    (g) => Boolean(g.message?.trim() || g.imageUrl?.trim()),
  ).length;
  return (
    customCount +
    state.messages.length +
    state.funnyQuestions.length +
    state.jokes.length +
    state.photos.length +
    state.videos.length +
    state.tracks.length +
    state.secretLetters.length +
    state.personalNotes.length +
    giftBoxPrepared +
    (state.chatExperience?.messages?.length ?? 0)
  );
}

const DEFAULT_WELCOME_SUBTITLE =
  'A curated keepsake waiting for your own words, memories, and surprises.';

export function isStoreMeaningfullyEdited(state: GiftStoreState): boolean {
  const title = (state.welcome.title || '').trim();
  const subtitle = (state.welcome.subtitle || '').trim();
  if (title && title !== 'The Magical Gift') return true;
  if (subtitle && subtitle !== DEFAULT_WELCOME_SUBTITLE) return true;
  if ((state.welcome.recipientName || '').trim()) return true;
  if ((state.welcome.creatorName || '').trim()) return true;
  if ((state.welcome.purpose || '').trim()) return true;
  if ((state.welcome.coverImageUrl || '').trim()) return true;
  if ((state.welcome.preferredSlug || '').trim()) return true;
  if (state.welcome.introVideo?.enabled || state.welcome.introVideo?.url?.trim()) return true;
  if ((state.customSections ?? []).length > 0) return true;
  if (state.messages.length > 0) return true;
  if (state.funnyQuestions.length > 0) return true;
  if (state.jokes.length > 0) return true;
  if (state.photos.length > 0) return true;
  if (state.videos.length > 0) return true;
  if (state.tracks.length > 0) return true;
  if (state.secretLetters.length > 0) return true;
  if (state.personalNotes.length > 0) return true;
  if ((state.stickers ?? []).length > 0) return true;
  if (state.gifts.some((g) => Boolean(g.message?.trim() || g.imageUrl?.trim()))) return true;
  if ((state.chatExperience?.messages?.length ?? 0) > 0) return true;
  if (state.chatExperience?.enabled) return true;
  if ((state.finalSurprise.message || '').trim() || (state.finalSurprise.closingMessage || '').trim()) {
    return true;
  }
  if ((state.cinematicTimeline ?? []).length > 0) return true;
  if (state.background && state.background.mode !== 'theme') return true;
  if (state.theme !== 'classic-blush') return true;
  if (state.funnyMode?.enabled) return true;
  return false;
}

