import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Film,
  Globe,
  GripVertical,
  ImagePlus,
  Laugh,
  MessageSquareHeart,
  Music,
  Pencil,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { PhotoEditorModal } from './PhotoEditorModal';
import { VoiceRecorderControl } from './VoiceRecorderControl';
import type {
  CustomGiftSection,
  CustomSectionItem,
  CustomSectionItemType,
  CustomSectionType,
  GiftStoreState,
  MagicalEffectType,
  PhotoEditAdjustments,
  PhotoEntry,
  RevealAnimationStyle,
  SoundEffectId,
  StickerPlacement,
} from '../types/gift';
import { resolveUniversalMedia } from '../utils/embedResolver';
import {
  CUSTOM_SECTION_NAME_SUGGESTIONS,
  CUSTOM_SECTION_TYPE_OPTIONS,
  createId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isAcceptedAudioFile,
  isAcceptedVideoFile,
  isDirectVideoFileUrl,
  isServerMediaPath,
  isValidMediaUrl,
  normalizeVideoUrl,
  parseYouTubeId,
  reorderCustomSectionsWithSteps,
} from '../utils/giftLogic';
import {
  deleteLocalAudioBlob,
  deleteLocalVideoBlob,
  getLocalAudioBlob,
  getLocalVideoBlob,
  saveLocalAudioBlob,
  saveLocalVideoBlob,
} from '../utils/mediaDb';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../utils/soundSynth';
import {
  createStickerPlacement,
  InteractiveStickerLayer,
  StickerGalleryPicker,
} from './StickerGalleryPicker';
import { UniversalMediaPlayer } from './UniversalMediaPlayer';

const QUICK_EMOJIS = ['❤️', '💖', '🎂', '🎉', '✨', '🌹', '💐', '🥰', '😂', '🥂', '🌟', '💌'];

interface Props {
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  onOpenPhotoLightbox: (photos: PhotoEntry[], index: number) => void;
  onOpenPhotoEditor?: (sectionId: string, item: CustomSectionItem) => void;
  onMediaPlaybackStart?: () => void;
  triggerEffect?: (type: MagicalEffectType, x?: number, y?: number) => void;
}

function defaultItemTypeForSection(sectionType: CustomSectionType): CustomSectionItemType {
  switch (sectionType) {
    case 'photos':
      return 'photo';
    case 'videos':
      return 'video';
    case 'music':
      return 'track';
    case 'notes':
      return 'note';
    default:
      return 'message';
  }
}

const SyncedInlineVideo: React.FC<{
  id: string;
  src: string;
  onPlaybackStart?: () => void;
}> = ({ id, src, onPlaybackStart }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  const sourceId = `custom-builder-vid-${id}`;
  useMediaPlaybackSync(sourceId, ref);
  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      onPlay={() => {
        mediaCoordinator.notifyPlay(sourceId);
        onPlaybackStart?.();
      }}
      className="h-full w-full bg-black object-contain"
    />
  );
};

const SyncedInlineAudio: React.FC<{
  id: string;
  src: string;
  onPlaybackStart?: () => void;
}> = ({ id, src, onPlaybackStart }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  const sourceId = `custom-builder-aud-${id}`;
  useMediaPlaybackSync(sourceId, ref);
  return (
    <audio
      ref={ref}
      src={src}
      controls
      onPlay={() => {
        mediaCoordinator.notifyPlay(sourceId);
        onPlaybackStart?.();
      }}
      className="w-full"
    />
  );
};

const SyncedInlineYouTube: React.FC<{
  id: string;
  src: string;
  title: string;
  onPlaybackStart?: () => void;
}> = ({ id, src, title, onPlaybackStart }) => {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const sourceId = `custom-builder-yt-${id}`;
  useMediaPlaybackSync(sourceId, undefined, () => {
    ref.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      '*',
    );
  });
  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      referrerPolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      onLoad={() => onPlaybackStart?.()}
      className="h-full w-full border-0"
    />
  );
};

export const CustomSectionsBuilder: React.FC<Props> = ({
  store,
  setStore,
  onOpenPhotoLightbox,
  onOpenPhotoEditor,
  onMediaPlaybackStart,
  triggerEffect,
}) => {
  const customSections = store.customSections ?? [];

  // Add New Section state
  const [showCreateForm, setShowCreateForm] = useState(customSections.length === 0);
  const [newSecName, setNewSecName] = useState('');
  const [newSecDesc, setNewSecDesc] = useState('');
  const [newSecType, setNewSecType] = useState<CustomSectionType>('mixed');
  const [createError, setCreateError] = useState('');

  // Active expanded section & drag/drop state
  const [expandedSectionIds, setExpandedSectionIds] = useState<Record<string, boolean>>({});
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editSecName, setEditSecName] = useState('');
  const [editSecDesc, setEditSecDesc] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Per-section item composer states
  const [composerTypes, setComposerTypes] = useState<Record<string, CustomSectionItemType>>({});
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemTitle, setItemTitle] = useState('');
  const [itemBody, setItemBody] = useState('');
  const [itemArtist, setItemArtist] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemOriginalUrl, setItemOriginalUrl] = useState('');
  const [itemEditRecipe, setItemEditRecipe] = useState<PhotoEditAdjustments | undefined>(undefined);
  const [draftPhotoStudioOpen, setDraftPhotoStudioOpen] = useState(false);
  const [itemLocalFile, setItemLocalFile] = useState<File | null>(null);
  const [itemLocalPreview, setItemLocalPreview] = useState('');
  const [itemStickers, setItemStickers] = useState<StickerPlacement[]>([]);
  const [itemOpenSound, setItemOpenSound] = useState<SoundEffectId>('chime');
  const [itemRevealAnim, setItemRevealAnim] = useState<RevealAnimationStyle>('ribbon-unfold');
  const [itemButtonLabel, setItemButtonLabel] = useState('');
  const [showItemCustomizers, setShowItemCustomizers] = useState(false);
  const [recorderDirty, setRecorderDirty] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [itemError, setItemError] = useState('');

  // Hydrated IDB preview URLs for existing local videos/audio inside custom sections
  const [hydratedMedia, setHydratedMedia] = useState<Record<string, string>>({});
  const [hydratedMimeTypes, setHydratedMimeTypes] = useState<Record<string, string>>({});
  const hydratedRef = useRef<Record<string, string>>({});
  hydratedRef.current = hydratedMedia;

  useEffect(() => {
    let cancelled = false;
    const hydrateAll = async () => {
      const updates: Record<string, string> = {};
      const mimeUpdates: Record<string, string> = {};
      for (const sec of customSections) {
        for (const it of sec.items) {
          if (
            (it.itemType === 'video' || it.itemType === 'track' || it.itemType === 'funny') &&
            it.sourceType === 'local' &&
            !it.serverUrl &&
            !(it.url && isServerMediaPath(it.url)) &&
            !hydratedRef.current[it.id]
          ) {
            const blob =
              it.itemType === 'video'
                ? await getLocalVideoBlob(it.id)
                : it.itemType === 'track'
                  ? await getLocalAudioBlob(it.id)
                  : (await getLocalAudioBlob(it.id)) || (await getLocalVideoBlob(it.id));
            if (!cancelled && blob) {
              updates[it.id] = URL.createObjectURL(blob);
              if (blob.type) mimeUpdates[it.id] = blob.type;
            }
          }
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedMedia((prev) => ({ ...prev, ...updates }));
        setHydratedMimeTypes((prev) => ({ ...prev, ...mimeUpdates }));
      }
    };
    void hydrateAll();
  }, [customSections]);

  useEffect(() => {
    return () => {
      Object.values(hydratedRef.current).forEach((u) => {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const resetItemForm = () => {
    setEditingItemId(null);
    setItemTitle('');
    setItemBody('');
    setItemArtist('');
    setItemUrl('');
    setItemOriginalUrl('');
    setItemEditRecipe(undefined);
    if (itemLocalPreview.startsWith('blob:')) {
      URL.revokeObjectURL(itemLocalPreview);
    }
    setItemLocalFile(null);
    setItemLocalPreview('');
    setItemStickers([]);
    setItemOpenSound('chime');
    setItemRevealAnim('ribbon-unfold');
    setItemButtonLabel('');
    setShowItemCustomizers(false);
    setRecorderDirty(false);
    setItemError('');
  };

  const hasUnsavedItemDraft = Boolean(
    itemTitle.trim() ||
      itemBody.trim() ||
      itemUrl.trim() ||
      itemLocalFile ||
      recorderDirty,
  );

  const runGuardedItemAction = (action: () => void) => {
    if (hasUnsavedItemDraft) {
      setPendingAction(() => action);
      return;
    }
    action();
  };

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newSecName.trim();
    if (!cleanName) {
      setCreateError('Please enter a section name.');
      return;
    }

    const newSection: CustomGiftSection = {
      id: createId('sec'),
      name: cleanName,
      description: newSecDesc.trim(),
      sectionType: newSecType,
      items: [],
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    setStore((prev) => ({
      ...prev,
      customSections: [...(prev.customSections ?? []), newSection],
    }));

    setExpandedSectionIds((prev) => ({ ...prev, [newSection.id]: true }));
    setComposerTypes((prev) => ({
      ...prev,
      [newSection.id]: defaultItemTypeForSection(newSecType),
    }));
    setNewSecName('');
    setNewSecDesc('');
    setCreateError('');
    setShowCreateForm(false);
    triggerEffect?.('sparkles', 50, 35);
  };

  const handleSaveSectionMeta = (secId: string) => {
    if (!editSecName.trim()) return;
    setStore((prev) => ({
      ...prev,
      customSections: (prev.customSections ?? []).map((sec) =>
        sec.id === secId
          ? { ...sec, name: editSecName.trim(), description: editSecDesc.trim() }
          : sec,
      ),
    }));
    setEditingSecId(null);
  };

  const handleDeleteSection = (sec: CustomGiftSection) => {
    for (const it of sec.items) {
      if (it.itemType === 'video') void deleteLocalVideoBlob(it.id);
      if (it.itemType === 'track') void deleteLocalAudioBlob(it.id);
    }
    setStore((prev) => ({
      ...prev,
      customSections: (prev.customSections ?? []).filter((s) => s.id !== sec.id),
      stepOrder: (prev.stepOrder ?? []).filter(
        (st) => !(st.kind === 'custom-section' && st.targetId === sec.id),
      ),
    }));
  };

  const handleReorder = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    setStore((prev) => reorderCustomSectionsWithSteps(prev, fromIdx, toIdx));
  };

  const handleSaveItemToSection = async (sec: CustomGiftSection, e: React.FormEvent) => {
    e.preventDefault();
    setItemError('');
    const activeType = composerTypes[sec.id] ?? defaultItemTypeForSection(sec.sectionType);
    const targetId = editingItemId || createId('csi');
    const sharedOpenConfig = {
      animation: itemRevealAnim,
      soundEffect: itemOpenSound,
      soundTiming: itemOpenSound === 'none' ? ('none' as const) : ('on-open' as const),
      button: itemButtonLabel.trim() ? { label: itemButtonLabel.trim() } : undefined,
    };
    const commitItem = (nextItem: CustomSectionItem, fx: MagicalEffectType) => {
      setStore((prev) => ({
        ...prev,
        customSections: (prev.customSections ?? []).map((s) =>
          s.id === sec.id
            ? {
                ...s,
                items: editingItemId
                  ? s.items.map((x) => (x.id === editingItemId ? nextItem : x))
                  : [...s.items, nextItem],
              }
            : s,
        ),
      }));
      resetItemForm();
      triggerEffect?.(fx, 50, 45);
    };

    if (activeType === 'message' || activeType === 'note') {
      if (!itemTitle.trim() && !itemBody.trim()) {
        setItemError('Please write a message or heading.');
        return;
      }
      commitItem(
        {
          id: targetId,
          itemType: activeType,
          title: itemTitle.trim() || (activeType === 'note' ? 'Personal Note' : 'Special Message'),
          body: itemBody,
          stickers: itemStickers,
          openConfig: sharedOpenConfig,
          createdAt: new Date().toLocaleDateString(),
        },
        'hearts',
      );
      return;
    }

    if (activeType === 'photo') {
      const cleanPhotoUrl = itemUrl.trim();
      if (!isValidMediaUrl(cleanPhotoUrl)) {
        setItemError('Please upload a photo or paste a valid image link.');
        return;
      }
      commitItem(
        {
          id: targetId,
          itemType: 'photo',
          title: itemTitle.trim() || 'Cherished Photo',
          body: itemBody.trim(),
          url: cleanPhotoUrl,
          originalImageUrl: itemOriginalUrl.trim() || cleanPhotoUrl,
          editRecipe: itemEditRecipe,
          stickers: itemStickers,
          openConfig: sharedOpenConfig,
          createdAt: new Date().toLocaleDateString(),
        },
        'sparkles',
      );
      return;
    }

    if (activeType === 'embed') {
      const resolved = resolveUniversalMedia(itemUrl);
      if (!resolved.ok) {
        setItemError(resolved.error);
        return;
      }
      const isDirectVideo = resolved.playbackMode === 'html5-video';
      commitItem(
        {
          id: targetId,
          itemType: 'embed',
          title: itemTitle.trim() || `${resolved.platformLabel} Surprise`,
          body: itemBody.trim(),
          url: resolved.normalizedUrl,
          embedUrl: resolved.embedUrl ?? undefined,
          embedPlatform: resolved.platform,
          sourceType:
            resolved.platform === 'youtube' ? 'youtube' : isDirectVideo ? 'url' : 'embed',
          stickers: itemStickers,
          openConfig: sharedOpenConfig,
          createdAt: new Date().toISOString(),
        },
        'confetti',
      );
      return;
    }

    if (activeType === 'funny') {
      const cleanTitle = itemTitle.trim() || 'Funny Surprise';
      const hasUrl = Boolean(itemUrl.trim());
      if (!itemBody.trim() && !itemLocalFile && !hasUrl) {
        setItemError('Add a funny punchline, paste a link (TikTok/YouTube/Reel), or record/upload audio/video.');
        return;
      }
      if (itemLocalFile) {
        const isVideo = itemLocalFile.type.startsWith('video/');
        const ok = isVideo
          ? await saveLocalVideoBlob(targetId, itemLocalFile)
          : await saveLocalAudioBlob(targetId, itemLocalFile);
        if (!ok) {
          setItemError('Could not save funny media clip in browser storage.');
          return;
        }
        const localObjUrl = URL.createObjectURL(itemLocalFile);
        setHydratedMedia((prev) => ({ ...prev, [targetId]: localObjUrl }));
        if (itemLocalFile.type) {
          setHydratedMimeTypes((prev) => ({ ...prev, [targetId]: itemLocalFile.type }));
        }
        commitItem(
          {
            id: targetId,
            itemType: 'funny',
            title: cleanTitle,
            body: itemBody.trim(),
            url: '',
            sourceType: 'local',
            hasLocalBlob: true,
            stickers: itemStickers,
            openConfig: {
              ...sharedOpenConfig,
              soundEffect: itemOpenSound === 'chime' ? 'playful-boing' : itemOpenSound,
            },
            createdAt: new Date().toISOString(),
          },
          'balloons',
        );
        return;
      }

      if (hasUrl) {
        const resolved = resolveUniversalMedia(itemUrl);
        if (!resolved.ok) {
          setItemError(resolved.error);
          return;
        }
        commitItem(
          {
            id: targetId,
            itemType: 'funny',
            title: cleanTitle,
            body: itemBody.trim(),
            url: resolved.normalizedUrl,
            embedUrl: resolved.embedUrl ?? undefined,
            embedPlatform: resolved.platform,
            sourceType:
              resolved.platform === 'youtube'
                ? 'youtube'
                : resolved.playbackMode === 'html5-video' || resolved.playbackMode === 'html5-audio'
                  ? 'url'
                  : 'embed',
            stickers: itemStickers,
            openConfig: {
              ...sharedOpenConfig,
              soundEffect: itemOpenSound === 'chime' ? 'playful-boing' : itemOpenSound,
            },
            createdAt: new Date().toISOString(),
          },
          'balloons',
        );
        return;
      }

      commitItem(
        {
          id: targetId,
          itemType: 'funny',
          title: cleanTitle,
          body: itemBody.trim(),
          stickers: itemStickers,
          openConfig: {
            ...sharedOpenConfig,
            soundEffect: itemOpenSound === 'chime' ? 'playful-boing' : itemOpenSound,
          },
          createdAt: new Date().toISOString(),
        },
        'balloons',
      );
      return;
    }

    if (activeType === 'video') {
      const cleanTitle = itemTitle.trim() || itemLocalFile?.name.replace(/\.[^/.]+$/, '') || 'Video Memory';
      if (itemLocalFile) {
        const ok = await saveLocalVideoBlob(targetId, itemLocalFile);
        if (!ok) {
          setItemError('Could not store this video file in browser storage. Please try a smaller file.');
          return;
        }
        const localObjUrl = URL.createObjectURL(itemLocalFile);
        setHydratedMedia((prev) => ({ ...prev, [targetId]: localObjUrl }));

        commitItem(
          {
            id: targetId,
            itemType: 'video',
            title: cleanTitle,
            body: itemBody.trim(),
            url: '',
            sourceType: 'local',
            hasLocalBlob: true,
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toISOString(),
          },
          'stars',
        );
        return;
      }

      const normalized = normalizeVideoUrl(itemUrl);
      const ytId = parseYouTubeId(normalized);
      if (ytId) {
        commitItem(
          {
            id: targetId,
            itemType: 'video',
            title: cleanTitle,
            body: itemBody.trim(),
            url: normalized,
            embedUrl: getYouTubeEmbedUrl(normalized) ?? undefined,
            embedPlatform: 'youtube',
            thumbnailUrl: getYouTubeThumbnailUrl(normalized) ?? undefined,
            sourceType: 'youtube',
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toISOString(),
          },
          'stars',
        );
        return;
      }

      const resolved = resolveUniversalMedia(normalized);
      if (resolved.ok) {
        const isNativeVideo = isDirectVideoFileUrl(resolved.normalizedUrl) || resolved.playbackMode === 'html5-video';
        commitItem(
          {
            id: targetId,
            itemType: 'video',
            title: cleanTitle,
            body: itemBody.trim(),
            url: resolved.normalizedUrl,
            embedUrl: resolved.embedUrl ?? undefined,
            embedPlatform: resolved.platform,
            sourceType: isNativeVideo ? 'url' : 'embed',
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toISOString(),
          },
          'stars',
        );
        return;
      }

      setItemError('Please upload a video file or paste a valid YouTube, TikTok, Instagram, Facebook, X, Pinterest, or MP4 link.');
      return;
    }

    if (activeType === 'track') {
      const cleanTitle = itemTitle.trim() || itemLocalFile?.name.replace(/\.[^/.]+$/, '') || 'Special Song';
      if (itemLocalFile) {
        const ok = await saveLocalAudioBlob(targetId, itemLocalFile);
        if (!ok) {
          setItemError('Could not save this audio file in browser storage.');
          return;
        }
        const localObjUrl = URL.createObjectURL(itemLocalFile);
        setHydratedMedia((prev) => ({ ...prev, [targetId]: localObjUrl }));

        commitItem(
          {
            id: targetId,
            itemType: 'track',
            title: cleanTitle,
            artist: itemArtist.trim() || 'Personal Upload',
            body: itemBody.trim(),
            url: '',
            sourceType: 'local',
            hasLocalBlob: true,
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toLocaleDateString(),
          },
          'light',
        );
        return;
      }

      const normalized = normalizeVideoUrl(itemUrl);
      const ytId = parseYouTubeId(normalized);
      if (ytId) {
        commitItem(
          {
            id: targetId,
            itemType: 'track',
            title: cleanTitle,
            artist: itemArtist.trim() || 'YouTube Selection',
            body: itemBody.trim(),
            url: normalized,
            embedUrl: getYouTubeEmbedUrl(normalized) ?? undefined,
            thumbnailUrl: getYouTubeThumbnailUrl(normalized) ?? undefined,
            sourceType: 'youtube',
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toLocaleDateString(),
          },
          'light',
        );
        return;
      }

      if (isValidMediaUrl(normalized)) {
        commitItem(
          {
            id: targetId,
            itemType: 'track',
            title: cleanTitle,
            artist: itemArtist.trim() || 'Personal Selection',
            body: itemBody.trim(),
            url: normalized,
            sourceType: 'url',
            stickers: itemStickers,
            openConfig: sharedOpenConfig,
            createdAt: new Date().toLocaleDateString(),
          },
          'light',
        );
        return;
      }

      setItemError('Please upload an MP3/audio file or paste a valid audio or YouTube URL.');
    }
  };

  const handleDeleteItem = (secId: string, item: CustomSectionItem) => {
    if (item.itemType === 'video' || item.itemType === 'funny') void deleteLocalVideoBlob(item.id);
    if (item.itemType === 'track' || item.itemType === 'funny') void deleteLocalAudioBlob(item.id);
    setStore((prev) => ({
      ...prev,
      customSections: (prev.customSections ?? []).map((s) =>
        s.id === secId ? { ...s, items: s.items.filter((x) => x.id !== item.id) } : s,
      ),
    }));
    if (editingItemId === item.id) resetItemForm();
  };

  return (
    <section
      data-testid="custom-sections-builder"
      aria-labelledby="custom-sections-heading"
      className="mt-10 space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--t-border)] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--t-secondary)]">
            Step 2 · Dynamic Custom Boxes
          </p>
          <h2
            id="custom-sections-heading"
            className="font-serif text-3xl font-semibold text-[var(--t-accent)]"
          >
            Build Your Own Gift Sections
          </h2>
          <p className="mt-1 text-sm text-[var(--t-text-muted)]">
            Create unlimited custom boxes (Love Letter, Birthday Wishes, Memories, Songs, or anything you like), add messages or media, and drag to reorder.
          </p>
        </div>

        <button
          type="button"
          data-testid="toggle-add-section-btn"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreateForm ? 'Hide New Section Form' : 'Add New Section'}</span>
        </button>
      </div>

      {/* Add New Custom Section Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSection}
          data-testid="create-custom-section-form"
          className="vellum-card rounded-3xl border border-[var(--t-gold)]/70 p-6 space-y-4 sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
              Create a New Custom Section
            </h3>
            <span className="text-[11px] text-[var(--t-text-muted)]">
              Click any example name or type your own
            </span>
          </div>

          {/* Example Section Name Quick Fill */}
          <div className="flex flex-wrap gap-1.5">
            {CUSTOM_SECTION_NAME_SUGGESTIONS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setNewSecName(name);
                  setCreateError('');
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  newSecName.trim() === name
                    ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                    : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-sec-name" className="block text-xs font-semibold text-[var(--t-accent)]">
                Section Name
              </label>
              <input
                id="new-sec-name"
                data-testid="new-section-name-input"
                type="text"
                value={newSecName}
                onChange={(e) => {
                  setNewSecName(e.target.value);
                  if (createError) setCreateError('');
                }}
                placeholder="e.g. Birthday Wishes for Naeem"
                className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-sec-type" className="block text-xs font-semibold text-[var(--t-accent)]">
                Section Type
              </label>
              <select
                id="new-sec-type"
                data-testid="new-section-type-select"
                value={newSecType}
                onChange={(e) => setNewSecType(e.target.value as CustomSectionType)}
                className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              >
                {CUSTOM_SECTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-sec-desc" className="block text-xs font-semibold text-[var(--t-accent)]">
              Description (Optional)
            </label>
            <input
              id="new-sec-desc"
              data-testid="new-section-desc-input"
              type="text"
              value={newSecDesc}
              onChange={(e) => setNewSecDesc(e.target.value)}
              placeholder="A brief note introducing what's inside this box..."
              className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
            />
          </div>

          {createError && (
            <p role="alert" className="text-xs font-medium text-[var(--t-accent)]">
              {createError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              data-testid="create-section-submit-btn"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90"
            >
              <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Create Section</span>
            </button>
            {customSections.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="min-h-[42px] rounded-xl border border-[var(--t-border)] px-4 py-2 text-xs font-medium text-[var(--t-text)]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* List of Custom Sections */}
      {customSections.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 p-8 text-center">
          <p className="font-serif text-xl font-semibold text-[var(--t-accent)]">
            No Custom Gift Sections Added Yet
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[var(--t-text-muted)]">
            Use the form above to add your very first custom box—such as Birthday Wishes, Memories, Love Letter, or Music Playlist. Only the sections you add will appear for your recipient.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {customSections.map((sec, idx) => {
            const isExpanded = Boolean(expandedSectionIds[sec.id]);
            const isEditingMeta = editingSecId === sec.id;
            const activeItemType =
              composerTypes[sec.id] ?? defaultItemTypeForSection(sec.sectionType);
            const sectionPhotos: PhotoEntry[] = sec.items
              .filter((x) => x.itemType === 'photo' && x.url)
              .map((x) => ({
                id: x.id,
                imageUrl: x.url!,
                originalImageUrl: x.originalImageUrl,
                editRecipe: x.editRecipe,
                viewerBackground: x.viewerBackground,
                caption: x.title || x.body || sec.name,
                dateLabel: x.createdAt,
              }));

            return (
              <div
                key={sec.id}
                data-testid={`custom-section-card-${sec.id}`}
                draggable={!isEditingMeta}
                onDragStart={(e) => {
                  setDragIndex(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIndex !== idx) setDragOverIndex(idx);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === idx) setDragOverIndex(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    handleReorder(dragIndex, idx);
                  }
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={`vellum-card overflow-hidden rounded-3xl border transition ${
                  dragOverIndex === idx
                    ? 'border-[var(--t-gold)] ring-2 ring-[var(--t-gold)]/50'
                    : sec.enabled
                      ? 'border-[var(--t-border)]'
                      : 'border-[var(--t-border)] opacity-70'
                }`}
              >
                {/* Section Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--t-surface-soft)] px-5 py-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      title="Drag to reorder"
                      className="cursor-grab text-[var(--t-secondary)] active:cursor-grabbing"
                      aria-hidden="true"
                    >
                      <GripVertical className="h-5 w-5" />
                    </span>

                    {isEditingMeta ? (
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editSecName}
                          onChange={(e) => setEditSecName(e.target.value)}
                          placeholder="Section name"
                          aria-label="Edit section name"
                          className="min-w-[160px] flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--t-accent)]"
                        />
                        <input
                          type="text"
                          value={editSecDesc}
                          onChange={(e) => setEditSecDesc(e.target.value)}
                          placeholder="Description (optional)"
                          aria-label="Edit section description"
                          className="min-w-[180px] flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs text-[var(--t-text)]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSectionMeta(sec.id)}
                          aria-label="Save section details"
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3 text-xs font-semibold text-[var(--t-accent-contrast)]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSecId(null)}
                          aria-label="Cancel section edit"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                            #{idx + 1}
                          </span>
                          <h3 className="truncate font-serif text-xl font-semibold text-[var(--t-accent)] sm:text-2xl">
                            {sec.name}
                          </h3>
                          <span className="text-xs text-[var(--t-text-muted)]">
                            · {sec.items.length} {sec.items.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>
                        {sec.description && (
                          <p className="mt-0.5 truncate text-xs text-[var(--t-text-muted)]">
                            {sec.description}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleReorder(idx, idx - 1)}
                      aria-label={`Move ${sec.name} up`}
                      title="Move up"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === customSections.length - 1}
                      onClick={() => handleReorder(idx, idx + 1)}
                      aria-label={`Move ${sec.name} down`}
                      title="Move down"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSecId(sec.id);
                        setEditSecName(sec.name);
                        setEditSecDesc(sec.description);
                      }}
                      aria-label={`Rename ${sec.name}`}
                      title="Edit section name"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStore((prev) => ({
                          ...prev,
                          customSections: (prev.customSections ?? []).map((s) =>
                            s.id === sec.id ? { ...s, enabled: !s.enabled } : s,
                          ),
                        }))
                      }
                      aria-label={sec.enabled ? `Hide ${sec.name}` : `Show ${sec.name}`}
                      title={sec.enabled ? 'Visible to recipient' : 'Hidden from recipient'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      {sec.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(sec)}
                      aria-label={`Delete ${sec.name}`}
                      title="Delete section"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`expand-section-${sec.id}`}
                      onClick={() => {
                        const toggleAction = () => {
                          setExpandedSectionIds((prev) => ({ ...prev, [sec.id]: !isExpanded }));
                          resetItemForm();
                        };
                        if (isExpanded) {
                          runGuardedItemAction(toggleAction);
                        } else {
                          toggleAction();
                        }
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      <span>{isExpanded ? 'Close Content' : 'Add / Edit Content'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Item Builder + List */}
                {isExpanded && (
                  <div className="space-y-5 p-5 sm:p-6">
                    {/* Item Type Selector Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'message', label: 'Message', Icon: MessageSquareHeart },
                          { id: 'photo', label: 'Photo', Icon: ImagePlus },
                          { id: 'video', label: 'Video', Icon: Film },
                          { id: 'embed', label: 'Social / Web Link', Icon: Globe },
                          { id: 'track', label: 'Song / MP3', Icon: Music },
                          { id: 'funny', label: 'Funny / Voice SFX', Icon: Laugh },
                          { id: 'note', label: 'Note / Poetry', Icon: ScrollText },
                        ] as const
                      ).map(({ id, label, Icon }) => {
                        const active = activeItemType === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            data-testid={`item-type-tab-${id}-${sec.id}`}
                            onClick={() => {
                              if (activeItemType === id) return;
                              runGuardedItemAction(() => {
                                setComposerTypes((prev) => ({ ...prev, [sec.id]: id }));
                                resetItemForm();
                              });
                            }}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Item Form */}
                    <form
                      noValidate
                      onSubmit={(e) => void handleSaveItemToSection(sec, e)}
                      className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={itemTitle}
                          onChange={(e) => {
                            setItemTitle(e.target.value);
                            if (itemError) setItemError('');
                          }}
                          placeholder={
                            activeItemType === 'photo'
                              ? 'Photo caption (optional)'
                              : activeItemType === 'video'
                                ? 'Video title'
                                : activeItemType === 'embed'
                                  ? 'Link title (e.g. Funny TikTok / Reel / Video)'
                                  : activeItemType === 'funny'
                                    ? 'Funny prompt or title'
                                    : activeItemType === 'track'
                                      ? 'Song title'
                                      : activeItemType === 'note'
                                        ? 'Note or poem heading'
                                        : 'Message title'
                          }
                          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                        />

                        {activeItemType === 'track' && (
                          <input
                            type="text"
                            value={itemArtist}
                            onChange={(e) => setItemArtist(e.target.value)}
                            placeholder="Artist / Singer (optional)"
                            className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                          />
                        )}
                      </div>

                      {(activeItemType === 'message' || activeItemType === 'note') && (
                        <>
                          <textarea
                            rows={3}
                            value={itemBody}
                            onChange={(e) => {
                              setItemBody(e.target.value);
                              if (itemError) setItemError('');
                            }}
                            placeholder={
                              activeItemType === 'note'
                                ? 'Write a note, poem, or long letter...'
                                : 'Write your heartfelt message or wish anytime...'
                            }
                            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                          />
                          {/* One-click Emoji Bar */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="mr-1 text-[11px] font-medium text-[var(--t-text-muted)]">
                              Add Emoji:
                            </span>
                            {QUICK_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => setItemBody((prev) => `${prev}${emoji}`)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] text-base hover:border-[var(--t-gold)]"
                                aria-label={`Insert ${emoji}`}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      {activeItemType === 'photo' && (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              type="url"
                              value={itemUrl.startsWith('data:') ? '' : itemUrl}
                              onChange={(e) => {
                                setItemUrl(e.target.value);
                                setItemOriginalUrl(e.target.value);
                                setItemEditRecipe(undefined);
                                if (itemError) setItemError('');
                              }}
                              placeholder="Paste photo URL (https://...)"
                              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                            />
                            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                              <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                              <span className="truncate">
                                {itemUrl.startsWith('data:') ? 'Photo selected & ready' : 'Upload photo from device'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                      setItemUrl(reader.result);
                                      setItemOriginalUrl(reader.result);
                                      setItemEditRecipe(undefined);
                                      if (!itemTitle.trim()) {
                                        setItemTitle(file.name.replace(/\.[^/.]+$/, ''));
                                      }
                                      setItemError('');
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          {itemUrl.trim() && isValidMediaUrl(itemUrl.trim()) && (
                            <button
                              type="button"
                              onClick={() => setDraftPhotoStudioOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:opacity-90"
                            >
                              <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                              <span>Edit in Photo Studio (14 Filters, Blur &amp; Crop)</span>
                            </button>
                          )}
                        </div>
                      )}

                      {activeItemType === 'embed' && (
                        <div className="space-y-3">
                          <input
                            type="url"
                            data-testid={`embed-url-input-${sec.id}`}
                            value={itemUrl}
                            onChange={(e) => {
                              setItemUrl(e.target.value);
                              if (itemError) setItemError('');
                            }}
                            placeholder="Paste YouTube, Shorts, TikTok, Instagram Reel, Facebook, X, Pinterest, or Web URL..."
                            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                          />
                          {itemUrl.trim() && (() => {
                            const check = resolveUniversalMedia(itemUrl);
                            return check.ok ? (
                              <p className="text-[11px] font-medium text-[var(--t-accent)]">
                                Detected: <span className="font-semibold text-[var(--t-secondary)]">{check.platformLabel}</span> — will open right inside Moja App
                              </p>
                            ) : null;
                          })()}
                          <input
                            type="text"
                            value={itemBody}
                            onChange={(e) => setItemBody(e.target.value)}
                            placeholder="Caption or note for recipient (optional)"
                            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                          />
                        </div>
                      )}

                      {activeItemType === 'funny' && (
                        <div className="space-y-3">
                          <textarea
                            rows={2}
                            value={itemBody}
                            onChange={(e) => {
                              setItemBody(e.target.value);
                              if (itemError) setItemError('');
                            }}
                            placeholder="Write the funny punchline, meme note, or dare (optional if uploading media)..."
                            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                          />
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              value={itemUrl}
                              onChange={(e) => {
                                setItemUrl(e.target.value);
                                setItemLocalFile(null);
                                if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                setItemLocalPreview('');
                              }}
                              placeholder="Funny video/reel/audio link (optional)"
                              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                            />
                            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                              <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                              <span className="truncate">
                                {itemLocalFile ? itemLocalFile.name : 'Upload Audio/Video'}
                              </span>
                              <input
                                type="file"
                                accept="audio/*,video/*"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                  setItemLocalFile(f);
                                  setItemLocalPreview(URL.createObjectURL(f));
                                  setItemUrl('');
                                  setItemError('');
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          <VoiceRecorderControl
                            compact
                            title="Record Funny Voice / SFX"
                            subtitle="Allows microphone only when tapped. Record, preview, and attach to this item."
                            saveLabel="Use Voice Clip"
                            onStateChange={(st) =>
                              setRecorderDirty(st.isRecording || st.hasUnsavedRecording)
                            }
                            onSaveRecording={(blob) => {
                              const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
                              const file = new File([blob], `funny-voice-${Date.now()}.${ext}`, {
                                type: blob.type || 'audio/webm',
                              });
                              if (itemLocalPreview.startsWith('blob:')) {
                                URL.revokeObjectURL(itemLocalPreview);
                              }
                              setItemLocalFile(file);
                              setItemLocalPreview(URL.createObjectURL(file));
                              setItemUrl('');
                              setItemError('');
                              setRecorderDirty(false);
                            }}
                          />
                        </div>
                      )}

                      {activeItemType === 'video' && (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              value={itemUrl}
                              onChange={(e) => {
                                setItemUrl(e.target.value);
                                setItemLocalFile(null);
                                if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                setItemLocalPreview('');
                                if (itemError) setItemError('');
                              }}
                              placeholder="YouTube, TikTok, Instagram, Facebook, X, Pinterest, or .mp4 link"
                              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                            />
                            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                              <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                              <span className="truncate">
                                {itemLocalFile ? itemLocalFile.name : 'Upload video file'}
                              </span>
                              <input
                                type="file"
                                accept="video/*"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  if (!isAcceptedVideoFile(f)) {
                                    setItemError('Please select a valid video file.');
                                    return;
                                  }
                                  if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                  setItemLocalFile(f);
                                  setItemLocalPreview(URL.createObjectURL(f));
                                  setItemUrl('');
                                  if (!itemTitle.trim()) setItemTitle(f.name.replace(/\.[^/.]+$/, ''));
                                  setItemError('');
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          <input
                            type="text"
                            value={itemBody}
                            onChange={(e) => setItemBody(e.target.value)}
                            placeholder="Description (optional)"
                            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                          />
                        </div>
                      )}

                      {activeItemType === 'track' && (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              value={itemUrl}
                              onChange={(e) => {
                                setItemUrl(e.target.value);
                                setItemLocalFile(null);
                                if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                setItemLocalPreview('');
                                if (itemError) setItemError('');
                              }}
                              placeholder="MP3/audio URL or YouTube song link"
                              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                            />
                            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                              <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                              <span className="truncate">
                                {itemLocalFile ? itemLocalFile.name : 'Upload MP3 / audio file'}
                              </span>
                              <input
                                type="file"
                                accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  if (!isAcceptedAudioFile(f)) {
                                    setItemError('Please select a valid audio file (MP3, WAV, OGG, M4A).');
                                    return;
                                  }
                                  if (itemLocalPreview.startsWith('blob:')) URL.revokeObjectURL(itemLocalPreview);
                                  setItemLocalFile(f);
                                  setItemLocalPreview(URL.createObjectURL(f));
                                  setItemUrl('');
                                  if (!itemTitle.trim()) setItemTitle(f.name.replace(/\.[^/.]+$/, ''));
                                  setItemError('');
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        </div>
                      )}

                      {/* Optional Stickers, Reveal Animation & SFX Customizer */}
                      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setShowItemCustomizers((p) => !p)}
                          className="flex w-full items-center justify-between text-xs font-semibold text-[var(--t-accent)]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                            <span>
                              Stickers ({itemStickers.length}), Reveal Animation &amp; Open SFX
                            </span>
                          </span>
                          <span className="text-[11px] text-[var(--t-secondary)]">
                            {showItemCustomizers ? 'Hide' : 'Customize'}
                          </span>
                        </button>

                        {showItemCustomizers && (
                          <div className="space-y-3 border-t border-[var(--t-border)] pt-3">
                            <div className="grid gap-2.5 sm:grid-cols-3">
                              <div>
                                <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                                  Reveal Animation
                                </label>
                                <select
                                  value={itemRevealAnim}
                                  onChange={(e) => setItemRevealAnim(e.target.value as RevealAnimationStyle)}
                                  className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                                >
                                  <option value="ribbon-unfold">Ribbon Unfold</option>
                                  <option value="card-flip">3D Card Flip</option>
                                  <option value="curtain-pop">Celebration Pop</option>
                                  <option value="magic-glow">Magic Glow</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                                  Open Sound Effect
                                </label>
                                <div className="mt-1 flex items-center gap-1.5">
                                  <select
                                    value={itemOpenSound}
                                    onChange={(e) => setItemOpenSound(e.target.value as SoundEffectId)}
                                    className="flex-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                                  >
                                    {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      soundSynth.playEffectSound(
                                        itemOpenSound,
                                        store.sound.sfxVolume ?? 0.75,
                                        false,
                                      )
                                    }
                                    aria-label="Test reveal sound"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)]"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                                  Open Button Label
                                </label>
                                <input
                                  type="text"
                                  value={itemButtonLabel}
                                  onChange={(e) => setItemButtonLabel(e.target.value)}
                                  placeholder="Tap to Open Surprise"
                                  className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                                />
                              </div>
                            </div>

                            <div className="relative h-24 overflow-hidden rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]">
                              <InteractiveStickerLayer
                                stickers={itemStickers}
                                editable
                                onChange={setItemStickers}
                              />
                              {itemStickers.length === 0 && (
                                <div className="flex h-full items-center justify-center text-[11px] text-[var(--t-text-muted)]">
                                  Pick stickers below &amp; drag them anywhere on this item
                                </div>
                              )}
                            </div>

                            <StickerGalleryPicker
                              onClose={() => setShowItemCustomizers(false)}
                              onSelectSticker={(stickerId) =>
                                setItemStickers((prev) => [...prev, createStickerPlacement(stickerId)])
                              }
                            />
                          </div>
                        )}
                      </div>

                      {itemError && (
                        <p role="alert" className="text-xs font-medium text-[var(--t-accent)]">
                          {itemError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          data-testid={`save-section-item-${sec.id}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {editingItemId
                              ? 'Update Item'
                              : `Add ${
                                  activeItemType === 'track'
                                    ? 'Song'
                                    : activeItemType === 'embed'
                                      ? 'Link'
                                      : activeItemType === 'funny'
                                        ? 'Funny Surprise'
                                        : activeItemType === 'note'
                                          ? 'Note'
                                          : activeItemType.charAt(0).toUpperCase() + activeItemType.slice(1)
                                }`}
                          </span>
                        </button>
                        {editingItemId && (
                          <button
                            type="button"
                            onClick={() => runGuardedItemAction(resetItemForm)}
                            className="min-h-[40px] rounded-xl border border-[var(--t-border)] px-3.5 py-2 text-xs font-medium text-[var(--t-text)]"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>

                    {/* Existing Items Inside Section */}
                    {sec.items.length > 0 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {sec.items.map((item) => {
                          const playableMedia =
                            hydratedMedia[item.id] ||
                            (item.serverUrl && isServerMediaPath(item.serverUrl) ? item.serverUrl : '') ||
                            item.url ||
                            '';
                          const hydratedMime = hydratedMimeTypes[item.id] || '';
                          const isFunnyAudio =
                            item.itemType === 'funny' &&
                            (hydratedMime.startsWith('audio/') ||
                              /\.(mp3|wav|ogg|m4a|aac|weba)(\?|$)/i.test(playableMedia));

                          return (
                            <div
                              key={item.id}
                              className="relative flex flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4"
                            >
                              <InteractiveStickerLayer stickers={item.stickers ?? []} />
                              <div className="relative z-20 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                                      {item.itemType === 'track'
                                        ? 'Song / Audio'
                                        : item.itemType === 'embed'
                                          ? 'In-App Link'
                                          : item.itemType === 'funny'
                                            ? 'Funny Surprise'
                                            : item.itemType}
                                    </span>
                                    <h4 className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                                      {item.title}
                                    </h4>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {item.itemType === 'photo' && onOpenPhotoEditor && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenPhotoEditor(sec.id, item)}
                                        aria-label={`Open ${item.title} in Photo Studio`}
                                        title="Edit Filters, Blur & Crop"
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                                      >
                                        <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                                      </button>
                                    )}
                                    {(item.itemType === 'message' ||
                                      item.itemType === 'note' ||
                                      item.itemType === 'photo' ||
                                      item.itemType === 'embed' ||
                                      item.itemType === 'funny') && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setComposerTypes((prev) => ({ ...prev, [sec.id]: item.itemType }));
                                          setEditingItemId(item.id);
                                          setItemTitle(item.title);
                                          setItemBody(item.body ?? '');
                                          setItemUrl(item.url ?? '');
                                          setItemOriginalUrl(item.originalImageUrl ?? item.url ?? '');
                                          setItemEditRecipe(item.editRecipe);
                                          setItemStickers(item.stickers ?? []);
                                          setItemOpenSound(item.openConfig?.soundEffect ?? 'chime');
                                          setItemRevealAnim(item.openConfig?.animation ?? 'ribbon-unfold');
                                          setItemButtonLabel(item.openConfig?.button?.label ?? '');
                                        }}
                                        aria-label={`Edit ${item.title}`}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteItem(sec.id, item)}
                                      aria-label={`Delete ${item.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {(item.itemType === 'message' || item.itemType === 'note' || item.itemType === 'funny') &&
                                  item.body && (
                                    <p
                                      className={`whitespace-pre-wrap text-sm leading-relaxed text-[var(--t-text)] ${
                                        item.itemType === 'note' ? 'font-serif italic' : ''
                                      }`}
                                    >
                                      {item.body}
                                    </p>
                                  )}

                                {item.itemType === 'photo' && item.url && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const idx = sectionPhotos.findIndex((p) => p.id === item.id);
                                      if (idx >= 0) onOpenPhotoLightbox(sectionPhotos, idx);
                                    }}
                                    className="block w-full overflow-hidden rounded-xl border border-[var(--t-border)]"
                                  >
                                    <img
                                      src={item.url}
                                      alt={item.title}
                                      loading="lazy"
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      className="aspect-[16/10] w-full object-cover"
                                    />
                                  </button>
                                )}

                                {item.itemType === 'embed' && (playableMedia || item.embedUrl) && (
                                  <UniversalMediaPlayer
                                    url={playableMedia || item.embedUrl || ''}
                                    title={item.title}
                                    sourceType={item.sourceType}
                                    embedUrl={item.embedUrl}
                                    onPlaybackStart={onMediaPlaybackStart}
                                  />
                                )}

                                {item.itemType === 'funny' &&
                                  (playableMedia || item.embedUrl) &&
                                  (isFunnyAudio ? (
                                    <SyncedInlineAudio
                                      id={`funny-${item.id}`}
                                      src={playableMedia}
                                      onPlaybackStart={onMediaPlaybackStart}
                                    />
                                  ) : (
                                    <UniversalMediaPlayer
                                      url={playableMedia || item.embedUrl || ''}
                                      title={item.title}
                                      sourceType={item.sourceType}
                                      embedUrl={item.embedUrl}
                                      onPlaybackStart={onMediaPlaybackStart}
                                    />
                                  ))}

                                {item.itemType === 'video' && (
                                  item.sourceType === 'embed' ? (
                                    <UniversalMediaPlayer
                                      url={playableMedia || item.embedUrl || ''}
                                      title={item.title}
                                      sourceType={item.sourceType}
                                      embedUrl={item.embedUrl}
                                      onPlaybackStart={onMediaPlaybackStart}
                                    />
                                  ) : (
                                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--t-border)] bg-black">
                                      {item.sourceType === 'youtube' && item.embedUrl ? (
                                        <SyncedInlineYouTube
                                          id={`vid-${item.id}`}
                                          src={item.embedUrl}
                                          title={item.title}
                                          onPlaybackStart={onMediaPlaybackStart}
                                        />
                                      ) : playableMedia ? (
                                        <SyncedInlineVideo
                                          id={item.id}
                                          src={playableMedia}
                                          onPlaybackStart={onMediaPlaybackStart}
                                        />
                                      ) : (
                                        <div className="flex h-full items-center justify-center text-xs text-white/70">
                                          Loading video...
                                        </div>
                                      )}
                                    </div>
                                  )
                                )}

                                {item.itemType === 'track' && (
                                  <div className="space-y-2">
                                    {item.artist && (
                                      <p className="text-xs text-[var(--t-text-muted)]">{item.artist}</p>
                                    )}
                                    {item.sourceType === 'youtube' && item.embedUrl ? (
                                      <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--t-border)] bg-black">
                                        <SyncedInlineYouTube
                                          id={`trk-${item.id}`}
                                          src={item.embedUrl}
                                          title={item.title}
                                          onPlaybackStart={onMediaPlaybackStart}
                                        />
                                      </div>
                                    ) : playableMedia ? (
                                      <SyncedInlineAudio
                                        id={`trk-${item.id}`}
                                        src={playableMedia}
                                        onPlaybackStart={onMediaPlaybackStart}
                                      />
                                    ) : (
                                      <p className="text-xs text-[var(--t-text-muted)]">Loading audio...</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PhotoEditorModal
        isOpen={draftPhotoStudioOpen && Boolean(itemUrl.trim())}
        initialImageUrl={itemUrl}
        originalImageUrl={itemOriginalUrl || itemUrl}
        initialRecipe={itemEditRecipe}
        initialCaption={itemTitle}
        onSaveEdited={(res) => {
          setItemUrl(res.imageUrl);
          setItemOriginalUrl(res.originalImageUrl);
          setItemEditRecipe(res.editRecipe);
          if (typeof res.caption === 'string') setItemTitle(res.caption);
          setDraftPhotoStudioOpen(false);
        }}
        onClose={() => setDraftPhotoStudioOpen(false)}
      />

      <ConfirmCloseDialog
        isOpen={Boolean(pendingAction)}
        title="Discard Unsaved Item Draft?"
        message="You have unsaved text, media, or a voice recording in this section editor. Switching away will discard this draft."
        onConfirm={() => {
          const fn = pendingAction;
          setPendingAction(null);
          fn?.();
        }}
        onCancel={() => setPendingAction(null)}
      />
    </section>
  );
};
