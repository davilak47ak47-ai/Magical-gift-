import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Eye,
  Film,
  Gift,
  Heart,
  Image as ImageIcon,
  Music,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  PhotoEntry,
  ResponsePoetryOrJokeEntry,
  SurpriseResponseDTO,
  SurpriseResponseDraft,
  TrackEntry,
  VideoEntry,
} from '../types/gift';
import {
  CURATED_STICKERS,
  DIGITAL_GIFT_OPTIONS,
  createEmptyResponseDraft,
  createId,
  getYouTubeEmbedUrl,
  isAcceptedAudioFile,
  isAcceptedVideoFile,
  isValidMediaUrl,
  parseYouTubeId,
  validateTrackInput,
  validateVideoInput,
} from '../utils/giftLogic';
import {
  type ResponsePendingFiles,
  preparePublishableResponse,
  submitSurpriseResponse,
  updateSurpriseResponse,
} from '../utils/surpriseApi';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  surpriseId: string | null;
  creatorName?: string;
  recipientName?: string;
  existingResponse: SurpriseResponseDTO | null;
  responseEditToken: string | null;
  onResponseSaved: (saved: SurpriseResponseDTO, editToken?: string) => void;
  onCelebrate?: () => void;
}

type EditorStep = 'edit' | 'preview' | 'sent';

export const ResponseEditorModal: React.FC<Props> = ({
  isOpen,
  onClose,
  surpriseId,
  creatorName,
  recipientName,
  existingResponse,
  responseEditToken,
  onResponseSaved,
  onCelebrate,
}) => {
  const [step, setStep] = useState<EditorStep>('edit');
  const [draft, setDraft] = useState<SurpriseResponseDraft>(createEmptyResponseDraft);

  // Pending binary files stored by entry ID until uploaded on send
  const pendingFilesRef = useRef<ResponsePendingFiles>({
    photos: {},
    videos: {},
    tracks: {},
  });
  const blobUrlsRef = useRef<string[]>([]);

  // Composer mini-form states
  const [pjType, setPjType] = useState<'poetry' | 'joke'>('poetry');
  const [pjTitle, setPjTitle] = useState('');
  const [pjBody, setPjBody] = useState('');

  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');

  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoFilePreview, setVideoFilePreview] = useState('');
  const [videoError, setVideoError] = useState('');

  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [songUrlInput, setSongUrlInput] = useState('');
  const [songFile, setSongFile] = useState<File | null>(null);
  const [songFilePreview, setSongFilePreview] = useState('');
  const [songError, setSongError] = useState('');

  const [giftNote, setGiftNote] = useState('');
  const [sending, setSending] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const baselineSnapshotRef = useRef('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setProgressText('');
    setVideoError('');
    setSongError('');
    setShowDiscardConfirm(false);
    if (existingResponse) {
      const nextDraft: SurpriseResponseDraft = {
        responderName: existingResponse.responderName || recipientName || '',
        rating: existingResponse.rating ?? null,
        reviewMessage: existingResponse.reviewMessage || '',
        thankYouMessage: existingResponse.thankYouMessage || '',
        stickers: existingResponse.stickers || [],
        poetryOrJokes: existingResponse.poetryOrJokes || [],
        photos: existingResponse.photos || [],
        videos: existingResponse.videos || [],
        tracks: existingResponse.tracks || [],
        digitalGift: existingResponse.digitalGift || null,
      };
      const nextNote = existingResponse.digitalGift?.message || '';
      setDraft(nextDraft);
      setGiftNote(nextNote);
      baselineSnapshotRef.current = JSON.stringify({ draft: nextDraft, giftNote: nextNote });
      setStep('sent');
    } else {
      const fresh = createEmptyResponseDraft();
      fresh.responderName = recipientName || '';
      setDraft(fresh);
      setGiftNote('');
      baselineSnapshotRef.current = JSON.stringify({ draft: fresh, giftNote: '' });
      setStep('edit');
    }
  }, [isOpen, existingResponse, recipientName]);

  const hasUnsavedChanges =
    step !== 'sent' &&
    (Boolean(
      pjTitle.trim() ||
        pjBody.trim() ||
        photoUrlInput.trim() ||
        photoCaption.trim() ||
        videoTitle.trim() ||
        videoUrlInput.trim() ||
        videoFile ||
        songTitle.trim() ||
        songArtist.trim() ||
        songUrlInput.trim() ||
        songFile,
    ) ||
      JSON.stringify({ draft, giftNote }) !== baselineSnapshotRef.current);

  const handleAttemptClose = useCallback(() => {
    if (sending) return;
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [sending, hasUnsavedChanges, onClose]);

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

  useEffect(() => {
    return () => {
      for (const u of blobUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      blobUrlsRef.current = [];
    };
  }, []);

  const toggleSticker = (symbol: string) => {
    setDraft((prev) => {
      const exists = prev.stickers.includes(symbol);
      return {
        ...prev,
        stickers: exists
          ? prev.stickers.filter((s) => s !== symbol)
          : [...prev.stickers, symbol].slice(0, 18),
      };
    });
  };

  const handleAddPoetryOrJoke = () => {
    if (!pjBody.trim() && !pjTitle.trim()) return;
    const entry: ResponsePoetryOrJokeEntry = {
      id: createId(pjType),
      type: pjType,
      title: pjTitle.trim() || (pjType === 'joke' ? 'Little Joke' : 'Short Poem'),
      body: pjBody.trim(),
    };
    setDraft((prev) => ({ ...prev, poetryOrJokes: [entry, ...prev.poetryOrJokes] }));
    setPjTitle('');
    setPjBody('');
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (!trimmed || !isValidMediaUrl(trimmed)) return;
    const entry: PhotoEntry = {
      id: createId('photo'),
      imageUrl: trimmed,
      caption: photoCaption.trim(),
      dateLabel: new Date().toLocaleDateString(),
    };
    setDraft((prev) => ({ ...prev, photos: [entry, ...prev.photos] }));
    setPhotoUrlInput('');
    setPhotoCaption('');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    blobUrlsRef.current.push(previewUrl);
    const id = createId('photo');
    pendingFilesRef.current.photos = {
      ...(pendingFilesRef.current.photos || {}),
      [id]: file,
    };
    const entry: PhotoEntry = {
      id,
      imageUrl: previewUrl,
      caption: photoCaption.trim() || file.name.replace(/\.[^/.]+$/, ''),
      dateLabel: new Date().toLocaleDateString(),
    };
    setDraft((prev) => ({ ...prev, photos: [entry, ...prev.photos] }));
    setPhotoCaption('');
    e.target.value = '';
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAcceptedVideoFile(file)) {
      setVideoError('Please select a valid video file (MP4, WebM, MOV, or OGG).');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    blobUrlsRef.current.push(objUrl);
    setVideoFile(file);
    setVideoFilePreview(objUrl);
    setVideoUrlInput('');
    setVideoError('');
    if (!videoTitle.trim()) {
      setVideoTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    e.target.value = '';
  };

  const handleAddVideo = () => {
    setVideoError('');
    if (videoFile && videoFilePreview) {
      const result = validateVideoInput({
        title: videoTitle || videoFile.name.replace(/\.[^/.]+$/, ''),
        description: '',
        category: 'Response',
        url: videoFilePreview,
        isLocal: true,
      });
      if (!result.ok) {
        setVideoError('error' in result ? result.error : 'Invalid video.');
        return;
      }
      const entry: VideoEntry = {
        ...result.entry,
        url: videoFilePreview,
      };
      pendingFilesRef.current.videos = {
        ...(pendingFilesRef.current.videos || {}),
        [entry.id]: videoFile,
      };
      setDraft((prev) => ({ ...prev, videos: [entry, ...prev.videos] }));
      setVideoTitle('');
      setVideoFile(null);
      setVideoFilePreview('');
      return;
    }

    const result = validateVideoInput({
      title: videoTitle || 'Shared Video',
      description: '',
      category: 'Response',
      url: videoUrlInput,
      isLocal: false,
    });
    if (!result.ok) {
      setVideoError('error' in result ? result.error : 'Invalid video URL.');
      return;
    }
    setDraft((prev) => ({ ...prev, videos: [result.entry, ...prev.videos] }));
    setVideoTitle('');
    setVideoUrlInput('');
  };

  const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAcceptedAudioFile(file)) {
      setSongError('Please select a valid audio file (MP3, WAV, M4A, OGG, or AAC).');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    blobUrlsRef.current.push(objUrl);
    setSongFile(file);
    setSongFilePreview(objUrl);
    setSongUrlInput('');
    setSongError('');
    if (!songTitle.trim()) {
      setSongTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    e.target.value = '';
  };

  const handleAddSong = () => {
    setSongError('');
    if (songFile && songFilePreview) {
      const result = validateTrackInput({
        title: songTitle || songFile.name.replace(/\.[^/.]+$/, ''),
        artist: songArtist || 'Recipient Dedication',
        audioUrl: songFilePreview,
        isLocal: true,
      });
      if (!result.ok) {
        setSongError('error' in result ? result.error : 'Invalid song.');
        return;
      }
      const entry: TrackEntry = {
        ...result.entry,
        audioUrl: songFilePreview,
      };
      pendingFilesRef.current.tracks = {
        ...(pendingFilesRef.current.tracks || {}),
        [entry.id]: songFile,
      };
      setDraft((prev) => ({ ...prev, tracks: [...prev.tracks, entry] }));
      setSongTitle('');
      setSongArtist('');
      setSongFile(null);
      setSongFilePreview('');
      return;
    }

    const result = validateTrackInput({
      title: songTitle || 'Shared Song',
      artist: songArtist || 'Recipient Dedication',
      audioUrl: songUrlInput,
      isLocal: false,
    });
    if (!result.ok) {
      setSongError('error' in result ? result.error : 'Invalid audio URL.');
      return;
    }
    setDraft((prev) => ({ ...prev, tracks: [...prev.tracks, result.entry] }));
    setSongTitle('');
    setSongArtist('');
    setSongUrlInput('');
  };

  const selectDigitalGift = (opt: (typeof DIGITAL_GIFT_OPTIONS)[number]) => {
    setDraft((prev) => {
      if (prev.digitalGift?.id === opt.id) {
        return { ...prev, digitalGift: null };
      }
      return {
        ...prev,
        digitalGift: {
          id: opt.id,
          label: opt.label,
          emoji: opt.emoji,
          message: giftNote,
        },
      };
    });
  };

  const hasAnyContent = Boolean(
    draft.rating !== null ||
      draft.reviewMessage.trim() ||
      draft.thankYouMessage.trim() ||
      draft.stickers.length > 0 ||
      draft.poetryOrJokes.length > 0 ||
      draft.photos.length > 0 ||
      draft.videos.length > 0 ||
      draft.tracks.length > 0 ||
      draft.digitalGift,
  );

  const handleSubmit = async () => {
    if (sending) return;
    if (!surpriseId) {
      setErrorMsg(
        'Publish this surprise first using "Create Surprise" so recipient responses can be saved to a shareable link.',
      );
      return;
    }
    if (!hasAnyContent) {
      setErrorMsg(
        'Please add a rating, message, sticker, poem/joke, media item, digital gift, or thank-you note before sending.',
      );
      return;
    }

    setSending(true);
    setErrorMsg('');
    setProgressText('Preparing your response...');

    try {
      const preparedDraft = await preparePublishableResponse(
        {
          ...draft,
          digitalGift: draft.digitalGift
            ? { ...draft.digitalGift, message: giftNote.trim() }
            : null,
        },
        pendingFilesRef.current,
        (msg) => setProgressText(msg),
      );

      if (existingResponse) {
        const updated = await updateSurpriseResponse(
          surpriseId,
          existingResponse.id,
          preparedDraft,
          responseEditToken,
        );
        onResponseSaved(updated);
      } else {
        const created = await submitSurpriseResponse(surpriseId, preparedDraft);
        onResponseSaved(created.response, created.responseEditToken);
      }

      setDraft(preparedDraft);
      setStep('sent');
      onCelebrate?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send your response.');
    } finally {
      setSending(false);
      setProgressText('');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="response-editor-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleAttemptClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-label="Send Your Response"
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-6 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => (step === 'preview' ? setStep('edit') : handleAttemptClose())}
                  aria-label={step === 'preview' ? 'Back to Edit' : 'Back to Surprise'}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{step === 'preview' ? 'Edit' : 'Back'}</span>
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                    {step === 'sent'
                      ? 'Response Confirmation'
                      : step === 'preview'
                        ? 'Preview Your Response'
                        : existingResponse
                          ? 'Edit Your Response'
                          : 'Send Your Special Response'}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-[var(--t-text-muted)]">
                    {creatorName
                      ? `Craft an honest, heartfelt reply for ${creatorName}. Every field is optional.`
                      : 'Craft an honest, heartfelt reply back to the creator. Every field is optional.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {step !== 'sent' && (
                  <button
                    type="button"
                    onClick={() => setStep(step === 'edit' ? 'preview' : 'edit')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                  >
                    {step === 'edit' ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Preview Response</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Back to Edit</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAttemptClose}
                  aria-label="Close Response Editor"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--t-accent)]/35 bg-[var(--t-surface-soft)] px-4 py-3 text-xs font-medium text-[var(--t-accent)]"
                >
                  {errorMsg}
                </p>
              )}

              {step === 'sent' ? (
                <div className="vellum-card rounded-3xl border border-[var(--t-gold)] px-6 py-10 text-center space-y-5">
                  <motion.div
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', duration: 0.55 }}
                    className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--t-gold)] bg-[var(--t-surface)] text-[var(--t-accent)] shadow-md"
                  >
                    <Check className="h-8 w-8 text-[var(--t-secondary)]" />
                  </motion.div>

                  <div>
                    <h3 className="font-serif text-3xl font-semibold text-[var(--t-accent)]">
                      Your Response Has Been Sent!
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--t-text-muted)]">
                      {creatorName
                        ? `Your keepsake response is saved safely for ${creatorName}. You can revisit or edit your response anytime from this browser.`
                        : 'Your keepsake response is saved safely for the creator. You can revisit or edit your response anytime from this browser.'}
                    </p>
                  </div>

                  {existingResponse?.creatorReply && (
                    <div className="mx-auto max-w-xl rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] p-5 text-left">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        Reply from {creatorName || 'the Creator'}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap font-serif text-lg italic text-[var(--t-accent)]">
                        {existingResponse.creatorReply.message}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep('edit')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                      <span>Edit My Response</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      <span>Return to Surprise</span>
                    </button>
                  </div>
                </div>
              ) : step === 'preview' ? (
                /* Preview Before Sending */
                <div className="vellum-card rounded-2xl border border-[var(--t-gold)] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        Preview of Your Response
                      </p>
                      <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                        {draft.responderName || 'Your Keepsake Response'}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1">
                      {draft.rating ? (
                        [1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-4 w-4 ${
                              star <= draft.rating!
                                ? 'fill-[var(--t-gold)] text-[var(--t-gold)]'
                                : 'text-[var(--t-border)]'
                            }`}
                          />
                        ))
                      ) : (
                        <span className="text-xs text-[var(--t-text-muted)]">No rating selected</span>
                      )}
                    </div>
                  </div>

                  {draft.stickers.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {draft.stickers.map((sym, idx) => (
                        <span
                          key={`${sym}-${idx}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-xl"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}

                  {draft.reviewMessage && (
                    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        Personal Message &amp; Feedback
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">
                        {draft.reviewMessage}
                      </p>
                    </div>
                  )}

                  {draft.thankYouMessage && (
                    <div className="rounded-xl border border-[var(--t-gold)]/50 bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        Thank-You Note
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap font-serif text-lg italic text-[var(--t-accent)]">
                        {draft.thankYouMessage}
                      </p>
                    </div>
                  )}

                  {draft.digitalGift && (
                    <div className="flex items-center gap-3 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] p-4">
                      <span className="text-3xl">{draft.digitalGift.emoji}</span>
                      <div>
                        <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                          {draft.digitalGift.label}
                        </p>
                        {giftNote && (
                          <p className="text-xs text-[var(--t-text-muted)]">{giftNote}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {draft.poetryOrJokes.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {draft.poetryOrJokes.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5"
                        >
                          <span className="text-[10px] uppercase tracking-wider text-[var(--t-secondary)]">
                            {item.type}
                          </span>
                          <p className="font-serif text-base font-semibold text-[var(--t-accent)]">
                            {item.title}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-xs">{item.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {(draft.photos.length > 0 || draft.videos.length > 0 || draft.tracks.length > 0) && (
                    <div className="flex flex-wrap gap-3 text-xs text-[var(--t-text-muted)]">
                      {draft.photos.length > 0 && (
                        <span>
                          {draft.photos.length} {draft.photos.length === 1 ? 'photo' : 'photos'}
                        </span>
                      )}
                      {draft.videos.length > 0 && (
                        <span>
                          {draft.videos.length} {draft.videos.length === 1 ? 'video' : 'videos'}
                        </span>
                      )}
                      {draft.tracks.length > 0 && (
                        <span>
                          {draft.tracks.length} {draft.tracks.length === 1 ? 'song' : 'songs'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Full Editor Form */
                <>
                  {/* 1. Name & 1-to-5 Star Rating */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2 sm:items-center">
                      <div>
                        <label
                          htmlFor="resp-name"
                          className="block text-xs font-medium text-[var(--t-accent)]"
                        >
                          Your Name (Optional)
                        </label>
                        <input
                          id="resp-name"
                          type="text"
                          value={draft.responderName}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, responderName: e.target.value }))
                          }
                          placeholder="Your name..."
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--t-accent)]">
                            Honest Star Rating (Optional · 1 to 5)
                          </span>
                          {draft.rating !== null && (
                            <button
                              type="button"
                              onClick={() => setDraft((prev) => ({ ...prev, rating: null }))}
                              className="text-[11px] text-[var(--t-secondary)] hover:underline"
                            >
                              Clear rating
                            </button>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const filled = (draft.rating ?? 0) >= star;
                            return (
                              <button
                                key={star}
                                type="button"
                                aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    rating: prev.rating === star ? null : star,
                                  }))
                                }
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] transition hover:border-[var(--t-gold)]"
                              >
                                <Star
                                  className={`h-5 w-5 transition ${
                                    filled
                                      ? 'fill-[var(--t-gold)] text-[var(--t-gold)]'
                                      : 'text-[var(--t-text-muted)]'
                                  }`}
                                />
                              </button>
                            );
                          })}
                          {draft.rating !== null && (
                            <span className="ml-2 text-xs font-medium text-[var(--t-accent)]">
                              {draft.rating} / 5
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 2. Personal Review or Honest Message */}
                    <div>
                      <label
                        htmlFor="resp-review"
                        className="block text-xs font-medium text-[var(--t-accent)]"
                      >
                        Personal Review or Message (Honest &amp; Optional)
                      </label>
                      <textarea
                        id="resp-review"
                        rows={3}
                        value={draft.reviewMessage}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, reviewMessage: e.target.value }))
                        }
                        placeholder="Share what stood out, how it made you feel, or any honest feedback..."
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)]"
                      />
                    </div>
                  </div>

                  {/* 3. Hearts, Flowers, Emojis & Animated Stickers */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                        Hearts, Flowers &amp; Animated Stickers
                      </h3>
                      <span className="text-xs text-[var(--t-text-muted)]">
                        {draft.stickers.length} selected
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CURATED_STICKERS.map((sticker) => {
                        const active = draft.stickers.includes(sticker.symbol);
                        return (
                          <button
                            key={sticker.id}
                            type="button"
                            onClick={() => toggleSticker(sticker.symbol)}
                            title={sticker.label}
                            aria-pressed={active}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm transition ${
                              active
                                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                                : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                            }`}
                          >
                            <motion.span
                              animate={
                                active
                                  ? { scale: [1, 1.2, 1], rotate: sticker.anim === 'spin' ? [0, 12, 0] : 0 }
                                  : undefined
                              }
                              transition={{ duration: 1.8, repeat: active ? Infinity : 0 }}
                            >
                              {sticker.symbol}
                            </motion.span>
                            <span className="text-xs">{sticker.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Poetry or Jokes */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                        Add Your Own Poetry or Jokes
                      </h3>
                      <div className="flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-1">
                        {(['poetry', 'joke'] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => setPjType(kind)}
                            className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition ${
                              pjType === kind
                                ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'text-[var(--t-text-muted)]'
                            }`}
                          >
                            {kind}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={pjTitle}
                        onChange={(e) => setPjTitle(e.target.value)}
                        placeholder={pjType === 'poetry' ? 'Poem title...' : 'Joke title...'}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs text-[var(--t-text)]"
                      />
                      <textarea
                        rows={2}
                        value={pjBody}
                        onChange={(e) => setPjBody(e.target.value)}
                        placeholder={
                          pjType === 'poetry'
                            ? 'Write a few verses...'
                            : 'Write a playful joke...'
                        }
                        className="sm:col-span-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs text-[var(--t-text)]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleAddPoetryOrJoke}
                        disabled={!pjBody.trim() && !pjTitle.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-1.5 text-xs font-medium text-[var(--t-accent)] disabled:opacity-45 hover:border-[var(--t-gold)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add {pjType === 'poetry' ? 'Poem' : 'Joke'}</span>
                      </button>
                    </div>

                    {draft.poetryOrJokes.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {draft.poetryOrJokes.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-start justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3"
                          >
                            <div className="min-w-0">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                                {item.type}
                              </span>
                              <p className="font-serif text-sm font-semibold text-[var(--t-accent)]">
                                {item.title}
                              </p>
                              <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs text-[var(--t-text-muted)]">
                                {item.body}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  poetryOrJokes: prev.poetryOrJokes.filter((p) => p.id !== item.id),
                                }))
                              }
                              className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. Songs / Music + 6. Videos & Photos */}
                  <div className="grid gap-5 lg:grid-cols-2">
                    {/* Songs */}
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                      <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)]">
                        <Music className="h-4 w-4 text-[var(--t-secondary)]" />
                        <span>Attach Songs or Music Links</span>
                      </h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={songTitle}
                          onChange={(e) => setSongTitle(e.target.value)}
                          placeholder="Song title"
                          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={songArtist}
                          onChange={(e) => setSongArtist(e.target.value)}
                          placeholder="Artist (optional)"
                          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={songUrlInput}
                        onChange={(e) => {
                          setSongUrlInput(e.target.value);
                          setSongFile(null);
                          setSongFilePreview('');
                        }}
                        placeholder="Paste MP3/audio or YouTube song link"
                        className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                          <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>{songFile ? songFile.name : 'Upload Audio File'}</span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
                            onChange={handleAudioFileChange}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleAddSong}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent-contrast)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Attach Song</span>
                        </button>
                      </div>
                      {songError && <p className="text-xs text-[var(--t-accent)]">{songError}</p>}
                      {draft.tracks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium">
                            {t.title} {t.sourceType === 'youtube' ? '(YouTube)' : ''}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove song ${t.title}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                tracks: prev.tracks.filter((x) => x.id !== t.id),
                              }))
                            }
                            className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Videos */}
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                      <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)]">
                        <Film className="h-4 w-4 text-[var(--t-secondary)]" />
                        <span>Attach Videos or YouTube Links</span>
                      </h3>
                      <input
                        type="text"
                        value={videoTitle}
                        onChange={(e) => setVideoTitle(e.target.value)}
                        placeholder="Video title"
                        className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                      />
                      <input
                        type="url"
                        value={videoUrlInput}
                        onChange={(e) => {
                          setVideoUrlInput(e.target.value);
                          setVideoFile(null);
                          setVideoFilePreview('');
                        }}
                        placeholder="YouTube or MP4 URL (or upload below)"
                        className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                          <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>{videoFile ? videoFile.name : 'Upload Video File'}</span>
                          <input
                            type="file"
                            accept="video/*,.mp4,.webm,.mov,.ogg"
                            onChange={handleVideoFileChange}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleAddVideo}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent-contrast)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Attach Video</span>
                        </button>
                      </div>
                      {videoError && <p className="text-xs text-[var(--t-accent)]">{videoError}</p>}
                      {draft.videos.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                        >
                          <span className="truncate font-medium">
                            {v.title} {parseYouTubeId(v.url) ? '(YouTube)' : ''}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove video ${v.title}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                videos: prev.videos.filter((x) => x.id !== v.id),
                              }))
                            }
                            className="text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Photos */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3">
                    <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)]">
                      <ImageIcon className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Upload Photos</span>
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="url"
                        value={photoUrlInput}
                        onChange={(e) => setPhotoUrlInput(e.target.value)}
                        placeholder="Photo URL..."
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={photoCaption}
                        onChange={(e) => setPhotoCaption(e.target.value)}
                        placeholder="Caption (optional)"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                          <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>Upload Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleAddPhotoUrl}
                          disabled={!photoUrlInput.trim()}
                          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] disabled:opacity-45"
                        >
                          Add URL
                        </button>
                      </div>
                    </div>
                    {draft.photos.length > 0 && (
                      <div className="grid gap-3 pt-1 sm:grid-cols-4">
                        {draft.photos.map((p) => (
                          <div
                            key={p.id}
                            className="relative overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)]"
                          >
                            <img
                              src={p.imageUrl}
                              alt={p.caption || 'Response'}
                              loading="lazy"
                              decoding="async"
                              className="h-24 w-full object-cover"
                            />
                            <button
                              type="button"
                              aria-label="Remove photo"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  photos: prev.photos.filter((x) => x.id !== p.id),
                                }))
                              }
                              className="absolute right-1.5 top-1.5 rounded-lg bg-black/60 p-1 text-white hover:bg-black/80"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 7. Digital Gift + 8. Thank-You Message */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-4">
                    <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-[var(--t-accent)]">
                      <Gift className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Choose &amp; Send a Digital Gift (Optional)</span>
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {DIGITAL_GIFT_OPTIONS.map((opt) => {
                        const selected = draft.digitalGift?.id === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectDigitalGift(opt)}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                              selected
                                ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] ring-2 ring-[var(--t-gold)]/40'
                                : 'border-[var(--t-border)] bg-[var(--t-bg)] hover:border-[var(--t-gold)]'
                            }`}
                          >
                            <span className="text-2xl">{opt.emoji}</span>
                            <div className="min-w-0">
                              <p className="font-serif text-sm font-semibold text-[var(--t-accent)]">
                                {opt.label}
                              </p>
                              <p className="text-[11px] text-[var(--t-text-muted)]">
                                {opt.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {draft.digitalGift && (
                      <div>
                        <label
                          htmlFor="resp-gift-note"
                          className="block text-xs font-medium text-[var(--t-accent)]"
                        >
                          Gift Card Note (for {draft.digitalGift.label})
                        </label>
                        <input
                          id="resp-gift-note"
                          type="text"
                          value={giftNote}
                          onChange={(e) => setGiftNote(e.target.value)}
                          placeholder="Add a sweet note to accompany this digital gift..."
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs text-[var(--t-text)]"
                        />
                      </div>
                    )}

                    <div className="border-t border-[var(--t-border)] pt-3">
                      <label
                        htmlFor="resp-thank-you"
                        className="flex items-center gap-1.5 text-xs font-medium text-[var(--t-accent)]"
                      >
                        <Heart className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>Personal Thank-You Message (Optional)</span>
                      </label>
                      <textarea
                        id="resp-thank-you"
                        rows={2}
                        value={draft.thankYouMessage}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, thankYouMessage: e.target.value }))
                        }
                        placeholder="Write a personal thank-you note..."
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                      />
                    </div>
                  </div>

                  {/* Show embedded preview hints if video uses YouTube */}
                  {draft.videos.some((v) => v.sourceType === 'youtube' && getYouTubeEmbedUrl(v.url)) && (
                    <p className="text-[11px] text-[var(--t-text-muted)]">
                      YouTube links and uploaded videos will be playable in your preview and inside the creator&apos;s inbox.
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Footer Actions */}
            {step !== 'sent' && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-3.5">
                <p className="text-xs text-[var(--t-text-muted)]">
                  {progressText ||
                    (surpriseId
                      ? 'Your response saves privately to this keepsake.'
                      : 'Publish your surprise link to enable live two-way response sending.')}
                </p>
                <div className="flex items-center gap-2.5">
                  {step === 'edit' && (
                    <button
                      type="button"
                      onClick={() => setStep('preview')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Preview</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm disabled:opacity-50 hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {sending
                        ? 'Sending...'
                        : existingResponse
                          ? 'Update My Response'
                          : 'Send My Response'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>

          <ConfirmCloseDialog
            isOpen={showDiscardConfirm}
            title="Discard Unsaved Response?"
            message="You have unsaved changes in your response. Closing now will discard them."
            onConfirm={() => {
              setShowDiscardConfirm(false);
              onClose();
            }}
            onCancel={() => setShowDiscardConfirm(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
