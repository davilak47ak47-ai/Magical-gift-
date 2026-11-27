import { useCallback, useEffect, useRef } from 'react';
import { soundSynth } from './soundSynth';

type PauseHandler = () => void;

class MediaCoordinator {
  private sources = new Map<string, PauseHandler>();

  registerSource(id: string, pauseFn: PauseHandler): () => void {
    this.sources.set(id, pauseFn);
    return () => {
      const current = this.sources.get(id);
      if (current === pauseFn) {
        this.sources.delete(id);
      }
    };
  }

  notifyPlay(activeId: string, options?: { keepSfx?: boolean }): void {
    if (!options?.keepSfx) {
      soundSynth.stopAllSfx();
    }
    this.sources.forEach((pauseFn, id) => {
      if (id !== activeId) {
        try {
          pauseFn();
        } catch {
          // Ignore pause errors on unmounted/detached media elements
        }
      }
    });
  }

  pauseAll(exceptId?: string): void {
    soundSynth.stopAllSfx();
    this.sources.forEach((pauseFn, id) => {
      if (id !== exceptId) {
        try {
          pauseFn();
        } catch {
          // Ignore pause errors
        }
      }
    });
  }
}

export const mediaCoordinator = new MediaCoordinator();

/**
 * Registers an HTMLAudioElement / HTMLVideoElement or custom media player
 * with the global media coordinator so starting playback here pauses all
 * other playing audio/video/background music across Moja App.
 */
export function useMediaPlaybackSync(
  sourceId: string,
  mediaRef?: React.RefObject<HTMLMediaElement | null>,
  customPause?: () => void,
) {
  const customPauseRef = useRef(customPause);
  customPauseRef.current = customPause;

  useEffect(() => {
    const pauseHandler = () => {
      if (customPauseRef.current) {
        customPauseRef.current();
      } else if (mediaRef?.current && !mediaRef.current.paused) {
        try {
          mediaRef.current.pause();
        } catch {
          // Ignore media element pause failure
        }
      }
    };

    const unregister = mediaCoordinator.registerSource(sourceId, pauseHandler);
    return unregister;
  }, [sourceId, mediaRef]);

  useEffect(() => {
    const el = mediaRef?.current;
    if (!el) return;
    const onPlay = () => {
      mediaCoordinator.notifyPlay(sourceId);
    };
    el.addEventListener('play', onPlay);
    return () => {
      el.removeEventListener('play', onPlay);
    };
  }, [sourceId, mediaRef]);

  const notifyPlay = useCallback(() => {
    mediaCoordinator.notifyPlay(sourceId);
  }, [sourceId]);

  return { notifyPlay };
}
