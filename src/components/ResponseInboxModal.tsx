import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Gift,
  Heart,
  Image as ImageIcon,
  Inbox,
  MessageSquareHeart,
  Music,
  Send,
  Sparkles,
  Star,
  Video,
  X,
} from 'lucide-react';
import type { PhotoEntry, SurpriseResponseDTO } from '../types/gift';
import {
  type SurpriseSummaryDTO,
  fetchCreatorResponses,
  fetchMySurprises,
  markSurpriseResponsesReadApi,
  replyToSurpriseResponse,
} from '../utils/surpriseApi';
import { getYouTubeEmbedUrl, parseYouTubeId } from '../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';

const InboxSyncedVideo: React.FC<{ id: string; src: string }> = ({ id, src }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  const sourceId = `inbox-vid-${id}`;
  useMediaPlaybackSync(sourceId, ref);
  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      onPlay={() => mediaCoordinator.notifyPlay(sourceId)}
      className="h-full w-full object-contain"
    />
  );
};

const InboxSyncedAudio: React.FC<{ id: string; src: string }> = ({ id, src }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  const sourceId = `inbox-aud-${id}`;
  useMediaPlaybackSync(sourceId, ref);
  return (
    <audio
      ref={ref}
      src={src}
      controls
      preload="metadata"
      onPlay={() => mediaCoordinator.notifyPlay(sourceId)}
      className="h-9 w-full sm:w-64"
    />
  );
};

const InboxSyncedIframe: React.FC<{ id: string; src: string; title: string }> = ({ id, src, title }) => {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const sourceId = `inbox-yt-${id}`;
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
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="h-full w-full border-0"
    />
  );
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  activeSurpriseId: string | null;
  editTokenInMemory: string | null;
  onInboxUpdated?: () => void;
  onOpenLightbox?: (photos: PhotoEntry[], index: number) => void;
}

export const ResponseInboxModal: React.FC<Props> = ({
  isOpen,
  onClose,
  activeSurpriseId,
  editTokenInMemory,
  onInboxUpdated,
  onOpenLightbox,
}) => {
  const [summaries, setSummaries] = useState<SurpriseSummaryDTO[]>([]);
  const [selectedSurpriseId, setSelectedSurpriseId] = useState<string | null>(activeSurpriseId);
  const [responses, setResponses] = useState<SurpriseResponseDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySendingId, setReplySendingId] = useState<string | null>(null);
  const [replySavedId, setReplySavedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported',
  );

  const hasUnsavedReplies = Object.values(replyDrafts).some((v) => v.trim().length > 0);

  const handleAttemptClose = useCallback(() => {
    if (hasUnsavedReplies) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [hasUnsavedReplies, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          handleAttemptClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showDiscardConfirm, handleAttemptClose]);

  const loadInboxOverview = async () => {
    const list = await fetchMySurprises();
    setSummaries(list);
    if (activeSurpriseId && !list.some((item) => item.id === activeSurpriseId)) {
      setSelectedSurpriseId(activeSurpriseId);
    } else if (!selectedSurpriseId || !list.some((item) => item.id === selectedSurpriseId)) {
      const preferred =
        (activeSurpriseId && list.find((s) => s.id === activeSurpriseId)?.id) ||
        list.find((s) => s.unreadResponseCount > 0)?.id ||
        list[0]?.id ||
        activeSurpriseId ||
        null;
      setSelectedSurpriseId(preferred);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    void loadInboxOverview();
  }, [isOpen, activeSurpriseId]);

  useEffect(() => {
    if (!isOpen || !selectedSurpriseId) {
      setResponses([]);
      return;
    }
    let cancelled = false;
    const loadResponses = async () => {
      setLoading(true);
      const tokenForTarget =
        selectedSurpriseId === activeSurpriseId ? editTokenInMemory : null;
      const list = await fetchCreatorResponses(selectedSurpriseId, tokenForTarget);
      if (cancelled) return;
      setResponses(list);
      setLoading(false);

      if (list.some((r) => !r.readByCreator)) {
        await markSurpriseResponsesReadApi(selectedSurpriseId, tokenForTarget);
        setSummaries((prev) =>
          prev.map((s) =>
            s.id === selectedSurpriseId ? { ...s, unreadResponseCount: 0 } : s,
          ),
        );
        onInboxUpdated?.();
      }
    };
    void loadResponses();
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedSurpriseId]);

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      // Ignore permission errors in restricted contexts
    }
  };

  const handleSendReply = async (responseId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSurpriseId) return;
    const text = (replyDrafts[responseId] || '').trim();
    if (!text) return;

    setReplySendingId(responseId);
    setErrorMsg('');
    try {
      const tokenForTarget =
        selectedSurpriseId === activeSurpriseId ? editTokenInMemory : null;
      const updated = await replyToSurpriseResponse(
        selectedSurpriseId,
        responseId,
        text,
        tokenForTarget,
      );
      setResponses((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setReplyDrafts((prev) => ({ ...prev, [responseId]: '' }));
      setReplySavedId(responseId);
      window.setTimeout(() => setReplySavedId(null), 2400);
      onInboxUpdated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setReplySendingId(null);
    }
  };

  const totalUnread = summaries.reduce((sum, s) => sum + (s.unreadResponseCount || 0), 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="response-inbox-backdrop"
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
            aria-label="Private Response Inbox"
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleAttemptClose}
                  aria-label="Back from Response Inbox"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Inbox className="h-5 w-5 shrink-0 text-[var(--t-secondary)]" />
                    <h2 className="truncate font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                      Private Response Inbox
                    </h2>
                    {totalUnread > 0 && (
                      <span className="rounded-full bg-[var(--t-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--t-accent-contrast)]">
                        {totalUnread} New
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--t-text-muted)]">
                    Only visible to you as the creator. Responses are kept private and separate per surprise link.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {notifPermission !== 'unsupported' && notifPermission !== 'granted' && (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                  >
                    <Bell className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    <span>Enable Alerts</span>
                  </button>
                )}
                {notifPermission === 'granted' && (
                  <span className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--t-secondary)]">
                    <BellRing className="h-3.5 w-3.5" />
                    <span>Alerts On</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleAttemptClose}
                  aria-label="Close Response Inbox"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Surprise Switcher Pills */}
            {summaries.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-3">
                {summaries.map((item) => {
                  const isActive = item.id === selectedSurpriseId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSurpriseId(item.id)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                        isActive
                          ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                          : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-accent)] hover:border-[var(--t-gold)]'
                      }`}
                    >
                      <span className="max-w-[160px] truncate">
                        {item.recipientName ? `For ${item.recipientName}` : item.title}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          isActive
                            ? 'bg-white/20 text-[var(--t-accent-contrast)]'
                            : 'bg-[var(--t-surface-soft)] text-[var(--t-secondary)]'
                        }`}
                      >
                        {item.responseCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Responses Feed */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--t-accent)]/30 bg-[var(--t-surface-soft)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent)]"
                >
                  {errorMsg}
                </p>
              )}

              {!selectedSurpriseId && summaries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-14 text-center space-y-2">
                  <MessageSquareHeart className="mx-auto h-9 w-9 text-[var(--t-secondary)]" />
                  <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    No Published Surprises Yet
                  </h3>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--t-text-muted)]">
                    Click &ldquo;Create Surprise&rdquo; first to save your personalized surprise link. Any responses sent by your recipient will arrive privately right here.
                  </p>
                </div>
              ) : loading ? (
                <div className="py-12 text-center text-sm text-[var(--t-text-muted)]">
                  Loading private responses...
                </div>
              ) : responses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-14 text-center space-y-2">
                  <Sparkles className="mx-auto h-9 w-9 text-[var(--t-gold)]" />
                  <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    Awaiting Your Recipient&apos;s Response
                  </h3>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--t-text-muted)]">
                    When your recipient completes this surprise and clicks &ldquo;Send Your Response&rdquo;, their rating, messages, stickers, digital gift, and media will appear privately here.
                  </p>
                </div>
              ) : (
                responses.map((resp) => (
                  <article
                    key={resp.id}
                    className="vellum-card rounded-2xl border border-[var(--t-gold)]/70 p-6 space-y-5 shadow-sm"
                  >
                    {/* Header Row: Name + Date + Rating */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--t-border)] pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                            {resp.responderName || 'Recipient Response'}
                          </h3>
                          {!resp.readByCreator && (
                            <span className="rounded-full bg-[var(--t-accent)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--t-accent-contrast)]">
                              New
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--t-text-muted)]">
                          Sent {new Date(resp.updatedAt || resp.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5">
                        {resp.rating ? (
                          <>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-4 w-4 ${
                                  star <= resp.rating!
                                    ? 'fill-[var(--t-gold)] text-[var(--t-gold)]'
                                    : 'text-[var(--t-border)]'
                                }`}
                              />
                            ))}
                            <span className="ml-1.5 text-xs font-semibold text-[var(--t-accent)]">
                              {resp.rating}/5
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] text-[var(--t-text-muted)]">No rating left</span>
                        )}
                      </div>
                    </div>

                    {/* Stickers Row */}
                    {resp.stickers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        {resp.stickers.map((sym, idx) => (
                          <motion.span
                            key={`${sym}-${idx}`}
                            animate={{ y: [0, -3, 0] }}
                            transition={{ duration: 2.2, delay: idx * 0.15, repeat: Infinity }}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-xl shadow-xs"
                          >
                            {sym}
                          </motion.span>
                        ))}
                      </div>
                    )}

                    {/* Review Message & Thank You Message */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {resp.reviewMessage && (
                        <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                            Personal Review &amp; Thoughts
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--t-text)]">
                            {resp.reviewMessage}
                          </p>
                        </div>
                      )}

                      {resp.thankYouMessage && (
                        <div className="rounded-2xl border border-[var(--t-gold)]/50 bg-[var(--t-surface)] p-4">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                            <Heart className="h-3.5 w-3.5 text-[var(--t-accent)]" />
                            <span>Thank-You Note</span>
                          </p>
                          <p className="mt-2 whitespace-pre-wrap font-serif text-base italic leading-relaxed text-[var(--t-accent)]">
                            {resp.thankYouMessage}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Digital Gift */}
                    {resp.digitalGift && (
                      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] p-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] text-2xl shadow-xs">
                          {resp.digitalGift.emoji}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                            <Gift className="h-3.5 w-3.5" />
                            <span>Digital Gift Sent</span>
                          </p>
                          <h4 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                            {resp.digitalGift.label}
                          </h4>
                          {resp.digitalGift.message && (
                            <p className="mt-1 text-xs text-[var(--t-text-muted)]">
                              {resp.digitalGift.message}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Poetry & Jokes */}
                    {resp.poetryOrJokes.length > 0 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {resp.poetryOrJokes.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4"
                          >
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                              {item.type === 'poetry' ? 'Poetry' : 'Joke'}
                            </span>
                            <h4 className="mt-0.5 font-serif text-lg font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </h4>
                            <p
                              className={`mt-1.5 whitespace-pre-wrap text-sm leading-relaxed ${
                                item.type === 'poetry'
                                  ? 'font-serif italic text-[var(--t-accent)]'
                                  : 'text-[var(--t-text)]'
                              }`}
                            >
                              {item.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Photos */}
                    {resp.photos.length > 0 && (
                      <div className="space-y-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>Shared Photos ({resp.photos.length})</span>
                        </p>
                        <div className="grid gap-3 sm:grid-cols-3">
                          {resp.photos.map((photo, idx) => (
                            <figure
                              key={photo.id}
                              className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenLightbox?.(resp.photos, idx)}
                                className="block w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
                              >
                                <img
                                  src={photo.imageUrl}
                                  alt={photo.caption || 'Recipient photo'}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-36 w-full object-cover transition hover:scale-[1.03]"
                                />
                              </button>
                              {photo.caption && (
                                <figcaption className="px-2.5 py-1.5 text-[11px] text-[var(--t-text-muted)]">
                                  {photo.caption}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Videos */}
                    {resp.videos.length > 0 && (
                      <div className="space-y-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          <Video className="h-3.5 w-3.5" />
                          <span>Shared Videos ({resp.videos.length})</span>
                        </p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {resp.videos.map((vid) => {
                            const ytId = vid.sourceType === 'youtube' ? parseYouTubeId(vid.url) : null;
                            const embed = ytId ? getYouTubeEmbedUrl(vid.url) : vid.embedUrl;
                            const playable = vid.serverUrl || vid.url;
                            return (
                              <div
                                key={vid.id}
                                className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]"
                              >
                                <div className="aspect-video bg-black">
                                  {embed ? (
                                    <InboxSyncedIframe
                                      id={`${resp.id}-${vid.id}`}
                                      src={embed}
                                      title={vid.title}
                                    />
                                  ) : (
                                    <InboxSyncedVideo
                                      id={`${resp.id}-${vid.id}`}
                                      src={playable}
                                    />
                                  )}
                                </div>
                                <div className="px-3 py-2">
                                  <p className="font-serif text-sm font-semibold text-[var(--t-accent)]">
                                    {vid.title}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Music Tracks */}
                    {resp.tracks.length > 0 && (
                      <div className="space-y-2">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          <Music className="h-3.5 w-3.5" />
                          <span>Shared Songs ({resp.tracks.length})</span>
                        </p>
                        <div className="space-y-2">
                          {resp.tracks.map((trk) => {
                            const ytEmbed =
                              trk.sourceType === 'youtube'
                                ? trk.embedUrl || getYouTubeEmbedUrl(trk.audioUrl)
                                : '';
                            return (
                              <div
                                key={trk.id}
                                className="flex flex-col gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="font-serif text-base font-semibold text-[var(--t-accent)]">
                                      {trk.title}
                                    </p>
                                    <p className="text-[11px] text-[var(--t-text-muted)]">
                                      {trk.artist}
                                    </p>
                                  </div>
                                  {!ytEmbed && (
                                    <InboxSyncedAudio
                                      id={`${resp.id}-${trk.id}`}
                                      src={trk.serverUrl || trk.audioUrl}
                                    />
                                  )}
                                </div>
                                {ytEmbed && (
                                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                                    <InboxSyncedIframe
                                      id={`${resp.id}-trk-${trk.id}`}
                                      src={ytEmbed}
                                      title={trk.title}
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Creator Reply Section */}
                    <div className="border-t border-[var(--t-border)] pt-4 space-y-3">
                      {resp.creatorReply && (
                        <div className="rounded-xl border border-[var(--t-gold)]/50 bg-[var(--t-surface-soft)] px-4 py-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                            Your Reply · {new Date(resp.creatorReply.repliedAt).toLocaleDateString()}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--t-accent)]">
                            {resp.creatorReply.message}
                          </p>
                        </div>
                      )}

                      <form
                        onSubmit={(e) => handleSendReply(resp.id, e)}
                        className="flex flex-col gap-2 sm:flex-row"
                      >
                        <input
                          type="text"
                          value={replyDrafts[resp.id] ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [resp.id]: e.target.value }))
                          }
                          placeholder={
                            resp.creatorReply
                              ? 'Update your reply to recipient...'
                              : 'Write a warm reply back to your recipient...'
                          }
                          className="flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs text-[var(--t-text)]"
                        />
                        <button
                          type="submit"
                          disabled={
                            replySendingId === resp.id || !(replyDrafts[resp.id] || '').trim()
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] disabled:opacity-45 hover:opacity-90"
                        >
                          {replySavedId === resp.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Reply Sent</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>{replySendingId === resp.id ? 'Sending...' : 'Reply'}</span>
                            </>
                          )}
                        </button>
                      </form>
                    </div>
                  </article>
                ))
              )}
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={showDiscardConfirm}
            title="Discard Unsent Reply?"
            message="You have an unsent reply typed in the inbox. Closing now will discard that reply draft."
            onConfirm={() => {
              setShowDiscardConfirm(false);
              setReplyDrafts({});
              onClose();
            }}
            onCancel={() => setShowDiscardConfirm(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
