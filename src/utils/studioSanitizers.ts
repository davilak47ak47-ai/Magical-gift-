import type {
  AppBrandingConfig,
  BackgroundCustomConfig,
  ButtonCustomConfig,
  CelebrationEffectsConfig,
  ChatBubbleMessage,
  ChatExperienceConfig,
  ChatThemeId,
  CinematicSceneConfig,
  CreatorIntroVideo,
  FunnyAnimationId,
  FunnyCharacterId,
  FunnyEffectsConfig,
  GiftBox3DConfig,
  GiftMoodCategory,
  GiftPrivacyMode,
  ItemOpenConfig,
  LetterDesignConfig,
  MagicalEffectType,
  PhotoEditAdjustments,
  PhotoFilterId,
  PhotoViewerBackground,
  RevealAnimationStyle,
  SceneObjectConfig,
  SceneObjectEmergeStyle,
  SceneObjectType,
  SceneTimelineEntry,
  SoundEffectId,
  StickerPlacement,
} from '../types/gift.ts';
import {
  BUILTIN_BACKGROUND_PRESETS,
  DEFAULT_APP_BRANDING,
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_CELEBRATION_EFFECTS,
  DEFAULT_CHAT_EXPERIENCE,
  DEFAULT_CINEMATIC_SETTINGS,
  DEFAULT_FUNNY_MODE_CONFIG,
  DEFAULT_GIFT_3D_CONFIG,
  DEFAULT_LETTER_DESIGN,
} from './backgroundPresets.ts';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SERVER_MEDIA_RE = /^\/api\/media\/med_[a-zA-Z0-9_-]{6,64}\.[a-z0-9]{2,5}$/;

export function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_RE.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export function sanitizeSafeAssetUrl(raw: unknown, allowDataImage = true, allowDataMedia = false): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed === 'idb://bg_custom_media' ||
    trimmed === 'idb://ambient_bg' ||
    trimmed === 'idb://intro_video'
  ) {
    return trimmed;
  }
  if (SERVER_MEDIA_RE.test(trimmed)) return trimmed;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (allowDataMedia && /^data:(video|audio)\/[a-z0-9.+-]+;base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeStickerPlacements(raw: unknown): StickerPlacement[] {
  if (!Array.isArray(raw)) return [];
  const out: StickerPlacement[] = [];
  for (const entry of raw.slice(0, 24)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<StickerPlacement>;
    if (typeof item.stickerId !== 'string' || !item.stickerId.trim()) continue;
    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 80)
          : `stkp_${out.length + 1}`,
      stickerId: item.stickerId.trim().slice(0, 64),
      x: clampNum(item.x, 2, 98, 50),
      y: clampNum(item.y, 2, 98, 50),
      scale: clampNum(item.scale, 0.4, 2.5, 1),
      rotation: clampNum(item.rotation, -180, 180, 0),
      zIndex: Math.round(clampNum(item.zIndex, 1, 50, 10)),
    });
  }
  return out;
}

const VALID_ENVELOPE_STYLES: LetterDesignConfig['envelopeStyle'][] = [
  'wax-rose',
  'royal-navy',
  'velvet-emerald',
  'champagne-gold',
  'blush-silk',
];
const VALID_PAPER_STYLES: LetterDesignConfig['paperStyle'][] = [
  'parchment',
  'silk-blush',
  'lavender-mist',
  'midnight-star',
];
const VALID_BORDER_STYLES: LetterDesignConfig['borderStyle'][] = [
  'gold-filigree',
  'double-line',
  'floral',
  'none',
];

export function sanitizeLetterDesign(raw: unknown): LetterDesignConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<LetterDesignConfig>;
  return {
    envelopeStyle:
      typeof obj.envelopeStyle === 'string' &&
      VALID_ENVELOPE_STYLES.includes(obj.envelopeStyle as LetterDesignConfig['envelopeStyle'])
        ? (obj.envelopeStyle as LetterDesignConfig['envelopeStyle'])
        : DEFAULT_LETTER_DESIGN.envelopeStyle,
    envelopeColor: sanitizeHexColor(obj.envelopeColor, DEFAULT_LETTER_DESIGN.envelopeColor),
    paperStyle:
      typeof obj.paperStyle === 'string' &&
      VALID_PAPER_STYLES.includes(obj.paperStyle as LetterDesignConfig['paperStyle'])
        ? (obj.paperStyle as LetterDesignConfig['paperStyle'])
        : DEFAULT_LETTER_DESIGN.paperStyle,
    paperColor: sanitizeHexColor(obj.paperColor, DEFAULT_LETTER_DESIGN.paperColor),
    borderStyle:
      typeof obj.borderStyle === 'string' &&
      VALID_BORDER_STYLES.includes(obj.borderStyle as LetterDesignConfig['borderStyle'])
        ? (obj.borderStyle as LetterDesignConfig['borderStyle'])
        : DEFAULT_LETTER_DESIGN.borderStyle,
    fontFamily:
      obj.fontFamily === 'serif' ||
      obj.fontFamily === 'sans' ||
      obj.fontFamily === 'script' ||
      obj.fontFamily === 'mono'
        ? obj.fontFamily
        : DEFAULT_LETTER_DESIGN.fontFamily,
    textColor: sanitizeHexColor(obj.textColor, DEFAULT_LETTER_DESIGN.textColor),
    textAlign: obj.textAlign === 'center' ? 'center' : 'left',
    fontSize: obj.fontSize === 'sm' || obj.fontSize === 'lg' ? obj.fontSize : 'md',
    backgroundImageUrl: sanitizeSafeAssetUrl(obj.backgroundImageUrl, true, false) || undefined,
  };
}

const VALID_ANIMATION_STYLES: RevealAnimationStyle[] = [
  'box-3d',
  'envelope-unseal',
  'ribbon-unfold',
  'card-flip',
  'magic-glow',
  'typing-reveal',
  'curtain-pop',
];

const VALID_SFX_IDS: SoundEffectId[] = [
  'none',
  'chime',
  'sparkle',
  'confetti-pop',
  'fireworks',
  'romantic-harp',
  'playful-boing',
  'warm-applause',
  'page-unfold',
  'cartoon-laugh',
  'drum-roll',
  'cartoon-whistle',
  'comical-surprise',
  'horror-creak',
  'spooky-whoosh',
  'drone-buzz',
  'car-rev',
  'fairy-dust',
  'custom',
];

const VALID_FUNNY_ANIMATIONS: FunnyAnimationId[] = [
  'none',
  'jack-in-box',
  'dancing-character',
  'funny-face-surprise',
  'slip-bounce-spin',
  'flying-objects',
  'laughing-chorus',
  'playful-pet',
  'confetti-blast',
  'celebration-dance',
  'silly-envelope',
];

const VALID_FUNNY_CHARACTERS: FunnyCharacterId[] = [
  'giggle-bear',
  'bouncing-bunny',
  'silly-cat',
  'party-duck',
  'goofy-star',
  'clown-box',
];

export function sanitizeButtonConfig(raw: unknown): ButtonCustomConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<ButtonCustomConfig>;
  return {
    label: typeof obj.label === 'string' ? obj.label.slice(0, 64) : undefined,
    color: sanitizeHexColor(obj.color, '') || undefined,
    shape:
      obj.shape === 'pill' || obj.shape === 'rounded' || obj.shape === 'luxury-frame'
        ? obj.shape
        : 'pill',
    icon:
      obj.icon === 'gift' ||
      obj.icon === 'mail' ||
      obj.icon === 'heart' ||
      obj.icon === 'sparkles' ||
      obj.icon === 'play' ||
      obj.icon === 'laugh'
        ? obj.icon
        : 'sparkles',
    animation:
      obj.animation === 'pulse' ||
      obj.animation === 'shimmer' ||
      obj.animation === 'float' ||
      obj.animation === 'none'
        ? obj.animation
        : 'pulse',
  };
}

export function sanitizeItemOpenConfig(raw: unknown): ItemOpenConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<ItemOpenConfig>;
  const serverAudio =
    typeof obj.customAudioServerUrl === 'string' && SERVER_MEDIA_RE.test(obj.customAudioServerUrl.trim())
      ? obj.customAudioServerUrl.trim()
      : undefined;

  return {
    animation:
      typeof obj.animation === 'string' && VALID_ANIMATION_STYLES.includes(obj.animation as RevealAnimationStyle)
        ? (obj.animation as RevealAnimationStyle)
        : undefined,
    soundEffect:
      typeof obj.soundEffect === 'string' && VALID_SFX_IDS.includes(obj.soundEffect as SoundEffectId)
        ? (obj.soundEffect as SoundEffectId)
        : 'chime',
    soundTiming:
      obj.soundTiming === 'manual' || obj.soundTiming === 'none' ? obj.soundTiming : 'on-open',
    customAudioUrl: sanitizeSafeAssetUrl(obj.customAudioUrl, false, true) || serverAudio || undefined,
    customAudioServerUrl: serverAudio,
    hasLocalAudioBlob: Boolean(obj.hasLocalAudioBlob) && !serverAudio,
    sfxVolume: clampNum(obj.sfxVolume, 0, 1, 0.75),
    button: sanitizeButtonConfig(obj.button),
    letterStyle: sanitizeLetterDesign(obj.letterStyle),
    typingReveal: typeof obj.typingReveal === 'boolean' ? obj.typingReveal : false,
    funnyAnimation:
      typeof obj.funnyAnimation === 'string' && VALID_FUNNY_ANIMATIONS.includes(obj.funnyAnimation as FunnyAnimationId)
        ? (obj.funnyAnimation as FunnyAnimationId)
        : 'none',
    funnyCharacter:
      typeof obj.funnyCharacter === 'string' && VALID_FUNNY_CHARACTERS.includes(obj.funnyCharacter as FunnyCharacterId)
        ? (obj.funnyCharacter as FunnyCharacterId)
        : undefined,
    funnySpeed: clampNum(obj.funnySpeed, 0.5, 2, 1),
    funnySound:
      typeof obj.funnySound === 'string' && VALID_SFX_IDS.includes(obj.funnySound as SoundEffectId)
        ? (obj.funnySound as SoundEffectId)
        : undefined,
    funnyDelayReveal: typeof obj.funnyDelayReveal === 'boolean' ? obj.funnyDelayReveal : undefined,
  };
}

const VALID_3D_TEMPLATES: GiftBox3DConfig['templateId'][] = [
  'luxury-3d',
  'romantic-garden',
  'flower-box',
  'surprise-box',
  'mystery-box',
  'birthday',
  'funny',
  'horror-box',
  'fantasy',
  'golden',
  'memories',
  'custom',
];
const VALID_BOX_SHAPES: GiftBox3DConfig['boxShape'][] = [
  'classic-square',
  'tall-hatbox',
  'treasure-chest',
  'heart-keepsake',
  'flower-hatbox',
  'horror-mystery-chest',
];
const VALID_DECORATION_STYLES: NonNullable<GiftBox3DConfig['decorationStyle']>[] = [
  'classic-bow',
  'rose-crest',
  'bat-seal',
  'star-crest',
  'clown-spring',
  'ribbon-locks',
];
const VALID_MOOD_CATEGORIES: GiftMoodCategory[] = ['romantic', 'funny', 'horror', 'magical'];
const VALID_SCENE_OBJECT_TYPES: SceneObjectType[] = [
  'rose-bouquet',
  'butterfly',
  'hearts',
  'luxury-car',
  'flying-drone',
  'teddy-bear',
  'balloons',
  'chocolates',
  'jewelry-ring',
  'cartoon-character',
  'spooky-reveal',
  'custom-photo',
];
const VALID_EMERGE_STYLES: SceneObjectEmergeStyle[] = [
  'fly-out',
  'pop-up',
  'float',
  'unfold',
  'burst',
  'drive-out',
  'orbit',
];
const VALID_SCENE_TRANSITIONS: SceneTimelineEntry['transition'][] = [
  'fade',
  'zoom-burst',
  'curtain',
  'spooky-fog',
];
const VALID_PATTERNS: GiftBox3DConfig['pattern'][] = [
  'solid-satin',
  'damask-gold',
  'polka-dots',
  'stripes',
  'starlight',
];
const VALID_OPEN_STYLES: GiftBox3DConfig['openingStyle'][] = [
  'lid-lift',
  'ribbon-untie-pop',
  'treasure-hinge',
  'floating-spin',
];
const VALID_PARTICLE_TYPES: MagicalEffectType[] = [
  'hearts',
  'balloons',
  'fireworks',
  'petals',
  'roses',
  'butterflies',
  'confetti',
  'ribbons',
  'stars',
  'sparkles',
  'light',
];

export function sanitizeSceneObjects(raw: unknown): SceneObjectConfig[] {
  if (!Array.isArray(raw)) return [];
  const out: SceneObjectConfig[] = [];
  for (const entry of raw.slice(0, 12)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<SceneObjectConfig>;
    const objType: SceneObjectType =
      typeof item.type === 'string' && VALID_SCENE_OBJECT_TYPES.includes(item.type as SceneObjectType)
        ? (item.type as SceneObjectType)
        : 'rose-bouquet';
    const emergeStyle: SceneObjectEmergeStyle =
      typeof item.emergeStyle === 'string' &&
      VALID_EMERGE_STYLES.includes(item.emergeStyle as SceneObjectEmergeStyle)
        ? (item.emergeStyle as SceneObjectEmergeStyle)
        : 'pop-up';
    const pos = item.positionOffset && typeof item.positionOffset === 'object' ? item.positionOffset : { x: 0, y: 1, z: 0 };
    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `obj_${out.length + 1}`,
      type: objType,
      label:
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 64)
          : objType.replace(/-/g, ' '),
      emergeStyle,
      positionOffset: {
        x: clampNum(pos.x, -2, 2, 0),
        y: clampNum(pos.y, -2, 2, 1),
        z: clampNum(pos.z, -2, 2, 0),
      },
      scale: clampNum(item.scale, 0.4, 2.0, 1),
      rotationDeg: Math.round(clampNum(item.rotationDeg, -180, 180, 0)),
      delaySec: clampNum(item.delaySec, 0, 4, 0.15),
      speed: clampNum(item.speed, 0.5, 2.0, 1),
      accentColor: sanitizeHexColor(item.accentColor, '') || undefined,
      messageBadge:
        typeof item.messageBadge === 'string' && item.messageBadge.trim()
          ? item.messageBadge.trim().slice(0, 48)
          : undefined,
      customImageUrl: sanitizeSafeAssetUrl(item.customImageUrl, true, false) || undefined,
    });
  }
  return out;
}

export function sanitizeGiftBox3DConfig(raw: unknown): GiftBox3DConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_GIFT_3D_CONFIG;
  const obj = raw as Partial<GiftBox3DConfig>;
  const revealParticles = Array.isArray(obj.revealParticles)
    ? obj.revealParticles
        .filter((p): p is MagicalEffectType => typeof p === 'string' && VALID_PARTICLE_TYPES.includes(p as MagicalEffectType))
        .slice(0, 6)
    : DEFAULT_GIFT_3D_CONFIG.revealParticles;

  const sceneObjects = sanitizeSceneObjects(obj.sceneObjects);

  return {
    templateId:
      typeof obj.templateId === 'string' && VALID_3D_TEMPLATES.includes(obj.templateId as GiftBox3DConfig['templateId'])
        ? (obj.templateId as GiftBox3DConfig['templateId'])
        : DEFAULT_GIFT_3D_CONFIG.templateId,
    boxShape:
      typeof obj.boxShape === 'string' && VALID_BOX_SHAPES.includes(obj.boxShape as GiftBox3DConfig['boxShape'])
        ? (obj.boxShape as GiftBox3DConfig['boxShape'])
        : DEFAULT_GIFT_3D_CONFIG.boxShape,
    boxColor: sanitizeHexColor(obj.boxColor, DEFAULT_GIFT_3D_CONFIG.boxColor),
    lidColor: sanitizeHexColor(obj.lidColor, DEFAULT_GIFT_3D_CONFIG.lidColor),
    ribbonColor: sanitizeHexColor(obj.ribbonColor, DEFAULT_GIFT_3D_CONFIG.ribbonColor),
    bowColor: sanitizeHexColor(obj.bowColor, DEFAULT_GIFT_3D_CONFIG.bowColor),
    pattern:
      typeof obj.pattern === 'string' && VALID_PATTERNS.includes(obj.pattern as GiftBox3DConfig['pattern'])
        ? (obj.pattern as GiftBox3DConfig['pattern'])
        : DEFAULT_GIFT_3D_CONFIG.pattern,
    decorationStyle:
      typeof obj.decorationStyle === 'string' &&
      VALID_DECORATION_STYLES.includes(obj.decorationStyle as NonNullable<GiftBox3DConfig['decorationStyle']>)
        ? (obj.decorationStyle as NonNullable<GiftBox3DConfig['decorationStyle']>)
        : 'classic-bow',
    openingStyle:
      typeof obj.openingStyle === 'string' && VALID_OPEN_STYLES.includes(obj.openingStyle as GiftBox3DConfig['openingStyle'])
        ? (obj.openingStyle as GiftBox3DConfig['openingStyle'])
        : DEFAULT_GIFT_3D_CONFIG.openingStyle,
    revealParticles: revealParticles.length > 0 ? revealParticles : DEFAULT_GIFT_3D_CONFIG.revealParticles,
    openSound:
      typeof obj.openSound === 'string' && VALID_SFX_IDS.includes(obj.openSound as SoundEffectId)
        ? (obj.openSound as SoundEffectId)
        : DEFAULT_GIFT_3D_CONFIG.openSound,
    openButtonLabel:
      typeof obj.openButtonLabel === 'string' && obj.openButtonLabel.trim()
        ? obj.openButtonLabel.trim().slice(0, 64)
        : DEFAULT_GIFT_3D_CONFIG.openButtonLabel,
    lightweightMode: Boolean(obj.lightweightMode),
    funnyCharacter:
      typeof obj.funnyCharacter === 'string' && VALID_FUNNY_CHARACTERS.includes(obj.funnyCharacter as FunnyCharacterId)
        ? (obj.funnyCharacter as FunnyCharacterId)
        : undefined,
    funnyPopOut: typeof obj.funnyPopOut === 'boolean' ? obj.funnyPopOut : undefined,
    mood:
      typeof obj.mood === 'string' && VALID_MOOD_CATEGORIES.includes(obj.mood as GiftMoodCategory)
        ? (obj.mood as GiftMoodCategory)
        : undefined,
    animationSpeed: clampNum(obj.animationSpeed, 0.5, 2.0, 1),
    effectIntensity: clampNum(obj.effectIntensity, 0.2, 1.0, 0.8),
    sceneObjects: sceneObjects.length > 0 ? sceneObjects : undefined,
  };
}

export function sanitizeCinematicTimeline(raw: unknown): SceneTimelineEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: SceneTimelineEntry[] = [];
  for (const entry of raw.slice(0, 16)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<SceneTimelineEntry>;
    const mood: GiftMoodCategory =
      typeof item.mood === 'string' && VALID_MOOD_CATEGORIES.includes(item.mood as GiftMoodCategory)
        ? (item.mood as GiftMoodCategory)
        : 'romantic';
    const transition: SceneTimelineEntry['transition'] =
      typeof item.transition === 'string' &&
      VALID_SCENE_TRANSITIONS.includes(item.transition as SceneTimelineEntry['transition'])
        ? (item.transition as SceneTimelineEntry['transition'])
        : 'fade';
    const boxShape: GiftBox3DConfig['boxShape'] =
      typeof item.boxShape === 'string' && VALID_BOX_SHAPES.includes(item.boxShape as GiftBox3DConfig['boxShape'])
        ? (item.boxShape as GiftBox3DConfig['boxShape'])
        : 'classic-square';
    const openingStyle: GiftBox3DConfig['openingStyle'] =
      typeof item.openingStyle === 'string' &&
      VALID_OPEN_STYLES.includes(item.openingStyle as GiftBox3DConfig['openingStyle'])
        ? (item.openingStyle as GiftBox3DConfig['openingStyle'])
        : 'lid-lift';
    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `scene_${out.length + 1}`,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 80)
          : `Scene ${out.length + 1}`,
      mood,
      presetId: typeof item.presetId === 'string' ? item.presetId.trim().slice(0, 64) : undefined,
      durationSec: clampNum(item.durationSec, 2, 20, 6),
      transition,
      headline: typeof item.headline === 'string' ? item.headline.trim().slice(0, 120) : '',
      message: typeof item.message === 'string' ? item.message.trim().slice(0, 420) : '',
      boxShape,
      boxColor: sanitizeHexColor(item.boxColor, DEFAULT_GIFT_3D_CONFIG.boxColor),
      lidColor: sanitizeHexColor(item.lidColor, DEFAULT_GIFT_3D_CONFIG.lidColor),
      ribbonColor: sanitizeHexColor(item.ribbonColor, DEFAULT_GIFT_3D_CONFIG.ribbonColor),
      bowColor: sanitizeHexColor(item.bowColor, DEFAULT_GIFT_3D_CONFIG.bowColor),
      openingStyle,
      soundEffect:
        typeof item.soundEffect === 'string' && VALID_SFX_IDS.includes(item.soundEffect as SoundEffectId)
          ? (item.soundEffect as SoundEffectId)
          : 'chime',
      effectIntensity: clampNum(item.effectIntensity, 0.2, 1.0, 0.8),
      objects: sanitizeSceneObjects(item.objects),
    });
  }
  return out;
}

export function sanitizeCinematicSettings(raw: unknown): CinematicSceneConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<CinematicSceneConfig>;
  return {
    autoStartFullscreenOnOpen: Boolean(obj.autoStartFullscreenOnOpen),
    allowReplay: typeof obj.allowReplay === 'boolean' ? obj.allowReplay : true,
    fogEnabled: Boolean(obj.fogEnabled),
    fogIntensity: clampNum(obj.fogIntensity, 0, 1, DEFAULT_CINEMATIC_SETTINGS.fogIntensity),
    lightingMood:
      typeof obj.lightingMood === 'string' && VALID_MOOD_CATEGORIES.includes(obj.lightingMood as GiftMoodCategory)
        ? (obj.lightingMood as GiftMoodCategory)
        : DEFAULT_CINEMATIC_SETTINGS.lightingMood,
    studioBackdropColor: sanitizeHexColor(obj.studioBackdropColor, DEFAULT_CINEMATIC_SETTINGS.studioBackdropColor || '#1E1122'),
    engineSource:
      obj.engineSource === 'gemini-free-tier' || obj.engineSource === 'rule-based-free' || obj.engineSource === 'manual'
        ? obj.engineSource
        : 'manual',
    inspirationNotes:
      typeof obj.inspirationNotes === 'string' && obj.inspirationNotes.trim()
        ? obj.inspirationNotes.trim().slice(0, 400)
        : undefined,
  };
}

export function sanitizeCelebrationEffects(raw: unknown): CelebrationEffectsConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CELEBRATION_EFFECTS;
  const obj = raw as Partial<CelebrationEffectsConfig>;
  return {
    petals: typeof obj.petals === 'boolean' ? obj.petals : DEFAULT_CELEBRATION_EFFECTS.petals,
    roses: typeof obj.roses === 'boolean' ? obj.roses : DEFAULT_CELEBRATION_EFFECTS.roses,
    butterflies: typeof obj.butterflies === 'boolean' ? obj.butterflies : DEFAULT_CELEBRATION_EFFECTS.butterflies,
    hearts: typeof obj.hearts === 'boolean' ? obj.hearts : DEFAULT_CELEBRATION_EFFECTS.hearts,
    balloons: typeof obj.balloons === 'boolean' ? obj.balloons : DEFAULT_CELEBRATION_EFFECTS.balloons,
    confetti: typeof obj.confetti === 'boolean' ? obj.confetti : DEFAULT_CELEBRATION_EFFECTS.confetti,
    fireworks: typeof obj.fireworks === 'boolean' ? obj.fireworks : DEFAULT_CELEBRATION_EFFECTS.fireworks,
    sparkles: typeof obj.sparkles === 'boolean' ? obj.sparkles : DEFAULT_CELEBRATION_EFFECTS.sparkles,
    ribbons: typeof obj.ribbons === 'boolean' ? obj.ribbons : DEFAULT_CELEBRATION_EFFECTS.ribbons,
    intensity:
      obj.intensity === 'gentle' || obj.intensity === 'festive' ? obj.intensity : 'balanced',
    lightweightMode: Boolean(obj.lightweightMode),
  };
}

export function sanitizeBackgroundConfig(raw: unknown): BackgroundCustomConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_BACKGROUND_CONFIG;
  const obj = raw as Partial<BackgroundCustomConfig>;
  const mode: BackgroundCustomConfig['mode'] =
    obj.mode === 'gallery' || obj.mode === 'color' || obj.mode === 'image' || obj.mode === 'video'
      ? obj.mode
      : 'theme';

  const presetValid = BUILTIN_BACKGROUND_PRESETS.find((p) => p.id === obj.presetId);
  const cleanServerUrl =
    typeof obj.serverUrl === 'string' && SERVER_MEDIA_RE.test(obj.serverUrl.trim())
      ? obj.serverUrl.trim()
      : undefined;
  const cleanMediaUrl = sanitizeSafeAssetUrl(obj.mediaUrl, true, true);

  return {
    mode,
    presetId: presetValid ? presetValid.id : DEFAULT_BACKGROUND_CONFIG.presetId,
    color: sanitizeHexColor(obj.color, DEFAULT_BACKGROUND_CONFIG.color || '#FAF3ED'),
    gradient:
      typeof obj.gradient === 'string' && obj.gradient.length <= 420 && !/[<>;"']/.test(obj.gradient)
        ? obj.gradient
        : presetValid?.gradient || DEFAULT_BACKGROUND_CONFIG.gradient,
    mediaUrl: cleanMediaUrl || cleanServerUrl || '',
    serverUrl: cleanServerUrl,
    hasLocalBlob: Boolean(obj.hasLocalBlob) && !cleanServerUrl,
    brightness: Math.round(clampNum(obj.brightness, 40, 130, 100)),
    blur: Math.round(clampNum(obj.blur, 0, 16, 0)),
    opacity: Math.round(clampNum(obj.opacity, 15, 100, 85)),
    position: obj.position === 'top' || obj.position === 'bottom' ? obj.position : 'center',
  };
}

export function sanitizeFunnyEffectsConfig(raw: unknown): FunnyEffectsConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_FUNNY_MODE_CONFIG;
  const obj = raw as Partial<FunnyEffectsConfig>;
  return {
    enabled: Boolean(obj.enabled),
    defaultAnimation:
      typeof obj.defaultAnimation === 'string' && VALID_FUNNY_ANIMATIONS.includes(obj.defaultAnimation as FunnyAnimationId)
        ? (obj.defaultAnimation as FunnyAnimationId)
        : DEFAULT_FUNNY_MODE_CONFIG.defaultAnimation,
    character:
      typeof obj.character === 'string' && VALID_FUNNY_CHARACTERS.includes(obj.character as FunnyCharacterId)
        ? (obj.character as FunnyCharacterId)
        : DEFAULT_FUNNY_MODE_CONFIG.character,
    defaultSound:
      typeof obj.defaultSound === 'string' && VALID_SFX_IDS.includes(obj.defaultSound as SoundEffectId)
        ? (obj.defaultSound as SoundEffectId)
        : DEFAULT_FUNNY_MODE_CONFIG.defaultSound,
    speed: clampNum(obj.speed, 0.6, 1.8, DEFAULT_FUNNY_MODE_CONFIG.speed),
    delayBeforeRevealMs: Math.round(clampNum(obj.delayBeforeRevealMs, 600, 2600, DEFAULT_FUNNY_MODE_CONFIG.delayBeforeRevealMs)),
    combineWithLuxury: typeof obj.combineWithLuxury === 'boolean' ? obj.combineWithLuxury : true,
  };
}

const VALID_CHAT_THEMES: ChatThemeId[] = [
  'whatsapp-classic',
  'romantic-rose',
  'midnight-gold',
  'lavender-dream',
];

export function sanitizeChatExperienceConfig(raw: unknown): ChatExperienceConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CHAT_EXPERIENCE;
  const obj = raw as Partial<ChatExperienceConfig>;
  const messages: ChatBubbleMessage[] = Array.isArray(obj.messages)
    ? obj.messages
        .slice(0, 120)
        .filter((m): m is ChatBubbleMessage => Boolean(m && typeof m === 'object'))
        .map((m, idx) => {
          const kind: ChatBubbleMessage['kind'] =
            m.kind === 'voice' || m.kind === 'photo' || m.kind === 'video' || m.kind === 'sticker'
              ? m.kind
              : 'text';
          const voiceServer =
            typeof m.voiceServerUrl === 'string' && SERVER_MEDIA_RE.test(m.voiceServerUrl.trim())
              ? m.voiceServerUrl.trim()
              : undefined;
          const mediaServer =
            typeof m.mediaServerUrl === 'string' && SERVER_MEDIA_RE.test(m.mediaServerUrl.trim())
              ? m.mediaServerUrl.trim()
              : undefined;
          return {
            id: typeof m.id === 'string' && m.id.trim() ? m.id.trim().slice(0, 64) : `chat_msg_${idx + 1}`,
            senderRole: m.senderRole === 'recipient' ? 'recipient' : 'sender',
            senderName: typeof m.senderName === 'string' ? m.senderName.trim().slice(0, 80) : 'You',
            kind,
            text: typeof m.text === 'string' ? m.text.slice(0, 2000) : undefined,
            timestampLabel: typeof m.timestampLabel === 'string' ? m.timestampLabel.trim().slice(0, 40) : undefined,
            bubbleColor: sanitizeHexColor(m.bubbleColor, '') || undefined,
            voiceUrl: voiceServer || sanitizeSafeAssetUrl(m.voiceUrl, false, true) || undefined,
            voiceServerUrl: voiceServer,
            hasLocalVoiceBlob: Boolean(m.hasLocalVoiceBlob) && !voiceServer,
            voiceDurationSec:
              typeof m.voiceDurationSec === 'number' && Number.isFinite(m.voiceDurationSec)
                ? clampNum(m.voiceDurationSec, 0, 1800, 0)
                : undefined,
            voiceStyle:
              m.voiceStyle === 'pulse-bars' || m.voiceStyle === 'heart-beat'
                ? m.voiceStyle
                : 'classic-wave',
            mediaUrl: mediaServer || sanitizeSafeAssetUrl(m.mediaUrl, true, true) || undefined,
            mediaServerUrl: mediaServer,
            hasLocalMediaBlob: Boolean(m.hasLocalMediaBlob) && !mediaServer,
            stickerId: typeof m.stickerId === 'string' ? m.stickerId.trim().slice(0, 64) : undefined,
            emoji: typeof m.emoji === 'string' ? m.emoji.slice(0, 16) : undefined,
            reaction: typeof m.reaction === 'string' ? m.reaction.slice(0, 16) : undefined,
            funnyEffect:
              typeof m.funnyEffect === 'string' && VALID_FUNNY_ANIMATIONS.includes(m.funnyEffect as FunnyAnimationId)
                ? (m.funnyEffect as FunnyAnimationId)
                : undefined,
            soundEffect:
              typeof m.soundEffect === 'string' && VALID_SFX_IDS.includes(m.soundEffect as SoundEffectId)
                ? (m.soundEffect as SoundEffectId)
                : undefined,
            createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
          };
        })
    : [];

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : messages.length > 0,
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 100) : DEFAULT_CHAT_EXPERIENCE.title,
    senderName: typeof obj.senderName === 'string' ? obj.senderName.trim().slice(0, 80) : '',
    recipientName: typeof obj.recipientName === 'string' ? obj.recipientName.trim().slice(0, 80) : '',
    senderAvatarUrl: sanitizeSafeAssetUrl(obj.senderAvatarUrl, true, false) || undefined,
    recipientAvatarUrl: sanitizeSafeAssetUrl(obj.recipientAvatarUrl, true, false) || undefined,
    theme:
      typeof obj.theme === 'string' && VALID_CHAT_THEMES.includes(obj.theme as ChatThemeId)
        ? (obj.theme as ChatThemeId)
        : DEFAULT_CHAT_EXPERIENCE.theme,
    wallpaperMode:
      obj.wallpaperMode === 'color' || obj.wallpaperMode === 'image' ? obj.wallpaperMode : 'pattern',
    wallpaperValue:
      obj.wallpaperMode === 'image'
        ? sanitizeSafeAssetUrl(obj.wallpaperValue, true, false)
        : sanitizeHexColor(obj.wallpaperValue, '#EFEAE2'),
    fontSize: obj.fontSize === 'sm' || obj.fontSize === 'lg' ? obj.fontSize : 'md',
    presentationMode: obj.presentationMode === 'full-thread' ? 'full-thread' : 'step-by-step',
    showTypingIndicator: typeof obj.showTypingIndicator === 'boolean' ? obj.showTypingIndicator : true,
    showDeliveryTicks: typeof obj.showDeliveryTicks === 'boolean' ? obj.showDeliveryTicks : true,
    openAnimation:
      typeof obj.openAnimation === 'string' &&
      (VALID_ANIMATION_STYLES.includes(obj.openAnimation as RevealAnimationStyle) ||
        VALID_FUNNY_ANIMATIONS.includes(obj.openAnimation as FunnyAnimationId))
        ? (obj.openAnimation as RevealAnimationStyle | FunnyAnimationId)
        : 'ribbon-unfold',
    messages,
  };
}

export function sanitizeCreatorIntroVideo(raw: unknown): CreatorIntroVideo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<CreatorIntroVideo>;
  const serverUrl =
    typeof obj.serverUrl === 'string' && SERVER_MEDIA_RE.test(obj.serverUrl.trim())
      ? obj.serverUrl.trim()
      : undefined;
  const cleanUrl = serverUrl || sanitizeSafeAssetUrl(obj.url, false, true);
  if (!cleanUrl && !obj.hasLocalBlob) return undefined;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 120) : 'Personal Video Greeting',
    message: typeof obj.message === 'string' ? obj.message.slice(0, 500) : undefined,
    url: cleanUrl,
    serverUrl,
    hasLocalBlob: Boolean(obj.hasLocalBlob) && !serverUrl,
    trimStartSec: typeof obj.trimStartSec === 'number' ? clampNum(obj.trimStartSec, 0, 600, 0) : 0,
    trimEndSec: typeof obj.trimEndSec === 'number' ? clampNum(obj.trimEndSec, 0, 600, 0) : undefined,
    captionOverlay: typeof obj.captionOverlay === 'string' ? obj.captionOverlay.slice(0, 160) : undefined,
    frameStyle:
      obj.frameStyle === 'gold-luxury' || obj.frameStyle === 'polaroid' || obj.frameStyle === 'romantic-rose'
        ? obj.frameStyle
        : 'none',
    musicUrl: sanitizeSafeAssetUrl(obj.musicUrl, false, true) || undefined,
    videoVolume: clampNum(obj.videoVolume, 0, 1, 1),
    musicVolume: clampNum(obj.musicVolume, 0, 1, 0.35),
  };
}

export function sanitizeAppBrandingConfig(raw: unknown): AppBrandingConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_APP_BRANDING;
  const obj = raw as Partial<AppBrandingConfig>;
  const cleanPkg =
    typeof obj.packageId === 'string' && /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(obj.packageId.trim())
      ? obj.packageId.trim().slice(0, 80)
      : DEFAULT_APP_BRANDING.packageId;
  const cleanOrigin =
    typeof obj.serverOrigin === 'string' && /^https?:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(obj.serverOrigin.trim())
      ? obj.serverOrigin.trim().replace(/\/+$/, '')
      : '';
  return {
    appName:
      typeof obj.appName === 'string' && obj.appName.trim()
        ? obj.appName.trim().slice(0, 48)
        : DEFAULT_APP_BRANDING.appName,
    packageId: cleanPkg,
    serverOrigin: cleanOrigin,
  };
}

const VALID_PHOTO_FILTERS: PhotoFilterId[] = [
  'natural',
  'portrait',
  'cinematic',
  'vintage',
  'bw',
  'warm',
  'cool',
  'romantic',
  'luxury',
  'dreamy',
  'birthday',
  'bright',
  'soft',
  'artistic',
];

export function sanitizePhotoEditRecipe(raw: unknown): PhotoEditAdjustments | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PhotoEditAdjustments>;
  const rot = obj.rotationDeg === 90 || obj.rotationDeg === 180 || obj.rotationDeg === 270 ? obj.rotationDeg : 0;
  const cropRaw = obj.crop && typeof obj.crop === 'object' ? obj.crop : { x: 0, y: 0, width: 1, height: 1 };
  const cx = clampNum(cropRaw.x, 0, 0.95, 0);
  const cy = clampNum(cropRaw.y, 0, 0.95, 0);
  const cw = clampNum(cropRaw.width, 0.05, 1 - cx, 1 - cx);
  const ch = clampNum(cropRaw.height, 0.05, 1 - cy, 1 - cy);

  return {
    filterId:
      typeof obj.filterId === 'string' && VALID_PHOTO_FILTERS.includes(obj.filterId as PhotoFilterId)
        ? (obj.filterId as PhotoFilterId)
        : 'natural',
    filterIntensity: Math.round(clampNum(obj.filterIntensity, 0, 100, 85)),
    brightness: Math.round(clampNum(obj.brightness, -100, 100, 0)),
    contrast: Math.round(clampNum(obj.contrast, -100, 100, 0)),
    exposure: Math.round(clampNum(obj.exposure, -100, 100, 0)),
    highlights: Math.round(clampNum(obj.highlights, -100, 100, 0)),
    shadows: Math.round(clampNum(obj.shadows, -100, 100, 0)),
    saturation: Math.round(clampNum(obj.saturation, -100, 100, 0)),
    warmth: Math.round(clampNum(obj.warmth, -100, 100, 0)),
    sharpness: Math.round(clampNum(obj.sharpness, 0, 100, 0)),
    vignette: Math.round(clampNum(obj.vignette, 0, 100, 0)),
    backgroundBlur: Math.round(clampNum(obj.backgroundBlur, 0, 100, 0)),
    rotationDeg: rot,
    straightenDeg: Math.round(clampNum(obj.straightenDeg, -45, 45, 0)),
    flipH: Boolean(obj.flipH),
    flipV: Boolean(obj.flipV),
    crop: { x: cx, y: cy, width: cw, height: ch },
  };
}

export function sanitizePhotoViewerBackground(raw: unknown): PhotoViewerBackground | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PhotoViewerBackground>;
  const mode: PhotoViewerBackground['mode'] =
    obj.mode === 'color' || obj.mode === 'gradient' || obj.mode === 'image' ? obj.mode : 'dark';
  const safeGrad =
    typeof obj.gradient === 'string' && obj.gradient.length <= 400 && !/[<>;"']/.test(obj.gradient)
      ? obj.gradient
      : undefined;
  const animation: PhotoViewerBackground['animation'] =
    obj.animation === 'gentle-zoom' || obj.animation === 'floating-glow' ? obj.animation : 'none';
  return {
    mode,
    color: mode === 'color' ? sanitizeHexColor(obj.color, '#1A1116') : undefined,
    gradient: mode === 'gradient' ? safeGrad : undefined,
    imageUrl: mode === 'image' ? sanitizeSafeAssetUrl(obj.imageUrl, true, false) || undefined : undefined,
    animation,
  };
}

export function sanitizeGiftPrivacy(raw: unknown): { mode: GiftPrivacyMode; passcodeHint?: string } | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as { mode?: unknown; passcodeHint?: unknown };
  const mode: GiftPrivacyMode =
    obj.mode === 'passcode' || obj.mode === 'private' ? obj.mode : 'public-link';
  return {
    mode,
    passcodeHint:
      typeof obj.passcodeHint === 'string' && obj.passcodeHint.trim()
        ? obj.passcodeHint.trim().slice(0, 80)
        : undefined,
  };
}


