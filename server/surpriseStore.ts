import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  AudioSourceType,
  CreatorReply,
  CustomGiftSection,
  CustomSectionItem,
  CustomSectionItemType,
  CustomSectionType,
  DigitalGiftChoice,
  FinalSurpriseSettings,
  GiftBoxEntry,
  GiftStoreState,
  GiftTheme,
  NoteDesignStyle,
  PersonalNoteEntry,
  PhotoEntry,
  ResponsePoetryOrJokeEntry,
  SecretLetterEntry,
  SoundSettings,
  SurpriseResponseDTO,
  SurpriseResponseDraft,
  SurpriseStepItem,
  SurpriseStepKind,
  TextEntry,
  ThemeId,
  TrackEntry,
  UniversalEmbedPlatform,
  VideoEntry,
  VideoSourceType,
  WelcomeSettings,
} from '../src/types/gift.ts';
import { resolveUniversalMedia } from '../src/utils/embedResolver.ts';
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
} from '../src/utils/studioSanitizers.ts';

export const SURPRISE_ID_REGEX = /^srp_[a-zA-Z0-9_-]{8,48}$/;
export const SURPRISE_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
export const RESPONSE_ID_REGEX = /^rsp_[a-zA-Z0-9_-]{8,48}$/;
export const MEDIA_FILENAME_REGEX = /^med_[a-zA-Z0-9_-]{8,48}\.[a-z0-9]{2,5}$/;
export const SERVER_MEDIA_URL_REGEX = /^\/api\/media\/med_[a-zA-Z0-9_-]{8,48}\.[a-z0-9]{2,5}$/;

const VALID_THEMES: ThemeId[] = [
  'classic-blush',
  'celestial-dreams',
  'enchanted-forest',
  'art-deco-romance',
];

const VALID_GIFT_THEMES: GiftTheme[] = ['blush', 'burgundy', 'lavender', 'ivory'];
const VALID_NOTE_DESIGNS: NoteDesignStyle[] = ['parchment', 'blush', 'lavender', 'botanical'];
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
const VALID_STEP_KINDS: SurpriseStepKind[] = [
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

function parseYouTubeIdServer(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  let normalized = rawUrl.trim();
  if (/^(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com|music\.youtube\.com)\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const candidate = parsed.pathname.split('/').filter(Boolean)[0];
      return candidate && /^[a-zA-Z0-9_-]{6,15}$/.test(candidate) ? candidate : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,15}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')) {
        return /^[a-zA-Z0-9_-]{6,15}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const ALLOWED_MEDIA_MIME_EXTENSIONS: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogg',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/flac': 'flac',
  'audio/webm': 'weba',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export interface StoredSurpriseRecord {
  id: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  editTokenHash: string;
  ownerUserId?: string;
  passcodeHash?: string;
  authorizedSessionHashes: string[];
  surprise: GiftStoreState;
}

export interface StoredResponseRecord extends SurpriseResponseDraft {
  id: string;
  surpriseId: string;
  createdAt: string;
  updatedAt: string;
  editTokenHash: string;
  responderSessionHashes: string[];
  readByCreator: boolean;
  creatorReply: CreatorReply | null;
}

export interface SurpriseSummary {
  id: string;
  slug: string;
  title: string;
  recipientName: string;
  creatorName: string;
  purpose: string;
  coverImageUrl?: string;
  theme: ThemeId;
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
    customSections: number;
  };
}

export interface PublicSurprisePayload {
  id: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  surprise: GiftStoreState;
}

export function getDataDirectories(baseDir = process.env.DATA_DIR || path.resolve(process.cwd(), 'data')) {
  const rootDir = path.resolve(baseDir);
  return {
    rootDir,
    surprisesDir: path.join(rootDir, 'surprises'),
    responsesDir: path.join(rootDir, 'responses'),
    mediaDir: path.join(rootDir, 'media'),
  };
}

let cachedWritableBaseDir: string | null = null;

export async function ensureDataDirectories(baseDir?: string): Promise<ReturnType<typeof getDataDirectories>> {
  const preferredRoot = baseDir || cachedWritableBaseDir || process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
  const dirs = getDataDirectories(preferredRoot);
  try {
    await fs.mkdir(dirs.surprisesDir, { recursive: true });
    await fs.mkdir(dirs.responsesDir, { recursive: true });
    await fs.mkdir(dirs.mediaDir, { recursive: true });
    if (!baseDir) cachedWritableBaseDir = dirs.rootDir;
    return dirs;
  } catch (err) {
    if (!baseDir) {
      const fallbackDirs = getDataDirectories(path.join(os.tmpdir(), 'magical-gift-data'));
      await fs.mkdir(fallbackDirs.surprisesDir, { recursive: true });
      await fs.mkdir(fallbackDirs.responsesDir, { recursive: true });
      await fs.mkdir(fallbackDirs.mediaDir, { recursive: true });
      cachedWritableBaseDir = fallbackDirs.rootDir;
      return fallbackDirs;
    }
    throw err;
  }
}

export function resolveSafeChildPath(baseDir: string, fileName: string): string | null {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function timingSafeHashEquals(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(aHex, 'hex'), Buffer.from(bHex, 'hex'));
  } catch {
    return false;
  }
}

export function generateSurpriseId(): string {
  return `srp_${crypto.randomBytes(12).toString('base64url')}`;
}

export function generateResponseId(): string {
  return `rsp_${crypto.randomBytes(12).toString('base64url')}`;
}

export function generateSecretToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function generateMediaFilename(mimeType: string): { mediaId: string; filename: string } | null {
  const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_MEDIA_MIME_EXTENSIONS[cleanMime];
  if (!ext) return null;
  const mediaId = `med_${crypto.randomBytes(12).toString('base64url')}`;
  return { mediaId, filename: `${mediaId}.${ext}` };
}

function isSafeHttpOrMediaUrl(rawUrl: unknown, allowDataImage = false, allowDataMedia = false): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (SERVER_MEDIA_URL_REGEX.test(trimmed)) return trimmed;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (allowDataMedia && /^data:(video|audio)\/[a-z0-9.+-]+;base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLen);
}

function sanitizeTextList(rawList: unknown): TextEntry[] {
  if (!Array.isArray(rawList)) return [];
  const result: TextEntry[] = [];
  for (const item of rawList.slice(0, 120)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<TextEntry>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : crypto.randomUUID();
    const title = clampString(obj.title, 240).trim() || 'Untitled';
    const body = clampString(obj.body, 8000);
    const createdAt = clampString(obj.createdAt, 64, new Date().toLocaleDateString());
    result.push({
      id,
      title,
      body,
      tag: typeof obj.tag === 'string' ? clampString(obj.tag, 64) : undefined,
      stickers: obj.stickers ? sanitizeStickerPlacements(obj.stickers) : undefined,
      openConfig: obj.openConfig ? sanitizeItemOpenConfig(obj.openConfig) : undefined,
      createdAt,
    });
  }
  return result;
}

export function slugifyGiftSegment(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function buildReadableSlugCandidate(welcome?: Partial<WelcomeSettings>): string {
  const preferred = slugifyGiftSegment(clampString(welcome?.preferredSlug, 80));
  if (preferred && SURPRISE_SLUG_REGEX.test(preferred)) {
    return preferred.slice(0, 56).replace(/-+$/g, '') || 'magical-gift';
  }
  const recipient = slugifyGiftSegment(clampString(welcome?.recipientName, 60));
  const purpose = slugifyGiftSegment(clampString(welcome?.purpose, 60));
  const creator = slugifyGiftSegment(clampString(welcome?.creatorName, 60));
  const title = slugifyGiftSegment(clampString(welcome?.title, 60));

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

function sanitizeCustomSections(rawSections: unknown): CustomGiftSection[] {
  if (!Array.isArray(rawSections)) return [];
  const seenSectionIds = new Set<string>();
  const out: CustomGiftSection[] = [];

  for (const rawSec of rawSections.slice(0, 50)) {
    if (!rawSec || typeof rawSec !== 'object') continue;
    const sec = rawSec as Partial<CustomGiftSection>;
    let secId =
      typeof sec.id === 'string' && sec.id.trim()
        ? sec.id.trim().slice(0, 80)
        : `sec_${crypto.randomUUID()}`;
    if (seenSectionIds.has(secId)) secId = `sec_${crypto.randomUUID()}`;
    seenSectionIds.add(secId);

    const sectionType: CustomSectionType =
      typeof sec.sectionType === 'string' &&
      VALID_CUSTOM_SECTION_TYPES.includes(sec.sectionType as CustomSectionType)
        ? (sec.sectionType as CustomSectionType)
        : 'mixed';

    const seenItemIds = new Set<string>();
    const items: CustomSectionItem[] = Array.isArray(sec.items)
      ? sec.items
          .slice(0, 60)
          .filter((it): it is CustomSectionItem => Boolean(it && typeof it === 'object'))
          .map((it) => {
            let itemId =
              typeof it.id === 'string' && it.id.trim()
                ? it.id.trim().slice(0, 80)
                : `csi_${crypto.randomUUID()}`;
            if (seenItemIds.has(itemId)) itemId = `csi_${crypto.randomUUID()}`;
            seenItemIds.add(itemId);

            const itemType: CustomSectionItemType =
              typeof it.itemType === 'string' &&
              VALID_CUSTOM_ITEM_TYPES.includes(it.itemType as CustomSectionItemType)
                ? (it.itemType as CustomSectionItemType)
                : 'message';

            const serverUrlRaw = isSafeHttpOrMediaUrl(it.serverUrl, false, false);
            const cleanServerUrl = SERVER_MEDIA_URL_REGEX.test(serverUrlRaw)
              ? serverUrlRaw
              : undefined;
            const allowDataImg = itemType === 'photo';
            const allowDataMedia = itemType === 'video' || itemType === 'track' || itemType === 'funny';
            const cleanUrl = isSafeHttpOrMediaUrl(it.url, allowDataImg, allowDataMedia);
            const ytId =
              (itemType === 'video' || itemType === 'track' || itemType === 'embed' || itemType === 'funny') &&
              it.sourceType !== 'local'
                ? parseYouTubeIdServer(cleanUrl || it.embedUrl)
                : null;
            const resolvedUniversal =
              (itemType === 'video' || itemType === 'embed' || itemType === 'funny') &&
              cleanUrl &&
              it.sourceType !== 'local'
                ? resolveUniversalMedia(cleanUrl)
                : null;

            const sourceType =
              ytId || it.sourceType === 'youtube'
                ? 'youtube'
                : it.sourceType === 'local'
                  ? 'local'
                  : resolvedUniversal && resolvedUniversal.ok && resolvedUniversal.playbackMode === 'iframe-embed' ||
                      it.sourceType === 'embed' ||
                      itemType === 'embed'
                    ? 'embed'
                    : 'url';

            const safePlatform: UniversalEmbedPlatform | undefined =
              resolvedUniversal && resolvedUniversal.ok ? resolvedUniversal.platform : it.embedPlatform;

            const isMediaItem =
              itemType === 'video' || itemType === 'track' || itemType === 'embed' || itemType === 'funny';

            return {
              id: itemId,
              itemType,
              title: clampString(it.title, 220).trim() || 'Untitled',
              body: typeof it.body === 'string' ? clampString(it.body, 12000) : undefined,
              url: ytId
                ? cleanUrl || `https://www.youtube.com/watch?v=${ytId}`
                : cleanUrl || cleanServerUrl || undefined,
              serverUrl: ytId ? undefined : cleanServerUrl,
              embedUrl: ytId
                ? `https://www.youtube.com/embed/${ytId}?rel=0&playsinline=1&enablejsapi=1`
                : resolvedUniversal && resolvedUniversal.ok && resolvedUniversal.embedUrl
                  ? resolvedUniversal.embedUrl
                  : isSafeHttpOrMediaUrl(it.embedUrl, false, false) || undefined,
              embedPlatform: safePlatform,
              thumbnailUrl: ytId
                ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                : isSafeHttpOrMediaUrl(it.thumbnailUrl, true, false) || undefined,
              sourceType: isMediaItem ? sourceType : undefined,
              artist: typeof it.artist === 'string' ? clampString(it.artist, 140).trim() : undefined,
              hasLocalBlob:
                isMediaItem && sourceType === 'local' && !cleanServerUrl
                  ? Boolean(it.hasLocalBlob)
                  : undefined,
              stickers: it.stickers ? sanitizeStickerPlacements(it.stickers) : undefined,
              openConfig: it.openConfig ? sanitizeItemOpenConfig(it.openConfig) : undefined,
              originalImageUrl:
                itemType === 'photo' ? isSafeHttpOrMediaUrl(it.originalImageUrl, true, false) || undefined : undefined,
              editRecipe: itemType === 'photo' && it.editRecipe ? sanitizePhotoEditRecipe(it.editRecipe) : undefined,
              viewerBackground:
                itemType === 'photo' && it.viewerBackground
                  ? sanitizePhotoViewerBackground(it.viewerBackground)
                  : undefined,
              createdAt: clampString(it.createdAt, 64, new Date().toISOString()),
            };
          })
      : [];

    out.push({
      id: secId,
      name: clampString(sec.name, 140).trim() || 'Custom Section',
      description: clampString(sec.description, 1200),
      sectionType,
      items,
      enabled: typeof sec.enabled === 'boolean' ? sec.enabled : true,
      createdAt: clampString(sec.createdAt, 64, new Date().toISOString()),
    });
  }

  return out;
}

export function sanitizeSurpriseStateForServer(raw: unknown): GiftStoreState {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<GiftStoreState>) : {};

  const theme: ThemeId =
    typeof obj.theme === 'string' && VALID_THEMES.includes(obj.theme as ThemeId)
      ? (obj.theme as ThemeId)
      : 'classic-blush';

  const preferredSlugClean = slugifyGiftSegment(clampString(obj.welcome?.preferredSlug, 80)).slice(0, 56);

  const welcome: WelcomeSettings = {
    title: clampString(obj.welcome?.title, 180).trim() || 'The Magical Gift',
    subtitle: clampString(obj.welcome?.subtitle, 600),
    recipientName: clampString(obj.welcome?.recipientName, 120).trim(),
    creatorName: clampString(obj.welcome?.creatorName, 120).trim(),
    purpose: clampString(obj.welcome?.purpose, 120).trim(),
    coverImageUrl: isSafeHttpOrMediaUrl(obj.welcome?.coverImageUrl, true, false) || '',
    preferredSlug: preferredSlugClean,
    introVideo: obj.welcome?.introVideo ? sanitizeCreatorIntroVideo(obj.welcome.introVideo) : undefined,
  };

  const photos: PhotoEntry[] = Array.isArray(obj.photos)
    ? obj.photos
        .slice(0, 80)
        .filter((p): p is PhotoEntry => Boolean(p && typeof p === 'object'))
        .map((p) => {
          const imageUrl = isSafeHttpOrMediaUrl(p.imageUrl, true, false);
          const orig = isSafeHttpOrMediaUrl(p.originalImageUrl, true, false);
          return {
            id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 80) : crypto.randomUUID(),
            caption: clampString(p.caption, 280),
            imageUrl,
            originalImageUrl: orig || undefined,
            editRecipe: p.editRecipe ? sanitizePhotoEditRecipe(p.editRecipe) : undefined,
            viewerBackground: p.viewerBackground
              ? sanitizePhotoViewerBackground(p.viewerBackground)
              : undefined,
            dateLabel: clampString(p.dateLabel, 64),
          };
        })
        .filter((p) => Boolean(p.imageUrl))
    : [];

  const seenVideoIds = new Set<string>();
  const videos: VideoEntry[] = Array.isArray(obj.videos)
    ? obj.videos
        .slice(0, 60)
        .filter((v): v is VideoEntry => Boolean(v && typeof v === 'object' && typeof v.title === 'string'))
        .map((v) => {
          let id = typeof v.id === 'string' && v.id.trim() ? v.id.trim().slice(0, 80) : crypto.randomUUID();
          if (seenVideoIds.has(id)) id = `vid_${crypto.randomUUID()}`;
          seenVideoIds.add(id);

          const sourceType: VideoSourceType =
            v.sourceType === 'youtube' || v.sourceType === 'url' || v.sourceType === 'local' || v.sourceType === 'embed'
              ? v.sourceType
              : 'url';
          const serverUrl = isSafeHttpOrMediaUrl(v.serverUrl, false, false);
          const cleanServerUrl = SERVER_MEDIA_URL_REGEX.test(serverUrl) ? serverUrl : undefined;
          const cleanUrl = isSafeHttpOrMediaUrl(v.url, false, true);
          const resolved =
            cleanUrl && sourceType !== 'local' ? resolveUniversalMedia(cleanUrl) : null;
          const embedUrl =
            sourceType === 'youtube' || sourceType === 'embed'
              ? isSafeHttpOrMediaUrl(v.embedUrl, false, false) ||
                (resolved && resolved.ok && resolved.embedUrl ? resolved.embedUrl : '')
              : undefined;
          const thumbnailUrl = isSafeHttpOrMediaUrl(v.thumbnailUrl, true, false) || undefined;

          return {
            id,
            title: clampString(v.title, 200).trim() || 'Untitled Video',
            description: clampString(v.description, 1500),
            category: clampString(v.category, 80).trim() || 'General',
            sourceType,
            embedPlatform: resolved && resolved.ok ? resolved.platform : v.embedPlatform,
            url: cleanUrl || cleanServerUrl || '',
            serverUrl: cleanServerUrl,
            embedUrl: embedUrl || undefined,
            thumbnailUrl,
            hasLocalBlob: sourceType === 'local' && !cleanServerUrl ? Boolean(v.hasLocalBlob) : undefined,
            openConfig: v.openConfig ? sanitizeItemOpenConfig(v.openConfig) : undefined,
            createdAt: clampString(v.createdAt, 64, new Date().toISOString()),
          };
        })
    : [];

  const seenTrackIds = new Set<string>();
  const tracks: TrackEntry[] = Array.isArray(obj.tracks)
    ? obj.tracks
        .slice(0, 80)
        .filter((t): t is TrackEntry => Boolean(t && typeof t === 'object' && typeof t.title === 'string'))
        .map((t) => {
          let id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 80) : crypto.randomUUID();
          if (seenTrackIds.has(id)) id = `trk_${crypto.randomUUID()}`;
          seenTrackIds.add(id);

          const serverUrl = isSafeHttpOrMediaUrl(t.serverUrl, false, false);
          const cleanServerUrl = SERVER_MEDIA_URL_REGEX.test(serverUrl) ? serverUrl : undefined;
          const cleanAudioUrl = isSafeHttpOrMediaUrl(t.audioUrl, false, true);
          const ytId = t.sourceType !== 'local' ? parseYouTubeIdServer(t.audioUrl) : null;
          const sourceType: AudioSourceType =
            t.sourceType === 'youtube' || ytId ? 'youtube' : t.sourceType === 'local' ? 'local' : 'url';

          if (sourceType === 'youtube' && ytId) {
            return {
              id,
              title: clampString(t.title, 200).trim() || 'Untitled Song',
              artist: clampString(t.artist, 160).trim() || 'YouTube Selection',
              audioUrl: cleanAudioUrl || `https://www.youtube.com/watch?v=${ytId}`,
              embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0&playsinline=1&enablejsapi=1`,
              thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
              sourceType: 'youtube',
              hasLocalBlob: false,
              artworkUrl: isSafeHttpOrMediaUrl(t.artworkUrl, true, false) || undefined,
              createdAt: clampString(t.createdAt, 64, new Date().toLocaleDateString()),
            };
          }

          return {
            id,
            title: clampString(t.title, 200).trim() || 'Untitled Song',
            artist: clampString(t.artist, 160).trim() || 'Personal Selection',
            audioUrl: cleanAudioUrl || cleanServerUrl || '',
            serverUrl: cleanServerUrl,
            sourceType: sourceType === 'youtube' ? 'url' : sourceType,
            hasLocalBlob: sourceType === 'local' && !cleanServerUrl ? Boolean(t.hasLocalBlob) : undefined,
            artworkUrl: isSafeHttpOrMediaUrl(t.artworkUrl, true, false) || undefined,
            createdAt: clampString(t.createdAt, 64, new Date().toLocaleDateString()),
          };
        })
    : [];

  const defaultGifts: GiftBoxEntry[] = [
    { id: 'gift_box_1', label: 'Gift Box I', theme: 'blush', message: '', imageUrl: '' },
    { id: 'gift_box_2', label: 'Gift Box II', theme: 'burgundy', message: '', imageUrl: '' },
    { id: 'gift_box_3', label: 'Gift Box III', theme: 'lavender', message: '', imageUrl: '' },
    { id: 'gift_box_4', label: 'Gift Box IV', theme: 'ivory', message: '', imageUrl: '' },
  ];

  const gifts: GiftBoxEntry[] =
    Array.isArray(obj.gifts) && obj.gifts.length > 0
      ? obj.gifts.slice(0, 12).map((g, idx) => ({
          id: typeof g?.id === 'string' && g.id.trim() ? g.id.trim().slice(0, 80) : `gift_box_${idx + 1}`,
          label: clampString(g?.label, 120).trim() || `Gift Box ${idx + 1}`,
          theme:
            typeof g?.theme === 'string' && VALID_GIFT_THEMES.includes(g.theme as GiftTheme)
              ? (g.theme as GiftTheme)
              : defaultGifts[idx % defaultGifts.length].theme,
          message: clampString(g?.message, 4000),
          imageUrl: isSafeHttpOrMediaUrl(g?.imageUrl, true, false),
          stickers: g?.stickers ? sanitizeStickerPlacements(g.stickers) : undefined,
          openConfig: g?.openConfig ? sanitizeItemOpenConfig(g.openConfig) : undefined,
        }))
      : defaultGifts;

  const secretLetters: SecretLetterEntry[] = Array.isArray(obj.secretLetters)
    ? obj.secretLetters
        .slice(0, 60)
        .filter((l): l is SecretLetterEntry => Boolean(l && typeof l === 'object'))
        .map((l) => ({
          id: typeof l.id === 'string' && l.id.trim() ? l.id.trim().slice(0, 80) : crypto.randomUUID(),
          title: clampString(l.title, 200).trim() || 'Sealed Letter',
          recipient: clampString(l.recipient, 120),
          sender: clampString(l.sender, 120),
          body: clampString(l.body, 15000),
          dateLabel: clampString(l.dateLabel, 64),
          sealInitials: clampString(l.sealInitials, 4),
          stickers: l.stickers ? sanitizeStickerPlacements(l.stickers) : undefined,
          letterStyle: l.letterStyle ? sanitizeLetterDesign(l.letterStyle) : undefined,
          openConfig: l.openConfig ? sanitizeItemOpenConfig(l.openConfig) : undefined,
        }))
    : [];

  const personalNotes: PersonalNoteEntry[] = Array.isArray(obj.personalNotes)
    ? obj.personalNotes
        .slice(0, 100)
        .filter((n): n is PersonalNoteEntry => Boolean(n && typeof n === 'object'))
        .map((n) => ({
          id: typeof n.id === 'string' && n.id.trim() ? n.id.trim().slice(0, 80) : crypto.randomUUID(),
          title: clampString(n.title, 200).trim() || 'Personal Note',
          body: clampString(n.body, 10000),
          designStyle:
            typeof n.designStyle === 'string' && VALID_NOTE_DESIGNS.includes(n.designStyle as NoteDesignStyle)
              ? (n.designStyle as NoteDesignStyle)
              : 'parchment',
          entryType: n.entryType === 'poetry' ? 'poetry' : 'note',
          stickers: n.stickers ? sanitizeStickerPlacements(n.stickers) : undefined,
          openConfig: n.openConfig ? sanitizeItemOpenConfig(n.openConfig) : undefined,
          updatedAt: clampString(n.updatedAt, 64),
        }))
    : [];

  const finalSurprise: FinalSurpriseSettings = {
    headline: clampString(obj.finalSurprise?.headline, 180).trim() || 'The Final Surprise',
    message: clampString(obj.finalSurprise?.message, 8000),
    closingMessage: clampString(obj.finalSurprise?.closingMessage, 4000),
    allowReplay: typeof obj.finalSurprise?.allowReplay === 'boolean' ? obj.finalSurprise.allowReplay : true,
  };

  const sound: SoundSettings = {
    volume:
      typeof obj.sound?.volume === 'number' && obj.sound.volume >= 0 && obj.sound.volume <= 1
        ? obj.sound.volume
        : 0.65,
    muted: typeof obj.sound?.muted === 'boolean' ? obj.sound.muted : false,
    chimesEnabled: typeof obj.sound?.chimesEnabled === 'boolean' ? obj.sound.chimesEnabled : true,
    backgroundPlaying: false,
    customAmbientUrl: isSafeHttpOrMediaUrl(obj.sound?.customAmbientUrl, false, true),
    autoPlayEnabled: typeof obj.sound?.autoPlayEnabled === 'boolean' ? obj.sound.autoPlayEnabled : false,
    backgroundTrackId: clampString(obj.sound?.backgroundTrackId, 120).trim(),
    backgroundTrackTitle: clampString(obj.sound?.backgroundTrackTitle, 180).trim(),
    sfxVolume:
      typeof obj.sound?.sfxVolume === 'number' && obj.sound.sfxVolume >= 0 && obj.sound.sfxVolume <= 1
        ? obj.sound.sfxVolume
        : 0.75,
  };

  const stickers: string[] = Array.isArray(obj.stickers)
    ? obj.stickers
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => clampString(s, 32).trim())
        .slice(0, 24)
    : [];

  const stepOrder: SurpriseStepItem[] = Array.isArray(obj.stepOrder)
    ? obj.stepOrder
        .slice(0, 300)
        .filter(
          (s): s is SurpriseStepItem =>
            Boolean(
              s &&
                typeof s === 'object' &&
                typeof s.kind === 'string' &&
                VALID_STEP_KINDS.includes(s.kind as SurpriseStepKind) &&
                typeof s.targetId === 'string' &&
                s.targetId.trim(),
            ),
        )
        .map((s) => ({
          id: clampString(s.id || `${s.kind}:${s.targetId}`, 140),
          kind: s.kind as SurpriseStepKind,
          targetId: clampString(s.targetId, 100).trim(),
          enabled: typeof s.enabled === 'boolean' ? s.enabled : true,
        }))
    : [];

  return {
    theme,
    welcome,
    customSections: sanitizeCustomSections(obj.customSections),
    messages: sanitizeTextList(obj.messages),
    funnyQuestions: sanitizeTextList(obj.funnyQuestions),
    jokes: sanitizeTextList(obj.jokes),
    photos,
    videos,
    tracks,
    gifts,
    secretLetters,
    personalNotes,
    stickers,
    finalSurprise,
    sound,
    stepOrder,
    background: obj.background ? sanitizeBackgroundConfig(obj.background) : undefined,
    giftBox3D: obj.giftBox3D ? sanitizeGiftBox3DConfig(obj.giftBox3D) : undefined,
    effects: obj.effects ? sanitizeCelebrationEffects(obj.effects) : undefined,
    letterStudioDefault: obj.letterStudioDefault ? sanitizeLetterDesign(obj.letterStudioDefault) : undefined,
    funnyMode: obj.funnyMode ? sanitizeFunnyEffectsConfig(obj.funnyMode) : undefined,
    chatExperience: obj.chatExperience ? sanitizeChatExperienceConfig(obj.chatExperience) : undefined,
    appBranding: obj.appBranding ? sanitizeAppBrandingConfig(obj.appBranding) : undefined,
    privacy: obj.privacy ? sanitizeGiftPrivacy(obj.privacy) : { mode: 'public-link' },
    cinematicTimeline: obj.cinematicTimeline ? sanitizeCinematicTimeline(obj.cinematicTimeline) : undefined,
    cinematicSettings: obj.cinematicSettings ? sanitizeCinematicSettings(obj.cinematicSettings) : undefined,
    lightweightMode: typeof obj.lightweightMode === 'boolean' ? obj.lightweightMode : undefined,
  };
}

export function sanitizeResponseDraftForServer(raw: unknown): SurpriseResponseDraft {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<SurpriseResponseDraft>) : {};

  let rating: number | null = null;
  if (typeof obj.rating === 'number' && Number.isFinite(obj.rating)) {
    const rounded = Math.round(obj.rating);
    if (rounded >= 1 && rounded <= 5) {
      rating = rounded;
    }
  }

  const stickers: string[] = Array.isArray(obj.stickers)
    ? obj.stickers
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => clampString(s, 32).trim())
        .slice(0, 24)
    : [];

  const poetryOrJokes: ResponsePoetryOrJokeEntry[] = Array.isArray(obj.poetryOrJokes)
    ? obj.poetryOrJokes
        .slice(0, 30)
        .filter((item): item is ResponsePoetryOrJokeEntry => Boolean(item && typeof item === 'object'))
        .map((item): ResponsePoetryOrJokeEntry => ({
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim().slice(0, 80)
              : crypto.randomUUID(),
          type: item.type === 'joke' ? 'joke' : 'poetry',
          title: clampString(item.title, 200).trim() || (item.type === 'joke' ? 'Little Joke' : 'Poem'),
          body: clampString(item.body, 8000),
        }))
        .filter((item) => Boolean(item.body.trim() || item.title.trim()))
    : [];

  const photos: PhotoEntry[] = Array.isArray(obj.photos)
    ? obj.photos
        .slice(0, 40)
        .filter((p): p is PhotoEntry => Boolean(p && typeof p === 'object'))
        .map((p) => ({
          id: typeof p.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 80) : crypto.randomUUID(),
          caption: clampString(p.caption, 280),
          imageUrl: isSafeHttpOrMediaUrl(p.imageUrl, true, false),
          dateLabel: clampString(p.dateLabel, 64),
        }))
        .filter((p) => Boolean(p.imageUrl))
    : [];

  const seenVideoIds = new Set<string>();
  const videos: VideoEntry[] = Array.isArray(obj.videos)
    ? obj.videos
        .slice(0, 20)
        .filter((v): v is VideoEntry => Boolean(v && typeof v === 'object' && typeof v.title === 'string'))
        .map((v) => {
          let id = typeof v.id === 'string' && v.id.trim() ? v.id.trim().slice(0, 80) : crypto.randomUUID();
          if (seenVideoIds.has(id)) id = `vid_${crypto.randomUUID()}`;
          seenVideoIds.add(id);

          const sourceType: VideoSourceType =
            v.sourceType === 'youtube' || v.sourceType === 'url' || v.sourceType === 'local'
              ? v.sourceType
              : 'url';
          const serverUrl = isSafeHttpOrMediaUrl(v.serverUrl, false, false);
          const cleanServerUrl = SERVER_MEDIA_URL_REGEX.test(serverUrl) ? serverUrl : undefined;
          const cleanUrl = isSafeHttpOrMediaUrl(v.url, false, true);
          const embedUrl = sourceType === 'youtube' ? isSafeHttpOrMediaUrl(v.embedUrl, false, false) : undefined;
          const thumbnailUrl = isSafeHttpOrMediaUrl(v.thumbnailUrl, true, false) || undefined;

          return {
            id,
            title: clampString(v.title, 200).trim() || 'Shared Video',
            description: clampString(v.description, 1500),
            category: clampString(v.category, 80).trim() || 'Response',
            sourceType,
            url: cleanUrl || cleanServerUrl || '',
            serverUrl: cleanServerUrl,
            embedUrl: embedUrl || undefined,
            thumbnailUrl,
            hasLocalBlob: sourceType === 'local' && !cleanServerUrl ? Boolean(v.hasLocalBlob) : undefined,
            createdAt: clampString(v.createdAt, 64, new Date().toISOString()),
          };
        })
        .filter((v) => Boolean(v.url || v.serverUrl || v.embedUrl))
    : [];

  const seenTrackIds = new Set<string>();
  const tracks: TrackEntry[] = Array.isArray(obj.tracks)
    ? obj.tracks
        .slice(0, 20)
        .filter((t): t is TrackEntry => Boolean(t && typeof t === 'object' && typeof t.title === 'string'))
        .map((t): TrackEntry => {
          let id = typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 80) : crypto.randomUUID();
          if (seenTrackIds.has(id)) id = `trk_${crypto.randomUUID()}`;
          seenTrackIds.add(id);

          const serverUrl = isSafeHttpOrMediaUrl(t.serverUrl, false, false);
          const cleanServerUrl = SERVER_MEDIA_URL_REGEX.test(serverUrl) ? serverUrl : undefined;
          const cleanAudioUrl = isSafeHttpOrMediaUrl(t.audioUrl, false, true);
          const ytId = t.sourceType !== 'local' ? parseYouTubeIdServer(t.audioUrl) : null;
          const sourceType: AudioSourceType =
            t.sourceType === 'youtube' || ytId ? 'youtube' : t.sourceType === 'local' ? 'local' : 'url';

          if (sourceType === 'youtube' && ytId) {
            return {
              id,
              title: clampString(t.title, 200).trim() || 'Shared Song',
              artist: clampString(t.artist, 160).trim() || 'YouTube Selection',
              audioUrl: cleanAudioUrl || `https://www.youtube.com/watch?v=${ytId}`,
              embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0&playsinline=1&enablejsapi=1`,
              thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
              sourceType: 'youtube',
              hasLocalBlob: false,
              artworkUrl: isSafeHttpOrMediaUrl(t.artworkUrl, true, false) || undefined,
              createdAt: clampString(t.createdAt, 64, new Date().toLocaleDateString()),
            };
          }

          return {
            id,
            title: clampString(t.title, 200).trim() || 'Shared Song',
            artist: clampString(t.artist, 160).trim() || 'Recipient Selection',
            audioUrl: cleanAudioUrl || cleanServerUrl || '',
            serverUrl: cleanServerUrl,
            sourceType: sourceType === 'youtube' ? 'url' : sourceType,
            hasLocalBlob: sourceType === 'local' && !cleanServerUrl ? Boolean(t.hasLocalBlob) : undefined,
            artworkUrl: isSafeHttpOrMediaUrl(t.artworkUrl, true, false) || undefined,
            createdAt: clampString(t.createdAt, 64, new Date().toLocaleDateString()),
          };
        })
        .filter((t) => Boolean(t.audioUrl || t.serverUrl || t.embedUrl))
    : [];

  let digitalGift: DigitalGiftChoice | null = null;
  if (obj.digitalGift && typeof obj.digitalGift === 'object') {
    const label = clampString(obj.digitalGift.label, 120).trim();
    const emoji = clampString(obj.digitalGift.emoji, 16).trim();
    if (label && emoji) {
      digitalGift = {
        id: clampString(obj.digitalGift.id, 64).trim() || 'custom_gift',
        label,
        emoji,
        message: clampString(obj.digitalGift.message, 2000).trim(),
      };
    }
  }

  return {
    responderName: clampString(obj.responderName, 120).trim(),
    rating,
    reviewMessage: clampString(obj.reviewMessage, 8000).trim(),
    thankYouMessage: clampString(obj.thankYouMessage, 8000).trim(),
    stickers,
    poetryOrJokes,
    photos,
    videos,
    tracks,
    digitalGift,
  };
}

export function toPublicResponseDTO(record: StoredResponseRecord): SurpriseResponseDTO {
  return {
    id: record.id,
    surpriseId: record.surpriseId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    responderName: record.responderName,
    rating: record.rating,
    reviewMessage: record.reviewMessage,
    thankYouMessage: record.thankYouMessage,
    stickers: record.stickers,
    poetryOrJokes: record.poetryOrJokes,
    photos: record.photos,
    videos: record.videos,
    tracks: record.tracks,
    digitalGift: record.digitalGift,
    readByCreator: record.readByCreator,
    creatorReply: record.creatorReply,
  };
}

export function buildSurpriseSummary(
  record: StoredSurpriseRecord,
  responses: StoredResponseRecord[] = [],
): SurpriseSummary {
  const s = record.surprise;
  const unreadResponseCount = responses.filter((r) => !r.readByCreator).length;
  const latestResponseAt =
    responses.length > 0
      ? responses.reduce(
          (latest, r) => (r.updatedAt > latest ? r.updatedAt : latest),
          responses[0].updatedAt,
        )
      : null;

  return {
    id: record.id,
    slug: record.slug,
    title: s.welcome.title,
    recipientName: s.welcome.recipientName || '',
    creatorName: s.welcome.creatorName || '',
    purpose: s.welcome.purpose || '',
    coverImageUrl: s.welcome.coverImageUrl || undefined,
    theme: s.theme,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    responseCount: responses.length,
    unreadResponseCount,
    latestResponseAt,
    counts: {
      messages: s.messages.length,
      photos: s.photos.length,
      videos: s.videos.length,
      tracks: s.tracks.length,
      letters: s.secretLetters.length,
      notes: s.personalNotes.length,
      customSections: s.customSections?.length ?? 0,
    },
  };
}

export function toPublicSurprisePayload(record: StoredSurpriseRecord): PublicSurprisePayload {
  return {
    id: record.id,
    slug: record.slug,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    surprise: record.surprise,
  };
}

async function writeJsonAtomic(filePath: string, payload: unknown): Promise<void> {
  const tempPath = `${filePath}.tmp_${crypto.randomBytes(6).toString('hex')}`;
  await fs.writeFile(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  await fs.rename(tempPath, filePath);
}

async function allocateUniqueSlug(
  candidate: string,
  excludeId: string | null,
  baseDir?: string,
): Promise<string> {
  const dirs = await ensureDataDirectories(baseDir);
  const baseSlug =
    slugifyGiftSegment(candidate).slice(0, 52).replace(/-+$/g, '') || 'magical-gift';

  let filenames: string[] = [];
  try {
    filenames = await fs.readdir(dirs.surprisesDir);
  } catch {
    return baseSlug;
  }

  const takenSlugs = new Set<string>();
  for (const name of filenames) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -5);
    if (excludeId && id === excludeId) continue;
    const rec = await readStoredSurprise(id, baseDir);
    if (rec?.slug) {
      takenSlugs.add(rec.slug.toLowerCase());
    }
  }

  if (!takenSlugs.has(baseSlug.toLowerCase())) {
    return baseSlug;
  }

  // Try deterministic numeric suffixes first, then cryptographic fallback
  for (let i = 2; i <= 20; i += 1) {
    const attempt = `${baseSlug.slice(0, 46)}-${i}`;
    if (!takenSlugs.has(attempt.toLowerCase())) {
      return attempt;
    }
  }

  for (let attemptIdx = 0; attemptIdx < 16; attemptIdx += 1) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const attempt = `${baseSlug.slice(0, 46)}-${suffix}`;
    if (!takenSlugs.has(attempt.toLowerCase())) {
      return attempt;
    }
  }

  return `${baseSlug.slice(0, 36)}-${crypto.randomBytes(4).toString('hex')}`;
}

export async function createStoredSurprise(options: {
  baseDir?: string;
  rawSurprise: unknown;
  creatorSessionId: string;
  ownerUserId?: string | null;
  passcode?: string | null;
}): Promise<{ record: StoredSurpriseRecord; editToken: string }> {
  const dirs = await ensureDataDirectories(options.baseDir);
  const id = generateSurpriseId();
  const editToken = generateSecretToken();
  const now = new Date().toISOString();
  const sanitized = sanitizeSurpriseStateForServer(options.rawSurprise);
  const baseCandidate = buildReadableSlugCandidate(sanitized.welcome);
  const slug = await allocateUniqueSlug(baseCandidate, null, options.baseDir);
  const cleanPass = typeof options.passcode === 'string' && options.passcode.trim() ? options.passcode.trim() : '';

  const record: StoredSurpriseRecord = {
    id,
    slug,
    createdAt: now,
    updatedAt: now,
    editTokenHash: sha256Hex(editToken),
    ownerUserId: options.ownerUserId || undefined,
    passcodeHash:
      sanitized.privacy?.mode === 'passcode' && cleanPass ? sha256Hex(`${id}:${cleanPass}`) : undefined,
    authorizedSessionHashes: options.creatorSessionId ? [sha256Hex(options.creatorSessionId)] : [],
    surprise: sanitized,
  };

  const filePath = resolveSafeChildPath(dirs.surprisesDir, `${id}.json`);
  if (!filePath) {
    throw new Error('Invalid generated surprise ID.');
  }
  await writeJsonAtomic(filePath, record);
  return { record, editToken };
}

export async function readStoredSurprise(
  id: string,
  baseDir?: string,
): Promise<StoredSurpriseRecord | null> {
  if (!SURPRISE_ID_REGEX.test(id)) return null;
  const dirs = await ensureDataDirectories(baseDir);
  const filePath = resolveSafeChildPath(dirs.surprisesDir, `${id}.json`);
  if (!filePath) return null;

  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredSurpriseRecord>;
    if (!parsed || typeof parsed !== 'object' || parsed.id !== id) return null;
    const sanitized = sanitizeSurpriseStateForServer(parsed.surprise);
    const slug =
      typeof parsed.slug === 'string' && SURPRISE_SLUG_REGEX.test(parsed.slug.toLowerCase())
        ? parsed.slug.toLowerCase()
        : `${buildReadableSlugCandidate(sanitized.welcome)}-${id.slice(4, 8).toLowerCase()}`;
    return {
      id,
      slug,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      editTokenHash: typeof parsed.editTokenHash === 'string' ? parsed.editTokenHash : '',
      ownerUserId: typeof parsed.ownerUserId === 'string' ? parsed.ownerUserId : undefined,
      passcodeHash: typeof parsed.passcodeHash === 'string' ? parsed.passcodeHash : undefined,
      authorizedSessionHashes: Array.isArray(parsed.authorizedSessionHashes)
        ? parsed.authorizedSessionHashes.filter((h): h is string => typeof h === 'string')
        : [],
      surprise: sanitized,
    };
  } catch {
    return null;
  }
}

export async function readStoredSurpriseByIdOrSlug(
  identifier: string,
  baseDir?: string,
): Promise<StoredSurpriseRecord | null> {
  const clean = (identifier || '').trim();
  if (!clean) return null;
  if (SURPRISE_ID_REGEX.test(clean)) {
    return readStoredSurprise(clean, baseDir);
  }
  const normalizedSlug = clean.toLowerCase();
  if (!SURPRISE_SLUG_REGEX.test(normalizedSlug)) {
    return null;
  }

  const dirs = await ensureDataDirectories(baseDir);
  let filenames: string[] = [];
  try {
    filenames = await fs.readdir(dirs.surprisesDir);
  } catch {
    return null;
  }

  for (const name of filenames) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -5);
    const record = await readStoredSurprise(id, baseDir);
    if (record && record.slug.toLowerCase() === normalizedSlug) {
      return record;
    }
  }
  return null;
}

export function verifySurpriseOwnership(
  record: StoredSurpriseRecord,
  auth: { editToken?: string | null; creatorSessionId?: string | null; userId?: string | null },
): { authorized: boolean; usedToken: boolean } {
  if (auth.userId && record.ownerUserId && record.ownerUserId === auth.userId) {
    return { authorized: true, usedToken: false };
  }
  if (auth.editToken && record.editTokenHash) {
    const incomingHash = sha256Hex(auth.editToken);
    if (timingSafeHashEquals(incomingHash, record.editTokenHash)) {
      return { authorized: true, usedToken: true };
    }
  }
  if (auth.creatorSessionId && record.authorizedSessionHashes.length > 0) {
    const sessionHash = sha256Hex(auth.creatorSessionId);
    for (const storedHash of record.authorizedSessionHashes) {
      if (timingSafeHashEquals(sessionHash, storedHash)) {
        return { authorized: true, usedToken: false };
      }
    }
  }
  return { authorized: false, usedToken: false };
}

export function verifySurprisePasscode(record: StoredSurpriseRecord, candidatePasscode: string): boolean {
  if (!record.passcodeHash) return true;
  const incoming = sha256Hex(`${record.id}:${candidatePasscode.trim()}`);
  return timingSafeHashEquals(incoming, record.passcodeHash);
}

export async function bindSessionHashToSurprise(
  record: StoredSurpriseRecord,
  creatorSessionId: string,
  baseDir?: string,
): Promise<StoredSurpriseRecord> {
  if (!creatorSessionId) return record;
  const sessionHash = sha256Hex(creatorSessionId);
  if (record.authorizedSessionHashes.some((h) => timingSafeHashEquals(h, sessionHash))) {
    return record;
  }
  const updated: StoredSurpriseRecord = {
    ...record,
    authorizedSessionHashes: [sessionHash, ...record.authorizedSessionHashes].slice(0, 10),
  };
  const dirs = await ensureDataDirectories(baseDir);
  const filePath = resolveSafeChildPath(dirs.surprisesDir, `${record.id}.json`);
  if (filePath) {
    await writeJsonAtomic(filePath, updated);
  }
  return updated;
}

export async function updateStoredSurprise(options: {
  id: string;
  baseDir?: string;
  rawSurprise: unknown;
  bindCreatorSessionId?: string;
  ownerUserId?: string | null;
  passcode?: string | null;
}): Promise<StoredSurpriseRecord | null> {
  const existing = await readStoredSurpriseByIdOrSlug(options.id, options.baseDir);
  if (!existing) return null;

  const sessionHashes = [...existing.authorizedSessionHashes];
  if (options.bindCreatorSessionId) {
    const newHash = sha256Hex(options.bindCreatorSessionId);
    if (!sessionHashes.some((h) => timingSafeHashEquals(h, newHash))) {
      sessionHashes.unshift(newHash);
    }
  }

  const sanitized = sanitizeSurpriseStateForServer(options.rawSurprise);
  const oldDesired = buildReadableSlugCandidate(existing.surprise.welcome);
  const newDesired = buildReadableSlugCandidate(sanitized.welcome);
  const desiredChanged = oldDesired !== newDesired;

  let nextSlug = existing.slug;
  if (!nextSlug || desiredChanged) {
    nextSlug = await allocateUniqueSlug(newDesired, existing.id, options.baseDir);
  }

  let nextPasscodeHash = existing.passcodeHash;
  if (sanitized.privacy?.mode !== 'passcode') {
    nextPasscodeHash = undefined;
  } else if (typeof options.passcode === 'string' && options.passcode.trim()) {
    nextPasscodeHash = sha256Hex(`${existing.id}:${options.passcode.trim()}`);
  }

  const updated: StoredSurpriseRecord = {
    ...existing,
    slug: nextSlug,
    updatedAt: new Date().toISOString(),
    ownerUserId: options.ownerUserId || existing.ownerUserId,
    passcodeHash: nextPasscodeHash,
    authorizedSessionHashes: sessionHashes.slice(0, 10),
    surprise: sanitized,
  };

  const dirs = await ensureDataDirectories(options.baseDir);
  const filePath = resolveSafeChildPath(dirs.surprisesDir, `${existing.id}.json`);
  if (!filePath) return null;
  await writeJsonAtomic(filePath, updated);
  return updated;
}

export async function deleteStoredSurprise(id: string, baseDir?: string): Promise<boolean> {
  if (!SURPRISE_ID_REGEX.test(id)) return false;
  const dirs = await ensureDataDirectories(baseDir);
  const filePath = resolveSafeChildPath(dirs.surprisesDir, `${id}.json`);
  const respPath = resolveSafeChildPath(dirs.responsesDir, `${id}.json`);
  if (!filePath) return false;
  try {
    await fs.unlink(filePath);
    if (respPath) {
      await fs.unlink(respPath).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

async function readResponseRecordsRaw(
  surpriseId: string,
  baseDir?: string,
): Promise<StoredResponseRecord[]> {
  if (!SURPRISE_ID_REGEX.test(surpriseId)) return [];
  const dirs = await ensureDataDirectories(baseDir);
  const filePath = resolveSafeChildPath(dirs.responsesDir, `${surpriseId}.json`);
  if (!filePath) return [];

  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: StoredResponseRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Partial<StoredResponseRecord>;
      if (typeof r.id !== 'string' || !RESPONSE_ID_REGEX.test(r.id)) continue;
      const sanitizedDraft = sanitizeResponseDraftForServer(r);
      results.push({
        ...sanitizedDraft,
        id: r.id,
        surpriseId,
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
        updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
        editTokenHash: typeof r.editTokenHash === 'string' ? r.editTokenHash : '',
        responderSessionHashes: Array.isArray(r.responderSessionHashes)
          ? r.responderSessionHashes.filter((h): h is string => typeof h === 'string')
          : [],
        readByCreator: Boolean(r.readByCreator),
        creatorReply:
          r.creatorReply &&
          typeof r.creatorReply === 'object' &&
          typeof r.creatorReply.message === 'string' &&
          r.creatorReply.message.trim()
            ? {
                message: clampString(r.creatorReply.message, 4000).trim(),
                repliedAt:
                  typeof r.creatorReply.repliedAt === 'string'
                    ? r.creatorReply.repliedAt
                    : new Date().toISOString(),
              }
            : null,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function writeResponseRecordsRaw(
  surpriseId: string,
  records: StoredResponseRecord[],
  baseDir?: string,
): Promise<void> {
  const dirs = await ensureDataDirectories(baseDir);
  const filePath = resolveSafeChildPath(dirs.responsesDir, `${surpriseId}.json`);
  if (!filePath) {
    throw new Error('Invalid surprise ID for response storage.');
  }
  await writeJsonAtomic(filePath, records);
}

export function verifyResponseOwnership(
  record: StoredResponseRecord,
  auth: { responseEditToken?: string | null; responderSessionId?: string | null },
): boolean {
  if (auth.responseEditToken && record.editTokenHash) {
    const incomingHash = sha256Hex(auth.responseEditToken);
    if (timingSafeHashEquals(incomingHash, record.editTokenHash)) {
      return true;
    }
  }
  if (auth.responderSessionId && record.responderSessionHashes.length > 0) {
    const sessionHash = sha256Hex(auth.responderSessionId);
    for (const storedHash of record.responderSessionHashes) {
      if (timingSafeHashEquals(sessionHash, storedHash)) {
        return true;
      }
    }
  }
  return false;
}

export async function createStoredResponse(options: {
  baseDir?: string;
  surpriseId: string;
  rawResponse: unknown;
  responderSessionId: string;
}): Promise<{ record: StoredResponseRecord; responseEditToken: string }> {
  const id = generateResponseId();
  const responseEditToken = generateSecretToken();
  const now = new Date().toISOString();
  const draft = sanitizeResponseDraftForServer(options.rawResponse);

  const record: StoredResponseRecord = {
    ...draft,
    id,
    surpriseId: options.surpriseId,
    createdAt: now,
    updatedAt: now,
    editTokenHash: sha256Hex(responseEditToken),
    responderSessionHashes: options.responderSessionId ? [sha256Hex(options.responderSessionId)] : [],
    readByCreator: false,
    creatorReply: null,
  };

  const existing = await readResponseRecordsRaw(options.surpriseId, options.baseDir);
  await writeResponseRecordsRaw(options.surpriseId, [record, ...existing], options.baseDir);
  return { record, responseEditToken };
}

export async function readStoredResponsesForCreator(
  surpriseId: string,
  baseDir?: string,
): Promise<SurpriseResponseDTO[]> {
  const records = await readResponseRecordsRaw(surpriseId, baseDir);
  records.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return records.map(toPublicResponseDTO);
}

export async function readResponderOwnResponses(
  surpriseId: string,
  auth: { responseEditToken?: string | null; responderSessionId?: string | null },
  baseDir?: string,
): Promise<SurpriseResponseDTO[]> {
  if (!auth.responseEditToken && !auth.responderSessionId) return [];
  const records = await readResponseRecordsRaw(surpriseId, baseDir);
  return records
    .filter((r) => verifyResponseOwnership(r, auth))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .map(toPublicResponseDTO);
}

export async function updateStoredResponse(options: {
  baseDir?: string;
  surpriseId: string;
  responseId: string;
  rawResponse: unknown;
  auth: { responseEditToken?: string | null; responderSessionId?: string | null };
}): Promise<{ status: 'updated'; record: StoredResponseRecord } | { status: 'not-found' } | { status: 'forbidden' }> {
  if (!SURPRISE_ID_REGEX.test(options.surpriseId) || !RESPONSE_ID_REGEX.test(options.responseId)) {
    return { status: 'not-found' };
  }
  const records = await readResponseRecordsRaw(options.surpriseId, options.baseDir);
  const idx = records.findIndex((r) => r.id === options.responseId);
  if (idx < 0) return { status: 'not-found' };

  const target = records[idx];
  if (!verifyResponseOwnership(target, options.auth)) {
    return { status: 'forbidden' };
  }

  const sanitized = sanitizeResponseDraftForServer(options.rawResponse);
  const nextSessionHashes = [...target.responderSessionHashes];
  if (options.auth.responderSessionId) {
    const sidHash = sha256Hex(options.auth.responderSessionId);
    if (!nextSessionHashes.some((h) => timingSafeHashEquals(h, sidHash))) {
      nextSessionHashes.unshift(sidHash);
    }
  }

  const updated: StoredResponseRecord = {
    ...target,
    ...sanitized,
    updatedAt: new Date().toISOString(),
    responderSessionHashes: nextSessionHashes.slice(0, 10),
    readByCreator: false,
  };

  records[idx] = updated;
  await writeResponseRecordsRaw(options.surpriseId, records, options.baseDir);
  return { status: 'updated', record: updated };
}

export async function addCreatorReplyToResponse(options: {
  baseDir?: string;
  surpriseId: string;
  responseId: string;
  message: string;
}): Promise<StoredResponseRecord | null> {
  if (!SURPRISE_ID_REGEX.test(options.surpriseId) || !RESPONSE_ID_REGEX.test(options.responseId)) {
    return null;
  }
  const cleanMsg = clampString(options.message, 4000).trim();
  if (!cleanMsg) return null;

  const records = await readResponseRecordsRaw(options.surpriseId, options.baseDir);
  const idx = records.findIndex((r) => r.id === options.responseId);
  if (idx < 0) return null;

  const updated: StoredResponseRecord = {
    ...records[idx],
    readByCreator: true,
    creatorReply: {
      message: cleanMsg,
      repliedAt: new Date().toISOString(),
    },
  };
  records[idx] = updated;
  await writeResponseRecordsRaw(options.surpriseId, records, options.baseDir);
  return updated;
}

export async function markSurpriseResponsesRead(
  surpriseId: string,
  baseDir?: string,
): Promise<boolean> {
  const records = await readResponseRecordsRaw(surpriseId, baseDir);
  if (records.length === 0) return false;
  let changed = false;
  const next = records.map((r) => {
    if (!r.readByCreator) {
      changed = true;
      return { ...r, readByCreator: true };
    }
    return r;
  });
  if (changed) {
    await writeResponseRecordsRaw(surpriseId, next, baseDir);
  }
  return changed;
}

export async function listSurprisesByCreatorSession(
  creatorSessionId: string,
  baseDir?: string,
  ownerUserId?: string | null,
): Promise<SurpriseSummary[]> {
  if (!creatorSessionId && !ownerUserId) return [];
  const sessionHash = creatorSessionId ? sha256Hex(creatorSessionId) : '';
  const dirs = await ensureDataDirectories(baseDir);

  let filenames: string[] = [];
  try {
    filenames = await fs.readdir(dirs.surprisesDir);
  } catch {
    return [];
  }

  const summaries: SurpriseSummary[] = [];
  for (const name of filenames) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -5);
    const record = await readStoredSurprise(id, baseDir);
    if (!record) continue;
    const matchedOwner = Boolean(ownerUserId && record.ownerUserId === ownerUserId);
    const matchedSession = Boolean(
      sessionHash && record.authorizedSessionHashes.some((h) => timingSafeHashEquals(h, sessionHash)),
    );
    if (matchedOwner || matchedSession) {
      const responses = await readResponseRecordsRaw(id, baseDir);
      summaries.push(buildSurpriseSummary(record, responses));
    }
  }

  summaries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return summaries;
}

export function validateMediaMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (!buf || buf.length < 4) return false;
  const clean = mimeType.split(';')[0].trim().toLowerCase();
  if (clean === 'image/jpeg' || clean === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (clean === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (clean === 'image/gif') {
    return buf.subarray(0, 4).toString('ascii') === 'GIF8';
  }
  if (clean === 'image/webp') {
    return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (clean === 'video/mp4' || clean === 'video/quicktime' || clean === 'video/x-m4v' || clean === 'audio/mp4' || clean === 'audio/x-m4a') {
    return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (clean === 'video/webm' || clean === 'audio/webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (clean === 'video/ogg' || clean === 'audio/ogg') {
    return buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (clean === 'audio/wav' || clean === 'audio/x-wav' || clean === 'audio/wave') {
    return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE';
  }
  if (clean === 'audio/flac') {
    return buf.subarray(0, 4).toString('ascii') === 'fLaC';
  }
  if (clean === 'audio/mpeg' || clean === 'audio/mp3') {
    const id3 = buf.subarray(0, 3).toString('ascii') === 'ID3';
    const mp3Frame = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return id3 || mp3Frame;
  }
  if (clean === 'audio/aac') {
    return (buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0) || buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp');
  }
  return false;
}

export async function saveUploadedMediaBuffer(options: {
  baseDir?: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ mediaId: string; filename: string; mediaUrl: string; size: number; mimeType: string } | null> {
  const cleanMime = options.mimeType.split(';')[0].trim().toLowerCase();
  if (!validateMediaMagicBytes(cleanMime, options.buffer)) {
    return null;
  }
  const generated = generateMediaFilename(cleanMime);
  if (!generated) return null;

  const dirs = await ensureDataDirectories(options.baseDir);
  const filePath = resolveSafeChildPath(dirs.mediaDir, generated.filename);
  if (!filePath) return null;

  const tempPath = `${filePath}.tmp_${crypto.randomBytes(6).toString('hex')}`;
  await fs.writeFile(tempPath, options.buffer);
  await fs.rename(tempPath, filePath);

  return {
    mediaId: generated.mediaId,
    filename: generated.filename,
    mediaUrl: `/api/media/${generated.filename}`,
    size: options.buffer.length,
    mimeType: cleanMime,
  };
}
