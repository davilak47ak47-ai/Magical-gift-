import React from 'react';
import { Camera, Film } from 'lucide-react';
import type { MagicalEffectType, VideoEntry } from '../types/gift';
import { VideoGalleryView } from './sections/VideoGalleryView';

interface Props {
  videos: VideoEntry[];
  onSaveVideo: (video: VideoEntry) => void;
  onDeleteVideo: (id: string) => void;
  onOpenCameraStudio: () => void;
  onBackHome: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onMediaPlaybackStart: () => void;
}

export const VideoStudioView: React.FC<Props> = ({
  videos,
  onSaveVideo,
  onDeleteVideo,
  onOpenCameraStudio,
  onBackHome,
  triggerEffect,
  onMediaPlaybackStart,
}) => {
  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-800">
              <Film className="h-5 w-5 text-[var(--t-gold)]" />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                Video Studio
              </h1>
              <p className="mt-0.5 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                Record live camera clips, trim, caption, or curate YouTube, TikTok, Instagram Reels, and uploaded videos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCameraStudio}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 hover:opacity-90"
          >
            <Camera className="h-4 w-4" />
            <span>Open Camera &amp; Trim Studio</span>
          </button>
        </div>
      </div>

      <VideoGalleryView
        videos={videos}
        onSaveVideo={onSaveVideo}
        onDeleteVideo={onDeleteVideo}
        onClose={onBackHome}
        triggerEffect={triggerEffect}
        onMediaPlaybackStart={onMediaPlaybackStart}
      />
    </div>
  );
};
