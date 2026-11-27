import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCheck,
  Edit3,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  ChatBubbleMessage,
  ChatExperienceConfig,
  ChatThemeId,
  MagicalEffectType,
  PhotoEntry,
} from '../types/gift';
import { useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { getLocalVideoBlob } from '../utils/mediaDb';
import { soundSynth } from '../utils/soundSynth';
import { FunnyAnimationStage } from './FunnyAnimationStage';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

interface Props {
  chat: ChatExperienceConfig;
  isRecipientView?: boolean;
  sfxVolume?: number;
  sfxMuted?: boolean;
  onTriggerEffect?: (type: MagicalEffectType, x?: number, y?: number) => void;
  onEditChat?: () => void;
  onBack?: () => void;
  onClose?: () => void;
  onOpenPhotoLightbox?: (photos: PhotoEntry[], index: number) => void;
}

const CHAT_THEMES: Record<
  ChatThemeId,
  {
    headerBg: string;
    headerText: string;
    canvasBg: string;
    senderBubble: string;
    senderText: string;
    recipientBubble: string;
    recipientText: string;
    accentHex: string;
  }
> = {
  'whatsapp-classic': {
    headerBg: '#075E54',
    headerText: '#FFFFFF',
    canvasBg: '#EFEAE2',
    senderBubble: '#D9FDD3',
    senderText: '#111B21',
    recipientBubble: '#FFFFFF',
    recipientText: '#111B21',
    accentHex: '#00A884',
  },
  'romantic-rose': {
    headerBg: '#6E2B41',
    headerText: '#FFF8F9',
    canvasBg: '#FBEFF2',
    senderBubble: '#F6D6E0',
    senderText: '#3A1924',
    recipientBubble: '#FFFFFF',
    recipientText: '#3A1924',
    accentHex: '#B64C6D',
  },
  'midnight-gold': {
    headerBg: '#191D32',
    headerText: '#F6E6BE',
    canvasBg: '#101424',
    senderBubble: '#2D3456',
    senderText: '#F7F1E5',
    recipientBubble: '#202642',
    recipientText: '#F3EDF9',
    accentHex: '#D8B878',
  },
  'lavender-dream': {
    headerBg: '#5C4684',
    headerText: '#FFFFFF',
    canvasBg: '#F4F0FA',
    senderBubble: '#E4D8F8',
    senderText: '#2D2144',
    recipientBubble: '#FFFFFF',
    recipientText: '#2D2144',
    accentHex: '#7A5BB0',
  },
};

const ChatVideoAttachment: React.FC<{ msg: ChatBubbleMessage }> = ({ msg }) => {
  const [resolvedUrl, setResolvedUrl] = useState(msg.mediaServerUrl || msg.mediaUrl || '');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { notifyPlay } = useMediaPlaybackSync(`chat-video-${msg.id}`, videoRef);

  useEffect(() => {
    let active = true;
    let objUrl = '';
    const load = async () => {
      if (msg.hasLocalMediaBlob || (!msg.mediaUrl && !msg.mediaServerUrl)) {
        const blob = await getLocalVideoBlob(msg.id);
        if (blob && active) {
          objUrl = URL.createObjectURL(blob);
          setResolvedUrl(objUrl);
          return;
        }
      }
      if (active) setResolvedUrl(msg.mediaServerUrl || msg.mediaUrl || '');
    };
    void load();
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [msg.id, msg.mediaUrl, msg.mediaServerUrl, msg.hasLocalMediaBlob]);

  if (!resolvedUrl) {
    return (
      <div className="flex h-28 items-center justify-center rounded-xl bg-black/10 text-xs opacity-70">
        <Video className="mr-1.5 h-4 w-4" />
        <span>Video attachment unavailable</span>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      src={resolvedUrl}
      controls
      playsInline
      preload="metadata"
      onPlay={notifyPlay}
      className="max-h-64 w-full rounded-xl bg-black object-contain"
    />
  );
};

export const ChatRoomView: React.FC<Props> = ({
  chat,
  isRecipientView = false,
  sfxVolume = 0.75,
  sfxMuted = false,
  onTriggerEffect,
  onEditChat,
  onBack,
  onClose,
  onOpenPhotoLightbox,
}) => {
  const theme = CHAT_THEMES[chat.theme] || CHAT_THEMES['whatsapp-classic'];
  const [revealedCount, setRevealedCount] = useState<number>(
    chat.presentationMode === 'full-thread' ? chat.messages.length : Math.min(1, chat.messages.length),
  );
  const [activeFunnyMsgId, setActiveFunnyMsgId] = useState<string | null>(null);

  useEffect(() => {
    if (chat.presentationMode === 'full-thread') {
      setRevealedCount(chat.messages.length);
    } else {
      setRevealedCount((prev) => Math.max(Math.min(1, chat.messages.length), Math.min(prev, chat.messages.length)));
    }
  }, [chat.presentationMode, chat.messages.length]);

  const visibleMessages =
    chat.presentationMode === 'step-by-step'
      ? chat.messages.slice(0, revealedCount)
      : chat.messages;

  const hasMoreSteps =
    chat.presentationMode === 'step-by-step' && revealedCount < chat.messages.length;

  const fontSizeClass =
    chat.fontSize === 'sm' ? 'text-xs' : chat.fontSize === 'lg' ? 'text-base' : 'text-sm';

  const handleRevealNextMessage = () => {
    const nextMsg = chat.messages[revealedCount];
    if (!nextMsg) return;
    setRevealedCount((c) => Math.min(chat.messages.length, c + 1));

    if (nextMsg.soundEffect && nextMsg.soundEffect !== 'none') {
      soundSynth.playEffectSound(nextMsg.soundEffect, sfxVolume, sfxMuted);
    } else {
      soundSynth.playEffectSound('chime', sfxVolume * 0.7, sfxMuted);
    }

    if (nextMsg.funnyEffect && nextMsg.funnyEffect !== 'none') {
      setActiveFunnyMsgId(nextMsg.id);
      onTriggerEffect?.('confetti', 50, 45);
      window.setTimeout(() => setActiveFunnyMsgId(null), 1600);
    } else {
      onTriggerEffect?.('hearts', 52, 55);
    }
  };

  const wallpaperStyle: React.CSSProperties =
    chat.wallpaperMode === 'image' && chat.wallpaperValue
      ? {
          backgroundImage: `url("${chat.wallpaperValue}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : chat.wallpaperMode === 'color' && chat.wallpaperValue
        ? { backgroundColor: chat.wallpaperValue }
        : {
            backgroundColor: theme.canvasBg,
            backgroundImage:
              'radial-gradient(circle at 18px 18px, rgba(130, 120, 110, 0.08) 1.5px, transparent 0)',
            backgroundSize: '28px 28px',
          };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="overflow-hidden rounded-3xl border border-[var(--t-gold)]/70 shadow-xl">
        {/* Chat Top Header */}
        <div
          style={{ backgroundColor: theme.headerBg, color: theme.headerText }}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
        >
          <div className="flex items-center gap-2.5 sm:gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to surprise hub"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/15 px-2.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/25"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="ml-1 hidden sm:inline">Back</span>
              </button>
            )}
            {chat.senderAvatarUrl ? (
              <img
                src={chat.senderAvatarUrl}
                alt={chat.senderName || 'Sender'}
                loading="lazy"
                decoding="async"
                className="h-10 w-10 rounded-full border-2 border-white/60 object-cover"
              />
            ) : (
              <div
                style={{ backgroundColor: theme.accentHex }}
                className="flex h-10 w-10 items-center justify-center rounded-full text-white font-semibold shadow-sm"
              >
                {(chat.senderName || 'M').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="font-semibold text-sm sm:text-base leading-tight">
                {chat.title || 'Our Personal Chat'}
              </h3>
              <p className="text-[11px] opacity-80">
                {chat.senderName || 'Creator'} &rarr; {chat.recipientName || 'You'}
                {chat.showTypingIndicator && hasMoreSteps ? ' · typing…' : ' · Keepsake Thread'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isRecipientView && onEditChat && (
              <button
                type="button"
                onClick={onEditChat}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/25"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Chat</span>
              </button>
            )}
            {chat.presentationMode === 'step-by-step' && chat.messages.length > 1 && (
              <button
                type="button"
                onClick={() => setRevealedCount(1)}
                title="Replay chat step-by-step"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs text-white hover:bg-white/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Replay</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close chat room"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Chat Thread Canvas */}
        <div
          style={wallpaperStyle}
          className="min-h-[360px] max-h-[66vh] overflow-y-auto px-3 py-5 sm:px-5 space-y-3"
        >
          {chat.messages.length === 0 ? (
            <div className="mx-auto my-12 max-w-sm rounded-2xl bg-white/90 p-6 text-center shadow-sm">
              <MessageCircle className="mx-auto h-8 w-8 text-[var(--t-gold)]" />
              <p className="mt-2 font-serif text-base font-semibold text-[var(--t-accent)]">
                No Chat Messages Yet
              </p>
              <p className="mt-1 text-xs text-[var(--t-text-muted)]">
                Add WhatsApp-style text bubbles, recorded voice notes, photos, videos, or funny reactions in Chat Studio.
              </p>
              {!isRecipientView && onEditChat && (
                <button
                  type="button"
                  onClick={onEditChat}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Open Chat Builder</span>
                </button>
              )}
            </div>
          ) : (
            visibleMessages.map((msg) => {
              const isSender = msg.senderRole === 'sender';
              const bgColor =
                msg.bubbleColor ||
                (isSender ? theme.senderBubble : theme.recipientBubble);
              const textColor = isSender ? theme.senderText : theme.recipientText;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28 }}
                  className={`flex flex-col ${isSender ? 'items-end' : 'items-start'}`}
                >
                  <div
                    style={{ backgroundColor: bgColor, color: textColor }}
                    className={`relative max-w-[85%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                      isSender ? 'rounded-tr-sm' : 'rounded-tl-sm'
                    }`}
                  >
                    {msg.senderName && (
                      <p className="mb-1 text-[10px] font-bold opacity-70">{msg.senderName}</p>
                    )}

                    {activeFunnyMsgId === msg.id && msg.funnyEffect && msg.funnyEffect !== 'none' && (
                      <div className="mb-2">
                        <FunnyAnimationStage animationId={msg.funnyEffect} />
                      </div>
                    )}

                    {msg.kind === 'sticker' && (
                      <div className="py-1 text-5xl leading-none select-none">
                        {msg.emoji || '💖'}
                      </div>
                    )}

                    {msg.kind === 'photo' && (msg.mediaServerUrl || msg.mediaUrl) && (
                      <div className="relative mb-1.5 overflow-hidden rounded-xl">
                        {onOpenPhotoLightbox ? (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPhotoLightbox(
                                [
                                  {
                                    id: msg.id,
                                    imageUrl: msg.mediaServerUrl || msg.mediaUrl || '',
                                    caption: msg.text || 'Shared chat photo',
                                    dateLabel: msg.timestampLabel || '',
                                  },
                                ],
                                0,
                              )
                            }
                            aria-label="Zoom chat photo"
                            className="group relative block w-full"
                          >
                            <img
                              src={msg.mediaServerUrl || msg.mediaUrl}
                              alt={msg.text || 'Shared chat memory'}
                              loading="lazy"
                              decoding="async"
                              className="max-h-64 w-full object-cover"
                            />
                            <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-white opacity-85 group-hover:opacity-100">
                              <ZoomIn className="h-3 w-3" />
                              <span>Zoom</span>
                            </span>
                          </button>
                        ) : (
                          <img
                            src={msg.mediaServerUrl || msg.mediaUrl}
                            alt={msg.text || 'Shared chat memory'}
                            loading="lazy"
                            decoding="async"
                            className="max-h-64 w-full object-cover"
                          />
                        )}
                      </div>
                    )}

                    {msg.kind === 'video' && (
                      <div className="mb-1.5">
                        <ChatVideoAttachment msg={msg} />
                      </div>
                    )}

                    {msg.kind === 'voice' && (
                      <div className="my-1 min-w-[220px] sm:min-w-[260px]">
                        <VoiceMessagePlayer
                          messageId={msg.id}
                          src={msg.voiceServerUrl || msg.voiceUrl}
                          hasLocalBlob={msg.hasLocalVoiceBlob}
                          durationSec={msg.voiceDurationSec}
                          voiceStyle={msg.voiceStyle}
                          accentColor={theme.accentHex}
                        />
                      </div>
                    )}

                    {msg.text && msg.kind !== 'sticker' && (
                      <p className={`${fontSizeClass} whitespace-pre-wrap leading-relaxed`}>
                        {msg.text}
                      </p>
                    )}

                    <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] opacity-65">
                      {msg.reaction && <span className="text-xs">{msg.reaction}</span>}
                      <span>
                        {msg.timestampLabel ||
                          new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                      </span>
                      {isSender && chat.showDeliveryTicks && (
                        <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}

          {hasMoreSteps && (
            <div className="pt-3 text-center">
              <button
                type="button"
                onClick={handleRevealNextMessage}
                style={{ backgroundColor: theme.accentHex }}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95"
              >
                <Heart className="h-3.5 w-3.5" />
                <span>
                  Reveal Next Message ({revealedCount}/{chat.messages.length})
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Helpful Footer Notice */}
        <div
          style={{ backgroundColor: theme.headerBg, color: theme.headerText }}
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] opacity-90"
        >
          <span className="inline-flex items-center gap-1">
            <ImageIcon className="h-3 w-3" />
            <span>Custom Keepsake Chat Experience (crafted inside Moja App)</span>
          </span>
          <span>
            {chat.messages.length} message{chat.messages.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </div>
  );
};
