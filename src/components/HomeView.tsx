import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Archive,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cookie,
  Download,
  Gift,
  Heart,
  Inbox,
  ListOrdered,
  Maximize2,
  Palette,
  Play,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  CustomSectionItem,
  GiftStoreState,
  MagicalEffectType,
  PhotoEntry,
  SectionId,
} from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { BotanicalRose, SectionCustomIcon } from './LuxuryIcons';
import { ThemeCornerOrnament, ThemeHeroEmblem } from './ThemeDecorations';
import { GiftSetupSection } from './GiftSetupSection';
import { CustomSectionsBuilder } from './CustomSectionsBuilder';

interface CardDefinition {
  id: Exclude<SectionId, 'home'>;
  title: string;
  subtitle: string;
  effect: MagicalEffectType;
  getCountLabel: (state: GiftStoreState) => string;
}

const plural = (n: number, singular: string, pluralWord = `${singular}s`) =>
  `${n} ${n === 1 ? singular : pluralWord}`;

export const SECTION_CARDS: CardDefinition[] = [
  {
    id: 'messages',
    title: 'Messages & Photos',
    subtitle: 'Personal messages and cherished photo memories you add.',
    effect: 'hearts',
    getCountLabel: (s) =>
      `${plural(s.messages.length, 'message')} · ${plural(s.photos.length, 'photo')}`,
  },
  {
    id: 'funny-corner',
    title: 'Funny Corner',
    subtitle: 'Playful prompts and lighthearted questions written by you.',
    effect: 'balloons',
    getCountLabel: (s) => plural(s.funnyQuestions.length, 'question'),
  },
  {
    id: 'jokes',
    title: 'Jokes',
    subtitle: 'Your own inside jokes and favorite moments to share.',
    effect: 'sparkles',
    getCountLabel: (s) => plural(s.jokes.length, 'joke'),
  },
  {
    id: 'video-gallery',
    title: 'Video Gallery',
    subtitle: 'Curate YouTube links, MP4 URLs, or upload personal video clips.',
    effect: 'stars',
    getCountLabel: (s) => plural(s.videos.length, 'video'),
  },
  {
    id: 'music-room',
    title: 'Music Room',
    subtitle: 'Add authorized tracks, play controls, and sound visualizer.',
    effect: 'light',
    getCountLabel: (s) => plural(s.tracks.length, 'song'),
  },
  {
    id: 'gifts',
    title: 'Gift Boxes',
    subtitle: 'Four 3D interactive boxes waiting for your custom gift reveals.',
    effect: 'balloons',
    getCountLabel: (s) =>
      `${s.gifts.filter((g) => g.message.trim().length > 0).length} of ${s.gifts.length} prepared`,
  },
  {
    id: 'secret-letters',
    title: 'Secret Letters',
    subtitle: 'Wax-sealed envelopes with cream stationery paper.',
    effect: 'petals',
    getCountLabel: (s) => plural(s.secretLetters.length, 'letter'),
  },
  {
    id: 'personal-notes',
    title: 'Notes & Poetry',
    subtitle: 'Pastel keepsake notes and heartfelt poetry styled on fine stationery.',
    effect: 'stars',
    getCountLabel: (s) => {
      const poems = s.personalNotes.filter((n) => n.entryType === 'poetry').length;
      const notes = s.personalNotes.length - poems;
      if (poems > 0 && notes > 0) return `${plural(notes, 'note')} · ${plural(poems, 'poem')}`;
      if (poems > 0) return plural(poems, 'poem');
      return plural(notes, 'note');
    },
  },
  {
    id: 'chat',
    title: 'Personal Chat',
    subtitle: 'Interactive WhatsApp-style messages, voice notes, stickers, and video replies.',
    effect: 'hearts',
    getCountLabel: (s) => plural(s.chatExperience?.messages?.length ?? 0, 'chat message'),
  },
  {
    id: 'final-surprise',
    title: 'Final Surprise',
    subtitle: 'Golden heart centerpiece with your grand finale message.',
    effect: 'fireworks',
    getCountLabel: (s) =>
      s.finalSurprise.message.trim() ? 'Message ready' : 'Awaiting your message',
  },
];

export function isClassicCardPopulated(
  id: Exclude<SectionId, 'home'>,
  s: GiftStoreState,
): boolean {
  switch (id) {
    case 'messages':
      return s.messages.length > 0 || s.photos.length > 0;
    case 'funny-corner':
      return s.funnyQuestions.length > 0;
    case 'jokes':
      return s.jokes.length > 0;
    case 'video-gallery':
      return s.videos.length > 0;
    case 'music-room':
      return s.tracks.length > 0;
    case 'gifts':
      return s.gifts.some((g) => g.message.trim().length > 0 || Boolean(g.imageUrl?.trim()));
    case 'secret-letters':
      return s.secretLetters.length > 0;
    case 'personal-notes':
      return s.personalNotes.length > 0;
    case 'chat':
      return Boolean(s.chatExperience?.enabled && (s.chatExperience.messages?.length ?? 0) > 0);
    case 'final-surprise':
      return s.finalSurprise.message.trim().length > 0;
  }
}

interface Props {
  store: GiftStoreState;
  setStore?: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  onOpenSection: (section: SectionId, effect: MagicalEffectType, e?: React.MouseEvent) => void;
  onOpenCustomSection?: (customSectionId: string, e?: React.MouseEvent) => void;
  onOpenContentManager: () => void;
  onOpenThemeSwitcher: () => void;
  onOpenFullscreenCinema?: () => void;
  onOpenShareModal: () => void;
  onReplayWelcome: () => void;
  onOpenBackup?: () => void;
  onOpenStepsBuilder?: () => void;
  onOpenStepByStepPreview?: () => void;
  onOpenPhotoLightbox?: (photos: PhotoEntry[], index: number) => void;
  onOpenCustomPhotoEditor?: (sectionId: string, item: CustomSectionItem) => void;
  onMediaPlaybackStart?: () => void;
  triggerEffect?: (type: MagicalEffectType, x?: number, y?: number) => void;
  readOnly?: boolean;
  activeSurpriseId?: string | null;
  activeSurpriseSlug?: string | null;
  onOpenInbox?: () => void;
  unreadResponseCount?: number;
  hasPublishedSurprises?: boolean;
  onOpenCompletion?: () => void;
  hasSentResponse?: boolean;
  creatorReplyMessage?: string | null;
  onOpenAccount?: () => void;
  onOpenPrivacy?: () => void;
  onOpenInstallPage?: () => void;
}

export const HomeView: React.FC<Props> = ({
  store,
  setStore,
  onOpenSection,
  onOpenCustomSection,
  onOpenContentManager,
  onOpenThemeSwitcher,
  onOpenFullscreenCinema,
  onOpenShareModal,
  onReplayWelcome,
  onOpenBackup,
  onOpenStepsBuilder,
  onOpenStepByStepPreview,
  onOpenPhotoLightbox,
  onOpenCustomPhotoEditor,
  onMediaPlaybackStart,
  triggerEffect,
  readOnly = false,
  activeSurpriseId = null,
  activeSurpriseSlug = null,
  onOpenInbox,
  unreadResponseCount = 0,
  hasPublishedSurprises = false,
  onOpenCompletion,
  hasSentResponse = false,
  creatorReplyMessage = null,
  onOpenAccount,
  onOpenPrivacy,
  onOpenInstallPage,
}) => {
  const { user } = useFirebaseAuth();

  const recipient = store.welcome.recipientName?.trim();
  const creator = store.welcome.creatorName?.trim();
  const purpose = store.welcome.purpose?.trim();
  const coverImageUrl = store.welcome.coverImageUrl?.trim();
  const stickers = store.stickers ?? [];
  const customSections = (store.customSections ?? []).filter(
    (sec) => sec.enabled !== false && (sec.items.length > 0 || sec.description.trim().length > 0),
  );
  const populatedClassicCards = SECTION_CARDS.filter((card) =>
    isClassicCardPopulated(card.id, store),
  );
  const [showClassicRooms, setShowClassicRooms] = useState(
    () => populatedClassicCards.length > 0 && (store.customSections ?? []).length === 0,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Editorial Hero Invitation Banner */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="vellum-card relative overflow-hidden rounded-3xl px-6 py-9 sm:px-10 sm:py-11"
      >
        <ThemeCornerOrnament
          theme={store.theme}
          className="pointer-events-none absolute left-2.5 top-2.5 h-6 w-6 opacity-85 sm:left-4 sm:top-4 sm:h-8 sm:w-8"
        />
        <ThemeCornerOrnament
          theme={store.theme}
          className="pointer-events-none absolute right-2.5 top-2.5 h-6 w-6 rotate-90 opacity-85 sm:right-4 sm:top-4 sm:h-8 sm:w-8"
        />
        <ThemeCornerOrnament
          theme={store.theme}
          className="pointer-events-none absolute bottom-2.5 left-2.5 h-6 w-6 -rotate-90 opacity-85 sm:bottom-4 sm:left-4 sm:h-8 sm:w-8"
        />
        <ThemeCornerOrnament
          theme={store.theme}
          className="pointer-events-none absolute bottom-2.5 right-2.5 h-6 w-6 rotate-180 opacity-85 sm:bottom-4 sm:right-4 sm:h-8 sm:w-8"
        />

        <div className="grid items-center gap-8 pt-2 sm:pt-0 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-[var(--t-secondary)]">
              {recipient || creator
                ? `${recipient ? `For ${recipient}` : 'Personalized Keepsake'}${
                    recipient && creator ? ' · ' : ''
                  }${creator ? `From ${creator}` : ''}`
                : 'Curated Keepsake Sanctuary'}
            </p>
            {purpose && (
              <p className="mt-1 font-serif text-sm italic font-medium text-[var(--t-accent)] opacity-85">
                {purpose}
              </p>
            )}
            <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-[var(--t-accent)] sm:text-5xl">
              {store.welcome.title}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--t-text-muted)]">
              {store.welcome.subtitle ||
                (readOnly
                  ? 'Select any gift section below to unwrap each keepsake crafted specially for you.'
                  : 'Craft your gift details below, add custom keepsake sections, and publish a private recipient link anytime.')}
            </p>

            {stickers.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {stickers.map((sym, idx) => (
                  <span
                    key={`${sym}-${idx}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-base shadow-xs"
                  >
                    {sym}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-xs transition hover:opacity-90"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>{activeSurpriseId ? 'Share / Update Link' : 'Create Surprise'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenContentManager}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span>Content &amp; Add-ons</span>
                  </button>

                  {onOpenStepByStepPreview && (
                    <button
                      type="button"
                      data-testid="home-preview-steps-btn"
                      onClick={onOpenStepByStepPreview}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:bg-[var(--t-surface-soft)]"
                    >
                      <Play className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>Preview Step-by-Step</span>
                    </button>
                  )}

                  {onOpenFullscreenCinema && (
                    <button
                      type="button"
                      data-testid="home-cinema-btn"
                      onClick={onOpenFullscreenCinema}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
                    >
                      <Maximize2 className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>3D Gift Cinema</span>
                    </button>
                  )}

                  {onOpenStepsBuilder && (
                    <button
                      type="button"
                      data-testid="home-steps-btn"
                      onClick={onOpenStepsBuilder}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
                    >
                      <ListOrdered className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Surprise Order</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="home-theme-btn"
                    onClick={onOpenThemeSwitcher}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
                  >
                    <Palette className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span>Themes</span>
                  </button>

                  {(hasPublishedSurprises || unreadResponseCount > 0) && onOpenInbox && (
                    <button
                      type="button"
                      onClick={onOpenInbox}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:bg-[var(--t-surface-soft)]"
                    >
                      <Inbox className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>
                        Inbox{unreadResponseCount > 0 ? ` · ${unreadResponseCount} New` : ''}
                      </span>
                    </button>
                  )}
                </>
              )}

              {readOnly && onOpenFullscreenCinema && (
                <button
                  type="button"
                  data-testid="recipient-replay-cinema-btn"
                  onClick={onOpenFullscreenCinema}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-5 py-3 text-sm font-semibold text-[var(--t-accent)] shadow-sm transition hover:bg-[var(--t-surface-soft)]"
                >
                  <Maximize2 className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>Replay 3D Gift Cinema</span>
                </button>
              )}
              {readOnly && onOpenStepByStepPreview && (
                <button
                  type="button"
                  onClick={onOpenStepByStepPreview}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-5 py-3 text-sm font-semibold text-[var(--t-accent)] shadow-sm transition hover:bg-[var(--t-surface-soft)]"
                >
                  <Play className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>Open Step-by-Step Journey</span>
                </button>
              )}
              {readOnly && onOpenCompletion && (
                <button
                  type="button"
                  onClick={onOpenCompletion}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-accent)] px-5 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
                >
                  <Heart className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>
                    {hasSentResponse
                      ? 'View or Edit Your Response ❤️'
                      : 'Finish Surprise & Send Response ❤️'}
                  </span>
                </button>
              )}
              {readOnly && onOpenBackup && (
                <button
                  type="button"
                  data-testid="home-backup-btn"
                  onClick={onOpenBackup}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
                >
                  <Archive className="h-4 w-4 text-[var(--t-secondary)]" />
                  <span>Backup &amp; Restore</span>
                </button>
              )}
              <button
                type="button"
                onClick={onReplayWelcome}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
              >
                <Gift className="h-4 w-4" />
                <span>Replay Intro</span>
              </button>
            </div>

            {readOnly && creatorReplyMessage && (
              <div className="mt-5 rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-5 py-3.5 text-left shadow-xs">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                  <span>Reply from {creator || 'the Creator'}</span>
                </p>
                <p className="mt-1 font-serif text-base italic text-[var(--t-accent)]">
                  {creatorReplyMessage}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-center lg:col-span-4">
            {coverImageUrl ? (
              <div className="relative overflow-hidden rounded-2xl border border-[var(--t-gold)]/70 bg-[var(--t-surface)] shadow-md">
                <img
                  src={coverImageUrl}
                  alt={store.welcome.title || 'Gift cover'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-48 w-56 object-cover sm:h-52 sm:w-64"
                />
              </div>
            ) : (
              <div className="relative flex items-center justify-center">
                <div
                  style={{ backgroundColor: 'var(--t-surface-soft)' }}
                  className="absolute -inset-6 rounded-full blur-2xl"
                  aria-hidden="true"
                />
                <ThemeHeroEmblem
                  theme={store.theme}
                  className="animate-gentle-float relative h-32 w-32 sm:h-36 sm:w-36"
                />
                <BotanicalRose className="absolute -bottom-2 -right-3 h-12 w-12" />
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* CREATOR WORKSPACE: Personalized Gift Setup + Dynamic Custom Gift Sections Builder */}
      {!readOnly && setStore && (
        <>
          <GiftSetupSection
            store={store}
            setStore={setStore}
            activeSurpriseId={activeSurpriseId}
            activeSurpriseSlug={activeSurpriseSlug}
            onOpenShareModal={onOpenShareModal}
            onOpenThemeSwitcher={onOpenThemeSwitcher}
          />

          <CustomSectionsBuilder
            store={store}
            setStore={setStore}
            onOpenPhotoLightbox={(photos, idx) => onOpenPhotoLightbox?.(photos, idx)}
            onOpenPhotoEditor={onOpenCustomPhotoEditor}
            onMediaPlaybackStart={onMediaPlaybackStart}
            triggerEffect={triggerEffect}
          />
        </>
      )}

      {/* RECIPIENT / EXPLORE VIEW: Show sender's Custom Sections in exact order + populated Classic Sections */}
      {readOnly && (
        <section className="mt-12" aria-labelledby="recipient-sections-heading">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--t-border)] pb-4">
            <div>
              <h2
                id="recipient-sections-heading"
                className="font-serif text-3xl font-semibold text-[var(--t-accent)]"
              >
                Your Surprise Chapters
              </h2>
              <p className="mt-1 text-sm text-[var(--t-text-muted)]">
                Open each chapter prepared specially for {recipient || 'you'}.
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {customSections.map((sec, index) => (
              <motion.button
                key={sec.id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: index * 0.04 }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.985 }}
                onClick={(e) => onOpenCustomSection?.(sec.id, e)}
                data-testid={`recipient-custom-card-${sec.id}`}
                className="vellum-card gold-animated-border group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] shadow-xs">
                      <Sparkles className="h-5 w-5 text-[var(--t-secondary)]" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--t-secondary)] opacity-75 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100" />
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    {sec.name}
                  </h3>
                  {sec.description && (
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--t-text-muted)]">
                      {sec.description}
                    </p>
                  )}
                </div>
                <div className="mt-5 border-t border-[var(--t-border)] pt-3 text-xs font-medium text-[var(--t-text-muted)]">
                  {plural(sec.items.length, 'item')}
                </div>
              </motion.button>
            ))}

            {populatedClassicCards.map((card, index) => (
              <motion.button
                key={card.id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: (customSections.length + index) * 0.04 }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.985 }}
                onClick={(e) => onOpenSection(card.id, card.effect, e)}
                className="vellum-card gold-animated-border group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] shadow-xs">
                      <SectionCustomIcon
                        section={card.id}
                        className="h-5 w-5 text-[var(--t-secondary)]"
                      />
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--t-secondary)] opacity-75 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100" />
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--t-text-muted)]">
                    {card.subtitle}
                  </p>
                </div>
                <div className="mt-5 border-t border-[var(--t-border)] pt-3 text-xs font-medium text-[var(--t-text-muted)]">
                  {card.getCountLabel(store)}
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {/* CREATOR OPTIONAL CLASSIC ROOMS COLLAPSIBLE */}
      {!readOnly && (
        <section className="mt-10" aria-labelledby="classic-rooms-toggle">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3.5">
            <div>
              <h2
                id="classic-rooms-toggle"
                className="font-serif text-xl font-semibold text-[var(--t-accent)]"
              >
                Optional Classic Keepsake Rooms
              </h2>
              <p className="text-xs text-[var(--t-text-muted)]">
                {populatedClassicCards.length > 0
                  ? `${populatedClassicCards.length} classic room${
                      populatedClassicCards.length === 1 ? '' : 's'
                    } currently have content.`
                  : 'Need 3D Gift Boxes, Wax-Sealed Letters, Music Room, or Video Gallery? Open classic rooms anytime.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="toggle-classic-rooms-btn"
              onClick={() => setShowClassicRooms((prev) => !prev)}
              aria-expanded={showClassicRooms}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <span>{showClassicRooms ? 'Hide Classic Rooms' : 'Show Classic Rooms'}</span>
              {showClassicRooms ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {showClassicRooms && (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {SECTION_CARDS.map((card, index) => (
                <motion.button
                  key={card.id}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.03 }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={(e) => onOpenSection(card.id, card.effect, e)}
                  className="vellum-card gold-animated-border group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] shadow-xs transition-transform duration-200 group-hover:scale-105">
                        <SectionCustomIcon
                          section={card.id}
                          className="h-5 w-5 text-[var(--t-secondary)]"
                        />
                      </div>
                      <ArrowRight className="h-4 w-4 text-[var(--t-secondary)] opacity-75 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100" />
                    </div>

                    <h3 className="mt-5 font-serif text-2xl font-semibold text-[var(--t-accent)]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--t-text-muted)]">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[var(--t-border)] pt-3 text-xs font-medium text-[var(--t-text-muted)]">
                    {card.getCountLabel(store)}
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Compact Account & Privacy Strip */}
      {(onOpenAccount || onOpenPrivacy || onOpenInstallPage) && (
        <section className="mt-10 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[var(--t-text-muted)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--t-gold)]" />
              <span>
                {user
                  ? `Signed in with Google (${user.email || user.displayName}) · Private UID data isolation active.`
                  : 'Private browser workspace · Sign in with Google to isolate & sync your personal account across devices.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenAccount && (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>{user ? 'Google Account' : 'Continue with Google'}</span>
                </button>
              )}
              {onOpenInstallPage && (
                <button
                  type="button"
                  onClick={onOpenInstallPage}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>Install Moja App</span>
                </button>
              )}
              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <Cookie className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>Privacy &amp; Data</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
