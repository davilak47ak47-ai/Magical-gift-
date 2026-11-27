import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Archive, ArrowLeft, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  GiftStoreState,
  NoteDesignStyle,
  NoteEntryType,
  TextEntry,
  ThemeId,
} from '../types/gift';
import {
  CURATED_STICKERS,
  createDefaultGiftState,
  createId,
  isAcceptedAudioFile,
  isAcceptedVideoFile,
  isValidMediaUrl,
  sanitizeStorageState,
  upsertTrack,
  upsertVideo,
  validateTrackInput,
  validateVideoInput,
} from '../utils/giftLogic';
import {
  clearAllLocalAudio,
  clearAllLocalVideos,
  deleteLocalAudioBlob,
  deleteLocalVideoBlob,
  saveLocalAudioBlob,
  saveLocalVideoBlob,
} from '../utils/mediaDb';
import { THEMES } from '../utils/themes';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { SurpriseStepsBuilder } from './SurpriseStepsBuilder';
import { CustomSectionsBuilder } from './CustomSectionsBuilder';

export type ManagerTab =
  | 'welcome'
  | 'custom'
  | 'steps'
  | 'themes'
  | 'messages'
  | 'funny'
  | 'jokes'
  | 'photos'
  | 'videos'
  | 'music'
  | 'gifts'
  | 'letters'
  | 'notes';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  initialTab?: ManagerTab;
  onOpenStepByStepPreview?: () => void;
  onOpenBackup?: () => void;
}

const TABS: { id: ManagerTab; label: string }[] = [
  { id: 'welcome', label: 'Welcome & Finale' },
  { id: 'custom', label: 'Custom Sections' },
  { id: 'steps', label: 'Order & Background Music' },
  { id: 'themes', label: 'Themes' },
  { id: 'messages', label: 'Messages' },
  { id: 'funny', label: 'Funny Corner' },
  { id: 'jokes', label: 'Jokes' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
  { id: 'music', label: 'Music' },
  { id: 'gifts', label: 'Gift Boxes' },
  { id: 'letters', label: 'Secret Letters' },
  { id: 'notes', label: 'Notes & Poetry' },
];

export const ContentManagerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
  initialTab = 'welcome',
  onOpenStepByStepPreview,
  onOpenBackup,
}) => {
  const [tab, setTab] = useState<ManagerTab>(initialTab);
  const [statusNotice, setStatusNotice] = useState('');

  // Quick-add & edit form states
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [vidTitle, setVidTitle] = useState('');
  const [vidCategory, setVidCategory] = useState('Memories');
  const [vidUrl, setVidUrl] = useState('');
  const [vidLocalFile, setVidLocalFile] = useState<File | null>(null);
  const [vidLocalPreview, setVidLocalPreview] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidError, setVidError] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrl, setSongUrl] = useState('');
  const [songLocalFile, setSongLocalFile] = useState<File | null>(null);
  const [songLocalPreview, setSongLocalPreview] = useState('');
  const [songError, setSongError] = useState('');
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [ltrTitle, setLtrTitle] = useState('');
  const [ltrTo, setLtrTo] = useState('');
  const [ltrFrom, setLtrFrom] = useState('');
  const [ltrBody, setLtrBody] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteDesign, setNoteDesign] = useState<NoteDesignStyle>('blush');
  const [noteEntryType, setNoteEntryType] = useState<NoteEntryType>('note');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const resetTransientForms = useCallback(() => {
    setEditingTextId(null);
    setTextTitle('');
    setTextBody('');
    setPhotoUrl('');
    setPhotoCaption('');
    setVidTitle('');
    setVidUrl('');
    setVidLocalFile(null);
    setVidLocalPreview('');
    setVidDesc('');
    setSongTitle('');
    setSongArtist('');
    setSongUrl('');
    setSongLocalFile(null);
    setSongLocalPreview('');
    setEditingLetterId(null);
    setLtrTitle('');
    setLtrTo('');
    setLtrFrom('');
    setLtrBody('');
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteBody('');
    setVidError('');
    setSongError('');
    setStatusNotice('');
  }, []);

  const hasUnsavedDraft = Boolean(
    textTitle.trim() ||
      textBody.trim() ||
      photoUrl.trim() ||
      photoCaption.trim() ||
      vidTitle.trim() ||
      vidUrl.trim() ||
      vidLocalFile ||
      songTitle.trim() ||
      songUrl.trim() ||
      songLocalFile ||
      ltrTitle.trim() ||
      ltrBody.trim() ||
      noteTitle.trim() ||
      noteBody.trim(),
  );

  const runGuardedAction = useCallback(
    (action: () => void) => {
      if (hasUnsavedDraft) {
        setPendingAction(() => action);
        return;
      }
      action();
    },
    [hasUnsavedDraft],
  );

  const handleAttemptClose = useCallback(() => {
    runGuardedAction(onClose);
  }, [runGuardedAction, onClose]);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setPendingAction(null);
      resetTransientForms();
    }
  }, [isOpen, initialTab, resetTransientForms]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (pendingAction) {
          setPendingAction(null);
        } else {
          handleAttemptClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, pendingAction, handleAttemptClose]);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(''), 3000);
  };

  const handleAddText = (key: 'messages' | 'funnyQuestions' | 'jokes', e: React.FormEvent) => {
    e.preventDefault();
    if (!textTitle.trim() && !textBody.trim()) return;
    if (editingTextId) {
      setStore((prev) => ({
        ...prev,
        [key]: prev[key].map((item) =>
          item.id === editingTextId
            ? {
                ...item,
                title: textTitle.trim() || 'Untitled',
                body: textBody.trim(),
              }
            : item,
        ),
      }));
      setEditingTextId(null);
      setTextTitle('');
      setTextBody('');
      notify('Updated entry.');
      return;
    }
    const entry: TextEntry = {
      id: createId(key),
      title: textTitle.trim() || 'Untitled',
      body: textBody.trim(),
      createdAt: new Date().toLocaleDateString(),
    };
    setStore((prev) => ({
      ...prev,
      [key]: [entry, ...prev[key]],
    }));
    setTextTitle('');
    setTextBody('');
    notify('Saved locally.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'the-magical-gift-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setStore(sanitizeStorageState(parsed));
        notify('Backup imported successfully.');
      } catch {
        notify('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    void clearAllLocalVideos();
    void clearAllLocalAudio();
    setStore(createDefaultGiftState());
    notify('All custom content cleared.');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="content-manager-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleAttemptClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-label="Personal Content Manager"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    tab !== 'welcome'
                      ? runGuardedAction(() => {
                          setTab('welcome');
                          resetTransientForms();
                        })
                      : handleAttemptClose()
                  }
                  aria-label={tab !== 'welcome' ? 'Back to Welcome tab' : 'Back'}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                    Personal Content Manager
                  </h2>
                  <p className="truncate text-xs text-[var(--t-text-muted)]">
                    Saved automatically in this browser&apos;s local storage. Export a JSON backup anytime to move across devices.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenBackup && (
                  <button
                    type="button"
                    onClick={() =>
                      runGuardedAction(() => {
                        onClose();
                        onOpenBackup();
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Backup Center</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                </button>
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import</span>
                  <input type="file" accept="application/json" onChange={handleImportJson} className="sr-only" />
                </label>
                <button
                  type="button"
                  onClick={handleAttemptClose}
                  aria-label="Close Content Manager"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-3">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`cm-tab-${t.id}`}
                  onClick={() => {
                    if (tab === t.id) return;
                    runGuardedAction(() => {
                      setTab(t.id);
                      resetTransientForms();
                    });
                  }}
                  className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                    tab === t.id
                      ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                      : 'text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-text)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {statusNotice && (
                <div className="rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2 text-xs font-medium text-[var(--t-accent)]">
                  {statusNotice}
                </div>
              )}

              {tab === 'custom' && (
                <CustomSectionsBuilder
                  store={store}
                  setStore={setStore}
                  onOpenPhotoLightbox={() => {}}
                />
              )}

              {tab === 'steps' && (
                <SurpriseStepsBuilder
                  store={store}
                  onChangeSteps={(nextSteps) =>
                    setStore((prev) => ({
                      ...prev,
                      stepOrder: nextSteps,
                    }))
                  }
                  onUpdateFinal={(nextFinal) =>
                    setStore((prev) => ({
                      ...prev,
                      finalSurprise: nextFinal,
                    }))
                  }
                  onUpdateSound={(patch) =>
                    setStore((prev) => ({
                      ...prev,
                      sound: {
                        ...prev.sound,
                        ...patch,
                      },
                    }))
                  }
                  onPreviewStepByStep={() => {
                    onClose();
                    onOpenStepByStepPreview?.();
                  }}
                />
              )}

              {tab === 'themes' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {THEMES.map((t) => {
                    const selected = store.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setStore((prev) => ({ ...prev, theme: t.id as ThemeId }));
                          notify(`Switched theme to ${t.name}.`);
                        }}
                        className={`rounded-2xl border p-5 text-left transition ${
                          selected
                            ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] ring-2 ring-[var(--t-gold)]/50'
                            : 'border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-gold)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                            {t.name}
                          </h3>
                          {selected && (
                            <span className="text-xs font-semibold text-[var(--t-accent)]">Active</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--t-text-muted)]">{t.subtitle}</p>
                        <div className="mt-3 flex items-center gap-2">
                          {t.swatches.map((hex) => (
                            <span
                              key={hex}
                              style={{ backgroundColor: hex }}
                              className="h-4 w-4 rounded-full border border-black/15"
                            />
                          ))}
                          <span className="ml-2 text-[11px] text-[var(--t-text-muted)]">{t.fontLabel}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'welcome' && (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5">
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      Welcome Screen &amp; Names
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="cm-recipient-name" className="block text-xs font-medium text-[var(--t-accent)]">
                          Recipient&apos;s Name
                        </label>
                        <input
                          id="cm-recipient-name"
                          type="text"
                          value={store.welcome.recipientName ?? ''}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              welcome: { ...prev.welcome, recipientName: e.target.value },
                            }))
                          }
                          placeholder="Optional"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cm-creator-name" className="block text-xs font-medium text-[var(--t-accent)]">
                          Your Name
                        </label>
                        <input
                          id="cm-creator-name"
                          type="text"
                          value={store.welcome.creatorName ?? ''}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              welcome: { ...prev.welcome, creatorName: e.target.value },
                            }))
                          }
                          placeholder="Optional"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>
                    </div>
                      <div>
                        <label htmlFor="cm-welcome-purpose" className="block text-xs font-medium text-[var(--t-accent)]">
                          Gift Purpose / Occasion
                        </label>
                        <input
                          id="cm-welcome-purpose"
                          type="text"
                          value={store.welcome.purpose ?? ''}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              welcome: { ...prev.welcome, purpose: e.target.value },
                            }))
                          }
                          placeholder="e.g. Happy Birthday, Best Wishes"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cm-welcome-title" className="block text-xs font-medium text-[var(--t-accent)]">
                          Welcome Title
                        </label>
                        <input
                          id="cm-welcome-title"
                          type="text"
                          value={store.welcome.title}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              welcome: { ...prev.welcome, title: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cm-welcome-sub" className="block text-xs font-medium text-[var(--t-accent)]">
                          Welcome Subtitle
                        </label>
                        <textarea
                          id="cm-welcome-sub"
                          rows={3}
                          value={store.welcome.subtitle}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              welcome: { ...prev.welcome, subtitle: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>
                    </div>

                  <div className="space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5">
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      Final Surprise Page
                    </h3>
                    <div>
                      <label htmlFor="cm-finale-title" className="block text-xs font-medium text-[var(--t-accent)]">
                        Final Page Headline
                      </label>
                      <input
                        id="cm-finale-title"
                        type="text"
                        value={store.finalSurprise.headline}
                        onChange={(e) =>
                          setStore((prev) => ({
                            ...prev,
                            finalSurprise: { ...prev.finalSurprise, headline: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="cm-finale-msg" className="block text-xs font-medium text-[var(--t-accent)]">
                        Final Surprise Message
                      </label>
                      <textarea
                        id="cm-finale-msg"
                        rows={3}
                        value={store.finalSurprise.message}
                        onChange={(e) =>
                          setStore((prev) => ({
                            ...prev,
                            finalSurprise: { ...prev.finalSurprise, message: e.target.value },
                          }))
                        }
                        placeholder="Write your final surprise message..."
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2 space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                        Keepsake Stickers &amp; Accents
                      </h3>
                      <span className="text-xs text-[var(--t-text-muted)]">
                        {(store.stickers ?? []).length} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CURATED_STICKERS.map((sticker) => {
                        const selected = (store.stickers ?? []).includes(sticker.symbol);
                        return (
                          <button
                            key={sticker.id}
                            type="button"
                            onClick={() =>
                              setStore((prev) => {
                                const current = prev.stickers ?? [];
                                const exists = current.includes(sticker.symbol);
                                return {
                                  ...prev,
                                  stickers: exists
                                    ? current.filter((s) => s !== sticker.symbol)
                                    : [...current, sticker.symbol].slice(0, 18),
                                };
                              })
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition ${
                              selected
                                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                            }`}
                          >
                            <span>{sticker.symbol}</span>
                            <span>{sticker.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {(tab === 'messages' || tab === 'funny' || tab === 'jokes') && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) =>
                      handleAddText(
                        tab === 'messages' ? 'messages' : tab === 'funny' ? 'funnyQuestions' : 'jokes',
                        e,
                      )
                    }
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      {editingTextId ? 'Edit ' : 'Add '}
                      {tab === 'messages' ? 'Personal Message' : tab === 'funny' ? 'Funny Question' : 'Joke'}
                    </h3>
                    <input
                      type="text"
                      required
                      value={textTitle}
                      onChange={(e) => setTextTitle(e.target.value)}
                      placeholder={
                        tab === 'messages'
                          ? 'Heading'
                          : tab === 'funny'
                            ? 'Question or prompt'
                            : 'Joke setup'
                      }
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                    />
                    <textarea
                      rows={3}
                      value={textBody}
                      onChange={(e) => setTextBody(e.target.value)}
                      placeholder={
                        tab === 'messages'
                          ? 'Write your message...'
                          : tab === 'funny'
                            ? 'Optional playful answer...'
                            : 'Punchline...'
                      }
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{editingTextId ? 'Save Changes' : 'Add Entry'}</span>
                      </button>
                      {editingTextId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTextId(null);
                            setTextTitle('');
                            setTextBody('');
                          }}
                          className="rounded-xl border border-[var(--t-border)] px-3 py-2 text-xs font-medium text-[var(--t-text)]"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-2">
                    {(tab === 'messages'
                      ? store.messages
                      : tab === 'funny'
                        ? store.funnyQuestions
                        : store.jokes
                    ).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-4 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4"
                      >
                        <div>
                          <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">{entry.title}</p>
                          {entry.body && <p className="mt-1 whitespace-pre-wrap text-xs text-[var(--t-text-muted)]">{entry.body}</p>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTextId(entry.id);
                              setTextTitle(entry.title);
                              setTextBody(entry.body);
                            }}
                            aria-label={`Edit ${entry.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const key =
                                tab === 'messages'
                                  ? 'messages'
                                  : tab === 'funny'
                                    ? 'funnyQuestions'
                                    : 'jokes';
                              if (editingTextId === entry.id) {
                                setEditingTextId(null);
                                setTextTitle('');
                                setTextBody('');
                              }
                              setStore((prev) => ({
                                ...prev,
                                [key]: prev[key].filter((x) => x.id !== entry.id),
                              }));
                            }}
                            aria-label={`Delete ${entry.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'photos' && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!isValidMediaUrl(photoUrl)) {
                        notify('Please enter a valid image URL or choose a photo file.');
                        return;
                      }
                      setStore((prev) => ({
                        ...prev,
                        photos: [
                          {
                            id: createId('photo'),
                            imageUrl: photoUrl.trim(),
                            caption: photoCaption.trim(),
                            dateLabel: new Date().toLocaleDateString(),
                          },
                          ...prev.photos,
                        ],
                      }));
                      setPhotoUrl('');
                      setPhotoCaption('');
                      notify('Photo added.');
                    }}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">Add Photo</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="url"
                        value={photoUrl.startsWith('data:') ? '' : photoUrl}
                        onChange={(e) => setPhotoUrl(e.target.value)}
                        placeholder="Image URL (https://...)"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') setPhotoUrl(reader.result);
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs text-[var(--t-text)]"
                      />
                    </div>
                    {photoUrl.startsWith('data:') && (
                      <p className="text-xs font-medium text-[var(--t-accent)]">
                        Photo file loaded and ready to save.
                      </p>
                    )}
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Caption (optional)"
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Save Photo</span>
                    </button>
                  </form>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {store.photos.map((p) => (
                      <div key={p.id} className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
                        <img
                          src={p.imageUrl}
                          alt={p.caption || 'Memory'}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <div className="flex items-center justify-between px-3 py-2 text-xs text-[var(--t-text)]">
                          <span className="truncate">{p.caption || p.dateLabel}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setStore((prev) => ({
                                ...prev,
                                photos: prev.photos.filter((x) => x.id !== p.id),
                              }))
                            }
                            aria-label="Delete photo"
                            className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'videos' && (
                <div className="space-y-5">
                  <form
                    noValidate
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const chosen = vidLocalPreview || vidUrl.trim();
                      const res = validateVideoInput({
                        title: vidTitle,
                        description: vidDesc,
                        category: vidCategory,
                        url: chosen,
                        isLocal: Boolean(vidLocalFile),
                      });
                      if (!res.ok) {
                        setVidError(res.error);
                        return;
                      }
                      if (vidLocalFile && vidLocalPreview) {
                        const saved = await saveLocalVideoBlob(res.entry.id, vidLocalFile);
                        if (!saved) {
                          setVidError('Could not save this video file in browser storage. Please try a smaller file.');
                          return;
                        }
                        if (vidLocalPreview.startsWith('blob:')) {
                          URL.revokeObjectURL(vidLocalPreview);
                        }
                      }
                      setStore((prev) => ({
                        ...prev,
                        videos: upsertVideo(prev.videos, res.entry),
                      }));
                      setVidTitle('');
                      setVidUrl('');
                      setVidLocalFile(null);
                      setVidLocalPreview('');
                      setVidDesc('');
                      setVidError('');
                      notify('Video added to gallery.');
                    }}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">Add Video</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={vidTitle}
                        onChange={(e) => {
                          setVidTitle(e.target.value);
                          if (vidError) setVidError('');
                        }}
                        placeholder="Video title"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <input
                        type="text"
                        value={vidCategory}
                        onChange={(e) => setVidCategory(e.target.value)}
                        placeholder="Category"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={vidUrl}
                        onChange={(e) => {
                          setVidUrl(e.target.value);
                          if (vidLocalPreview.startsWith('blob:')) {
                            URL.revokeObjectURL(vidLocalPreview);
                          }
                          setVidLocalFile(null);
                          setVidLocalPreview('');
                          if (vidError) setVidError('');
                        }}
                        placeholder="YouTube, Shorts, TikTok, Instagram, Facebook, X, Pinterest, or .mp4 URL"
                        className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]">
                        <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                        <span className="truncate">
                          {vidLocalFile ? vidLocalFile.name : 'Or upload local video file'}
                        </span>
                        <input
                          type="file"
                          accept="video/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            if (!isAcceptedVideoFile(f)) {
                              setVidError('Please choose a valid video file.');
                              return;
                            }
                            if (vidLocalPreview.startsWith('blob:')) {
                              URL.revokeObjectURL(vidLocalPreview);
                            }
                            setVidLocalFile(f);
                            setVidLocalPreview(URL.createObjectURL(f));
                            setVidUrl('');
                            if (!vidTitle.trim()) setVidTitle(f.name.replace(/\.[^/.]+$/, ''));
                            setVidError('');
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={vidDesc}
                      onChange={(e) => setVidDesc(e.target.value)}
                      placeholder="Description (optional)"
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                    {vidError && (
                      <p role="alert" className="text-xs font-medium text-[var(--t-accent)]">
                        {vidError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Video</span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {store.videos.map((v) => (
                      <div key={v.id} className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 text-sm">
                        <div>
                          <p className="font-medium text-[var(--t-accent)]">{v.title}</p>
                          <p className="text-xs text-[var(--t-text-muted)]">{v.category} · {v.sourceType}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteLocalVideoBlob(v.id);
                            setStore((prev) => ({
                              ...prev,
                              videos: prev.videos.filter((x) => x.id !== v.id),
                            }));
                          }}
                          aria-label={`Delete ${v.title}`}
                          className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'music' && (
                <div className="space-y-5">
                  <form
                    noValidate
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const chosen = songLocalPreview || songUrl.trim();
                      const res = validateTrackInput({
                        title: songTitle,
                        artist: songArtist,
                        audioUrl: chosen,
                        isLocal: Boolean(songLocalFile),
                      });
                      if (!res.ok) {
                        setSongError(res.error);
                        return;
                      }
                      if (songLocalFile && songLocalPreview) {
                        const saved = await saveLocalAudioBlob(res.entry.id, songLocalFile);
                        if (!saved) {
                          setSongError('Could not save this audio file in browser storage.');
                          return;
                        }
                        if (songLocalPreview.startsWith('blob:')) {
                          URL.revokeObjectURL(songLocalPreview);
                        }
                      }
                      setStore((prev) => ({
                        ...prev,
                        tracks: upsertTrack(prev.tracks, res.entry),
                      }));
                      setSongTitle('');
                      setSongArtist('');
                      setSongUrl('');
                      setSongLocalFile(null);
                      setSongLocalPreview('');
                      setSongError('');
                      notify('Song added to Music Room.');
                    }}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">Add Authorized Song</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={songTitle}
                        onChange={(e) => {
                          setSongTitle(e.target.value);
                          if (songError) setSongError('');
                        }}
                        placeholder="Song title"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <input
                        type="text"
                        value={songArtist}
                        onChange={(e) => setSongArtist(e.target.value)}
                        placeholder="Artist"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={songUrl}
                        onChange={(e) => {
                          setSongUrl(e.target.value);
                          if (songLocalPreview.startsWith('blob:')) {
                            URL.revokeObjectURL(songLocalPreview);
                          }
                          setSongLocalFile(null);
                          setSongLocalPreview('');
                          if (songError) setSongError('');
                        }}
                        placeholder="Audio URL (MP3/WAV/OGG) or YouTube link"
                        className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]">
                        <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                        <span className="truncate">
                          {songLocalFile ? songLocalFile.name : 'Or upload audio file'}
                        </span>
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            if (!isAcceptedAudioFile(f)) {
                              setSongError('Please choose a valid audio file.');
                              return;
                            }
                            if (songLocalPreview.startsWith('blob:')) {
                              URL.revokeObjectURL(songLocalPreview);
                            }
                            setSongLocalFile(f);
                            setSongLocalPreview(URL.createObjectURL(f));
                            setSongUrl('');
                            if (!songTitle.trim()) setSongTitle(f.name.replace(/\.[^/.]+$/, ''));
                            setSongError('');
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    {songError && (
                      <p role="alert" className="text-xs font-medium text-[var(--t-accent)]">
                        {songError}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Song</span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {store.tracks.map((t) => (
                      <div key={t.id} className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 text-sm">
                        <div>
                          <p className="font-medium text-[var(--t-accent)]">{t.title}</p>
                          <p className="text-xs text-[var(--t-text-muted)]">{t.artist}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteLocalAudioBlob(t.id);
                            setStore((prev) => ({
                              ...prev,
                              tracks: prev.tracks.filter((x) => x.id !== t.id),
                            }));
                          }}
                          aria-label={`Delete ${t.title}`}
                          className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'gifts' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {store.gifts.map((box) => (
                    <div key={box.id} className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-2.5">
                      <input
                        type="text"
                        aria-label={`Label for ${box.id}`}
                        value={box.label}
                        onChange={(e) =>
                          setStore((prev) => ({
                            ...prev,
                            gifts: prev.gifts.map((g) =>
                              g.id === box.id ? { ...g, label: e.target.value } : g,
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 font-serif text-lg font-semibold text-[var(--t-accent)]"
                      />
                      <textarea
                        rows={3}
                        aria-label={`Message for ${box.label}`}
                        value={box.message}
                        onChange={(e) =>
                          setStore((prev) => ({
                            ...prev,
                            gifts: prev.gifts.map((g) =>
                              g.id === box.id ? { ...g, message: e.target.value } : g,
                            ),
                          }))
                        }
                        placeholder="Write gift reveal message..."
                        className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {tab === 'letters' && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!ltrTitle.trim() && !ltrBody.trim()) return;
                      if (editingLetterId) {
                        setStore((prev) => ({
                          ...prev,
                          secretLetters: prev.secretLetters.map((item) =>
                            item.id === editingLetterId
                              ? {
                                  ...item,
                                  title: ltrTitle.trim() || 'Sealed Letter',
                                  recipient: ltrTo.trim(),
                                  sender: ltrFrom.trim(),
                                  body: ltrBody.trim(),
                                  sealInitials: ltrFrom.trim().slice(0, 2) || item.sealInitials,
                                }
                              : item,
                          ),
                        }));
                        setEditingLetterId(null);
                      } else {
                        setStore((prev) => ({
                          ...prev,
                          secretLetters: [
                            {
                              id: createId('ltr'),
                              title: ltrTitle.trim() || 'Sealed Letter',
                              recipient: ltrTo.trim(),
                              sender: ltrFrom.trim(),
                              body: ltrBody.trim(),
                              dateLabel: new Date().toLocaleDateString(),
                              sealInitials: ltrFrom.trim().slice(0, 2),
                            },
                            ...prev.secretLetters,
                          ],
                        }));
                      }
                      setLtrTitle('');
                      setLtrTo('');
                      setLtrFrom('');
                      setLtrBody('');
                      notify(editingLetterId ? 'Secret letter updated.' : 'Secret letter sealed.');
                    }}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      {editingLetterId ? 'Edit Secret Letter' : 'Seal New Letter'}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={ltrTitle}
                        onChange={(e) => setLtrTitle(e.target.value)}
                        placeholder="Envelope title"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <input
                        type="text"
                        value={ltrTo}
                        onChange={(e) => setLtrTo(e.target.value)}
                        placeholder="To (optional)"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <input
                        type="text"
                        value={ltrFrom}
                        onChange={(e) => setLtrFrom(e.target.value)}
                        placeholder="From (optional)"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                    <textarea
                      rows={4}
                      required
                      value={ltrBody}
                      onChange={(e) => setLtrBody(e.target.value)}
                      placeholder="Write your secret letter..."
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{editingLetterId ? 'Save Letter Changes' : 'Seal Letter'}</span>
                      </button>
                      {editingLetterId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLetterId(null);
                            setLtrTitle('');
                            setLtrTo('');
                            setLtrFrom('');
                            setLtrBody('');
                          }}
                          className="rounded-xl border border-[var(--t-border)] px-3 py-2 text-xs font-medium text-[var(--t-text)]"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-2">
                    {store.secretLetters.map((l) => (
                      <div key={l.id} className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5">
                        <div>
                          <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">{l.title}</p>
                          <p className="text-xs text-[var(--t-text-muted)]">{l.dateLabel}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLetterId(l.id);
                              setLtrTitle(l.title);
                              setLtrTo(l.recipient);
                              setLtrFrom(l.sender);
                              setLtrBody(l.body);
                            }}
                            aria-label={`Edit ${l.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingLetterId === l.id) setEditingLetterId(null);
                              setStore((prev) => ({
                                ...prev,
                                secretLetters: prev.secretLetters.filter((x) => x.id !== l.id),
                              }));
                            }}
                            aria-label={`Delete ${l.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'notes' && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!noteTitle.trim() && !noteBody.trim()) return;
                      if (editingNoteId) {
                        setStore((prev) => ({
                          ...prev,
                          personalNotes: prev.personalNotes.map((item) =>
                            item.id === editingNoteId
                              ? {
                                  ...item,
                                  title:
                                    noteTitle.trim() ||
                                    (noteEntryType === 'poetry' ? 'Untitled Poem' : 'Personal Note'),
                                  body: noteBody.trim(),
                                  designStyle: noteDesign,
                                  entryType: noteEntryType,
                                  updatedAt: new Date().toLocaleDateString(),
                                }
                              : item,
                          ),
                        }));
                        setEditingNoteId(null);
                      } else {
                        setStore((prev) => ({
                          ...prev,
                          personalNotes: [
                            {
                              id: createId('note'),
                              title: noteTitle.trim() || (noteEntryType === 'poetry' ? 'Untitled Poem' : 'Personal Note'),
                              body: noteBody.trim(),
                              designStyle: noteDesign,
                              entryType: noteEntryType,
                              updatedAt: new Date().toLocaleDateString(),
                            },
                            ...prev.personalNotes,
                          ],
                        }));
                      }
                      setNoteTitle('');
                      setNoteBody('');
                      notify(
                        editingNoteId
                          ? 'Note updated.'
                          : noteEntryType === 'poetry'
                            ? 'Poetry saved.'
                            : 'Personal note saved.',
                      );
                    }}
                    className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                        {editingNoteId ? 'Edit ' : 'Add '}
                        {noteEntryType === 'poetry' ? 'Poetry' : 'Personal Note'}
                      </h3>
                      <div className="flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-1">
                        <button
                          type="button"
                          onClick={() => setNoteEntryType('note')}
                          className={`rounded-lg px-3 py-1 text-xs font-medium ${
                            noteEntryType === 'note'
                              ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                              : 'text-[var(--t-text-muted)]'
                          }`}
                        >
                          Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setNoteEntryType('poetry')}
                          className={`rounded-lg px-3 py-1 text-xs font-medium ${
                            noteEntryType === 'poetry'
                              ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                              : 'text-[var(--t-text-muted)]'
                          }`}
                        >
                          Poetry
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder={noteEntryType === 'poetry' ? 'Poem title' : 'Note title'}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      />
                      <select
                        value={noteDesign}
                        onChange={(e) => setNoteDesign(e.target.value as NoteDesignStyle)}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                      >
                        <option value="parchment">Cream Parchment</option>
                        <option value="blush">Blush Silk</option>
                        <option value="lavender">Soft Lavender</option>
                        <option value="botanical">Rose &amp; Gold</option>
                      </select>
                    </div>
                    <textarea
                      rows={4}
                      required
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      placeholder={noteEntryType === 'poetry' ? 'Write your verses or stanzas...' : 'Write your note...'}
                      className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>
                          {editingNoteId
                            ? 'Save Changes'
                            : noteEntryType === 'poetry'
                              ? 'Save Poem'
                              : 'Save Note'}
                        </span>
                      </button>
                      {editingNoteId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNoteTitle('');
                            setNoteBody('');
                          }}
                          className="rounded-xl border border-[var(--t-border)] px-3 py-2 text-xs font-medium text-[var(--t-text)]"
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-2">
                    {store.personalNotes.map((n) => (
                      <div key={n.id} className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5">
                        <div>
                          <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                            {n.title}{' '}
                            <span className="ml-1 text-xs font-sans font-normal text-[var(--t-secondary)]">
                              ({n.entryType === 'poetry' ? 'Poetry' : 'Note'})
                            </span>
                          </p>
                          <p className="text-xs text-[var(--t-text-muted)]">{n.updatedAt}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setNoteTitle(n.title);
                              setNoteBody(n.body);
                              setNoteDesign(n.designStyle);
                              setNoteEntryType(n.entryType === 'poetry' ? 'poetry' : 'note');
                            }}
                            aria-label={`Edit ${n.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingNoteId === n.id) setEditingNoteId(null);
                              setStore((prev) => ({
                                ...prev,
                                personalNotes: prev.personalNotes.filter((x) => x.id !== n.id),
                              }));
                            }}
                            aria-label={`Delete ${n.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-3.5">
              <button
                type="button"
                onClick={handleResetAll}
                className="text-xs font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)] hover:underline"
              >
                Reset All Content to Empty
              </button>
              <button
                type="button"
                onClick={handleAttemptClose}
                className="min-h-[40px] rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Done
              </button>
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={Boolean(pendingAction)}
            title="Discard Unsaved Entry?"
            message="You have unsaved text or media typed in this tab. Closing or switching tabs now will discard it."
            onConfirm={() => {
              const fn = pendingAction;
              setPendingAction(null);
              resetTransientForms();
              fn?.();
            }}
            onCancel={() => setPendingAction(null)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
