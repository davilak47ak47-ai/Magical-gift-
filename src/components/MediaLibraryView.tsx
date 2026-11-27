import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Music,
  Palette,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import type { GiftStoreState, MediaRefKind, PhotoEntry } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { BUILTIN_BACKGROUND_PRESETS } from '../utils/backgroundPresets';
import { createId } from '../utils/giftLogic';
import {
  listAllStoredMediaKeys,
  type StoredMediaInventoryItem,
} from '../utils/mediaDb';

type LibraryFilter = 'all' | 'photos' | 'videos' | 'audio' | 'backgrounds' | 'cloud';

interface Props {
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  onOpenPhotoEditor: (photo: PhotoEntry) => void;
  onOpenPhotoLightbox: (photos: PhotoEntry[], index: number) => void;
  onOpenVideoStudio: () => void;
  onOpenAudioStudio: () => void;
}

export const MediaLibraryView: React.FC<Props> = ({
  store,
  setStore,
  onOpenPhotoEditor,
  onOpenPhotoLightbox,
  onOpenVideoStudio,
  onOpenAudioStudio,
}) => {
  const { user, mediaRefs, saveMediaRef, removeMediaRef } = useFirebaseAuth();
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title'>('recent');
  const [idbItems, setIdbItems] = useState<StoredMediaInventoryItem[]>([]);
  const [uploadError, setUploadError] = useState('');
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);

  useEffect(() => {
    void listAllStoredMediaKeys().then(setIdbItems).catch(() => setIdbItems([]));
  }, [store.photos.length, store.videos.length, store.tracks.length]);

  const q = searchQuery.trim().toLowerCase();

  const photos = useMemo(() => {
    const list = store.photos.filter((p) =>
      q ? `${p.caption} ${p.dateLabel}`.toLowerCase().includes(q) : true,
    );
    return sortBy === 'title'
      ? [...list].sort((a, b) => a.caption.localeCompare(b.caption))
      : list;
  }, [store.photos, q, sortBy]);

  const videos = useMemo(() => {
    const list = store.videos.filter((v) =>
      q ? `${v.title} ${v.description}`.toLowerCase().includes(q) : true,
    );
    return sortBy === 'title'
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list;
  }, [store.videos, q, sortBy]);

  const tracks = useMemo(() => {
    const list = store.tracks.filter((t) =>
      q ? `${t.title} ${t.artist}`.toLowerCase().includes(q) : true,
    );
    return sortBy === 'title'
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : list;
  }, [store.tracks, q, sortBy]);

  const backgrounds = useMemo(() => {
    return BUILTIN_BACKGROUND_PRESETS.filter((bg) =>
      q ? `${bg.label} ${bg.category}`.toLowerCase().includes(q) : true,
    );
  }, [q]);

  const filteredCloudRefs = useMemo(() => {
    return mediaRefs.filter((m) =>
      q ? `${m.title} ${m.kind}`.toLowerCase().includes(q) : true,
    );
  }, [mediaRefs, q]);

  const handleUploadLocalPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select an image file (JPG, PNG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const newPhoto: PhotoEntry = {
        id: createId('photo'),
        caption: file.name.replace(/\.[^/.]+$/, '') || 'Uploaded Photo',
        imageUrl: dataUrl,
        originalImageUrl: dataUrl,
        dateLabel: new Date().toLocaleDateString(),
      };
      setStore((prev) => ({
        ...prev,
        photos: [newPhoto, ...prev.photos],
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveCloudMediaRef = async (kind: MediaRefKind, title: string, url: string) => {
    if (!user || !url || url.startsWith('data:') || url.startsWith('blob:')) return;
    await saveMediaRef({ title, url, kind, mimeType: 'text/uri-list', sizeBytes: 0 });
  };

  const tabs: Array<{ id: LibraryFilter; label: string; count: number }> = [
    {
      id: 'all',
      label: 'All',
      count:
        photos.length +
        videos.length +
        tracks.length +
        backgrounds.length +
        filteredCloudRefs.length,
    },
    { id: 'photos', label: 'Photos', count: photos.length },
    { id: 'videos', label: 'Videos', count: videos.length },
    { id: 'audio', label: 'Audio', count: tracks.length },
    { id: 'backgrounds', label: 'Backgrounds', count: backgrounds.length },
    { id: 'cloud', label: 'Account Refs', count: filteredCloudRefs.length },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            Media Library
          </h1>
          <p className="mt-1 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
            Photos, videos, audio tracks, background presets, and browser storage ({idbItems.length} local media files cached).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--t-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90">
            <Upload className="h-3.5 w-3.5" />
            <span>Add Photo</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadLocalPhoto}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={onOpenVideoStudio}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Video Studio</span>
          </button>
          <button
            type="button"
            onClick={onOpenAudioStudio}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
          >
            <Music className="h-3.5 w-3.5" />
            <span>Audio Studio</span>
          </button>
        </div>
      </div>

      {uploadError && <p className="mt-3 text-xs font-medium text-red-600">{uploadError}</p>}

      {/* Filter Tabs + Search + Sort */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setFilter(tb.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                filter === tb.id
                  ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                  : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              <span>{tb.label}</span>
              <span className="tabular-nums opacity-80">{tb.count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--t-text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter media..."
              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] py-2 pl-8 pr-3 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'title')}
            className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-2 text-xs text-[var(--t-text)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="recent">Recent</option>
            <option value="title">Name A–Z</option>
          </select>
        </div>
      </div>

      {/* Photos Section */}
      {(filter === 'all' || filter === 'photos') && (
        <section className="mt-7">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            <ImageIcon className="h-4 w-4 text-[var(--t-gold)]" />
            <span>Photos ({photos.length})</span>
          </h2>
          {photos.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
              No photos in the active project yet. Use Add Photo above to upload one.
            </p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    onClick={() => onOpenPhotoLightbox(photos, idx)}
                    className="block w-full overflow-hidden"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption}
                      className="h-40 w-full object-cover transition duration-300 hover:scale-105"
                    />
                  </button>
                  <div className="p-3">
                    <p className="truncate text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                      {photo.caption || 'Untitled Photo'}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenPhotoEditor(photo)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <Wand2 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      {user && !photo.imageUrl.startsWith('data:') && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSaveCloudMediaRef('photo', photo.caption || 'Photo', photo.imageUrl)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] px-2 py-1 text-[11px] text-[var(--t-text-muted)] hover:border-[var(--t-gold)] dark:border-zinc-700"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Save Ref</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Videos & Audio Summaries */}
      {(filter === 'all' || filter === 'videos') && (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
              <Video className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Videos ({videos.length})</span>
            </h2>
            <button
              type="button"
              onClick={onOpenVideoStudio}
              className="text-xs font-medium text-[var(--t-accent)] underline"
            >
              Manage in Video Studio
            </button>
          </div>
          {videos.length > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                    {v.title}
                  </p>
                  <p className="mt-1 truncate text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                    {v.sourceType} · {v.description || v.url || 'Local video'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(filter === 'all' || filter === 'audio') && (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
              <Music className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Audio Tracks ({tracks.length})</span>
            </h2>
            <button
              type="button"
              onClick={onOpenAudioStudio}
              className="text-xs font-medium text-[var(--t-accent)] underline"
            >
              Manage in Audio Studio
            </button>
          </div>
          {tracks.length > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tracks.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                    {tr.title}
                  </p>
                  <p className="mt-1 truncate text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                    {tr.artist || 'Music Track'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Background Presets */}
      {(filter === 'all' || filter === 'backgrounds') && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            <Palette className="h-4 w-4 text-[var(--t-gold)]" />
            <span>Studio Background Presets ({backgrounds.length})</span>
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {backgrounds.map((bg) => (
              <div
                key={bg.id}
                className="overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="h-24 w-full" style={{ background: bg.gradient }} />
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                      {bg.label}
                    </p>
                    <p className="text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                      {bg.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStore((prev) => ({
                        ...prev,
                        background: {
                          ...(prev.background || {
                            mode: 'gallery',
                            brightness: 100,
                            blur: 0,
                            opacity: 90,
                            position: 'center',
                          }),
                          mode: 'gallery',
                          presetId: bg.id,
                          gradient: bg.gradient,
                        },
                      }));
                      setAppliedPresetId(bg.id);
                      window.setTimeout(() => setAppliedPresetId(null), 1800);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {appliedPresetId === bg.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span>Applied</span>
                      </>
                    ) : (
                      <span>Apply</span>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Account-Scoped Media Refs */}
      {(filter === 'all' || filter === 'cloud') && filteredCloudRefs.length > 0 && (
        <section className="mt-8">
          <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            Account Media References ({filteredCloudRefs.length})
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCloudRefs.map((ref) => (
              <div
                key={ref.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                    {ref.title}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                    {ref.kind} · {ref.url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeMediaRef(ref.id)}
                  className="rounded-lg border border-[var(--t-border)] p-1.5 text-red-600 hover:border-red-400 dark:border-zinc-700"
                  title="Remove reference"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
