import type {
  CelebrationEffectsConfig,
  GiftBox3DConfig,
  GiftMoodCategory,
  SceneObjectConfig,
  SceneObjectType,
  SceneTimelineEntry,
  SoundEffectId,
} from '../types/gift.ts';
import {
  CINEMATIC_SURPRISE_PRESETS,
  GIFT_3D_TEMPLATES,
  MOOD_CATEGORY_OPTIONS,
  SCENE_OBJECT_CATALOG,
} from './backgroundPresets.ts';
import {
  clampNum,
  sanitizeCinematicTimeline,
  sanitizeGiftBox3DConfig,
  sanitizeHexColor,
  sanitizeSceneObjects,
} from './studioSanitizers.ts';

export interface ScenePlanRequest {
  prompt: string;
  moodPreference?: GiftMoodCategory;
  recipientName?: string;
  creatorName?: string;
  referenceImageBase64?: string;
  referenceVideoName?: string;
  referenceUrl?: string;
}

export interface ScenePlanResult {
  ok: true;
  engineMode: 'rule-based-free' | 'gemini-free-tier';
  usesExternalAi: boolean;
  mood: GiftMoodCategory;
  headline: string;
  message: string;
  boxConfig: GiftBox3DConfig;
  celebrationEffects: Partial<CelebrationEffectsConfig>;
  timelineScenes: SceneTimelineEntry[];
  inspirationSummary: string;
  limitationsNotice?: string;
}

function detectMoodFromText(text: string, fallback?: GiftMoodCategory): GiftMoodCategory {
  if (fallback) return fallback;
  const lower = text.toLowerCase();
  if (/(horror|spooky|scary|ghost|pumpkin|halloween|haunt|creak|dark mystery)/.test(lower)) {
    return 'horror';
  }
  if (/(funny|comedy|laugh|prank|silly|goofy|clown|boing|meme|hilarious)/.test(lower)) {
    return 'funny';
  }
  if (/(drone|car|supercar|ferrari|bmw|lamborghini|butterfly|magic|galaxy|starlight|fantasy|enchant)/.test(lower)) {
    return 'magical';
  }
  return 'romantic';
}

function extractRequestedObjectTypes(text: string, hasImage: boolean, mood: GiftMoodCategory): SceneObjectType[] {
  const lower = text.toLowerCase();
  const matched: SceneObjectType[] = [];

  const pushUnique = (t: SceneObjectType) => {
    if (!matched.includes(t)) matched.push(t);
  };

  if (/(rose|flower|bouquet|petal|floral|bloom)/.test(lower)) pushUnique('rose-bouquet');
  if (/(butterfly|butterflies|monarch|wings)/.test(lower)) pushUnique('butterfly');
  if (/(heart|love|kiss|romance|valentine)/.test(lower)) pushUnique('hearts');
  if (/(car|supercar|bmw|ferrari|sports car|auto|race|roadster)/.test(lower)) pushUnique('luxury-car');
  if (/(drone|quadcopter|helicopter|flying delivery|air delivery)/.test(lower)) pushUnique('flying-drone');
  if (/(teddy|bear|plush|cuddly)/.test(lower)) pushUnique('teddy-bear');
  if (/(balloon|birthday|party|celebration|confetti)/.test(lower)) pushUnique('balloons');
  if (/(chocolate|truffle|candy|sweet|cocoa)/.test(lower)) pushUnique('chocolates');
  if (/(ring|diamond|jewelry|proposal|gold ring|gem)/.test(lower)) pushUnique('jewelry-ring');
  if (/(funny|clown|cartoon|character|goofy|jester|spring)/.test(lower)) pushUnique('cartoon-character');
  if (/(horror|spooky|ghost|pumpkin|lantern|scary|halloween)/.test(lower)) pushUnique('spooky-reveal');
  if (hasImage || /(photo|picture|portrait|selfie|memory|frame)/.test(lower)) pushUnique('custom-photo');

  if (matched.length === 0) {
    if (mood === 'horror') {
      pushUnique('spooky-reveal');
      pushUnique('chocolates');
    } else if (mood === 'funny') {
      pushUnique('cartoon-character');
      pushUnique('balloons');
    } else if (mood === 'magical') {
      pushUnique('butterfly');
      pushUnique('jewelry-ring');
    } else {
      pushUnique('rose-bouquet');
      pushUnique('hearts');
    }
  }

  return matched.slice(0, 4);
}

function parseReferenceHost(rawUrl?: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname.replace(/^www\./i, '');
    }
  } catch {
    return null;
  }
  return null;
}

export function buildRuleBasedScenePlan(req: ScenePlanRequest): ScenePlanResult {
  const promptClean = (req.prompt || '').trim();
  const mood = detectMoodFromText(promptClean, req.moodPreference);
  const recipient = (req.recipientName || '').trim();
  const hasImage = Boolean(req.referenceImageBase64 && req.referenceImageBase64.startsWith('data:image/'));
  const hasVideoHint = Boolean(req.referenceVideoName && req.referenceVideoName.trim());
  const refHost = parseReferenceHost(req.referenceUrl);

  const objectTypes = extractRequestedObjectTypes(promptClean, hasImage, mood);

  const presetMatch =
    (objectTypes.includes('flying-drone') &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'drone-surprise')) ||
    (objectTypes.includes('luxury-car') &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'car-surprise')) ||
    (objectTypes.includes('butterfly') &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'butterfly-surprise')) ||
    (mood === 'horror' &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'horror-surprise')) ||
    (mood === 'funny' &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'funny-surprise')) ||
    (mood === 'magical' &&
      CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'magical-surprise')) ||
    CINEMATIC_SURPRISE_PRESETS.find((p) => p.id === 'flower-surprise') ||
    CINEMATIC_SURPRISE_PRESETS[0];

  const baseTemplate = presetMatch?.boxConfig || GIFT_3D_TEMPLATES[0].config;

  const builtObjects: SceneObjectConfig[] = objectTypes.map((type, idx) => {
    const meta = SCENE_OBJECT_CATALOG.find((c) => c.type === type) || SCENE_OBJECT_CATALOG[0];
    const spreadX = objectTypes.length === 1 ? 0 : (idx - (objectTypes.length - 1) / 2) * 0.72;
    return {
      id: `ai_obj_${idx + 1}`,
      type,
      label: meta.label,
      emergeStyle: meta.defaultEmergeStyle,
      positionOffset: {
        x: Math.max(-1.6, Math.min(1.6, Number((spreadX + meta.defaultPositionOffset.x * 0.35).toFixed(2)))),
        y: meta.defaultPositionOffset.y,
        z: meta.defaultPositionOffset.z,
      },
      scale: meta.defaultScale,
      rotationDeg: idx === 0 ? 0 : idx % 2 === 0 ? -15 : 15,
      delaySec: Number((0.15 + idx * 0.25).toFixed(2)),
      speed: mood === 'funny' ? 1.25 : mood === 'horror' ? 0.9 : 1.05,
      accentColor: meta.defaultColor,
      messageBadge:
        type === 'flying-drone'
          ? recipient
            ? `For ${recipient}!`
            : 'Special Delivery!'
          : type === 'custom-photo' && recipient
            ? `Dear ${recipient}`
            : undefined,
      customImageUrl: type === 'custom-photo' && hasImage ? req.referenceImageBase64 : undefined,
    };
  });

  let primarySound: SoundEffectId = presetMatch?.soundEffect || baseTemplate.openSound;
  if (objectTypes.includes('flying-drone')) primarySound = 'drone-buzz';
  else if (objectTypes.includes('luxury-car')) primarySound = 'car-rev';
  else if (mood === 'horror') primarySound = 'horror-creak';
  else if (mood === 'funny') primarySound = 'comical-surprise';
  else if (mood === 'magical') primarySound = 'fairy-dust';
  else primarySound = 'romantic-harp';

  const boxConfig: GiftBox3DConfig = sanitizeGiftBox3DConfig({
    ...baseTemplate,
    mood,
    openSound: primarySound,
    funnyPopOut: mood === 'funny' && !objectTypes.includes('cartoon-character'),
    sceneObjects: builtObjects,
    openButtonLabel:
      mood === 'horror'
        ? 'Unlock Mystery Box'
        : mood === 'funny'
          ? 'Pop the Funny Surprise!'
          : recipient
            ? `Open Gift for ${recipient}`
            : baseTemplate.openButtonLabel,
  });

  const targetName = recipient || 'Someone Special';
  const headline =
    mood === 'horror'
      ? `A Mysterious Reveal for ${targetName}`
      : mood === 'funny'
        ? `Surprise Laughs for ${targetName}!`
        : mood === 'magical'
          ? `Enchanted 3D Gift for ${targetName}`
          : `A Heartfelt Surprise for ${targetName}`;

  const message =
    promptClean.length >= 12
      ? promptClean.slice(0, 260)
      : presetMatch?.message || 'Tap the glowing 3D gift box to watch your personalized celebration unfold.';

  const moodInfo = MOOD_CATEGORY_OPTIONS.find((m) => m.id === mood) || MOOD_CATEGORY_OPTIONS[0];

  const timelineScenes: SceneTimelineEntry[] = [
    {
      id: 'scene_intro_1',
      title: '1. Arrival & Anticipation',
      mood,
      presetId: presetMatch?.id,
      durationSec: 5,
      transition: mood === 'horror' ? 'spooky-fog' : 'fade',
      headline: headline,
      message: `Take a breath, ${targetName} — your custom ${moodInfo.label.toLowerCase()} box is sealed and ready.`,
      boxShape: boxConfig.boxShape,
      boxColor: boxConfig.boxColor,
      lidColor: boxConfig.lidColor,
      ribbonColor: boxConfig.ribbonColor,
      bowColor: boxConfig.bowColor,
      openingStyle: boxConfig.openingStyle,
      soundEffect: mood === 'horror' ? 'spooky-whoosh' : 'chime',
      effectIntensity: 0.7,
      objects: builtObjects.slice(0, 1),
    },
    {
      id: 'scene_reveal_2',
      title: '2. Grand 3D Reveal',
      mood,
      presetId: presetMatch?.id,
      durationSec: 7,
      transition: 'zoom-burst',
      headline:
        objectTypes.includes('flying-drone')
          ? 'Special Air Delivery!'
          : objectTypes.includes('luxury-car')
            ? 'Engines Ready!'
            : 'Watch What Emerges Inside',
      message,
      boxShape: boxConfig.boxShape,
      boxColor: boxConfig.boxColor,
      lidColor: boxConfig.lidColor,
      ribbonColor: boxConfig.ribbonColor,
      bowColor: boxConfig.bowColor,
      openingStyle: boxConfig.openingStyle,
      soundEffect: primarySound,
      effectIntensity: 0.95,
      objects: builtObjects,
    },
    {
      id: 'scene_finale_3',
      title: '3. Keepsake Wishes',
      mood: mood === 'horror' ? 'magical' : mood,
      presetId: presetMatch?.id,
      durationSec: 6,
      transition: 'curtain',
      headline: `Crafted With Warmth for ${targetName}`,
      message: 'Continue into your letters, photos, voice notes, and personal keepsakes whenever you are ready.',
      boxShape: boxConfig.boxShape,
      boxColor: boxConfig.boxColor,
      lidColor: boxConfig.lidColor,
      ribbonColor: boxConfig.ribbonColor,
      bowColor: boxConfig.bowColor,
      openingStyle: 'floating-spin',
      soundEffect: mood === 'funny' ? 'warm-applause' : 'sparkle',
      effectIntensity: 0.85,
      objects: builtObjects.slice(0, 2),
    },
  ];

  const cues: string[] = [`Mood: ${moodInfo.label}`, `3D Objects: ${builtObjects.map((o) => o.label).join(', ')}`];
  if (hasImage) cues.push('Embedded your uploaded picture on the floating 3D photo frame');
  if (hasVideoHint) cues.push(`Referenced local clip "${req.referenceVideoName}"`);
  if (refHost) cues.push(`Noted inspiration link (${refHost})`);

  let limitationsNotice: string | undefined;
  if (refHost) {
    limitationsNotice = `External links on ${refHost} cannot be downloaded or scraped automatically on the free server. Upload a screenshot or describe key moments in the prompt to customize the 3D scene further.`;
  }

  return {
    ok: true,
    engineMode: 'rule-based-free',
    usesExternalAi: false,
    mood,
    headline,
    message,
    boxConfig,
    celebrationEffects: {
      roses: mood === 'romantic' || objectTypes.includes('rose-bouquet'),
      petals: mood === 'romantic' || mood === 'magical',
      butterflies: objectTypes.includes('butterfly') || mood === 'magical',
      hearts: mood === 'romantic' || objectTypes.includes('hearts'),
      balloons: mood === 'funny' || objectTypes.includes('balloons'),
      confetti: mood === 'funny' || objectTypes.includes('luxury-car'),
      fireworks: mood === 'magical' || mood === 'funny',
      sparkles: true,
      ribbons: mood !== 'horror',
      intensity: mood === 'horror' ? 'gentle' : 'festive',
    },
    timelineScenes,
    inspirationSummary: cues.join(' • '),
    limitationsNotice,
  };
}

export interface RawAiSceneSuggestion {
  mood?: GiftMoodCategory;
  headline?: string;
  message?: string;
  boxShape?: GiftBox3DConfig['boxShape'];
  boxColor?: string;
  lidColor?: string;
  ribbonColor?: string;
  bowColor?: string;
  openingStyle?: GiftBox3DConfig['openingStyle'];
  soundEffect?: SoundEffectId;
  objectTypes?: SceneObjectType[];
  scenes?: Array<{
    title?: string;
    mood?: GiftMoodCategory;
    durationSec?: number;
    headline?: string;
    message?: string;
    soundEffect?: SoundEffectId;
  }>;
}

export function coerceAiScenePlanResponse(
  raw: RawAiSceneSuggestion,
  baseline: ScenePlanResult,
  engineMode: 'gemini-free-tier' | 'rule-based-free',
): ScenePlanResult {
  const safeMood: GiftMoodCategory =
    raw.mood === 'romantic' || raw.mood === 'funny' || raw.mood === 'horror' || raw.mood === 'magical'
      ? raw.mood
      : baseline.mood;

  const chosenTypes = Array.isArray(raw.objectTypes) && raw.objectTypes.length > 0
    ? raw.objectTypes.slice(0, 4)
    : baseline.boxConfig.sceneObjects?.map((o) => o.type) || ['rose-bouquet'];

  const builtObjects = sanitizeSceneObjects(
    chosenTypes.map((type, idx) => {
      const existing = baseline.boxConfig.sceneObjects?.find((o) => o.type === type);
      if (existing) return existing;
      const meta = SCENE_OBJECT_CATALOG.find((c) => c.type === type) || SCENE_OBJECT_CATALOG[0];
      const spreadX = chosenTypes.length === 1 ? 0 : (idx - (chosenTypes.length - 1) / 2) * 0.72;
      return {
        id: `ai_obj_${idx + 1}`,
        type: meta.type,
        label: meta.label,
        emergeStyle: meta.defaultEmergeStyle,
        positionOffset: {
          x: Math.max(-1.6, Math.min(1.6, Number(spreadX.toFixed(2)))),
          y: meta.defaultPositionOffset.y,
          z: meta.defaultPositionOffset.z,
        },
        scale: meta.defaultScale,
        rotationDeg: 0,
        delaySec: Number((0.15 + idx * 0.22).toFixed(2)),
        speed: 1.05,
        accentColor: meta.defaultColor,
      };
    }),
  );

  const boxConfig = sanitizeGiftBox3DConfig({
    ...baseline.boxConfig,
    mood: safeMood,
    boxShape: raw.boxShape || baseline.boxConfig.boxShape,
    boxColor: sanitizeHexColor(raw.boxColor, baseline.boxConfig.boxColor),
    lidColor: sanitizeHexColor(raw.lidColor, baseline.boxConfig.lidColor),
    ribbonColor: sanitizeHexColor(raw.ribbonColor, baseline.boxConfig.ribbonColor),
    bowColor: sanitizeHexColor(raw.bowColor, baseline.boxConfig.bowColor),
    openingStyle: raw.openingStyle || baseline.boxConfig.openingStyle,
    openSound: raw.soundEffect || baseline.boxConfig.openSound,
    sceneObjects: builtObjects,
  });

  const headline =
    typeof raw.headline === 'string' && raw.headline.trim()
      ? raw.headline.trim().slice(0, 120)
      : baseline.headline;
  const message =
    typeof raw.message === 'string' && raw.message.trim()
      ? raw.message.trim().slice(0, 320)
      : baseline.message;

  const timelineRaw = Array.isArray(raw.scenes) && raw.scenes.length > 0
    ? raw.scenes.slice(0, 5).map((sc, idx) => ({
        ...baseline.timelineScenes[idx % baseline.timelineScenes.length],
        id: `ai_scene_${idx + 1}`,
        title: typeof sc.title === 'string' && sc.title.trim() ? sc.title.trim().slice(0, 80) : `Scene ${idx + 1}`,
        mood: sc.mood || safeMood,
        durationSec: clampNum(sc.durationSec, 3, 15, 6),
        headline: typeof sc.headline === 'string' && sc.headline.trim() ? sc.headline.trim().slice(0, 120) : headline,
        message: typeof sc.message === 'string' && sc.message.trim() ? sc.message.trim().slice(0, 320) : message,
        boxShape: boxConfig.boxShape,
        boxColor: boxConfig.boxColor,
        lidColor: boxConfig.lidColor,
        ribbonColor: boxConfig.ribbonColor,
        bowColor: boxConfig.bowColor,
        openingStyle: boxConfig.openingStyle,
        soundEffect: sc.soundEffect || boxConfig.openSound,
        objects: builtObjects,
      }))
    : baseline.timelineScenes.map((sc) => ({
        ...sc,
        mood: safeMood,
        boxShape: boxConfig.boxShape,
        boxColor: boxConfig.boxColor,
        lidColor: boxConfig.lidColor,
        ribbonColor: boxConfig.ribbonColor,
        bowColor: boxConfig.bowColor,
        objects: builtObjects,
      }));

  return {
    ...baseline,
    engineMode,
    usesExternalAi: engineMode === 'gemini-free-tier',
    mood: safeMood,
    headline,
    message,
    boxConfig,
    timelineScenes: sanitizeCinematicTimeline(timelineRaw) || baseline.timelineScenes,
  };
}
