import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FolderHeart,
  Globe,
  Inbox,
  KeyRound,
  ListOrdered,
  Lock,
  MessageCircle,
  Play,
  PlusCircle,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { slugifyGiftSegment } from '../utils/giftLogic';
import type { GiftPrivacyMode, GiftStoreState } from '../types/gift';
import {
  type SurpriseSummaryDTO,
  buildPrivateEditUrl,
  buildShareUrl,
  createPublishedSurprise,
  deletePublishedSurprise,
  fetchMySurprises,
  fetchOwnedSurprise,
  preparePublishableStore,
  updatePublishedSurprise,
} from '../utils/surpriseApi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  activeSurpriseId: string | null;
  activeSurpriseSlug?: string | null;
  editTokenInMemory: string | null;
  onPublishedSurprise: (params: {
    id: string;
    slug?: string;
    editToken?: string;
    surprise: GiftStoreState;
  }) => void;
  onLoadSurpriseForEdit: (id: string, surprise: GiftStoreState, slug?: string) => void;
  onStartNewBlank: () => void;
  onPreviewRecipient: (id: string) => void;
  onOpenResponseInbox: (id?: string) => void;
  onOpenStepsBuilder?: () => void;
  onBackupSingleSurprise?: (id: string) => void;
  onCelebrate: () => void;
}

export const ShareSurpriseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
  activeSurpriseId,
  activeSurpriseSlug = null,
  editTokenInMemory,
  onPublishedSurprise,
  onLoadSurpriseForEdit,
  onStartNewBlank,
  onPreviewRecipient,
  onOpenResponseInbox,
  onOpenStepsBuilder,
  onBackupSingleSurprise,
  onCelebrate,
}) => {
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedKey, setCopiedKey] = useState<'share' | 'edit' | 'install' | string | null>(null);
  const [showEditLink, setShowEditLink] = useState(false);
  const [mySurprises, setMySurprises] = useState<SurpriseSummaryDTO[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [privacyPasscode, setPrivacyPasscode] = useState('');

  const privacyMode: GiftPrivacyMode = store.privacy?.mode ?? 'public-link';
  const passcodeHint = store.privacy?.passcodeHint ?? '';

  const shareUrl = activeSurpriseId ? buildShareUrl(activeSurpriseId, activeSurpriseSlug) : '';
  const installAppUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/install` : '/install';
  const privateEditUrl =
    activeSurpriseId && editTokenInMemory
      ? buildPrivateEditUrl(activeSurpriseId, editTokenInMemory)
      : '';

  const refreshMySurprises = async () => {
    setLoadingList(true);
    const list = await fetchMySurprises();
    setMySurprises(list);
    setLoadingList(false);
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMessage('');
      setStatusMessage('');
      setCopiedKey(null);
      void refreshMySurprises();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const copyTextToClipboard = async (text: string, key: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2400);
    } catch {
      setErrorMessage('Could not copy automatically. Please select and copy the link manually.');
    }
  };

  const handleNativeShare = async () => {
    if (!shareUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: store.welcome.title || 'The Magical Gift',
          text: store.welcome.recipientName
            ? `A personalized surprise for ${store.welcome.recipientName}`
            : 'Open your personalized magical surprise',
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    await copyTextToClipboard(shareUrl, 'share');
  };

  const handleCreateOrUpdate = async (asNew = false) => {
    if (saving) return;
    const trimmedPasscode = privacyPasscode.trim();
    if (privacyMode === 'passcode' && trimmedPasscode && trimmedPasscode.length < 4) {
      setErrorMessage('Gift passcode must be at least 4 characters long.');
      return;
    }
    if (privacyMode === 'passcode' && (!activeSurpriseId || asNew) && !trimmedPasscode) {
      setErrorMessage('Please enter a passcode (minimum 4 characters) for Passcode Protected gifts.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setStatusMessage('Preparing your surprise...');

    try {
      const { updatedDraft, publishableState } = await preparePublishableStore(store, (msg) =>
        setStatusMessage(msg),
      );
      setStore(updatedDraft);

      const passcodeToSend = privacyMode === 'passcode' && trimmedPasscode ? trimmedPasscode : undefined;

      if (activeSurpriseId && !asNew) {
        const updated = await updatePublishedSurprise(
          activeSurpriseId,
          publishableState,
          editTokenInMemory,
          passcodeToSend,
        );
        onPublishedSurprise({
          id: updated.id,
          slug: updated.slug,
          surprise: updatedDraft,
        });
        setPrivacyPasscode('');
        setStatusMessage('Your personalized gift link has been updated with your latest changes.');
      } else {
        const created = await createPublishedSurprise(publishableState, passcodeToSend);
        onPublishedSurprise({
          id: created.id,
          slug: created.slug,
          editToken: created.editToken,
          surprise: updatedDraft,
        });
        setPrivacyPasscode('');
        setStatusMessage('Personalized surprise link created and ready to share!');
      }
      onCelebrate();
      await refreshMySurprises();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong while saving your surprise.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSavedForEdit = async (id: string) => {
    setErrorMessage('');
    setStatusMessage('Loading surprise for editing...');
    const owned = await fetchOwnedSurprise(id, id === activeSurpriseId ? editTokenInMemory : null);
    if (!owned) {
      setStatusMessage('');
      setErrorMessage('Could not open this surprise for editing from this browser.');
      return;
    }
    onLoadSurpriseForEdit(owned.id, owned.surprise, owned.slug);
    setStatusMessage('Loaded into your editor.');
  };

  const handleDeleteSaved = async (id: string) => {
    const ok = await deletePublishedSurprise(id, id === activeSurpriseId ? editTokenInMemory : null);
    if (ok) {
      setMySurprises((prev) => prev.filter((item) => item.id !== id));
      if (id === activeSurpriseId) {
        onStartNewBlank();
      }
    }
  };

  const handleToggleSharePrivacyMode = async (targetMode: 'private' | 'public-link') => {
    if (saving) return;
    setSaving(true);
    setErrorMessage('');
    setStatusMessage(
      targetMode === 'private'
        ? 'Disabling public share link...'
        : 'Re-enabling public share link...',
    );

    try {
      const { updatedDraft, publishableState } = await preparePublishableStore(store, (msg) =>
        setStatusMessage(msg),
      );
      const nextPrivacy = {
        ...(updatedDraft.privacy ?? { mode: targetMode }),
        mode: targetMode,
      };
      const nextDraft: GiftStoreState = { ...updatedDraft, privacy: nextPrivacy };
      const nextPublishable: GiftStoreState = { ...publishableState, privacy: nextPrivacy };
      setStore(nextDraft);

      if (activeSurpriseId) {
        const updated = await updatePublishedSurprise(
          activeSurpriseId,
          nextPublishable,
          editTokenInMemory,
        );
        onPublishedSurprise({
          id: updated.id,
          slug: updated.slug,
          surprise: nextDraft,
        });
        await refreshMySurprises();
      }
      setStatusMessage(
        targetMode === 'private'
          ? 'Shared link revoked & set to Private. Visitors can no longer open it until you re-enable access.'
          : 'Public share link is active again.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not update shared link privacy status.',
      );
    } finally {
      setSaving(false);
    }
  };

  const preparedGiftsCount = store.gifts.filter((g) => g.message.trim().length > 0).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="share-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-label="Create and Share Surprise"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back from Create Surprise dialog"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                    Create &amp; Share Surprise Link
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
                    Personalize names, save all messages, videos, music &amp; letters, and share a private link that works on any phone or computer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Create Surprise dialog"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Personalization Form */}
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-4">
                <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                  Personalize Names &amp; Dedication
                </h3>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="share-recipient-name"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Recipient&apos;s Name
                    </label>
                    <input
                      id="share-recipient-name"
                      type="text"
                      value={store.welcome.recipientName ?? ''}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: { ...prev.welcome, recipientName: e.target.value },
                        }))
                      }
                      placeholder="Who is this surprise for?"
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="share-creator-name"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Your Name
                    </label>
                    <input
                      id="share-creator-name"
                      type="text"
                      value={store.welcome.creatorName ?? ''}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: { ...prev.welcome, creatorName: e.target.value },
                        }))
                      }
                      placeholder="From..."
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="share-purpose"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Gift Purpose
                    </label>
                    <input
                      id="share-purpose"
                      type="text"
                      value={store.welcome.purpose ?? ''}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: { ...prev.welcome, purpose: e.target.value },
                        }))
                      }
                      placeholder="e.g. Happy Birthday, Best Wishes"
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="share-custom-slug"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Custom Link Name (Optional)
                    </label>
                    <input
                      id="share-custom-slug"
                      type="text"
                      value={store.welcome.preferredSlug ?? ''}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: {
                            ...prev.welcome,
                            preferredSlug: slugifyGiftSegment(e.target.value).slice(0, 56),
                          },
                        }))
                      }
                      placeholder="e.g. naeem-birthday"
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="share-title"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Surprise Title
                    </label>
                    <input
                      id="share-title"
                      type="text"
                      value={store.welcome.title}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: { ...prev.welcome, title: e.target.value },
                        }))
                      }
                      placeholder="The Magical Gift"
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="share-subtitle"
                      className="block text-xs font-medium text-[var(--t-accent)]"
                    >
                      Personal Subtitle
                    </label>
                    <input
                      id="share-subtitle"
                      type="text"
                      value={store.welcome.subtitle}
                      onChange={(e) =>
                        setStore((prev) => ({
                          ...prev,
                          welcome: { ...prev.welcome, subtitle: e.target.value },
                        }))
                      }
                      placeholder="Short dedication line..."
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Privacy & Passcode Protection */}
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-accent)]">
                      <Shield className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                      <span>Surprise Privacy &amp; Access Control</span>
                    </span>
                    <span className="text-[11px] text-[var(--t-text-muted)]">
                      Control who can open your link
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: 'public-link', label: 'Anyone With Link', desc: 'Instant unwrap', Icon: Globe },
                        { id: 'passcode', label: 'Passcode Lock', desc: 'PIN / secret word', Icon: Lock },
                        { id: 'private', label: 'Private Draft', desc: 'Creator only', Icon: Shield },
                      ] as const
                    ).map(({ id, label, desc, Icon }) => {
                      const active = privacyMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setStore((prev) => ({
                              ...prev,
                              privacy: {
                                ...(prev.privacy ?? { mode: 'public-link' }),
                                mode: id,
                              },
                            }))
                          }
                          className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                            active
                              ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                              : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)] hover:border-[var(--t-gold)]'
                          }`}
                        >
                          <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--t-secondary)]" />
                          <div>
                            <p className="text-xs font-semibold text-[var(--t-accent)]">{label}</p>
                            <p className="text-[10px]">{desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {privacyMode === 'passcode' && (
                    <div className="grid gap-3 pt-1 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="share-passcode-input"
                          className="block text-[11px] font-medium text-[var(--t-accent)]"
                        >
                          {activeSurpriseId
                            ? 'Set or Change Passcode (min 4 chars)'
                            : 'Gift Passcode (min 4 characters)'}
                        </label>
                        <input
                          id="share-passcode-input"
                          type="password"
                          minLength={4}
                          value={privacyPasscode}
                          onChange={(e) => setPrivacyPasscode(e.target.value)}
                          placeholder={activeSurpriseId ? 'Leave blank to keep current PIN' : 'e.g. 2026 or rose'}
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="share-passcode-hint"
                          className="block text-[11px] font-medium text-[var(--t-accent)]"
                        >
                          Optional Hint for Recipient
                        </label>
                        <input
                          id="share-passcode-hint"
                          type="text"
                          value={passcodeHint}
                          onChange={(e) =>
                            setStore((prev) => ({
                              ...prev,
                              privacy: {
                                ...(prev.privacy ?? { mode: 'passcode' }),
                                mode: 'passcode',
                                passcodeHint: e.target.value,
                              },
                            }))
                          }
                          placeholder="e.g. Our anniversary month + year"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Compact Content Summary */}
                <div className="flex flex-wrap gap-2 border-t border-[var(--t-border)] pt-3 text-[11px] text-[var(--t-text-muted)]">
                  <span>{(store.customSections ?? []).length} custom sections</span>
                  <span>·</span>
                  <span>{store.messages.length} messages</span>
                  <span>·</span>
                  <span>{store.photos.length} photos</span>
                  <span>·</span>
                  <span>{store.videos.length} videos</span>
                  <span>·</span>
                  <span>{store.tracks.length} songs</span>
                  <span>·</span>
                  <span>{store.personalNotes.length} notes &amp; poetry</span>
                  <span>·</span>
                  <span>{store.secretLetters.length} letters</span>
                  <span>·</span>
                  <span>{preparedGiftsCount} gift boxes</span>
                </div>

                {errorMessage && (
                  <p role="alert" className="rounded-xl border border-[var(--t-secondary)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)]">
                    {errorMessage}
                  </p>
                )}

                {statusMessage && !errorMessage && (
                  <p className="rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)]">
                    {statusMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleCreateOrUpdate(false)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90 disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {saving
                        ? 'Saving Surprise...'
                        : activeSurpriseId
                          ? 'Update Shared Surprise'
                          : 'Create Surprise & Get Link'}
                    </span>
                  </button>

                  {activeSurpriseId && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleCreateOrUpdate(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <PlusCircle className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                      <span>Save as Separate New Link</span>
                    </button>
                  )}

                  {onOpenStepsBuilder && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStepsBuilder();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <ListOrdered className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                      <span>Arrange Step Order &amp; Music</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Generated Shareable Link Panel */}
              {activeSurpriseId && shareUrl && (
                <div
                  data-testid="generated-share-panel"
                  className="vellum-card rounded-2xl border border-[var(--t-gold)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        {privacyMode === 'private'
                          ? 'Shared Link Revoked (Private Mode)'
                          : privacyMode === 'passcode'
                            ? 'Passcode-Protected Share Link Active'
                            : 'Recipient Share Link Ready'}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
                        {privacyMode === 'private'
                          ? 'This gift link is currently disabled for visitors. Only you can edit or preview it until you enable link access again.'
                          : 'Send this link to your recipient—when they open it on Android, iPhone, or desktop, they will experience your surprise cleanly in read-only mode.'}
                      </p>
                    </div>
                    <span
                      data-testid="share-link-status-badge"
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                        privacyMode === 'private'
                          ? 'border-amber-400 bg-amber-50 text-amber-900'
                          : privacyMode === 'passcode'
                            ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      {privacyMode === 'private' ? (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>Revoked / Private</span>
                        </>
                      ) : privacyMode === 'passcode' ? (
                        <>
                          <KeyRound className="h-3 w-3" />
                          <span>Passcode Locked</span>
                        </>
                      ) : (
                        <>
                          <Globe className="h-3 w-3" />
                          <span>Active Link</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Rich Link Preview Card */}
                  <div
                    data-testid="rich-link-preview-card"
                    className="flex flex-col gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 sm:flex-row sm:items-center"
                  >
                    {store.welcome.coverImageUrl ? (
                      <img
                        src={store.welcome.coverImageUrl}
                        alt={store.welcome.title || 'Gift preview'}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-20 w-24 shrink-0 rounded-xl border border-[var(--t-border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl border border-[var(--t-gold)]/60 bg-[var(--t-surface-soft)]">
                        <Sparkles className="h-7 w-7 text-[var(--t-gold)]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        {store.welcome.recipientName?.trim()
                          ? `Specially created for ${store.welcome.recipientName.trim()}`
                          : 'Personalized Magical Gift'}
                        {store.welcome.creatorName?.trim()
                          ? ` · Gift From: ${store.welcome.creatorName.trim()}`
                          : ''}
                      </p>
                      <p className="truncate font-serif text-lg font-semibold text-[var(--t-accent)]">
                        {store.welcome.title || 'The Magical Gift'}
                      </p>
                      {store.welcome.purpose?.trim() && (
                        <p className="truncate text-xs text-[var(--t-text-muted)]">
                          {store.welcome.purpose.trim()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      readOnly
                      aria-label="Shareable surprise URL"
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--t-accent)]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyTextToClipboard(shareUrl, 'share')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                      >
                        {copiedKey === 'share' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `${
                            store.welcome.recipientName?.trim()
                              ? `Hi ${store.welcome.recipientName.trim()}, I made a special gift for you!`
                              : 'I made a special personalized gift for you!'
                          } 🎁\n${store.welcome.title || 'The Magical Gift'}${
                            store.welcome.creatorName?.trim()
                              ? ` (From ${store.welcome.creatorName.trim()})`
                              : ''
                          }\n${shareUrl}`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="whatsapp-share-btn"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                        <span>WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleNativeShare}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Share</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onPreviewRecipient(activeSurpriseId)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Preview Recipient View</span>
                      </button>

                      {privacyMode === 'private' ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleToggleSharePrivacyMode('public-link')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-55"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Re-Enable Shared Link</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="revoke-share-link-btn"
                          disabled={saving}
                          onClick={() => void handleToggleSharePrivacyMode('private')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-55"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          <span>Disable / Revoke Shared Link</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {privateEditUrl && (
                    <div className="border-t border-[var(--t-border)] pt-3">
                      <button
                        type="button"
                        onClick={() => setShowEditLink((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>
                          {showEditLink
                            ? 'Hide Private Edit Link (for editing from another device)'
                            : 'Need to edit this surprise from another device later? Show Private Edit Link'}
                        </span>
                      </button>

                      {showEditLink && (
                        <div className="mt-2.5 space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                          <p className="text-[11px] text-[var(--t-text-muted)]">
                            Keep this link private—only someone with this link or your browser cookie can edit your surprise.
                          </p>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              readOnly
                              aria-label="Private creator edit URL"
                              value={privateEditUrl}
                              className="flex-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-[11px] text-[var(--t-text)]"
                            />
                            <button
                              type="button"
                              onClick={() => copyTextToClipboard(privateEditUrl, 'edit')}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--t-border)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                            >
                              {copiedKey === 'edit' ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy Private Edit Link</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* My Saved Surprises (from this browser cookie) */}
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FolderHeart className="h-4 w-4 text-[var(--t-secondary)]" />
                    <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                      My Created Surprises
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onStartNewBlank();
                      setStatusMessage('Started a fresh, empty surprise workspace.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                  >
                    <PlusCircle className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    <span>Start New Blank Surprise</span>
                  </button>
                </div>

                {loadingList ? (
                  <p className="text-xs text-[var(--t-text-muted)]">Loading your saved surprises...</p>
                ) : mySurprises.length === 0 ? (
                  <p className="text-xs text-[var(--t-text-muted)]">
                    No published surprise links saved from this browser yet. Click &ldquo;Create Surprise &amp; Get Link&rdquo; above when ready.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {mySurprises.map((item) => {
                      const isCurrent = item.id === activeSurpriseId;
                      const url = buildShareUrl(item.id, item.slug);
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                            isCurrent
                              ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)]'
                              : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                              {item.title}
                              {item.recipientName ? ` · For ${item.recipientName}` : ''}
                            </p>
                            <p className="text-[11px] text-[var(--t-text-muted)]">
                              {item.slug ? `/g/${item.slug} · ` : ''}
                              {item.purpose ? `${item.purpose} · ` : ''}
                              {(item.counts.customSections ?? 0) > 0
                                ? `${item.counts.customSections} custom boxes · `
                                : ''}
                              {item.counts.messages} msgs · {item.counts.videos} videos · {item.counts.tracks} songs ·{' '}
                              <span className="font-semibold text-[var(--t-accent)]">
                                {item.responseCount ?? 0} response{(item.responseCount ?? 0) === 1 ? '' : 's'}
                              </span>
                              {(item.unreadResponseCount ?? 0) > 0 && (
                                <span className="ml-1.5 rounded-full bg-[var(--t-accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--t-accent-contrast)]">
                                  {item.unreadResponseCount} new
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenResponseInbox(item.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-gold)]/70 bg-[var(--t-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                            >
                              <Inbox className="h-3 w-3 text-[var(--t-secondary)]" />
                              <span>Responses ({item.responseCount ?? 0})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copyTextToClipboard(url, item.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                            >
                              {copiedKey === item.id ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy Link</span>
                                </>
                              )}
                            </button>
                            {onBackupSingleSurprise && (
                              <button
                                type="button"
                                onClick={() => onBackupSingleSurprise(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                              >
                                <Archive className="h-3 w-3 text-[var(--t-secondary)]" />
                                <span>Backup</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenSavedForEdit(item.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--t-accent)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
                            >
                              <span>{isCurrent ? 'Editing' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onPreviewRecipient(item.id)}
                              title="Preview recipient flow"
                              aria-label={`Preview ${item.title}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                            >
                              <Play className="h-3 w-3 text-[var(--t-gold)]" />
                              <span>Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSaved(item.id)}
                              aria-label={`Delete saved surprise ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Permanent Moja App Download & Install Link */}
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--t-accent)] text-[var(--t-accent-contrast)]">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--t-accent)]">
                      Invite Clients or Friends to Install Moja App
                    </p>
                    <p className="truncate text-[11px] text-[var(--t-text-muted)]">
                      {installAppUrl}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyTextToClipboard(installAppUrl, 'install')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  {copiedKey === 'install' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied /install</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Download Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
