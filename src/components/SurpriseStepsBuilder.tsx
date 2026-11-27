import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Music,
  Play,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  FinalSurpriseSettings,
  GiftStoreState,
  SoundSettings,
  SurpriseStepItem,
} from '../types/gift';
import {
  describeStepItem,
  isAcceptedAudioFile,
  LOCAL_AMBIENT_IDB_KEY,
  LOCAL_AMBIENT_MARKER,
  moveStepItem,
  syncSurpriseSteps,
} from '../utils/giftLogic';
import { saveLocalAudioBlob } from '../utils/mediaDb';

interface Props {
  store: GiftStoreState;
  onChangeSteps: (nextSteps: SurpriseStepItem[]) => void;
  onUpdateFinal: (nextFinal: FinalSurpriseSettings) => void;
  onUpdateSound: (patch: Partial<SoundSettings>) => void;
  onPreviewStepByStep?: () => void;
}

export const SurpriseStepsBuilder: React.FC<Props> = ({
  store,
  onChangeSteps,
  onUpdateFinal,
  onUpdateSound,
  onPreviewStepByStep,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [bgUploadStatus, setBgUploadStatus] = useState('');

  const syncedSteps = useMemo(() => syncSurpriseSteps(store), [store]);

  const handleMove = (fromIdx: number, toIdx: number) => {
    const next = moveStepItem(syncedSteps, fromIdx, toIdx);
    onChangeSteps(next);
  };

  const handleToggleEnabled = (stepId: string) => {
    const next = syncedSteps.map((s) => (s.id === stepId ? { ...s, enabled: !s.enabled } : s));
    onChangeSteps(next);
  };

  const handleUploadBgMp3 = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAcceptedAudioFile(file)) {
      setBgUploadStatus('Please choose an MP3, WAV, OGG, AAC, or M4A audio file.');
      return;
    }
    const ok = await saveLocalAudioBlob(LOCAL_AMBIENT_IDB_KEY, file);
    if (!ok) {
      setBgUploadStatus('Could not store this audio file in browser storage.');
      return;
    }
    onUpdateSound({
      autoPlayEnabled: true,
      customAmbientUrl: LOCAL_AMBIENT_MARKER,
      backgroundTrackId: '',
      backgroundTrackTitle: file.name,
    });
    setBgUploadStatus(`Saved "${file.name}" for background autoplay.`);
  };

  const audioCompatibleTracks = useMemo(
    () => store.tracks.filter((t) => t.sourceType !== 'youtube'),
    [store.tracks],
  );

  const enabledCount = syncedSteps.filter((s) => s.enabled).length;

  return (
    <div className="space-y-6">
      {/* Header & Quick Preview CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
        <div>
          <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
            Step-by-Step Surprise Sequence
          </h3>
          <p className="text-xs text-[var(--t-text-muted)]">
            Arrange the exact order your recipient experiences ({enabledCount} active{' '}
            {enabledCount === 1 ? 'step' : 'steps'} between Welcome &amp; Final Screen).
          </p>
        </div>
        {onPreviewStepByStep && (
          <button
            type="button"
            onClick={onPreviewStepByStep}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Preview Step-by-Step Flow</span>
          </button>
        )}
      </div>

      {/* Automatic Background Music Settings */}
      <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Music className="h-4 w-4 text-[var(--t-secondary)]" />
            <div>
              <p className="text-sm font-semibold text-[var(--t-accent)]">Background Music on Open</p>
              <p className="text-[11px] text-[var(--t-text-muted)]">
                Automatically begins when recipient clicks &ldquo;Open Your Surprise&rdquo; and stops on exit.
              </p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)]">
            <input
              type="checkbox"
              checked={Boolean(store.sound.autoPlayEnabled)}
              onChange={(e) => onUpdateSound({ autoPlayEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--t-accent)]"
            />
            <span>Enable Background Music</span>
          </label>
        </div>

        {store.sound.autoPlayEnabled && (
          <div className="grid gap-3 border-t border-[var(--t-border)] pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bg-track-select" className="block text-xs font-medium text-[var(--t-accent)]">
                Choose Background Audio Source
              </label>
              <select
                id="bg-track-select"
                value={store.sound.backgroundTrackId || (store.sound.customAmbientUrl ? '__custom__' : '__chime__')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__chime__') {
                    onUpdateSound({
                      backgroundTrackId: '',
                      customAmbientUrl: '',
                      backgroundTrackTitle: 'Gentle Music-Box Melody',
                    });
                  } else if (val === '__custom__') {
                    onUpdateSound({
                      backgroundTrackId: '',
                      backgroundTrackTitle: store.sound.backgroundTrackTitle || 'Custom Audio',
                    });
                  } else {
                    const matched = audioCompatibleTracks.find((t) => t.id === val);
                    if (matched) {
                      onUpdateSound({
                        backgroundTrackId: matched.id,
                        customAmbientUrl: '',
                        backgroundTrackTitle: matched.title,
                      });
                    }
                  }
                }}
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
              >
                <option value="__chime__">Built-in Gentle Music-Box Melody</option>
                {audioCompatibleTracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    Song: {t.title} ({t.artist})
                  </option>
                ))}
                {store.sound.customAmbientUrl && (
                  <option value="__custom__">
                    Uploaded / Custom: {store.sound.backgroundTrackTitle || 'Background Track'}
                  </option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="bg-mp3-upload" className="block text-xs font-medium text-[var(--t-accent)]">
                Or Upload Background MP3 File
              </label>
              <label
                htmlFor="bg-mp3-upload"
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span className="truncate">
                  {store.sound.customAmbientUrl === LOCAL_AMBIENT_MARKER
                    ? store.sound.backgroundTrackTitle || 'Local MP3 Ready'
                    : 'Choose MP3 / Audio File'}
                </span>
                <input
                  id="bg-mp3-upload"
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadBgMp3}
                  className="sr-only"
                />
              </label>
            </div>
            {bgUploadStatus && (
              <p className="sm:col-span-2 text-[11px] font-medium text-[var(--t-accent)]">{bgUploadStatus}</p>
            )}
          </div>
        )}
      </div>

      {/* Step Ordering List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[var(--t-accent)]">Start: Welcome Screen &amp; 3D Gift Opening</span>
          <span className="text-[var(--t-text-muted)]">Always First</span>
        </div>

        {syncedSteps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-6 text-center text-xs text-[var(--t-text-muted)]">
            No individual content items added yet. Add messages, photos, videos, songs, jokes, notes, or letters in the tabs above, then arrange them here.
          </div>
        ) : (
          <div className="space-y-2">
            {syncedSteps.map((step, idx) => {
              const info = describeStepItem(store, step);
              if (!info) return null;
              return (
                <div
                  key={step.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                  }}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      handleMove(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                    step.enabled
                      ? 'border-[var(--t-border)] bg-[var(--t-surface)]'
                      : 'border-[var(--t-border)] bg-[var(--t-bg)] opacity-60'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      title="Drag to reorder"
                      className="cursor-grab text-[var(--t-text-muted)] active:cursor-grabbing"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--t-surface-soft)] text-sm">
                      {info.badge}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--t-accent)]">
                        {step.enabled ? `Step: ${info.title}` : `Hidden: ${info.title}`}
                      </p>
                      <p className="truncate text-[11px] text-[var(--t-text-muted)]">
                        {info.kindLabel} · {info.preview}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, idx - 1)}
                      disabled={idx === 0}
                      aria-label={`Move ${info.title} up`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, idx + 1)}
                      disabled={idx === syncedSteps.length - 1}
                      aria-label={`Move ${info.title} down`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(step.id)}
                      aria-label={step.enabled ? `Disable step ${info.title}` : `Enable step ${info.title}`}
                      className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium ${
                        step.enabled
                          ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                          : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text-muted)]'
                      }`}
                    >
                      {step.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      <span>{step.enabled ? 'Enabled' : 'Hidden'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between rounded-xl border border-[var(--t-gold)]/50 bg-[var(--t-surface-soft)] px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--t-accent)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
            End: Final Surprise Screen &amp; Two-Way Response Button
          </span>
          <span className="text-[var(--t-text-muted)]">Always Last</span>
        </div>
      </div>

      {/* Final Screen Settings */}
      <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
        <h4 className="font-serif text-lg font-semibold text-[var(--t-accent)]">
          Final Screen &amp; Closing Settings
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="steps-final-headline" className="block text-xs font-medium text-[var(--t-accent)]">
              Final Screen Headline
            </label>
            <input
              id="steps-final-headline"
              type="text"
              value={store.finalSurprise.headline}
              onChange={(e) =>
                onUpdateFinal({ ...store.finalSurprise, headline: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
            />
          </div>
          <div>
            <label htmlFor="steps-final-closing" className="block text-xs font-medium text-[var(--t-accent)]">
              Closing Thank-You Note
            </label>
            <input
              id="steps-final-closing"
              type="text"
              value={store.finalSurprise.closingMessage ?? ''}
              onChange={(e) =>
                onUpdateFinal({ ...store.finalSurprise, closingMessage: e.target.value })
              }
              placeholder="e.g. Hope this brought a smile to your day!"
              className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
            />
          </div>
        </div>
        <div>
          <label htmlFor="steps-final-msg" className="block text-xs font-medium text-[var(--t-accent)]">
            Grand Finale Reveal Message
          </label>
          <textarea
            id="steps-final-msg"
            rows={2}
            value={store.finalSurprise.message}
            onChange={(e) => onUpdateFinal({ ...store.finalSurprise, message: e.target.value })}
            placeholder="Write your heartfelt finale message..."
            className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--t-text)]">
          <input
            type="checkbox"
            checked={store.finalSurprise.allowReplay !== false}
            onChange={(e) => onUpdateFinal({ ...store.finalSurprise, allowReplay: e.target.checked })}
            className="h-4 w-4 accent-[var(--t-accent)]"
          />
          <span>Show &ldquo;Replay Surprise&rdquo; option on Final Screen</span>
        </label>
      </div>
    </div>
  );
};
