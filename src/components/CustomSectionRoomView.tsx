import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Eye, Maximize2, Music, Pencil, X } from 'lucide-react';
import type { CustomGiftSection, FunnyEffectsConfig, MagicalEffectType, PhotoEntry } from '../types/gift';
import { isServerMediaPath } from '../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { getLocalAudioBlob, getLocalVideoBlob } from '../utils/mediaDb';
import { SealedItemRevealCard } from './SealedItemRevealCard';
import { UniversalMediaPlayer } from './UniversalMediaPlayer';

const SyncedAudioPlayer: React.FC<{
  itemId: string;
  src: string;
  className?: string;
  onPlayNotify?: () => void;
}> = ({ itemId, src, className, onPlayNotify }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { notifyPlay } = useMediaPlaybackSync(`custom-audio-${itemId}`, audioRef);
  return (
    <audio
      ref={audioRef}
      src={src}
      controls
      preload="metadata"
      onPlay={() => {
        notifyPlay();
        onPlayNotify?.();
      }}
      className={className}
    />
  );
};

const SyncedVideoPlayer: React.FC<{
  itemId: string;
  src: string;
  className?: string;
  onPlayNotify?: () => void;
}> = ({ itemId, src, className, onPlayNotify }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { notifyPlay } = useMediaPlaybackSync(`custom-video-${itemId}`, videoRef);
  return (
    <video
      ref={videoRef}
      src={src}
      controls
      playsInline
      preload="metadata"
      onPlay={() => {
        notifyPlay();
        onPlayNotify?.();
      }}
      className={className}
    />
  );
};

const SyncedYouTubeFrame: React.FC<{
  itemId: string;
  src: string;
  title: string;
  onPlayNotify?: () => void;
}> = ({ itemId, src, title, onPlayNotify }) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  useMediaPlaybackSync(`custom-yt-${itemId}`, undefined, () => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      '*',
    );
  });
  return (
    <iframe
      ref={iframeRef}
      src={src}
      title={title}
      referrerPolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      onLoad={() => {
        mediaCoordinator.notifyPlay(`custom-yt-${itemId}`);
        onPlayNotify?.();
      }}
      className="h-full w-full border-0"
    />
  );
};

interface Props {
  section: CustomGiftSection;
  readOnly?: boolean;
  lightweightMode?: boolean;
  onClose: () => void;
  onOpenPhotoLightbox: (photos: PhotoEntry[], index: number) => void;
  onMediaPlaybackStart?: () => void;
  onEditSection?: () => void;
  triggerEffect?: (type: MagicalEffectType, x?: number, y?: number) => void;
  funnyMode?: FunnyEffectsConfig;
  sfxVolume?: number;
  sfxMuted?: boolean;
}

export const CustomSectionRoomView: React.FC<Props> = ({
  section,
  readOnly = false,
  lightweightMode = false,
  onClose,
  onOpenPhotoLightbox,
  onMediaPlaybackStart,
  onEditSection,
  triggerEffect,
  funnyMode,
  sfxVolume = 0.75,
  sfxMuted = false,
}) => {
  const [hydratedUrls, setHydratedUrls] = useState<Record<string, string>>({});
  const [hydratedMimes, setHydratedMimes] = useState<Record<string, string>>({});
  const [previewSealed, setPreviewSealed] = useState(readOnly);
  const hydratedRef = useRef<Record<string, string>>({});
  hydratedRef.current = hydratedUrls;

  useEffect(() => {
    setPreviewSealed(readOnly);
  }, [readOnly]);

  useEffect(() => {
    let cancelled = false;
    const hydrateMedia = async () => {
      const updates: Record<string, string> = {};
      const mimeUpdates: Record<string, string> = {};
      for (const item of section.items) {
        if (
          (item.itemType === 'video' || item.itemType === 'track' || item.itemType === 'funny') &&
          item.sourceType === 'local' &&
          !item.serverUrl &&
          !(item.url && isServerMediaPath(item.url)) &&
          !hydratedRef.current[item.id]
        ) {
          const blob =
            item.itemType === 'video'
              ? await getLocalVideoBlob(item.id)
              : item.itemType === 'track'
                ? await getLocalAudioBlob(item.id)
                : (await getLocalAudioBlob(item.id)) || (await getLocalVideoBlob(item.id));
          if (!cancelled && blob) {
            updates[item.id] = URL.createObjectURL(blob);
            if (blob.type) mimeUpdates[item.id] = blob.type;
          }
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setHydratedUrls((prev) => ({ ...prev, ...updates }));
        setHydratedMimes((prev) => ({ ...prev, ...mimeUpdates }));
      }
    };
    void hydrateMedia();
  }, [section.items]);

  useEffect(() => {
    return () => {
      Object.values(hydratedRef.current).forEach((u) => {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const sectionPhotos = useMemo<PhotoEntry[]>(
    () =>
      section.items
        .filter((it) => it.itemType === 'photo' && it.url)
        .map((it) => ({
          id: it.id,
          imageUrl: it.url!,
          originalImageUrl: it.originalImageUrl,
          editRecipe: it.editRecipe,
          viewerBackground: it.viewerBackground,
          caption: it.title || it.body || section.name,
          dateLabel: it.createdAt,
        })),
    [section],
  );

  return (
    <div
      data-testid={`custom-room-${section.id}`}
      className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-12"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
        >
          <ArrowLeft className="h-4 w-4 text-[var(--t-secondary)]" />
          <span>Back to Keepsake Home</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setPreviewSealed((p) => !p)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                <Eye className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>{previewSealed ? 'Show All Unwrapped' : 'Preview Sealed Experience'}</span>
              </button>

              {onEditSection && (
                <button
                  type="button"
                  onClick={onEditSection}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>Edit Section Content</span>
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close section"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
          >
            <X className="h-4 w-4 text-[var(--t-secondary)]" />
            <span>Close</span>
          </button>
        </div>
      </div>

      <header className="vellum-card rounded-3xl px-6 py-8 text-center sm:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--t-secondary)]">
          Gift Section
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
          {section.name}
        </h1>
        {section.description && (
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-[var(--t-text-muted)]">
            {section.description}
          </p>
        )}
      </header>

      <div className="mt-8 space-y-6">
        {section.items.map((item, idx) => {
          const playableUrl =
            hydratedUrls[item.id] ||
            (item.serverUrl && isServerMediaPath(item.serverUrl) ? item.serverUrl : '') ||
            item.url ||
            '';
          const hydratedMime = hydratedMimes[item.id] || '';
          const isFunnyAudio =
            item.itemType === 'funny' &&
            (hydratedMime.startsWith('audio/') ||
              /\.(mp3|wav|ogg|m4a|aac|weba)(\?|$)/i.test(playableUrl));

          const itemBadge =
            item.itemType === 'message'
              ? 'Sealed Message'
              : item.itemType === 'note'
                ? 'Sealed Note'
                : item.itemType === 'photo'
                  ? 'Sealed Memory'
                  : item.itemType === 'video'
                    ? 'Video Gift'
                    : item.itemType === 'embed'
                      ? 'Social & Web Gift'
                      : item.itemType === 'funny'
                        ? 'Funny Surprise'
                        : 'Music Gift';

          return (
            <SealedItemRevealCard
              key={`${item.id}-${previewSealed ? 'sealed' : 'open'}`}
              title={
                previewSealed && (item.itemType === 'message' || item.itemType === 'note')
                  ? `Gift #${idx + 1} · Tap to Unwrap`
                  : item.title
              }
              subtitle={
                previewSealed ? `${section.name} · Item ${idx + 1} of ${section.items.length}` : undefined
              }
              badge={itemBadge}
              openConfig={item.openConfig}
              funnyMode={funnyMode}
              stickers={item.stickers}
              sfxVolume={sfxVolume}
              sfxMuted={sfxMuted}
              lightweightMode={lightweightMode}
              defaultOpen={!previewSealed}
              onTriggerEffect={triggerEffect}
            >
              {() => {
                if (item.itemType === 'message') {
                  return (
                    <article>
                      <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                        {item.title}
                      </h2>
                      {item.body && (
                        <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[var(--t-text)]">
                          {item.body}
                        </p>
                      )}
                    </article>
                  );
                }

                if (item.itemType === 'note') {
                  return (
                    <article className="rounded-2xl border border-[#D8B878]/70 bg-[#FFF9F2] p-6 text-center shadow-sm sm:p-8">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C58B86]">
                        Personal Note
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-semibold text-[#653B4A]">
                        {item.title}
                      </h2>
                      {item.body && (
                        <p className="mx-auto mt-4 max-w-2xl whitespace-pre-wrap font-serif text-xl italic leading-relaxed text-[#46353B]">
                          {item.body}
                        </p>
                      )}
                    </article>
                  );
                }

                if (item.itemType === 'photo' && item.url) {
                  const photoIdx = sectionPhotos.findIndex((p) => p.id === item.id);
                  return (
                    <article>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                          {item.title}
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            if (photoIdx >= 0) onOpenPhotoLightbox(sectionPhotos, photoIdx);
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                        >
                          <Maximize2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>Zoom Full Screen</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (photoIdx >= 0) onOpenPhotoLightbox(sectionPhotos, photoIdx);
                        }}
                        className="block w-full overflow-hidden rounded-2xl border border-[var(--t-border)] bg-black/5"
                      >
                        <img
                          src={item.url}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="mx-auto max-h-[60vh] w-full object-contain"
                        />
                      </button>
                    </article>
                  );
                }

                if (item.itemType === 'embed') {
                  return (
                    <article className="space-y-3">
                      <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                        {item.title}
                      </h2>
                      {item.body && (
                        <p className="text-sm text-[var(--t-text-muted)]">{item.body}</p>
                      )}
                      <UniversalMediaPlayer
                        url={playableUrl || item.embedUrl || ''}
                        title={item.title}
                        sourceType={item.sourceType}
                        embedUrl={item.embedUrl}
                        onPlaybackStart={onMediaPlaybackStart}
                      />
                    </article>
                  );
                }

                if (item.itemType === 'funny') {
                  return (
                    <article className="space-y-3">
                      <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                        {item.title}
                      </h2>
                      {item.body && (
                        <p className="whitespace-pre-wrap rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-4 text-base leading-relaxed text-[var(--t-text)]">
                          {item.body}
                        </p>
                      )}
                      {(playableUrl || item.embedUrl) &&
                        (isFunnyAudio ? (
                          <SyncedAudioPlayer
                            itemId={`funny-${item.id}`}
                            src={playableUrl}
                            onPlayNotify={onMediaPlaybackStart}
                            className="w-full"
                          />
                        ) : (
                          <UniversalMediaPlayer
                            url={playableUrl || item.embedUrl || ''}
                            title={item.title}
                            sourceType={item.sourceType}
                            embedUrl={item.embedUrl}
                            onPlaybackStart={onMediaPlaybackStart}
                          />
                        ))}
                    </article>
                  );
                }

                if (item.itemType === 'video') {
                  return (
                    <article>
                      <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                        {item.title}
                      </h2>
                      {item.body && (
                        <p className="mt-1 text-sm text-[var(--t-text-muted)]">{item.body}</p>
                      )}
                      {item.sourceType === 'embed' ? (
                        <div className="mt-4">
                          <UniversalMediaPlayer
                            url={playableUrl || item.embedUrl || ''}
                            title={item.title}
                            sourceType={item.sourceType}
                            embedUrl={item.embedUrl}
                            onPlaybackStart={onMediaPlaybackStart}
                          />
                        </div>
                      ) : (
                        <div className="mt-4 aspect-video w-full overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-black shadow-md">
                          {item.sourceType === 'youtube' && item.embedUrl ? (
                            <SyncedYouTubeFrame
                              itemId={`vid-${item.id}`}
                              src={item.embedUrl}
                              title={item.title}
                              onPlayNotify={onMediaPlaybackStart}
                            />
                          ) : playableUrl ? (
                            <SyncedVideoPlayer
                              itemId={`vid-${item.id}`}
                              src={playableUrl}
                              onPlayNotify={onMediaPlaybackStart}
                              className="h-full w-full bg-black object-contain"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-white/75">
                              Loading video...
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                }

                if (item.itemType === 'track') {
                  return (
                    <article>
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] text-[var(--t-accent)]">
                          <Music className="h-5 w-5 text-[var(--t-secondary)]" />
                        </div>
                        <div>
                          <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                            {item.title}
                          </h2>
                          {item.artist && (
                            <p className="text-xs text-[var(--t-text-muted)]">{item.artist}</p>
                          )}
                        </div>
                      </div>
                      {item.sourceType === 'youtube' && item.embedUrl ? (
                        <div className="mt-4 aspect-video w-full overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-black">
                          <SyncedYouTubeFrame
                            itemId={`trk-${item.id}`}
                            src={item.embedUrl}
                            title={item.title}
                            onPlayNotify={onMediaPlaybackStart}
                          />
                        </div>
                      ) : playableUrl ? (
                        <SyncedAudioPlayer
                          itemId={`trk-${item.id}`}
                          src={playableUrl}
                          onPlayNotify={onMediaPlaybackStart}
                          className="mt-4 w-full"
                        />
                      ) : (
                        <p className="mt-3 text-xs text-[var(--t-text-muted)]">Loading song...</p>
                      )}
                    </article>
                  );
                }

                return null;
              }}
            </SealedItemRevealCard>
          );
        })}
      </div>
    </div>
  );
};

