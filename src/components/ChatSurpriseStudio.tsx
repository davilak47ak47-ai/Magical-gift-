import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Image as ImageIcon,
  Laugh,
  MessageCircle,
  Mic,
  Send,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  ChatBubbleMessage,
  ChatExperienceConfig,
  ChatThemeId,
  FunnyAnimationId,
  GiftStoreState,
  MagicalEffectType,
  SoundEffectId,
} from '../types/gift';
import { DEFAULT_CHAT_EXPERIENCE, FUNNY_ANIMATION_OPTIONS } from '../utils/backgroundPresets';
import { createId, isAcceptedVideoFile } from '../utils/giftLogic';
import { saveLocalAudioBlob, saveLocalVideoBlob } from '../utils/mediaDb';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../utils/soundSynth';
import { ChatRoomView } from './ChatRoomView';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { VoiceRecorderControl } from './VoiceRecorderControl';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
}

const STICKER_QUICK_LIST = ['💖', '🌹', '🥰', '😂', '🎂', '🎁', '✨', '🤗', '😍', '🥳', '🫶', '💐'];

export const ChatSurpriseStudio: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
  triggerEffect,
}) => {
  const chat: ChatExperienceConfig = store.chatExperience ?? DEFAULT_CHAT_EXPERIENCE;

  const [tab, setTab] = useState<'composer' | 'theme' | 'preview'>('composer');
  const [senderRole, setSenderRole] = useState<'sender' | 'recipient'>('sender');
  const [draftKind, setDraftKind] = useState<ChatBubbleMessage['kind']>('text');
  const [draftText, setDraftText] = useState('');
  const [draftTimestamp, setDraftTimestamp] = useState('');
  const [draftBubbleColor, setDraftBubbleColor] = useState('');
  const [draftFunnyEffect, setDraftFunnyEffect] = useState<FunnyAnimationId>('none');
  const [draftSfx, setDraftSfx] = useState<SoundEffectId>('none');
  const [draftEmoji, setDraftEmoji] = useState('💖');
  const [voiceStyle, setVoiceStyle] = useState<'classic-wave' | 'pulse-bars' | 'heart-beat'>('classic-wave');
  const [statusNotice, setStatusNotice] = useState('');
  const [recorderDirty, setRecorderDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const hasUnsavedDraft = Boolean(draftText.trim() || recorderDirty);

  const attemptClose = () => {
    if (hasUnsavedDraft) {
      setConfirmDiscardOpen(true);
    } else {
      onClose();
    }
  };

  const handleHeaderBack = () => {
    if (tab !== 'composer') {
      setTab('composer');
      return;
    }
    attemptClose();
  };

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(''), 3000);
  };

  const updateChat = (patch: Partial<ChatExperienceConfig>) => {
    setStore((prev) => ({
      ...prev,
      chatExperience: {
        ...(prev.chatExperience ?? DEFAULT_CHAT_EXPERIENCE),
        ...patch,
      },
    }));
  };

  const addMessageToThread = (msg: ChatBubbleMessage) => {
    setStore((prev) => {
      const currentChat = prev.chatExperience ?? DEFAULT_CHAT_EXPERIENCE;
      return {
        ...prev,
        chatExperience: {
          ...currentChat,
          enabled: true,
          messages: [...currentChat.messages, msg],
        },
      };
    });
    notify('Message added to your chat story!');
  };

  const handleAddTextOrSticker = () => {
    if (draftKind === 'text' && !draftText.trim()) return;
    const msg: ChatBubbleMessage = {
      id: createId('cmsg'),
      senderRole,
      senderName:
        senderRole === 'sender'
          ? chat.senderName || store.welcome.creatorName || 'Me'
          : chat.recipientName || store.welcome.recipientName || 'You',
      kind: draftKind === 'sticker' ? 'sticker' : 'text',
      text: draftKind === 'text' ? draftText.trim() : undefined,
      emoji: draftKind === 'sticker' ? draftEmoji : undefined,
      timestampLabel: draftTimestamp.trim() || undefined,
      bubbleColor: draftBubbleColor || undefined,
      funnyEffect: draftFunnyEffect !== 'none' ? draftFunnyEffect : undefined,
      soundEffect: draftSfx !== 'none' ? draftSfx : undefined,
      createdAt: new Date().toISOString(),
    };
    addMessageToThread(msg);
    setDraftText('');
  };

  const handleSaveRecordedVoice = async (blob: Blob, durationSec: number, previewUrl: string) => {
    const msgId = createId('cmsg');
    await saveLocalAudioBlob(msgId, blob);
    if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    addMessageToThread({
      id: msgId,
      senderRole,
      senderName:
        senderRole === 'sender'
          ? chat.senderName || store.welcome.creatorName || 'Me'
          : chat.recipientName || store.welcome.recipientName || 'You',
      kind: 'voice',
      text: draftText.trim() || undefined,
      voiceUrl: '',
      hasLocalVoiceBlob: true,
      voiceDurationSec: durationSec || 2,
      voiceStyle,
      timestampLabel: draftTimestamp.trim() || undefined,
      bubbleColor: draftBubbleColor || undefined,
      funnyEffect: draftFunnyEffect !== 'none' ? draftFunnyEffect : undefined,
      soundEffect: draftSfx !== 'none' ? draftSfx : undefined,
      createdAt: new Date().toISOString(),
    });
    setDraftText('');
  };

  const handleUploadAudioMessage = async (file: File) => {
    const msgId = createId('cmsg');
    await saveLocalAudioBlob(msgId, file);
    addMessageToThread({
      id: msgId,
      senderRole,
      senderName:
        senderRole === 'sender'
          ? chat.senderName || store.welcome.creatorName || 'Me'
          : chat.recipientName || store.welcome.recipientName || 'You',
      kind: 'voice',
      text: draftText.trim() || file.name.replace(/\.[^.]+$/, ''),
      voiceUrl: '',
      hasLocalVoiceBlob: true,
      voiceStyle,
      timestampLabel: draftTimestamp.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    setDraftText('');
  };

  const handleUploadPhotoOrVideo = async (file: File, kind: 'photo' | 'video') => {
    const msgId = createId('cmsg');
    if (kind === 'video') {
      if (!isAcceptedVideoFile(file)) {
        notify('Please choose a valid MP4, WebM, or MOV video file.');
        return;
      }
      await saveLocalVideoBlob(msgId, file);
      addMessageToThread({
        id: msgId,
        senderRole,
        senderName:
          senderRole === 'sender'
            ? chat.senderName || store.welcome.creatorName || 'Me'
            : chat.recipientName || store.welcome.recipientName || 'You',
        kind: 'video',
        text: draftText.trim() || undefined,
        hasLocalMediaBlob: true,
        timestampLabel: draftTimestamp.trim() || undefined,
        createdAt: new Date().toISOString(),
      });
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        addMessageToThread({
          id: msgId,
          senderRole,
          senderName:
            senderRole === 'sender'
              ? chat.senderName || store.welcome.creatorName || 'Me'
              : chat.recipientName || store.welcome.recipientName || 'You',
          kind: 'photo',
          text: draftText.trim() || undefined,
          mediaUrl: String(reader.result || ''),
          timestampLabel: draftTimestamp.trim() || undefined,
          createdAt: new Date().toISOString(),
        });
      };
      reader.readAsDataURL(file);
    }
    setDraftText('');
  };

  const moveMessage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= chat.messages.length) return;
    const next = [...chat.messages];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateChat({ messages: next });
  };

  const removeMessage = (id: string) => {
    updateChat({ messages: chat.messages.filter((m) => m.id !== id) });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="vellum-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleHeaderBack}
                  aria-label={tab === 'composer' ? 'Back' : 'Back to composer'}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{tab === 'composer' ? 'Back' : 'Composer'}</span>
                </button>
                <div>
                  <h2 className="font-serif text-lg sm:text-2xl font-semibold text-[var(--t-accent)] flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-[var(--t-gold)]" />
                    <span>Personal Chat &amp; Voice Message Studio</span>
                  </h2>
                  <p className="text-xs text-[var(--t-text-muted)]">
                    Craft a WhatsApp-style keepsake conversation with animated voice notes, photos, videos &amp; comedy reactions
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={attemptClose}
                aria-label="Close Chat Studio"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sub-tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-5 py-2.5">
              <div className="flex gap-1.5">
                {(
                  [
                    ['composer', '1. Messages & Voice Notes'],
                    ['theme', '2. Chat Theme, Names & Reveal Mode'],
                    ['preview', `3. Live Recipient Preview (${chat.messages.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      tab === id
                        ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--t-accent)]">
                <input
                  type="checkbox"
                  checked={chat.enabled}
                  onChange={(e) => updateChat({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[var(--t-accent)]"
                />
                <span>Show Chat Chapter in Surprise</span>
              </label>
            </div>

            {statusNotice && (
              <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                <span>{statusNotice}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {tab === 'composer' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Left: Message Composer */}
                  <div className="lg:col-span-6 space-y-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--t-accent)]">Bubble Side:</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSenderRole('sender')}
                          className={`rounded-xl border px-3 py-1 text-xs font-medium ${
                            senderRole === 'sender'
                              ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                              : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                          }`}
                        >
                          Sender (Right)
                        </button>
                        <button
                          type="button"
                          onClick={() => setSenderRole('recipient')}
                          className={`rounded-xl border px-3 py-1 text-xs font-medium ${
                            senderRole === 'recipient'
                              ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                              : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                          }`}
                        >
                          Reply Bubble (Left)
                        </button>
                      </div>
                    </div>

                    {/* Message Type Selector */}
                    <div className="grid grid-cols-5 gap-1.5 text-[11px]">
                      {(
                        [
                          ['text', 'Text', MessageCircle],
                          ['voice', 'Voice', Mic],
                          ['photo', 'Photo', ImageIcon],
                          ['video', 'Video', Video],
                          ['sticker', 'Sticker', Laugh],
                        ] as const
                      ).map(([kind, label, Icon]) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setDraftKind(kind)}
                          className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 font-medium ${
                            draftKind === kind
                              ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] ring-1 ring-[var(--t-gold)]'
                              : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text-muted)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    {draftKind !== 'sticker' && (
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          {draftKind === 'text' ? 'Message Text' : 'Optional Caption / Description'}
                        </label>
                        <textarea
                          rows={3}
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="Write your sweet note, funny story, or caption..."
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        />
                      </div>
                    )}

                    {draftKind === 'voice' && (
                      <div className="space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)]/70 p-3.5">
                        <VoiceRecorderControl
                          compact
                          title="Record Live Voice Message"
                          saveLabel="Add Voice Note to Chat"
                          onSaveRecording={handleSaveRecordedVoice}
                          onStateChange={(st) => setRecorderDirty(st.hasUnsavedRecording)}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--t-border)] pt-2.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-[var(--t-text-muted)]">Waveform Style:</span>
                            {(['classic-wave', 'pulse-bars', 'heart-beat'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setVoiceStyle(st)}
                                className={`rounded-lg border px-2 py-1 capitalize ${
                                  voiceStyle === st
                                    ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-white'
                                    : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                                }`}
                              >
                                {st.replace('-', ' ')}
                              </button>
                            ))}
                          </div>

                          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload Audio</span>
                            <input
                              type="file"
                              accept="audio/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) void handleUploadAudioMessage(file);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {(draftKind === 'photo' || draftKind === 'video') && (
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--t-gold)] bg-[var(--t-bg)] px-4 py-5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]">
                        <Upload className="h-4 w-4 text-[var(--t-gold)]" />
                        <span>
                          Choose {draftKind === 'video' ? 'Video Clip (MP4/WebM/MOV)' : 'Photo'} to Send in Chat
                        </span>
                        <input
                          type="file"
                          accept={draftKind === 'video' ? 'video/*' : 'image/*'}
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handleUploadPhotoOrVideo(f, draftKind);
                          }}
                        />
                      </label>
                    )}

                    {draftKind === 'sticker' && (
                      <div className="grid grid-cols-6 gap-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3">
                        {STICKER_QUICK_LIST.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => setDraftEmoji(em)}
                            className={`rounded-xl py-1.5 text-2xl transition-transform ${
                              draftEmoji === em ? 'bg-[var(--t-surface-soft)] ring-2 ring-[var(--t-gold)] scale-110' : ''
                            }`}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Optional Timestamp, Funny Effect & Sound */}
                    <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                      <input
                        type="text"
                        value={draftTimestamp}
                        onChange={(e) => setDraftTimestamp(e.target.value)}
                        placeholder="Custom timestamp (e.g. 9:41 PM)"
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5"
                      />
                      <div className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1">
                        <span className="text-[11px] text-[var(--t-text-muted)]">Bubble Color (optional)</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={draftBubbleColor || '#D9FDD3'}
                            onChange={(e) => setDraftBubbleColor(e.target.value)}
                            className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          {draftBubbleColor && (
                            <button
                              type="button"
                              onClick={() => setDraftBubbleColor('')}
                              className="text-[10px] underline"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                      <select
                        value={draftFunnyEffect}
                        onChange={(e) => setDraftFunnyEffect(e.target.value as FunnyAnimationId)}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5"
                      >
                        <option value="none">No Funny Pop-Up on Message</option>
                        {FUNNY_ANIMATION_OPTIONS.filter((o) => o.id !== 'none').map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.badge} {o.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={draftSfx}
                        onChange={(e) => {
                          const v = e.target.value as SoundEffectId;
                          setDraftSfx(v);
                          if (v !== 'none') soundSynth.playEffectSound(v, 0.75, false);
                        }}
                        className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5"
                      >
                        {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            SFX: {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(draftKind === 'text' || draftKind === 'sticker') && (
                      <button
                        type="button"
                        onClick={handleAddTextOrSticker}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow hover:opacity-95"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Add {draftKind === 'sticker' ? 'Sticker' : 'Message'} to Chat</span>
                      </button>
                    )}
                  </div>

                  {/* Right: Saved Thread Reorder & Delete List */}
                  <div className="lg:col-span-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-base font-semibold text-[var(--t-accent)]">
                        Messages in Thread ({chat.messages.length})
                      </h3>
                      {chat.messages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setTab('preview')}
                          className="text-xs font-semibold text-[var(--t-secondary)] underline hover:text-[var(--t-accent)]"
                        >
                          Preview Full Chat &rarr;
                        </button>
                      )}
                    </div>

                    {chat.messages.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 p-8 text-center text-xs text-[var(--t-text-muted)]">
                        Your custom chat thread starts clean. Use the builder on the left to add messages, voice notes, photos, videos, or stickers.
                      </div>
                    ) : (
                      <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                        {chat.messages.map((m, idx) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                    m.senderRole === 'sender'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-sky-100 text-sky-800'
                                  }`}
                                >
                                  {m.senderRole === 'sender' ? 'Sender' : 'Reply'}
                                </span>
                                <span className="rounded-md bg-[var(--t-surface-soft)] px-1.5 py-0.5 text-[10px] uppercase">
                                  {m.kind}
                                </span>
                                <span className="truncate font-semibold text-[var(--t-accent)]">
                                  {m.senderName}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-[11px] text-[var(--t-text-muted)]">
                                {m.kind === 'sticker'
                                  ? `Sticker ${m.emoji}`
                                  : m.text || (m.kind === 'voice' ? 'Recorded Voice Note' : `${m.kind} attachment`)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveMessage(idx, -1)}
                                disabled={idx === 0}
                                className="rounded-lg border border-[var(--t-border)] p-1 disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveMessage(idx, 1)}
                                disabled={idx === chat.messages.length - 1}
                                className="rounded-lg border border-[var(--t-border)] p-1 disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeMessage(m.id)}
                                className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'theme' && (
                <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 text-xs">
                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Chat Header Title</label>
                    <input
                      type="text"
                      value={chat.title}
                      onChange={(e) => updateChat({ title: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Reveal Presentation Mode</label>
                    <select
                      value={chat.presentationMode}
                      onChange={(e) =>
                        updateChat({
                          presentationMode: e.target.value as ChatExperienceConfig['presentationMode'],
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    >
                      <option value="step-by-step">Step-by-Step Interactive Reveal (Tap Next Message)</option>
                      <option value="full-thread">Show Complete Conversation Thread at Once</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Sender Display Name</label>
                    <input
                      type="text"
                      value={chat.senderName}
                      onChange={(e) => updateChat({ senderName: e.target.value })}
                      placeholder={store.welcome.creatorName || 'Your name'}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Recipient Display Name</label>
                    <input
                      type="text"
                      value={chat.recipientName}
                      onChange={(e) => updateChat({ recipientName: e.target.value })}
                      placeholder={store.welcome.recipientName || 'Recipient name'}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Chat Color Theme</label>
                    <select
                      value={chat.theme}
                      onChange={(e) => updateChat({ theme: e.target.value as ChatThemeId })}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    >
                      <option value="whatsapp-classic">Classic Emerald Chat</option>
                      <option value="romantic-rose">Romantic Burgundy &amp; Blush</option>
                      <option value="midnight-gold">Midnight Sapphire &amp; Gold</option>
                      <option value="lavender-dream">Lavender Fantasy Pastel</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--t-accent)]">Font Size</label>
                    <select
                      value={chat.fontSize}
                      onChange={(e) =>
                        updateChat({ fontSize: e.target.value as ChatExperienceConfig['fontSize'] })
                      }
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    >
                      <option value="sm">Compact</option>
                      <option value="md">Balanced (Default)</option>
                      <option value="lg">Large Easy-Read</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2.5">
                    <span>Show Decorative Delivery Checkmarks</span>
                    <input
                      type="checkbox"
                      checked={chat.showDeliveryTicks}
                      onChange={(e) => updateChat({ showDeliveryTicks: e.target.checked })}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2.5">
                    <span>Show Decorative &ldquo;typing…&rdquo; Hint</span>
                    <input
                      type="checkbox"
                      checked={chat.showTypingIndicator}
                      onChange={(e) => updateChat({ showTypingIndicator: e.target.checked })}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                  </label>
                </div>
              )}

              {tab === 'preview' && (
                <ChatRoomView
                  chat={chat}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                  onTriggerEffect={triggerEffect}
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3">
              <button
                type="button"
                onClick={attemptClose}
                className="min-h-[40px] rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-semibold text-[var(--t-text)] hover:bg-[var(--t-surface-soft)]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={attemptClose}
                className="min-h-[40px] rounded-xl bg-[var(--t-accent)] px-6 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Save &amp; Return
              </button>
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={confirmDiscardOpen}
            title="Discard unsaved message draft?"
            message="You have a typed message or voice recording that has not been added to the chat thread yet. Closing now will discard that draft."
            confirmLabel="Yes, Discard Draft & Close"
            cancelLabel="Keep Editing"
            onConfirm={() => {
              setConfirmDiscardOpen(false);
              setDraftText('');
              setRecorderDirty(false);
              onClose();
            }}
            onCancel={() => setConfirmDiscardOpen(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
