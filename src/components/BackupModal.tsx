import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileArchive,
  FolderUp,
  HardDriveDownload,
  Palette,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { BackupBundle, GiftStoreState, SingleItemBackupPayload } from '../types/gift';
import {
  buildFullBackupBundle,
  buildSingleItemBackupBundle,
  buildSingleSurpriseBackupBundle,
  LOCAL_AMBIENT_IDB_KEY,
  mergeBackupIntoState,
} from '../utils/giftLogic';
import {
  getLocalAudioBlob,
  getLocalVideoBlob,
  saveLocalAudioBlob,
  saveLocalVideoBlob,
} from '../utils/mediaDb';
import {
  blobToDataUrl,
  createPublishedSurprise,
  dataUrlToBlob,
  fetchOwnedSurprise,
  fetchPublicSurprise,
  type SurpriseSummaryDTO,
} from '../utils/surpriseApi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  onRestoreState: (nextState: GiftStoreState) => void;
  mySurprises?: SurpriseSummaryDTO[];
  activeSurpriseId?: string | null;
  editTokensById?: Record<string, string>;
  onSurprisesRestored?: () => void;
  readOnly?: boolean;
}

type ItemFilter =
  | 'all'
  | 'custom-section'
  | 'message'
  | 'photo'
  | 'video'
  | 'track'
  | 'funny'
  | 'joke'
  | 'gift'
  | 'letter'
  | 'note'
  | 'theme';

function triggerJsonDownload(filename: string, data: BackupBundle) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugifyName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'keepsake'
  );
}

export const BackupModal: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  onRestoreState,
  mySurprises = [],
  activeSurpriseId = null,
  editTokensById = {},
  onSurprisesRestored,
  readOnly = false,
}) => {
  const [includeLocalMedia, setIncludeLocalMedia] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onClose]);

  const collectMediaDataUrls = async (targetState: GiftStoreState): Promise<Record<string, string>> => {
    const out: Record<string, string> = {};
    if (!includeLocalMedia) return out;

    for (const vid of targetState.videos) {
      if (vid.sourceType === 'local') {
        const blob = await getLocalVideoBlob(vid.id);
        if (blob && blob.size <= 12 * 1024 * 1024) {
          out[`video:${vid.id}`] = await blobToDataUrl(blob);
        }
      }
    }

    for (const trk of targetState.tracks) {
      if (trk.sourceType === 'local') {
        const blob = await getLocalAudioBlob(trk.id);
        if (blob && blob.size <= 12 * 1024 * 1024) {
          out[`audio:${trk.id}`] = await blobToDataUrl(blob);
        }
      }
    }

    for (const sec of targetState.customSections ?? []) {
      for (const it of sec.items) {
        if (it.itemType === 'video' && it.sourceType === 'local') {
          const blob = await getLocalVideoBlob(it.id);
          if (blob && blob.size <= 12 * 1024 * 1024) {
            out[`video:${it.id}`] = await blobToDataUrl(blob);
          }
        } else if (it.itemType === 'track' && it.sourceType === 'local') {
          const blob = await getLocalAudioBlob(it.id);
          if (blob && blob.size <= 12 * 1024 * 1024) {
            out[`audio:${it.id}`] = await blobToDataUrl(blob);
          }
        }
      }
    }

    const bgBlob = await getLocalAudioBlob(LOCAL_AMBIENT_IDB_KEY);
    if (bgBlob && bgBlob.size <= 12 * 1024 * 1024) {
      out[`audio:${LOCAL_AMBIENT_IDB_KEY}`] = await blobToDataUrl(bgBlob);
    }

    return out;
  };

  const handleFullBackup = async () => {
    setBusy(true);
    setFeedback(null);
    setProgressPct(15);
    setStatusMessage('Gathering current keepsake and theme settings...');

    try {
      const surprisesList: Array<{ id?: string; title: string; surprise: GiftStoreState }> = [];

      if (readOnly && activeSurpriseId) {
        surprisesList.push({
          id: activeSurpriseId,
          title: store.welcome.title || 'Shared Surprise',
          surprise: store,
        });
      } else if (mySurprises.length > 0) {
        for (let i = 0; i < mySurprises.length; i += 1) {
          const item = mySurprises[i];
          setStatusMessage(`Archiving surprise ${i + 1} of ${mySurprises.length}: "${item.title}"...`);
          setProgressPct(15 + Math.round(((i + 1) / Math.max(1, mySurprises.length)) * 45));

          const token = editTokensById[item.id];
          const owned = await fetchOwnedSurprise(item.id, token);
          if (owned) {
            surprisesList.push({ id: owned.id, title: item.title, surprise: owned.surprise });
          } else {
            const pub = await fetchPublicSurprise(item.id);
            if (pub.status === 'found') {
              surprisesList.push({ id: pub.data.id, title: item.title, surprise: pub.data.surprise });
            }
          }
        }
      }

      setProgressPct(75);
      setStatusMessage(includeLocalMedia ? 'Packaging local media & assets...' : 'Packaging JSON backup...');
      const mediaDataUrls = await collectMediaDataUrls(store);

      const bundle = buildFullBackupBundle(store, surprisesList, mediaDataUrls);
      const stamp = new Date().toISOString().slice(0, 10);
      triggerJsonDownload(`magical-gift-full-backup-${stamp}.json`, bundle);

      setProgressPct(100);
      setStatusMessage('Backup file downloaded.');
      setFeedback({
        kind: 'success',
        text: `Full backup completed! Saved your workspace, theme (${store.theme}), and ${surprisesList.length} surprise${surprisesList.length === 1 ? '' : 's'} without modifying original data.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Backup failed. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBackupSingleSurprise = async (summary: SurpriseSummaryDTO) => {
    setBusy(true);
    setFeedback(null);
    setProgressPct(25);
    setStatusMessage(`Fetching "${summary.title}" for backup...`);

    try {
      const token = editTokensById[summary.id];
      const owned = await fetchOwnedSurprise(summary.id, token);
      let targetState: GiftStoreState | null = owned?.surprise ?? null;
      if (!targetState) {
        const pub = await fetchPublicSurprise(summary.id);
        if (pub.status === 'found') targetState = pub.data.surprise;
      }

      if (!targetState) {
        throw new Error(`Could not load "${summary.title}" from the server.`);
      }

      setProgressPct(75);
      const mediaDataUrls = await collectMediaDataUrls(targetState);
      const bundle = buildSingleSurpriseBackupBundle(summary.title, targetState, summary.id, mediaDataUrls);
      triggerJsonDownload(`surprise-backup-${slugifyName(summary.title)}.json`, bundle);

      setProgressPct(100);
      setStatusMessage('Surprise backup downloaded.');
      setFeedback({
        kind: 'success',
        text: `Backed up "${summary.title}" safely. Original surprise remains untouched.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to back up this surprise.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBackupCurrentViewSurprise = async () => {
    setBusy(true);
    setFeedback(null);
    setProgressPct(45);
    setStatusMessage(`Packaging "${store.welcome.title}"...`);
    try {
      const mediaDataUrls = await collectMediaDataUrls(store);
      const bundle = buildSingleSurpriseBackupBundle(
        store.welcome.title || 'The Magical Gift',
        store,
        activeSurpriseId,
        mediaDataUrls,
      );
      triggerJsonDownload(`surprise-backup-${slugifyName(store.welcome.title || 'keepsake')}.json`, bundle);
      setProgressPct(100);
      setFeedback({
        kind: 'success',
        text: `Backed up "${store.welcome.title}" cleanly.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to create surprise backup.',
      });
    } finally {
      setBusy(false);
    }
  };

  const individualItems = useMemo(() => {
    const list: Array<{ key: string; kind: SingleItemBackupPayload['itemType']; label: string; subtitle: string; data: unknown }> = [
      {
        key: 'theme:current',
        kind: 'theme',
        label: `Active Theme (${store.theme})`,
        subtitle: 'Theme palette, fonts, and backdrop',
        data: store.theme,
      },
    ];

    for (const sec of store.customSections ?? []) {
      list.push({
        key: `csec:${sec.id}`,
        kind: 'custom-section',
        label: sec.name,
        subtitle: `Custom Section · ${sec.items.length} item${sec.items.length === 1 ? '' : 's'}`,
        data: sec,
      });
    }

    for (const m of store.messages) {
      list.push({
        key: `msg:${m.id}`,
        kind: 'message',
        label: m.title,
        subtitle: `Message · ${m.body.slice(0, 48)}`,
        data: m,
      });
    }
    for (const p of store.photos) {
      list.push({
        key: `pic:${p.id}`,
        kind: 'photo',
        label: p.caption || 'Memory Photo',
        subtitle: `Photo · ${p.dateLabel || 'Uploaded image'}`,
        data: p,
      });
    }
    for (const v of store.videos) {
      list.push({
        key: `vid:${v.id}`,
        kind: 'video',
        label: v.title,
        subtitle: `Video · ${v.category}`,
        data: v,
      });
    }
    for (const t of store.tracks) {
      list.push({
        key: `trk:${t.id}`,
        kind: 'track',
        label: t.title,
        subtitle: `Music · ${t.artist}`,
        data: t,
      });
    }
    for (const f of store.funnyQuestions) {
      list.push({
        key: `fun:${f.id}`,
        kind: 'funny',
        label: f.title,
        subtitle: 'Funny Corner note',
        data: f,
      });
    }
    for (const j of store.jokes) {
      list.push({
        key: `jok:${j.id}`,
        kind: 'joke',
        label: j.title,
        subtitle: 'Joke entry',
        data: j,
      });
    }
    for (const g of store.gifts) {
      if (g.message.trim() || g.imageUrl?.trim()) {
        list.push({
          key: `gft:${g.id}`,
          kind: 'gift',
          label: g.label,
          subtitle: `Gift Box · ${g.message.slice(0, 42)}`,
          data: g,
        });
      }
    }
    for (const l of store.secretLetters) {
      list.push({
        key: `ltr:${l.id}`,
        kind: 'letter',
        label: l.title,
        subtitle: `Secret Letter${l.recipient ? ` to ${l.recipient}` : ''}`,
        data: l,
      });
    }
    for (const n of store.personalNotes) {
      list.push({
        key: `nte:${n.id}`,
        kind: 'note',
        label: n.title,
        subtitle: `${n.entryType === 'poetry' ? 'Poetry' : 'Personal Note'} · ${n.designStyle}`,
        data: n,
      });
    }

    if (itemFilter === 'all') return list;
    return list.filter((entry) => entry.kind === itemFilter);
  }, [store, itemFilter]);

  const handleBackupIndividualItem = async (item: (typeof individualItems)[number]) => {
    setBusy(true);
    setFeedback(null);
    setProgressPct(45);
    setStatusMessage(`Backing up ${item.label}...`);

    try {
      const mediaDataUrls: Record<string, string> = {};
      if (includeLocalMedia && item.kind === 'video') {
        const vid = item.data as { id?: string; sourceType?: string };
        if (vid.id && vid.sourceType === 'local') {
          const blob = await getLocalVideoBlob(vid.id);
          if (blob && blob.size <= 12 * 1024 * 1024) {
            mediaDataUrls[`video:${vid.id}`] = await blobToDataUrl(blob);
          }
        }
      } else if (includeLocalMedia && item.kind === 'track') {
        const trk = item.data as { id?: string; sourceType?: string };
        if (trk.id && trk.sourceType === 'local') {
          const blob = await getLocalAudioBlob(trk.id);
          if (blob && blob.size <= 12 * 1024 * 1024) {
            mediaDataUrls[`audio:${trk.id}`] = await blobToDataUrl(blob);
          }
        }
      } else if (includeLocalMedia && item.kind === 'custom-section') {
        const sec = item.data as { items?: Array<{ id: string; itemType: string; sourceType?: string }> };
        for (const it of sec.items ?? []) {
          if (it.itemType === 'video' && it.sourceType === 'local') {
            const blob = await getLocalVideoBlob(it.id);
            if (blob && blob.size <= 12 * 1024 * 1024) {
              mediaDataUrls[`video:${it.id}`] = await blobToDataUrl(blob);
            }
          } else if (it.itemType === 'track' && it.sourceType === 'local') {
            const blob = await getLocalAudioBlob(it.id);
            if (blob && blob.size <= 12 * 1024 * 1024) {
              mediaDataUrls[`audio:${it.id}`] = await blobToDataUrl(blob);
            }
          }
        }
      }

      const bundle = buildSingleItemBackupBundle(
        {
          itemType: item.kind,
          label: item.label,
          data: item.data,
        },
        mediaDataUrls,
      );

      triggerJsonDownload(`item-backup-${item.kind}-${slugifyName(item.label)}.json`, bundle);
      setProgressPct(100);
      setFeedback({
        kind: 'success',
        text: `Backed up "${item.label}" without changing your original content.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to back up item.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setFeedback(null);
    setProgressPct(20);
    setStatusMessage('Reading backup file...');

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as unknown;

      setProgressPct(45);
      setStatusMessage('Merging backed-up items non-destructively...');
      const result = mergeBackupIntoState(store, parsed);

      if (!result.ok) {
        throw new Error(result.error);
      }

      // Restore any bundled local audio/video blobs back into IndexedDB
      for (const media of result.mediaEntries) {
        const blob = await dataUrlToBlob(media.dataUrl);
        if (!blob) continue;
        if (media.key.startsWith('video:')) {
          await saveLocalVideoBlob(media.key.slice('video:'.length), blob);
        } else if (media.key.startsWith('audio:')) {
          await saveLocalAudioBlob(media.key.slice('audio:'.length), blob);
        }
      }

      setProgressPct(75);
      if (!readOnly) {
        onRestoreState(result.nextState);
      }

      // If full backup contained saved surprises that don't exist in current session, optionally restore them to server
      let restoredServerCount = 0;
      if (!readOnly && result.surprises.length > 0) {
        const existingIds = new Set(mySurprises.map((s) => s.id));
        for (const sItem of result.surprises) {
          if (sItem.id && existingIds.has(sItem.id)) continue;
          try {
            await createPublishedSurprise(sItem.surprise);
            restoredServerCount += 1;
          } catch {
            // Keep workspace restore intact even if offline/server save skips
          }
        }
        if (restoredServerCount > 0) {
          onSurprisesRestored?.();
        }
      }

      setProgressPct(100);
      setStatusMessage('Restore completed.');
      const extraNote =
        restoredServerCount > 0
          ? ` Also re-saved ${restoredServerCount} created surprise${restoredServerCount === 1 ? '' : 's'} to your dashboard.`
          : '';
      setFeedback({
        kind: 'success',
        text: `${result.summary}${extraNote}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Restore failed. Ensure this is a valid Moja App backup JSON file.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="backup-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) onClose();
          }}
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            role="dialog"
            aria-modal="true"
            aria-label="Backup and Restore Center"
            data-testid="backup-modal"
            className="vellum-card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--t-border)] px-6 py-5 sm:px-8">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  aria-label="Back from backup center"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)]">
                  <HardDriveDownload className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    Backup &amp; Restore Center
                  </h2>
                  <p className="text-xs text-[var(--t-text-muted)]">
                    Back up everything, a single surprise, or individual items. Restoring merges safely without deleting originals.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                aria-label="Close backup center"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:opacity-80 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 sm:px-8">
              {/* Progress Bar */}
              {(busy || progressPct > 0) && (
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--t-accent)]">
                    <span>{statusMessage || 'Working...'}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--t-border)]">
                    <div
                      style={{ width: `${progressPct}%` }}
                      className="h-full rounded-full bg-[var(--t-accent)] transition-all duration-300"
                    />
                  </div>
                </div>
              )}

              {/* Success / Failure Message */}
              {feedback && (
                <div
                  role="alert"
                  className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${
                    feedback.kind === 'success'
                      ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                      : 'border-[var(--t-secondary)] bg-[var(--t-surface)] text-[var(--t-accent)]'
                  }`}
                >
                  {feedback.kind === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--t-gold)]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Section 1: Full Backup & Restore */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <FileArchive className="h-4 w-4 text-[var(--t-secondary)]" />
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      {readOnly ? 'Back Up This Surprise' : 'Full Keepsake Backup'}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--t-text-muted)]">
                    {readOnly
                      ? 'Save a personal backup file containing this surprise, its theme, messages, photos, songs, videos, and letters.'
                      : 'Save all created surprises, active theme, photos, videos, songs, messages, notes, letters, and gift settings.'}
                  </p>
                  <label className="flex items-center gap-2 text-xs text-[var(--t-text)]">
                    <input
                      type="checkbox"
                      checked={includeLocalMedia}
                      onChange={(e) => setIncludeLocalMedia(e.target.checked)}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                    <span>Include uploaded local media files inside backup</span>
                  </label>
                  <button
                    type="button"
                    onClick={readOnly ? handleBackupCurrentViewSurprise : handleFullBackup}
                    disabled={busy}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs transition hover:opacity-90 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>{readOnly ? 'Download Surprise Backup' : 'Back Up Everything Now'}</span>
                  </button>
                </div>

                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <FolderUp className="h-4 w-4 text-[var(--t-secondary)]" />
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      Restore From Backup
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--t-text-muted)]">
                    {readOnly
                      ? 'Switch to your Creator workspace to restore a saved backup without removing existing content.'
                      : 'Select any full, single-surprise, or single-item backup file. Your existing items remain safely intact.'}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRestoreFile}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy || readOnly}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent)] transition hover:bg-[var(--t-surface-soft)] disabled:opacity-45"
                  >
                    <RotateCcw className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span>{readOnly ? 'Available in Creator Mode' : 'Choose Backup File to Restore'}</span>
                  </button>
                </div>
              </div>

              {/* Section 2: Individual Surprise Backup */}
              {!readOnly && mySurprises.length > 0 && (
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      Individual Surprise Backups ({mySurprises.length})
                    </h3>
                    <span className="text-[11px] text-[var(--t-text-muted)]">
                      One-click backup per created surprise
                    </span>
                  </div>
                  <div className="space-y-2">
                    {mySurprises.map((srp) => (
                      <div
                        key={srp.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--t-accent)]">{srp.title}</p>
                          <p className="text-[11px] text-[var(--t-text-muted)]">
                            {srp.recipientName ? `For ${srp.recipientName} · ` : ''}
                            {srp.counts.messages} msgs · {srp.counts.photos} photos · {srp.counts.videos} vids ·{' '}
                            {srp.counts.tracks} songs
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBackupSingleSurprise(srp)}
                          disabled={busy}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>Backup Surprise</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 3: Individual Item Backup */}
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      Individual Item Backups
                    </h3>
                    <p className="text-[11px] text-[var(--t-text-muted)]">
                      Export any individual photo, video, song, message, note, letter, gift, or theme setting.
                    </p>
                  </div>
                  <select
                    aria-label="Filter items to back up"
                    value={itemFilter}
                    onChange={(e) => setItemFilter(e.target.value as ItemFilter)}
                    className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)]"
                  >
                    <option value="all">All Items ({individualItems.length})</option>
                    <option value="custom-section">Custom Sections</option>
                    <option value="theme">Theme Setting</option>
                    <option value="message">Messages</option>
                    <option value="photo">Photos</option>
                    <option value="video">Videos</option>
                    <option value="track">Music</option>
                    <option value="note">Notes &amp; Poetry</option>
                    <option value="funny">Funny Notes</option>
                    <option value="joke">Jokes</option>
                    <option value="letter">Secret Letters</option>
                    <option value="gift">Gift Boxes</option>
                  </select>
                </div>

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {individualItems.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.kind === 'theme' ? (
                          <Palette className="h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
                        ) : (
                          <Sparkles className="h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--t-accent)]">{item.label}</p>
                          <p className="truncate text-[11px] text-[var(--t-text-muted)]">{item.subtitle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBackupIndividualItem(item)}
                        disabled={busy}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-50"
                      >
                        <Download className="h-3 w-3 text-[var(--t-secondary)]" />
                        <span>Backup Item</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-[var(--t-border)] px-6 py-3.5 sm:px-8">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="min-h-[40px] rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90 disabled:opacity-50"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
