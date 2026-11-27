export type ThemeId =
  | 'classic-blush'
  | 'celestial-dreams'
  | 'enchanted-forest'
  | 'art-deco-romance';

export type SectionId =
  | 'home'
  | 'chat'
  | 'messages'
  | 'funny-corner'
  | 'jokes'
  | 'video-gallery'
  | 'music-room'
  | 'gifts'
  | 'secret-letters'
  | 'personal-notes'
  | 'final-surprise';

export type MagicalEffectType =
  | 'hearts'
  | 'balloons'
  | 'fireworks'
  | 'petals'
  | 'roses'
  | 'butterflies'
  | 'confetti'
  | 'ribbons'
  | 'stars'
  | 'sparkles'
  | 'light';

export type SoundEffectId =
  | 'none'
  | 'chime'
  | 'sparkle'
  | 'confetti-pop'
  | 'fireworks'
  | 'romantic-harp'
  | 'playful-boing'
  | 'warm-applause'
  | 'page-unfold'
  | 'cartoon-laugh'
  | 'drum-roll'
  | 'cartoon-whistle'
  | 'comical-surprise'
  | 'horror-creak'
  | 'spooky-whoosh'
  | 'drone-buzz'
  | 'car-rev'
  | 'fairy-dust'
  | 'custom';

export type GiftMoodCategory = 'romantic' | 'funny' | 'horror' | 'magical';

export type SceneObjectType =
  | 'rose-bouquet'
  | 'butterfly'
  | 'hearts'
  | 'luxury-car'
  | 'flying-drone'
  | 'teddy-bear'
  | 'balloons'
  | 'chocolates'
  | 'jewelry-ring'
  | 'cartoon-character'
  | 'spooky-reveal'
  | 'custom-photo';

export type SceneObjectEmergeStyle =
  | 'fly-out'
  | 'pop-up'
  | 'float'
  | 'unfold'
  | 'burst'
  | 'drive-out'
  | 'orbit';

export interface SceneObjectConfig {
  id: string;
  type: SceneObjectType;
  label: string;
  emergeStyle: SceneObjectEmergeStyle;
  positionOffset: { x: number; y: number; z: number };
  scale: number; // 0.4..2.0
  rotationDeg: number; // -180..180
  delaySec: number; // 0..4
  speed: number; // 0.5..2.0
  accentColor?: string;
  messageBadge?: string;
  customImageUrl?: string;
}

export interface SceneTimelineEntry {
  id: string;
  title: string;
  mood: GiftMoodCategory;
  presetId?: string;
  durationSec: number; // 2..20
  transition: 'fade' | 'zoom-burst' | 'curtain' | 'spooky-fog';
  headline: string;
  message: string;
  boxShape: GiftBox3DConfig['boxShape'];
  boxColor: string;
  lidColor: string;
  ribbonColor: string;
  bowColor: string;
  openingStyle: GiftBox3DConfig['openingStyle'];
  soundEffect: SoundEffectId;
  effectIntensity: number; // 0.2..1.0
  objects: SceneObjectConfig[];
}

export interface CinematicSceneConfig {
  autoStartFullscreenOnOpen: boolean;
  allowReplay: boolean;
  fogEnabled: boolean;
  fogIntensity: number; // 0..1
  lightingMood: GiftMoodCategory;
  studioBackdropColor?: string;
  engineSource?: 'rule-based-free' | 'gemini-free-tier' | 'manual';
  inspirationNotes?: string;
}

export type FunnyAnimationId =
  | 'none'
  | 'jack-in-box'
  | 'dancing-character'
  | 'funny-face-surprise'
  | 'slip-bounce-spin'
  | 'flying-objects'
  | 'laughing-chorus'
  | 'playful-pet'
  | 'confetti-blast'
  | 'celebration-dance'
  | 'silly-envelope';

export type FunnyCharacterId =
  | 'giggle-bear'
  | 'bouncing-bunny'
  | 'silly-cat'
  | 'party-duck'
  | 'goofy-star'
  | 'clown-box';

export interface FunnyEffectsConfig {
  enabled: boolean;
  defaultAnimation: FunnyAnimationId;
  character: FunnyCharacterId;
  defaultSound: SoundEffectId;
  speed: number; // 0.6..1.8
  delayBeforeRevealMs: number; // 600..2600
  combineWithLuxury: boolean;
}

export type RevealAnimationStyle =
  | 'box-3d'
  | 'envelope-unseal'
  | 'ribbon-unfold'
  | 'card-flip'
  | 'magic-glow'
  | 'typing-reveal'
  | 'curtain-pop';

export type UniversalEmbedPlatform =
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'pinterest'
  | 'vimeo'
  | 'soundcloud'
  | 'spotify'
  | 'direct-video'
  | 'direct-audio'
  | 'local-media'
  | 'web';

export interface StickerPlacement {
  id: string;
  stickerId: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  scale: number; // 0.4..2.5
  rotation: number; // -180..180 deg
  zIndex: number;
}

export interface LetterDesignConfig {
  envelopeStyle: 'wax-rose' | 'royal-navy' | 'velvet-emerald' | 'champagne-gold' | 'blush-silk';
  envelopeColor: string;
  paperStyle: 'parchment' | 'silk-blush' | 'lavender-mist' | 'midnight-star';
  paperColor: string;
  borderStyle: 'gold-filigree' | 'double-line' | 'floral' | 'none';
  fontFamily: 'serif' | 'sans' | 'script' | 'mono';
  textColor: string;
  textAlign: 'left' | 'center';
  fontSize: 'sm' | 'md' | 'lg';
  backgroundImageUrl?: string;
}

export interface ButtonCustomConfig {
  label?: string;
  color?: string;
  shape?: 'pill' | 'rounded' | 'luxury-frame';
  icon?: 'gift' | 'mail' | 'heart' | 'sparkles' | 'play' | 'laugh';
  animation?: 'pulse' | 'shimmer' | 'float' | 'none';
}

export interface ItemOpenConfig {
  animation?: RevealAnimationStyle;
  soundEffect?: SoundEffectId;
  soundTiming?: 'on-open' | 'manual' | 'none';
  customAudioUrl?: string;
  customAudioServerUrl?: string;
  hasLocalAudioBlob?: boolean;
  sfxVolume?: number;
  button?: ButtonCustomConfig;
  letterStyle?: LetterDesignConfig;
  typingReveal?: boolean;
  funnyAnimation?: FunnyAnimationId;
  funnyCharacter?: FunnyCharacterId;
  funnySpeed?: number;
  funnySound?: SoundEffectId;
  funnyDelayReveal?: boolean;
}

export interface GiftBox3DConfig {
  templateId:
    | 'luxury-3d'
    | 'romantic-garden'
    | 'flower-box'
    | 'surprise-box'
    | 'mystery-box'
    | 'birthday'
    | 'funny'
    | 'horror-box'
    | 'fantasy'
    | 'golden'
    | 'memories'
    | 'custom';
  boxShape:
    | 'classic-square'
    | 'tall-hatbox'
    | 'treasure-chest'
    | 'heart-keepsake'
    | 'flower-hatbox'
    | 'horror-mystery-chest';
  boxColor: string;
  lidColor: string;
  ribbonColor: string;
  bowColor: string;
  pattern: 'solid-satin' | 'damask-gold' | 'polka-dots' | 'stripes' | 'starlight';
  decorationStyle?: 'classic-bow' | 'rose-crest' | 'bat-seal' | 'star-crest' | 'clown-spring' | 'ribbon-locks';
  openingStyle: 'lid-lift' | 'ribbon-untie-pop' | 'treasure-hinge' | 'floating-spin';
  revealParticles: MagicalEffectType[];
  openSound: SoundEffectId;
  openButtonLabel?: string;
  lightweightMode?: boolean;
  funnyCharacter?: FunnyCharacterId;
  funnyPopOut?: boolean;
  mood?: GiftMoodCategory;
  animationSpeed?: number; // 0.5..2.0
  effectIntensity?: number; // 0.2..1.0
  sceneObjects?: SceneObjectConfig[];
}

export interface CelebrationEffectsConfig {
  petals: boolean;
  roses: boolean;
  butterflies: boolean;
  hearts: boolean;
  balloons: boolean;
  confetti: boolean;
  fireworks: boolean;
  sparkles: boolean;
  ribbons: boolean;
  intensity: 'gentle' | 'balanced' | 'festive';
  lightweightMode: boolean;
}

export interface BackgroundCustomConfig {
  mode: 'theme' | 'gallery' | 'color' | 'image' | 'video';
  presetId?: string;
  color?: string;
  gradient?: string;
  mediaUrl?: string;
  serverUrl?: string;
  hasLocalBlob?: boolean;
  brightness: number; // 40..130
  blur: number; // 0..16
  opacity: number; // 15..100
  position: 'center' | 'top' | 'bottom';
}

export interface CreatorIntroVideo {
  enabled: boolean;
  title: string;
  message?: string;
  url: string;
  serverUrl?: string;
  hasLocalBlob?: boolean;
  trimStartSec?: number;
  trimEndSec?: number;
  captionOverlay?: string;
  frameStyle?: 'none' | 'gold-luxury' | 'polaroid' | 'romantic-rose';
  musicUrl?: string;
  videoVolume?: number;
  musicVolume?: number;
}

export interface WelcomeSettings {
  title: string;
  subtitle: string;
  recipientName?: string;
  creatorName?: string;
  purpose?: string;
  coverImageUrl?: string;
  preferredSlug?: string;
  introVideo?: CreatorIntroVideo;
}

export type CustomSectionType =
  | 'mixed'
  | 'messages'
  | 'photos'
  | 'videos'
  | 'music'
  | 'notes'
  | 'gifts';

export type CustomSectionItemType =
  | 'message'
  | 'photo'
  | 'video'
  | 'track'
  | 'note'
  | 'embed'
  | 'funny';

export interface CustomSectionItem {
  id: string;
  itemType: CustomSectionItemType;
  title: string;
  body?: string;
  url?: string;
  serverUrl?: string;
  embedUrl?: string;
  embedPlatform?: UniversalEmbedPlatform;
  thumbnailUrl?: string;
  sourceType?: 'url' | 'local' | 'youtube' | 'embed';
  artist?: string;
  hasLocalBlob?: boolean;
  stickers?: StickerPlacement[];
  openConfig?: ItemOpenConfig;
  originalImageUrl?: string;
  editRecipe?: PhotoEditAdjustments;
  viewerBackground?: PhotoViewerBackground;
  createdAt: string;
}

export interface CustomGiftSection {
  id: string;
  name: string;
  description: string;
  sectionType: CustomSectionType;
  items: CustomSectionItem[];
  enabled: boolean;
  createdAt: string;
}

export interface TextEntry {
  id: string;
  title: string;
  body: string;
  tag?: string;
  stickers?: StickerPlacement[];
  openConfig?: ItemOpenConfig;
  createdAt: string;
}

export type PhotoFilterId =
  | 'natural'
  | 'portrait'
  | 'cinematic'
  | 'vintage'
  | 'bw'
  | 'warm'
  | 'cool'
  | 'romantic'
  | 'luxury'
  | 'dreamy'
  | 'birthday'
  | 'bright'
  | 'soft'
  | 'artistic';

export interface PhotoEditAdjustments {
  filterId: PhotoFilterId;
  filterIntensity: number; // 0..100
  brightness: number; // -100..100
  contrast: number; // -100..100
  exposure: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  sharpness: number; // 0..100
  vignette: number; // 0..100
  backgroundBlur: number; // 0..100 portrait center-sharp bokeh
  rotationDeg: 0 | 90 | 180 | 270;
  straightenDeg: number; // -45..45
  flipH: boolean;
  flipV: boolean;
  crop: {
    x: number; // 0..1
    y: number; // 0..1
    width: number; // 0.05..1
    height: number; // 0.05..1
  };
}

export interface PhotoViewerBackground {
  mode: 'dark' | 'color' | 'gradient' | 'image';
  color?: string;
  gradient?: string;
  imageUrl?: string;
  animation?: 'none' | 'gentle-zoom' | 'floating-glow';
}

export type GiftPrivacyMode = 'public-link' | 'passcode' | 'private';

export interface PhotoEntry {
  id: string;
  caption: string;
  imageUrl: string;
  originalImageUrl?: string;
  editRecipe?: PhotoEditAdjustments;
  viewerBackground?: PhotoViewerBackground;
  dateLabel: string;
  stickers?: StickerPlacement[];
}

export type VideoSourceType = 'youtube' | 'url' | 'local' | 'embed';

export interface VideoEntry {
  id: string;
  title: string;
  description: string;
  category: string;
  sourceType: VideoSourceType;
  embedPlatform?: UniversalEmbedPlatform;
  url: string;
  serverUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  hasLocalBlob?: boolean;
  openConfig?: ItemOpenConfig;
  createdAt: string;
}

export type AudioSourceType = 'url' | 'local' | 'youtube';

export interface TrackEntry {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  serverUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  sourceType?: AudioSourceType;
  hasLocalBlob?: boolean;
  artworkUrl?: string;
  createdAt: string;
}

export type GiftTheme = 'blush' | 'burgundy' | 'lavender' | 'ivory';

export interface GiftBoxEntry {
  id: string;
  label: string;
  theme: GiftTheme;
  message: string;
  imageUrl?: string;
  stickers?: StickerPlacement[];
  openConfig?: ItemOpenConfig;
}

export interface SecretLetterEntry {
  id: string;
  title: string;
  recipient: string;
  sender: string;
  body: string;
  dateLabel: string;
  sealInitials: string;
  stickers?: StickerPlacement[];
  letterStyle?: LetterDesignConfig;
  openConfig?: ItemOpenConfig;
}

export type NoteDesignStyle = 'parchment' | 'blush' | 'lavender' | 'botanical';
export type NoteEntryType = 'note' | 'poetry';

export interface PersonalNoteEntry {
  id: string;
  title: string;
  body: string;
  designStyle: NoteDesignStyle;
  entryType?: NoteEntryType;
  stickers?: StickerPlacement[];
  openConfig?: ItemOpenConfig;
  updatedAt: string;
}

export interface FinalSurpriseSettings {
  headline: string;
  message: string;
  closingMessage?: string;
  allowReplay?: boolean;
}

export interface SoundSettings {
  volume: number;
  muted: boolean;
  chimesEnabled: boolean;
  backgroundPlaying: boolean;
  customAmbientUrl: string;
  autoPlayEnabled?: boolean;
  backgroundTrackId?: string;
  backgroundTrackTitle?: string;
  sfxVolume?: number;
}

export type SurpriseStepKind =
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
  | 'stickers'
  | 'chat';

export interface SurpriseStepItem {
  id: string;
  kind: SurpriseStepKind;
  targetId: string;
  enabled: boolean;
}

export interface CreatorReply {
  message: string;
  repliedAt: string;
}

export interface ResponsePoetryOrJokeEntry {
  id: string;
  type: 'poetry' | 'joke';
  title: string;
  body: string;
}

export interface DigitalGiftChoice {
  id: string;
  label: string;
  emoji: string;
  message: string;
}

export interface SurpriseResponseDraft {
  responderName: string;
  rating: number | null;
  reviewMessage: string;
  thankYouMessage: string;
  stickers: string[];
  poetryOrJokes: ResponsePoetryOrJokeEntry[];
  photos: PhotoEntry[];
  videos: VideoEntry[];
  tracks: TrackEntry[];
  digitalGift: DigitalGiftChoice | null;
}

export interface SurpriseResponseDTO extends SurpriseResponseDraft {
  id: string;
  surpriseId: string;
  createdAt: string;
  updatedAt: string;
  readByCreator: boolean;
  creatorReply: CreatorReply | null;
}

export type ChatThemeId =
  | 'whatsapp-classic'
  | 'romantic-rose'
  | 'midnight-gold'
  | 'lavender-dream';

export interface ChatBubbleMessage {
  id: string;
  senderRole: 'sender' | 'recipient';
  senderName: string;
  kind: 'text' | 'voice' | 'photo' | 'video' | 'sticker';
  text?: string;
  timestampLabel?: string;
  bubbleColor?: string;
  voiceUrl?: string;
  voiceServerUrl?: string;
  hasLocalVoiceBlob?: boolean;
  voiceDurationSec?: number;
  voiceStyle?: 'classic-wave' | 'pulse-bars' | 'heart-beat';
  mediaUrl?: string;
  mediaServerUrl?: string;
  hasLocalMediaBlob?: boolean;
  stickerId?: string;
  emoji?: string;
  reaction?: string;
  funnyEffect?: FunnyAnimationId;
  soundEffect?: SoundEffectId;
  createdAt: string;
}

export interface ChatExperienceConfig {
  enabled: boolean;
  title: string;
  senderName: string;
  recipientName: string;
  senderAvatarUrl?: string;
  recipientAvatarUrl?: string;
  theme: ChatThemeId;
  wallpaperMode: 'pattern' | 'color' | 'image';
  wallpaperValue?: string;
  fontSize: 'sm' | 'md' | 'lg';
  presentationMode: 'step-by-step' | 'full-thread';
  showTypingIndicator: boolean;
  showDeliveryTicks: boolean;
  openAnimation: RevealAnimationStyle | FunnyAnimationId;
  messages: ChatBubbleMessage[];
}

export interface AppBrandingConfig {
  appName: string;
  packageId: string;
  serverOrigin: string;
}

export interface GiftStoreState {
  theme: ThemeId;
  welcome: WelcomeSettings;
  customSections?: CustomGiftSection[];
  messages: TextEntry[];
  funnyQuestions: TextEntry[];
  jokes: TextEntry[];
  photos: PhotoEntry[];
  videos: VideoEntry[];
  tracks: TrackEntry[];
  gifts: GiftBoxEntry[];
  secretLetters: SecretLetterEntry[];
  personalNotes: PersonalNoteEntry[];
  stickers?: string[];
  finalSurprise: FinalSurpriseSettings;
  sound: SoundSettings;
  stepOrder?: SurpriseStepItem[];
  background?: BackgroundCustomConfig;
  giftBox3D?: GiftBox3DConfig;
  effects?: CelebrationEffectsConfig;
  letterStudioDefault?: LetterDesignConfig;
  funnyMode?: FunnyEffectsConfig;
  chatExperience?: ChatExperienceConfig;
  appBranding?: AppBrandingConfig;
  privacy?: {
    mode: GiftPrivacyMode;
    passcodeHint?: string;
  };
  cinematicTimeline?: SceneTimelineEntry[];
  cinematicSettings?: CinematicSceneConfig;
  lightweightMode?: boolean;
}

export interface LocalGiftProject {
  id: string;
  ownerUid?: string;
  name: string;
  title?: string;
  recipientName?: string;
  status: 'draft' | 'published';
  archived?: boolean;
  archivedAt?: string | null;
  remoteId?: string | null;
  slug?: string | null;
  publishedId?: string | null;
  publishedSlug?: string | null;
  editToken?: string | null;
  shareUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  store: GiftStoreState;
}

export type WorkspaceColorMode = 'light' | 'dark' | 'system';

export type AppLanguageCode = 'en' | 'ur' | 'ar' | 'es' | 'fr';

export type WorkspaceRouteId =
  | 'home'
  | 'new-project'
  | 'projects-all'
  | 'projects-recent'
  | 'projects-archived'
  | 'saved-gifts'
  | 'generated-links'
  | 'conversations'
  | 'search'
  | 'gift-studio'
  | 'photo-editor'
  | 'video-studio'
  | 'audio-studio'
  | 'media-library'
  | 'contacts-links'
  | 'settings';

export interface UserPrivateProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
  themePreset: ThemeId;
  colorMode: WorkspaceColorMode;
  language: AppLanguageCode;
  notificationsEnabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserContact {
  id: string;
  ownerUid: string;
  name: string;
  relationship: string;
  email: string;
  phone: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SavedLinkCategory = 'media' | 'generated-gift' | 'reference';

export interface UserSavedLink {
  id: string;
  ownerUid: string;
  title: string;
  url: string;
  platform: string;
  category: SavedLinkCategory;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type MediaRefKind = 'photo' | 'video' | 'audio' | 'background' | 'template';

export interface UserMediaRef {
  id: string;
  ownerUid: string;
  title: string;
  kind: MediaRefKind;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAppConfig {
  id: 'public';
  ownerUid: string;
  announcementBanner: string;
  maintenanceNotice: string;
  maintenanceMode: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type BackupBundleKind =
  | 'moja-full-backup'
  | 'moja-single-surprise'
  | 'moja-single-item';

export interface SingleItemBackupPayload {
  itemType:
    | 'theme'
    | 'custom-section'
    | 'message'
    | 'funny'
    | 'joke'
    | 'photo'
    | 'video'
    | 'track'
    | 'gift'
    | 'letter'
    | 'note';
  label: string;
  data: unknown;
}

export interface BackupBundle {
  kind: BackupBundleKind;
  version: 2;
  app: 'The Magical Gift';
  exportedAt: string;
  surpriseId?: string | null;
  surpriseTitle?: string;
  workspace?: GiftStoreState;
  surprises?: Array<{
    id?: string;
    title: string;
    surprise: GiftStoreState;
  }>;
  item?: SingleItemBackupPayload;
  mediaDataUrls?: Record<string, string>;
}
