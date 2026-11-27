import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  Check,
  Copy,
  Film,
  Image as ImageIcon,
  Laugh,
  Layers,
  Maximize2,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  BackgroundCustomConfig,
  CelebrationEffectsConfig,
  CinematicSceneConfig,
  FunnyEffectsConfig,
  GiftBox3DConfig,
  GiftMoodCategory,
  GiftStoreState,
  MagicalEffectType,
  SceneObjectConfig,
  SceneObjectEmergeStyle,
  SceneObjectType,
  SceneTimelineEntry,
  SoundEffectId,
} from '../types/gift';
import {
  BUILTIN_BACKGROUND_PRESETS,
  CINEMATIC_SURPRISE_PRESETS,
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_CELEBRATION_EFFECTS,
  DEFAULT_CINEMATIC_SETTINGS,
  DEFAULT_FUNNY_MODE_CONFIG,
  DEFAULT_GIFT_3D_CONFIG,
  FUNNY_ANIMATION_OPTIONS,
  FUNNY_CHARACTER_OPTIONS,
  GIFT_3D_TEMPLATES,
  MOOD_CATEGORY_OPTIONS,
  SCENE_OBJECT_CATALOG,
} from '../utils/backgroundPresets';
import { createId, isAcceptedVideoFile } from '../utils/giftLogic';
import { buildRuleBasedScenePlan, type ScenePlanResult } from '../utils/sceneGenerator';
import {
  deleteLocalAssetBlob,
  getLocalAssetBlob,
  LOCAL_BACKGROUND_IDB_KEY,
  LOCAL_BACKGROUND_MARKER,
  saveLocalAssetBlob,
} from '../utils/mediaDb';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../utils/soundSynth';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { FunnyAnimationStage } from './FunnyAnimationStage';
import { MagicalGift3DCanvas } from './three/MagicalGift3DCanvas';
import { VoiceRecorderControl } from './VoiceRecorderControl';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  lightweightMode?: boolean;
  onToggleLightweightMode?: (enabled: boolean) => void;
  onLaunchFullscreenPreview?: () => void;
}

type StudioTab =
  | 'ai-scene'
  | 'box3d'
  | 'objects'
  | 'timeline'
  | 'funny'
  | 'background'
  | 'effects'
  | 'audio';

export const GiftCustomizationHub: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
  triggerEffect,
  lightweightMode,
  onToggleLightweightMode,
  onLaunchFullscreenPreview,
}) => {
  const [tab, setTab] = useState<StudioTab>('box3d');
  const [previewOpened, setPreviewOpened] = useState(false);
  const [funnyPreviewKey, setFunnyPreviewKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [bgPreviewUrl, setBgPreviewUrl] = useState('');

  // AI 3D Scene Planner State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMood, setAiMood] = useState<GiftMoodCategory>('romantic');
  const [aiRefUrl, setAiRefUrl] = useState('');
  const [aiRefPhotoDataUrl, setAiRefPhotoDataUrl] = useState('');
  const [aiRefVideoName, setAiRefVideoName] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPlan, setAiPlan] = useState<ScenePlanResult | null>(null);

  // Timeline Editor State
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);

  // Voice Note / Funny Sound Recorder Guard State
  const [voiceRecorderDirty, setVoiceRecorderDirty] = useState(false);
  const [savedSampleUrl, setSavedSampleUrl] = useState('');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const giftBox3D: GiftBox3DConfig = store.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG;
  const background: BackgroundCustomConfig = store.background ?? DEFAULT_BACKGROUND_CONFIG;
  const effects: CelebrationEffectsConfig = store.effects ?? DEFAULT_CELEBRATION_EFFECTS;
  const funnyMode: FunnyEffectsConfig = store.funnyMode ?? DEFAULT_FUNNY_MODE_CONFIG;
  const cinematicSettings: CinematicSceneConfig =
    store.cinematicSettings ?? DEFAULT_CINEMATIC_SETTINGS;
  const cinematicTimeline: SceneTimelineEntry[] = store.cinematicTimeline ?? [];
  const sceneObjects: SceneObjectConfig[] = giftBox3D.sceneObjects ?? [];
  const isLightweightActive =
    typeof lightweightMode === 'boolean'
      ? lightweightMode
      : Boolean(store.lightweightMode || giftBox3D.lightweightMode || effects.lightweightMode);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    const hydrateBg = async () => {
      if (background.mediaUrl === LOCAL_BACKGROUND_MARKER || background.hasLocalBlob) {
        const blob = await getLocalAssetBlob(LOCAL_BACKGROUND_IDB_KEY);
        if (blob && active) {
          objectUrl = URL.createObjectURL(blob);
          setBgPreviewUrl(objectUrl);
          return;
        }
      }
      if (active) {
        setBgPreviewUrl(background.serverUrl || background.mediaUrl || '');
      }
    };
    void hydrateBg();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [background.mediaUrl, background.serverUrl, background.hasLocalBlob]);

  useEffect(() => {
    return () => {
      if (savedSampleUrl.startsWith('blob:')) {
        URL.revokeObjectURL(savedSampleUrl);
      }
    };
  }, [savedSampleUrl]);

  const attemptClose = useCallback(() => {
    if (voiceRecorderDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [voiceRecorderDirty, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          attemptClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showDiscardConfirm, attemptClose]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 3200);
  };

  const toggleSyncedLightweight = (enabled: boolean) => {
    if (onToggleLightweightMode) {
      onToggleLightweightMode(enabled);
      return;
    }
    setStore((prev) => ({
      ...prev,
      lightweightMode: enabled,
      giftBox3D: {
        ...(prev.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG),
        lightweightMode: enabled,
      },
      effects: {
        ...(prev.effects ?? DEFAULT_CELEBRATION_EFFECTS),
        lightweightMode: enabled,
      },
    }));
  };

  const updateBox3D = (patch: Partial<GiftBox3DConfig>) => {
    setStore((prev) => ({
      ...prev,
      giftBox3D: {
        ...(prev.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG),
        ...patch,
      },
    }));
  };

  const updateBackground = (patch: Partial<BackgroundCustomConfig>) => {
    setStore((prev) => ({
      ...prev,
      background: {
        ...(prev.background ?? DEFAULT_BACKGROUND_CONFIG),
        ...patch,
      },
    }));
  };

  const updateEffects = (patch: Partial<CelebrationEffectsConfig>) => {
    setStore((prev) => ({
      ...prev,
      effects: {
        ...(prev.effects ?? DEFAULT_CELEBRATION_EFFECTS),
        ...patch,
      },
    }));
  };

  const updateFunnyMode = (patch: Partial<FunnyEffectsConfig>) => {
    setStore((prev) => ({
      ...prev,
      funnyMode: {
        ...(prev.funnyMode ?? DEFAULT_FUNNY_MODE_CONFIG),
        ...patch,
      },
    }));
  };

  const updateCinematicSettings = (patch: Partial<CinematicSceneConfig>) => {
    setStore((prev) => ({
      ...prev,
      cinematicSettings: {
        ...(prev.cinematicSettings ?? DEFAULT_CINEMATIC_SETTINGS),
        ...patch,
      },
    }));
  };

  const setTimelineScenes = (
    updater: SceneTimelineEntry[] | ((prev: SceneTimelineEntry[]) => SceneTimelineEntry[]),
  ) => {
    setStore((prev) => {
      const current = prev.cinematicTimeline ?? [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ...prev, cinematicTimeline: next };
    });
  };

  const applyGeneratedPlanToStore = (plan: ScenePlanResult) => {
    const generatedObjects = plan.boxConfig.sceneObjects ?? [];
    setStore((prev) => ({
      ...prev,
      giftBox3D: {
        ...(prev.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG),
        ...plan.boxConfig,
        sceneObjects: generatedObjects,
      },
      cinematicTimeline: plan.timelineScenes,
      cinematicSettings: {
        ...(prev.cinematicSettings ?? DEFAULT_CINEMATIC_SETTINGS),
        lightingMood: plan.mood,
        fogEnabled: plan.mood === 'horror' ? true : Boolean(prev.cinematicSettings?.fogEnabled),
        fogIntensity:
          plan.mood === 'horror' ? 0.55 : (prev.cinematicSettings?.fogIntensity ?? 0.45),
        engineSource: plan.engineMode,
        inspirationNotes: plan.inspirationSummary,
      },
      effects: {
        ...(prev.effects ?? DEFAULT_CELEBRATION_EFFECTS),
        ...plan.celebrationEffects,
        roses: plan.mood === 'romantic' || Boolean(prev.effects?.roses),
        butterflies:
          generatedObjects.some((o) => o.type === 'butterfly') ||
          Boolean(prev.effects?.butterflies),
        confetti: plan.mood === 'funny' || Boolean(prev.effects?.confetti),
        sparkles: true,
      },
    }));
    setPreviewOpened(true);
    notify(`Applied 3D scene plan (${plan.engineMode === 'gemini-free-tier' ? 'Gemini AI' : 'Free Smart Planner'})!`);
  };

  const handleGenerateAiScenePlan = async () => {
    if (!aiPrompt.trim() && !aiRefPhotoDataUrl && !aiRefVideoName && !aiRefUrl.trim()) {
      setAiError('Describe your gift surprise, upload a reference photo/video, or pick a mood.');
      return;
    }
    setAiGenerating(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/scene-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MagicalGift',
        },
        body: JSON.stringify({
          prompt: aiPrompt.trim() || `${aiMood} interactive 3D gift reveal`,
          moodPreference: aiMood,
          recipientName: store.welcome.recipientName,
          creatorName: store.welcome.creatorName,
          referenceImageBase64: aiRefPhotoDataUrl || undefined,
          referenceVideoName: aiRefVideoName || undefined,
          referenceUrl: aiRefUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | (ScenePlanResult & { error?: string; fallbackAvailable?: boolean })
        | null;

      if (!res.ok || !data || data.error) {
        setAiError(
          data?.error ||
            `Planner request returned status ${res.status}. You can apply the 100% free built-in planner below.`,
        );
        return;
      }
      setAiPlan(data);
      notify('Generated 3D scene plan! Review and click Apply to load it into your 3D gift box.');
    } catch {
      setAiError(
        'Could not reach the planner server endpoint right now. You can use the 100% free built-in planner below.',
      );
    } finally {
      setAiGenerating(false);
    }
  };

  const handleRunFreeFallbackPlanner = () => {
    const plan = buildRuleBasedScenePlan({
      prompt: aiPrompt.trim() || `${aiMood} interactive 3D gift reveal`,
      moodPreference: aiMood,
      recipientName: store.welcome.recipientName,
      creatorName: store.welcome.creatorName,
      referenceImageBase64: aiRefPhotoDataUrl || undefined,
      referenceVideoName: aiRefVideoName || undefined,
      referenceUrl: aiRefUrl.trim() || undefined,
    });
    setAiPlan(plan);
    setAiError('');
    notify('Generated free local 3D scene plan!');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) attemptClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-label="Customization Studio"
            className="vellum-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => (tab !== 'box3d' ? setTab('box3d') : attemptClose())}
                  aria-label="Back"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{tab !== 'box3d' ? 'Back' : 'Home'}</span>
                </button>
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-xl sm:text-2xl font-semibold text-[var(--t-accent)]">
                    3D Gift, Background &amp; Effects Studio
                  </h2>
                  <p className="truncate text-xs text-[var(--t-text-muted)]">
                    Customize the interactive 3D gift box, celebration effects, custom background &amp; reveal SFX
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={attemptClose}
                aria-label="Close Customization Studio"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-5 py-2.5">
              {(
                [
                  { id: 'ai-scene', label: 'AI 3D Scene Planner', icon: Wand2 },
                  { id: 'box3d', label: '3D Gift Box & Templates', icon: Box },
                  { id: 'objects', label: 'Objects Inside Box', icon: Layers },
                  { id: 'timeline', label: 'Timeline & Atmosphere', icon: Film },
                  { id: 'funny', label: 'Funny 3D & Comedy Effects', icon: Laugh },
                  { id: 'background', label: 'Background Picture / Video', icon: ImageIcon },
                  { id: 'effects', label: 'Celebration Effects', icon: Sparkles },
                  { id: 'audio', label: 'SFX & Voice Studio', icon: Volume2 },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`studio-tab-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-sm'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {statusMsg && (
              <div className="bg-emerald-50 border-b border-emerald-200 px-5 py-2 text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Studio Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {tab === 'ai-scene' && (
                <div className="space-y-6">
                  {/* Quick Mood & Preset Strip */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          1. Mood &amp; 1-Click Cinematic Surprise Presets
                        </p>
                        <p className="text-[11px] text-[var(--t-text-muted)]">
                          Pick a mood or apply any ready-made 3D surprise scene instantly at zero cost.
                        </p>
                      </div>
                      {onLaunchFullscreenPreview && (
                        <button
                          type="button"
                          onClick={onLaunchFullscreenPreview}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:opacity-90"
                        >
                          <Maximize2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                          <span>Preview Full-Screen Cinema</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-4">
                      {MOOD_CATEGORY_OPTIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setAiMood(m.id)}
                          className={`rounded-xl border p-2.5 text-left text-xs transition ${
                            aiMood === m.id
                              ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                              : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                          }`}
                        >
                          <p className="font-semibold text-[var(--t-accent)]">
                            {m.emoji} {m.label}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[var(--t-text-muted)]">{m.tagline}</p>
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {CINEMATIC_SURPRISE_PRESETS.map((preset) => (
                        <div
                          key={preset.id}
                          className="flex flex-col justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3"
                        >
                          <div>
                            <p className="text-xs font-semibold text-[var(--t-accent)]">
                              {preset.emoji} {preset.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[var(--t-text-muted)]">
                              {preset.tagline}
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid={`apply-preset-${preset.id}`}
                            onClick={() => {
                              setStore((prev) => ({
                                ...prev,
                                giftBox3D: {
                                  ...preset.boxConfig,
                                  sceneObjects: preset.objects,
                                  mood: preset.mood,
                                },
                                cinematicSettings: {
                                  ...(prev.cinematicSettings ?? DEFAULT_CINEMATIC_SETTINGS),
                                  lightingMood: preset.mood,
                                  fogEnabled: preset.mood === 'horror',
                                  fogIntensity: preset.mood === 'horror' ? 0.55 : 0.35,
                                },
                                cinematicTimeline: [
                                  {
                                    id: createId('scene'),
                                    title: preset.name,
                                    mood: preset.mood,
                                    presetId: preset.id,
                                    durationSec: 8,
                                    transition: preset.mood === 'horror' ? 'spooky-fog' : 'zoom-burst',
                                    headline: preset.headline,
                                    message: preset.message,
                                    boxShape: preset.boxConfig.boxShape,
                                    boxColor: preset.boxConfig.boxColor,
                                    lidColor: preset.boxConfig.lidColor,
                                    ribbonColor: preset.boxConfig.ribbonColor,
                                    bowColor: preset.boxConfig.bowColor,
                                    openingStyle: preset.boxConfig.openingStyle,
                                    soundEffect: preset.soundEffect,
                                    effectIntensity: preset.boxConfig.effectIntensity ?? 0.9,
                                    objects: preset.objects,
                                  },
                                ],
                              }));
                              setPreviewOpened(true);
                              notify(`Applied "${preset.name}" preset to 3D Box & Cinema Timeline.`);
                            }}
                            className="mt-2.5 w-full rounded-xl bg-[var(--t-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                          >
                            Apply Preset
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* AI Prompt & Reference Media Studio */}
                  <div className="grid gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-7 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          2. Describe Your Custom 3D Scene (Free Built-In Engine or Gemini Free Tier)
                        </p>
                        <textarea
                          rows={3}
                          data-testid="ai-scene-prompt-input"
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          placeholder="e.g. A delivery drone flies out of a navy surprise box carrying a romantic rose bouquet and floating birthday balloons, or a spooky moonlit chest with a glowing lantern..."
                          className="mt-2 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3 space-y-2">
                          <label className="block text-[11px] font-semibold text-[var(--t-accent)]">
                            Reference Picture (Optional)
                          </label>
                          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-2 text-[11px] font-medium text-[var(--t-accent)]">
                            <Upload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                            <span>{aiRefPhotoDataUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                if (file.size > 4 * 1024 * 1024) {
                                  setAiError('Reference picture must be under 4 MB.');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = () => {
                                  setAiRefPhotoDataUrl(String(reader.result || ''));
                                  setAiError('');
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          {aiRefPhotoDataUrl && (
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <img
                                src={aiRefPhotoDataUrl}
                                alt="Scene reference"
                                className="h-12 w-12 rounded-lg object-cover border border-[var(--t-border)]"
                              />
                              <button
                                type="button"
                                onClick={() => setAiRefPhotoDataUrl('')}
                                className="text-[11px] text-red-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3 space-y-2">
                          <label className="block text-[11px] font-semibold text-[var(--t-accent)]">
                            Reference Video File (Optional)
                          </label>
                          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-2 text-[11px] font-medium text-[var(--t-accent)]">
                            <Video className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                            <span>{aiRefVideoName ? 'Change Video' : 'Select Video Clip'}</span>
                            <input
                              type="file"
                              accept="video/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (file) setAiRefVideoName(file.name);
                              }}
                            />
                          </label>
                          {aiRefVideoName && (
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate text-[var(--t-text-muted)]">{aiRefVideoName}</span>
                              <button
                                type="button"
                                onClick={() => setAiRefVideoName('')}
                                className="text-red-600 hover:underline"
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-[var(--t-accent)]">
                          Inspiration URL (TikTok / YouTube / Instagram / Pinterest — Optional)
                        </label>
                        <input
                          type="url"
                          value={aiRefUrl}
                          onChange={(e) => setAiRefUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        />
                        <p className="text-[10px] text-[var(--t-text-muted)]">
                          Note: On free zero-cost servers, external social media videos are not auto-downloaded or scraped. Describe the scene or upload a reference photo/clip above so the planner captures its exact theme and objects.
                        </p>
                      </div>

                      {aiError && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                          <p>{aiError}</p>
                          <button
                            type="button"
                            onClick={handleRunFreeFallbackPlanner}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            <span>Use 100% Free Built-In Planner Instead</span>
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-testid="ai-generate-plan-btn"
                          disabled={aiGenerating}
                          onClick={() => void handleGenerateAiScenePlan()}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90 disabled:opacity-60"
                        >
                          <Wand2 className="h-4 w-4" />
                          <span>
                            {aiGenerating ? 'Generating Scene Plan...' : 'Generate 3D Scene Plan'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRunFreeFallbackPlanner}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                        >
                          <span>Quick Local Free Plan</span>
                        </button>
                      </div>
                    </div>

                    {/* Generated Plan Preview Card */}
                    <div className="lg:col-span-5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 flex flex-col justify-between space-y-4">
                      {!aiPlan ? (
                        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                          <Sparkles className="h-8 w-8 text-[var(--t-gold)]" />
                          <p className="mt-2 font-serif text-lg font-semibold text-[var(--t-accent)]">
                            Your 3D Scene Blueprint
                          </p>
                          <p className="mt-1 max-w-xs text-xs text-[var(--t-text-muted)]">
                            Generate a complete multi-scene 3D gift reveal with objects, opening animation, sound effect, and timeline pacing.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--t-accent)]">
                                {aiPlan.engineMode === 'gemini-free-tier'
                                  ? 'Gemini Free-Tier Plan'
                                  : 'Free Built-In Planner'}
                              </span>
                              <span className="text-[11px] font-medium capitalize text-[var(--t-secondary)]">
                                Mood: {aiPlan.mood}
                              </span>
                            </div>
                            <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                              {aiPlan.headline}
                            </h3>
                            <p className="text-xs leading-relaxed text-[var(--t-text-muted)]">
                              {aiPlan.message}
                            </p>

                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                                3D Objects ({(aiPlan.boxConfig.sceneObjects ?? []).length})
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {(aiPlan.boxConfig.sceneObjects ?? []).map((obj) => (
                                  <span
                                    key={obj.id}
                                    className="rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2 py-1 text-[11px] text-[var(--t-accent)]"
                                  >
                                    {SCENE_OBJECT_CATALOG.find((c) => c.type === obj.type)?.emoji ?? '✨'}{' '}
                                    {obj.label} ({obj.emergeStyle})
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                                Timeline Scenes ({aiPlan.timelineScenes.length})
                              </p>
                              <ul className="mt-1 space-y-1 text-[11px] text-[var(--t-text-muted)]">
                                {aiPlan.timelineScenes.map((sc, i) => (
                                  <li key={sc.id}>
                                    {i + 1}. <strong>{sc.title}</strong> ({sc.durationSec}s · {sc.transition})
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {aiPlan.limitationsNotice && (
                              <p className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                                {aiPlan.limitationsNotice}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            data-testid="ai-apply-plan-btn"
                            onClick={() => applyGeneratedPlanToStore(aiPlan)}
                            className="w-full rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                          >
                            Apply Plan to 3D Box &amp; Timeline
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'box3d' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Live 3D Canvas Preview */}
                  <div className="lg:col-span-5 space-y-3">
                    <div className="rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <MagicalGift3DCanvas
                        config={{ ...giftBox3D, lightweightMode: isLightweightActive }}
                        opened={previewOpened}
                        fogEnabled={cinematicSettings.fogEnabled}
                        fogIntensity={cinematicSettings.fogIntensity}
                        onOpenGift={() => {
                          setPreviewOpened(true);
                          soundSynth.playEffectSound(
                            giftBox3D.openSound,
                            store.sound.sfxVolume ?? store.sound.volume,
                            store.sound.muted,
                          );
                          giftBox3D.revealParticles.forEach((p, idx) =>
                            triggerEffect(p, 25 + idx * 18, 45),
                          );
                        }}
                        heightClassName="h-[270px]"
                      />
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (previewOpened) {
                              setPreviewOpened(false);
                            } else {
                              setPreviewOpened(true);
                              soundSynth.playEffectSound(
                                giftBox3D.openSound,
                                store.sound.sfxVolume ?? store.sound.volume,
                                store.sound.muted,
                              );
                            }
                          }}
                          className="rounded-full bg-[var(--t-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)]"
                        >
                          {previewOpened ? 'Close Preview Lid' : giftBox3D.openButtonLabel || 'Test Open Box'}
                        </button>
                        {onLaunchFullscreenPreview && (
                          <button
                            type="button"
                            onClick={onLaunchFullscreenPreview}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:opacity-90"
                          >
                            <Maximize2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                            <span>Full-Screen Cinema</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-xs">
                      <span className="font-medium text-[var(--t-accent)]">
                        Lightweight Performance Mode (Battery / Low-End Devices)
                      </span>
                      <input
                        type="checkbox"
                        checked={isLightweightActive}
                        onChange={(e) => toggleSyncedLightweight(e.target.checked)}
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>
                  </div>

                  {/* Controls */}
                  <div className="lg:col-span-7 space-y-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        1. Choose Quick Surprise Template
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {GIFT_3D_TEMPLATES.map((tpl) => {
                          const selected = giftBox3D.templateId === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => {
                                setStore((prev) => ({
                                  ...prev,
                                  giftBox3D: tpl.config,
                                }));
                                notify(`Applied "${tpl.name}" 3D template.`);
                              }}
                              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                                selected
                                  ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                                  : 'border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-gold)]'
                              }`}
                            >
                              <div
                                className="h-9 w-9 shrink-0 rounded-xl border-2"
                                style={{
                                  backgroundColor: tpl.config.boxColor,
                                  borderColor: tpl.config.ribbonColor,
                                }}
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[var(--t-accent)]">{tpl.name}</p>
                                <p className="truncate text-[11px] text-[var(--t-text-muted)]">{tpl.tagline}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          3D Box Shape
                        </label>
                        <select
                          value={giftBox3D.boxShape}
                          onChange={(e) =>
                            updateBox3D({
                              templateId: 'custom',
                              boxShape: e.target.value as GiftBox3DConfig['boxShape'],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          <option value="classic-square">Classic Luxury Cube</option>
                          <option value="tall-hatbox">Round Silk Hatbox</option>
                          <option value="flower-hatbox">Flower Scalloped Hatbox</option>
                          <option value="treasure-chest">Hinged Treasure Chest</option>
                          <option value="horror-mystery-chest">Spooky Mystery Chest</option>
                          <option value="heart-keepsake">Heart Keepsake Box</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Wrapping Texture
                        </label>
                        <select
                          value={giftBox3D.pattern}
                          onChange={(e) =>
                            updateBox3D({
                              templateId: 'custom',
                              pattern: e.target.value as GiftBox3DConfig['pattern'],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          <option value="solid-satin">Smooth Satin</option>
                          <option value="damask-gold">Luxury Damask</option>
                          <option value="polka-dots">Festive Polka Dots</option>
                          <option value="stripes">Boutique Stripes</option>
                          <option value="starlight">Starlight Foil</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Opening Style
                        </label>
                        <select
                          value={giftBox3D.openingStyle}
                          onChange={(e) =>
                            updateBox3D({
                              templateId: 'custom',
                              openingStyle: e.target.value as GiftBox3DConfig['openingStyle'],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          <option value="lid-lift">Gentle Lid Lift</option>
                          <option value="ribbon-untie-pop">Ribbon Untie &amp; Pop</option>
                          <option value="treasure-hinge">Hinged Chest Swing</option>
                          <option value="floating-spin">Floating Spin Reveal</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Lid Crest &amp; Decoration
                        </label>
                        <select
                          value={giftBox3D.decorationStyle || 'classic-bow'}
                          onChange={(e) =>
                            updateBox3D({
                              decorationStyle: e.target.value as GiftBox3DConfig['decorationStyle'],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          <option value="classic-bow">Classic Silk Bow</option>
                          <option value="rose-crest">Romantic Rose Crest</option>
                          <option value="star-crest">Magical Star Crest</option>
                          <option value="ribbon-locks">Royal Filigree Locks</option>
                          <option value="clown-spring">Playful Party Spring</option>
                          <option value="bat-seal">Spooky Wing Seal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Box Mood Lighting
                        </label>
                        <select
                          value={giftBox3D.mood || 'magical'}
                          onChange={(e) =>
                            updateBox3D({
                              mood: e.target.value as GiftMoodCategory,
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          <option value="romantic">Romantic Glow</option>
                          <option value="magical">Magical Starlight</option>
                          <option value="funny">Funny &amp; Playful</option>
                          <option value="horror">Spooky &amp; Theatrical</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(
                        [
                          ['boxColor', 'Box Base'],
                          ['lidColor', 'Box Lid'],
                          ['ribbonColor', 'Ribbons'],
                          ['bowColor', 'Silk Bow'],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs"
                        >
                          <span>{label}</span>
                          <input
                            type="color"
                            value={giftBox3D[field]}
                            onChange={(e) => updateBox3D({ templateId: 'custom', [field]: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 text-xs">
                      <label className="space-y-1">
                        <span>Animation Speed ({(giftBox3D.animationSpeed ?? 1).toFixed(2)}x)</span>
                        <input
                          type="range"
                          min={0.5}
                          max={2}
                          step={0.05}
                          value={giftBox3D.animationSpeed ?? 1}
                          onChange={(e) => updateBox3D({ animationSpeed: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>
                          Glow &amp; Effect Intensity ({Math.round((giftBox3D.effectIntensity ?? 0.8) * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={giftBox3D.effectIntensity ?? 0.8}
                          onChange={(e) => updateBox3D({ effectIntensity: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Open Button Label
                        </label>
                        <input
                          type="text"
                          value={giftBox3D.openButtonLabel || ''}
                          onChange={(e) => updateBox3D({ openButtonLabel: e.target.value })}
                          placeholder="Open Magical Gift"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Gift Opening Sound Effect
                        </label>
                        <select
                          value={giftBox3D.openSound}
                          onChange={(e) => {
                            const nextSfx = e.target.value as SoundEffectId;
                            updateBox3D({ openSound: nextSfx });
                            soundSynth.playEffectSound(nextSfx, store.sound.sfxVolume ?? 0.75, store.sound.muted);
                          }}
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        >
                          {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'objects' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Live Box + Inside Objects Preview */}
                  <div className="lg:col-span-5 space-y-3">
                    <div className="rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <MagicalGift3DCanvas
                        config={{ ...giftBox3D, lightweightMode: isLightweightActive }}
                        opened={previewOpened}
                        fogEnabled={cinematicSettings.fogEnabled}
                        fogIntensity={cinematicSettings.fogIntensity}
                        onOpenGift={() => setPreviewOpened(true)}
                        heightClassName="h-[260px]"
                      />
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewOpened((prev) => !prev)}
                          className="rounded-full bg-[var(--t-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)]"
                        >
                          {previewOpened ? 'Close Lid' : 'Unwrap & Preview Objects'}
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        Add 3D Object Inside Box
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {SCENE_OBJECT_CATALOG.map((cat) => (
                          <button
                            key={cat.type}
                            type="button"
                            data-testid={`add-object-${cat.type}`}
                            onClick={() => {
                              const newObj: SceneObjectConfig = {
                                id: createId('obj'),
                                type: cat.type,
                                label: cat.label,
                                emergeStyle: cat.defaultEmergeStyle,
                                positionOffset: { ...cat.defaultPositionOffset },
                                scale: cat.defaultScale,
                                rotationDeg: 0,
                                delaySec: Math.min(2, sceneObjects.length * 0.25),
                                speed: 1,
                                accentColor: cat.defaultColor,
                              };
                              updateBox3D({ sceneObjects: [...sceneObjects, newObj] });
                              setPreviewOpened(true);
                              notify(`Added "${cat.label}" inside your 3D box.`);
                            }}
                            className="flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2 text-left text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                          >
                            <span>{cat.emoji}</span>
                            <span className="truncate">{cat.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Inside-Box Objects List & Transform Controls */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          Objects Emerging From Box ({sceneObjects.length} / 12)
                        </p>
                        <p className="text-[11px] text-[var(--t-text-muted)]">
                          Customize how roses, butterflies, cars, drones, rings, or photos fly or pop out when the lid opens.
                        </p>
                      </div>
                      {sceneObjects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => updateBox3D({ sceneObjects: [] })}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    {sceneObjects.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-8 text-center text-xs text-[var(--t-text-muted)]">
                        No inside-box 3D objects yet. Tap any item on the left catalog (like Rose Bouquet, Delivery Drone, Supercar, or Framed Memory Photo) to place it inside your gift box!
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {sceneObjects.map((obj, idx) => (
                          <div
                            key={obj.id}
                            className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-lg">
                                  {SCENE_OBJECT_CATALOG.find((c) => c.type === obj.type)?.emoji ?? '✨'}
                                </span>
                                <input
                                  type="text"
                                  value={obj.label}
                                  onChange={(e) => {
                                    const next = sceneObjects.map((item) =>
                                      item.id === obj.id ? { ...item, label: e.target.value } : item,
                                    );
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--t-accent)]"
                                />
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  aria-label="Move object up"
                                  onClick={() => {
                                    const next = [...sceneObjects];
                                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="rounded-lg border border-[var(--t-border)] p-1.5 text-[var(--t-text-muted)] disabled:opacity-35"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === sceneObjects.length - 1}
                                  aria-label="Move object down"
                                  onClick={() => {
                                    const next = [...sceneObjects];
                                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="rounded-lg border border-[var(--t-border)] p-1.5 text-[var(--t-text-muted)] disabled:opacity-35"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove ${obj.label}`}
                                  onClick={() =>
                                    updateBox3D({
                                      sceneObjects: sceneObjects.filter((item) => item.id !== obj.id),
                                    })
                                  }
                                  className="rounded-lg border border-[var(--t-border)] p-1.5 text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
                              <div>
                                <label className="block text-[10px] text-[var(--t-text-muted)]">Object Type</label>
                                <select
                                  value={obj.type}
                                  onChange={(e) => {
                                    const next = sceneObjects.map((item) =>
                                      item.id === obj.id
                                        ? { ...item, type: e.target.value as SceneObjectType }
                                        : item,
                                    );
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2 py-1.5"
                                >
                                  {SCENE_OBJECT_CATALOG.map((cat) => (
                                    <option key={cat.type} value={cat.type}>
                                      {cat.emoji} {cat.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] text-[var(--t-text-muted)]">Emerge Motion</label>
                                <select
                                  value={obj.emergeStyle}
                                  onChange={(e) => {
                                    const next = sceneObjects.map((item) =>
                                      item.id === obj.id
                                        ? { ...item, emergeStyle: e.target.value as SceneObjectEmergeStyle }
                                        : item,
                                    );
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2 py-1.5"
                                >
                                  <option value="pop-up">Pop Up Out of Box</option>
                                  <option value="fly-out">Fly Out &amp; Hover</option>
                                  <option value="float">Gentle Levitate</option>
                                  <option value="orbit">Orbit Around Box</option>
                                  <option value="drive-out">Drive Forward Out</option>
                                  <option value="unfold">Unfold Reveal</option>
                                  <option value="burst">Celebration Burst</option>
                                </select>
                              </div>
                              <label className="flex items-center justify-between rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 mt-4 sm:mt-0">
                                <span className="text-[11px]">Accent Color</span>
                                <input
                                  type="color"
                                  value={obj.accentColor || '#EC4899'}
                                  onChange={(e) => {
                                    const next = sceneObjects.map((item) =>
                                      item.id === obj.id ? { ...item, accentColor: e.target.value } : item,
                                    );
                                    updateBox3D({ sceneObjects: next });
                                  }}
                                  className="h-5 w-7 cursor-pointer border-0 bg-transparent p-0"
                                />
                              </label>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-4 text-[11px]">
                              <label className="space-y-1">
                                <span>Scale ({obj.scale.toFixed(2)}x)</span>
                                <input
                                  type="range"
                                  min={0.4}
                                  max={2}
                                  step={0.05}
                                  value={obj.scale}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    updateBox3D({
                                      sceneObjects: sceneObjects.map((it) =>
                                        it.id === obj.id ? { ...it, scale: val } : it,
                                      ),
                                    });
                                  }}
                                  className="w-full accent-[var(--t-accent)]"
                                />
                              </label>
                              <label className="space-y-1">
                                <span>Rotate ({obj.rotationDeg}°)</span>
                                <input
                                  type="range"
                                  min={-180}
                                  max={180}
                                  step={5}
                                  value={obj.rotationDeg}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    updateBox3D({
                                      sceneObjects: sceneObjects.map((it) =>
                                        it.id === obj.id ? { ...it, rotationDeg: val } : it,
                                      ),
                                    });
                                  }}
                                  className="w-full accent-[var(--t-accent)]"
                                />
                              </label>
                              <label className="space-y-1">
                                <span>Height Y ({obj.positionOffset.y.toFixed(2)})</span>
                                <input
                                  type="range"
                                  min={0.4}
                                  max={2.4}
                                  step={0.05}
                                  value={obj.positionOffset.y}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    updateBox3D({
                                      sceneObjects: sceneObjects.map((it) =>
                                        it.id === obj.id
                                          ? { ...it, positionOffset: { ...it.positionOffset, y: val } }
                                          : it,
                                      ),
                                    });
                                  }}
                                  className="w-full accent-[var(--t-accent)]"
                                />
                              </label>
                              <label className="space-y-1">
                                <span>Delay ({obj.delaySec.toFixed(1)}s)</span>
                                <input
                                  type="range"
                                  min={0}
                                  max={3}
                                  step={0.1}
                                  value={obj.delaySec}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    updateBox3D({
                                      sceneObjects: sceneObjects.map((it) =>
                                        it.id === obj.id ? { ...it, delaySec: val } : it,
                                      ),
                                    });
                                  }}
                                  className="w-full accent-[var(--t-accent)]"
                                />
                              </label>
                            </div>

                            {obj.type === 'custom-photo' && (
                              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-2.5 text-xs">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent)]">
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>Upload Photo Into 3D Frame</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!file) return;
                                      const reader = new FileReader();
                                      reader.onload = () => {
                                        const dataUrl = String(reader.result || '');
                                        updateBox3D({
                                          sceneObjects: sceneObjects.map((it) =>
                                            it.id === obj.id ? { ...it, customImageUrl: dataUrl } : it,
                                          ),
                                        });
                                        notify('Photo placed inside 3D frame!');
                                      };
                                      reader.readAsDataURL(file);
                                    }}
                                  />
                                </label>
                                {obj.customImageUrl && (
                                  <img
                                    src={obj.customImageUrl}
                                    alt={obj.label}
                                    className="h-10 w-10 rounded-lg object-cover border border-[var(--t-border)]"
                                  />
                                )}
                              </div>
                            )}

                            {obj.type === 'flying-drone' && (
                              <input
                                type="text"
                                value={obj.messageBadge || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateBox3D({
                                    sceneObjects: sceneObjects.map((it) =>
                                      it.id === obj.id ? { ...it, messageBadge: val } : it,
                                    ),
                                  });
                                }}
                                placeholder="Floating drone banner text (e.g. Special Delivery!)"
                                className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'timeline' && (
                <div className="space-y-6">
                  {/* Global Full-Screen Cinema & Atmospheric Settings */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          Full-Screen Cinema &amp; Atmospheric Fog Settings
                        </p>
                        <p className="text-[11px] text-[var(--t-text-muted)]">
                          Control recipient auto-launch, moonlit fog depth, and multi-scene storytelling.
                        </p>
                      </div>
                      {onLaunchFullscreenPreview && (
                        <button
                          type="button"
                          onClick={onLaunchFullscreenPreview}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          <span>Preview Full Timeline in Cinema Mode</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                      <label className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2.5">
                        <span>Auto-Start Cinema on Share Open</span>
                        <input
                          type="checkbox"
                          checked={cinematicSettings.autoStartFullscreenOnOpen}
                          onChange={(e) =>
                            updateCinematicSettings({ autoStartFullscreenOnOpen: e.target.checked })
                          }
                          className="h-4 w-4 accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2.5">
                        <span>Allow Recipient Replay</span>
                        <input
                          type="checkbox"
                          checked={cinematicSettings.allowReplay !== false}
                          onChange={(e) => updateCinematicSettings({ allowReplay: e.target.checked })}
                          className="h-4 w-4 accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2.5">
                        <span>3D Atmospheric Fog</span>
                        <input
                          type="checkbox"
                          checked={cinematicSettings.fogEnabled}
                          onChange={(e) => updateCinematicSettings({ fogEnabled: e.target.checked })}
                          className="h-4 w-4 accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="space-y-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2">
                        <span>Fog Density ({Math.round(cinematicSettings.fogIntensity * 100)}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={cinematicSettings.fogIntensity}
                          onChange={(e) =>
                            updateCinematicSettings({ fogIntensity: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Multi-Scene Timeline List & Editor */}
                  <div className="grid gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                          Story Scenes ({cinematicTimeline.length})
                        </p>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const nextScene: SceneTimelineEntry = {
                                id: createId('scene'),
                                title: `Scene ${cinematicTimeline.length + 1}`,
                                mood: giftBox3D.mood ?? 'romantic',
                                durationSec: 7,
                                transition: 'fade',
                                headline: store.welcome.title || 'A Moment Crafted For You',
                                message:
                                  store.welcome.subtitle ||
                                  'Tap the 3D gift box to watch the magic unfold.',
                                boxShape: giftBox3D.boxShape,
                                boxColor: giftBox3D.boxColor,
                                lidColor: giftBox3D.lidColor,
                                ribbonColor: giftBox3D.ribbonColor,
                                bowColor: giftBox3D.bowColor,
                                openingStyle: giftBox3D.openingStyle,
                                soundEffect: giftBox3D.openSound,
                                effectIntensity: giftBox3D.effectIntensity ?? 0.85,
                                objects: sceneObjects,
                              };
                              setTimelineScenes((prev) => [...prev, nextScene]);
                              setSelectedSceneIdx(cinematicTimeline.length);
                              notify('Added new scene to timeline.');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--t-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent-contrast)]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add Scene</span>
                          </button>
                          {cinematicTimeline.length === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const plan = buildRuleBasedScenePlan({
                                  prompt: `${store.welcome.title} ${store.welcome.subtitle}`,
                                  moodPreference: giftBox3D.mood ?? 'romantic',
                                  recipientName: store.welcome.recipientName,
                                  creatorName: store.welcome.creatorName,
                                });
                                setTimelineScenes(plan.timelineScenes);
                                setSelectedSceneIdx(0);
                                notify('Populated 3-scene 3D story timeline!');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-gold)] bg-[var(--t-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent)]"
                            >
                              <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                              <span>Auto-Fill 3 Scenes</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {cinematicTimeline.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-6 text-center text-xs text-[var(--t-text-muted)]">
                          No multi-scene timeline yet. Click <strong>Add Scene</strong> or{' '}
                          <strong>Auto-Fill 3 Scenes</strong> to build a cinematic sequence.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {cinematicTimeline.map((sc, idx) => {
                            const selected = idx === Math.min(selectedSceneIdx, cinematicTimeline.length - 1);
                            return (
                              <div
                                key={sc.id}
                                onClick={() => setSelectedSceneIdx(idx)}
                                className={`cursor-pointer rounded-2xl border p-3 transition ${
                                  selected
                                    ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                                    : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[var(--t-accent)]">
                                      {idx + 1}. {sc.title}
                                    </p>
                                    <p className="truncate text-[10px] text-[var(--t-text-muted)]">
                                      {sc.mood} · {sc.durationSec}s · {sc.objects.length} objects
                                    </p>
                                  </div>
                                  <div
                                    className="flex items-center gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      aria-label="Move scene up"
                                      onClick={() => {
                                        const next = [...cinematicTimeline];
                                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                        setTimelineScenes(next);
                                        setSelectedSceneIdx(idx - 1);
                                      }}
                                      className="rounded border border-[var(--t-border)] p-1 disabled:opacity-35"
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === cinematicTimeline.length - 1}
                                      aria-label="Move scene down"
                                      onClick={() => {
                                        const next = [...cinematicTimeline];
                                        [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                        setTimelineScenes(next);
                                        setSelectedSceneIdx(idx + 1);
                                      }}
                                      className="rounded border border-[var(--t-border)] p-1 disabled:opacity-35"
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Duplicate scene"
                                      onClick={() => {
                                        const copy: SceneTimelineEntry = {
                                          ...sc,
                                          id: createId('scene'),
                                          title: `${sc.title} Copy`,
                                        };
                                        setTimelineScenes([...cinematicTimeline, copy]);
                                        setSelectedSceneIdx(cinematicTimeline.length);
                                      }}
                                      className="rounded border border-[var(--t-border)] p-1"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Delete scene"
                                      onClick={() => {
                                        const next = cinematicTimeline.filter((item) => item.id !== sc.id);
                                        setTimelineScenes(next);
                                        setSelectedSceneIdx(Math.max(0, idx - 1));
                                      }}
                                      className="rounded border border-[var(--t-border)] p-1 text-red-600"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Selected Scene Detail Editor */}
                    <div className="lg:col-span-7">
                      {cinematicTimeline.length > 0 && (() => {
                        const activeIdx = Math.min(selectedSceneIdx, cinematicTimeline.length - 1);
                        const sc = cinematicTimeline[activeIdx];
                        const patchScene = (patch: Partial<SceneTimelineEntry>) => {
                          setTimelineScenes((prev) =>
                            prev.map((item, i) => (i === activeIdx ? { ...item, ...patch } : item)),
                          );
                        };
                        return (
                          <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3 text-xs">
                            <p className="font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                              Edit Scene #{activeIdx + 1}
                            </p>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Scene Title</label>
                                <input
                                  type="text"
                                  value={sc.title}
                                  onChange={(e) => patchScene({ title: e.target.value })}
                                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Scene Headline</label>
                                <input
                                  type="text"
                                  value={sc.headline}
                                  onChange={(e) => patchScene({ headline: e.target.value })}
                                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] text-[var(--t-text-muted)]">Scene Message</label>
                              <textarea
                                rows={2}
                                value={sc.message}
                                onChange={(e) => patchScene({ message: e.target.value })}
                                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                              />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-4">
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Mood</label>
                                <select
                                  value={sc.mood}
                                  onChange={(e) => patchScene({ mood: e.target.value as GiftMoodCategory })}
                                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2"
                                >
                                  <option value="romantic">Romantic</option>
                                  <option value="funny">Funny</option>
                                  <option value="horror">Spooky</option>
                                  <option value="magical">Magical</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Duration ({sc.durationSec}s)</label>
                                <input
                                  type="range"
                                  min={2}
                                  max={20}
                                  value={sc.durationSec}
                                  onChange={(e) => patchScene({ durationSec: Number(e.target.value) })}
                                  className="mt-3 w-full accent-[var(--t-accent)]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Transition</label>
                                <select
                                  value={sc.transition}
                                  onChange={(e) =>
                                    patchScene({
                                      transition: e.target.value as SceneTimelineEntry['transition'],
                                    })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2"
                                >
                                  <option value="fade">Smooth Fade</option>
                                  <option value="zoom-burst">Zoom Burst</option>
                                  <option value="curtain">Curtain Sweep</option>
                                  <option value="spooky-fog">Spooky Mist</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] text-[var(--t-text-muted)]">Sound</label>
                                <select
                                  value={sc.soundEffect}
                                  onChange={(e) => patchScene({ soundEffect: e.target.value as SoundEffectId })}
                                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2"
                                >
                                  {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <span className="text-[11px] text-[var(--t-text-muted)]">
                                Scene objects: {sc.objects.map((o) => o.label).join(', ') || 'None'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  patchScene({ objects: sceneObjects });
                                  notify('Synced objects inside box into this scene.');
                                }}
                                className="rounded-lg border border-[var(--t-gold)] bg-[var(--t-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--t-accent)]"
                              >
                                Sync Current Box Objects
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'funny' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-5 space-y-4">
                    <FunnyAnimationStage
                      key={`${funnyMode.defaultAnimation}-${funnyMode.character}-${funnyPreviewKey}`}
                      animationId={
                        funnyMode.defaultAnimation === 'none'
                          ? 'jack-in-box'
                          : funnyMode.defaultAnimation
                      }
                      characterId={funnyMode.character}
                      speed={funnyMode.speed}
                      lightweightMode={isLightweightActive}
                      onReplay={() => {
                        setFunnyPreviewKey((k) => k + 1);
                        soundSynth.playEffectSound(
                          funnyMode.defaultSound,
                          store.sound.sfxVolume ?? 0.75,
                          store.sound.muted,
                        );
                        triggerEffect('confetti', 50, 42);
                      }}
                    />

                    <label className="flex items-center justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--t-accent)]">
                          Enable Funny Surprise Mode
                        </p>
                        <p className="text-[11px] text-[var(--t-text-muted)]">
                          Plays comedy animation before revealing sealed gifts, notes &amp; letters
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={funnyMode.enabled}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          updateFunnyMode({ enabled });
                          updateBox3D({
                            funnyPopOut: enabled,
                            funnyCharacter: funnyMode.character,
                          });
                          notify(
                            enabled
                              ? 'Funny Surprise Mode activated!'
                              : 'Funny Surprise Mode turned off.',
                          );
                        }}
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>

                    <label className="flex items-center justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-xs">
                      <span>3D Character Pops Out of Welcome Gift Box</span>
                      <input
                        type="checkbox"
                        checked={Boolean(giftBox3D.funnyPopOut)}
                        onChange={(e) =>
                          updateBox3D({
                            funnyPopOut: e.target.checked,
                            funnyCharacter: funnyMode.character,
                          })
                        }
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>

                    <label className="flex items-center justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-xs">
                      <span>Combine Comedy with Romantic Petals &amp; Hearts</span>
                      <input
                        type="checkbox"
                        checked={funnyMode.combineWithLuxury}
                        onChange={(e) => updateFunnyMode({ combineWithLuxury: e.target.checked })}
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        1. Pick Cartoon Character
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {FUNNY_CHARACTER_OPTIONS.map((char) => {
                          const selected = funnyMode.character === char.id;
                          return (
                            <button
                              key={char.id}
                              type="button"
                              onClick={() => {
                                updateFunnyMode({ character: char.id });
                                updateBox3D({ funnyCharacter: char.id });
                                setFunnyPreviewKey((k) => k + 1);
                              }}
                              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-medium transition-all ${
                                selected
                                  ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                                  : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                              }`}
                            >
                              <span className="text-2xl">{char.emoji}</span>
                              <span className="text-[var(--t-accent)]">{char.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                        2. Choose Comedy Animation
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {FUNNY_ANIMATION_OPTIONS.map((opt) => {
                          const selected = funnyMode.defaultAnimation === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                updateFunnyMode({ defaultAnimation: opt.id, enabled: true });
                                setFunnyPreviewKey((k) => k + 1);
                              }}
                              className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                                selected
                                  ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                                  : 'border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-gold)]'
                              }`}
                            >
                              <span className="text-xl">{opt.badge}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[var(--t-accent)]">{opt.label}</p>
                                <p className="text-[11px] text-[var(--t-text-muted)]">{opt.tagline}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 text-xs">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Comedy Sound Effect
                        </label>
                        <select
                          value={funnyMode.defaultSound}
                          onChange={(e) => {
                            const nextSfx = e.target.value as SoundEffectId;
                            updateFunnyMode({ defaultSound: nextSfx });
                            soundSynth.playEffectSound(nextSfx, store.sound.sfxVolume ?? 0.75, store.sound.muted);
                          }}
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs"
                        >
                          {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <label className="space-y-1">
                        <span>Speed ({funnyMode.speed.toFixed(1)}x)</span>
                        <input
                          type="range"
                          min={0.6}
                          max={1.8}
                          step={0.1}
                          value={funnyMode.speed}
                          onChange={(e) => updateFunnyMode({ speed: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span>Intro Wait ({(funnyMode.delayBeforeRevealMs / 1000).toFixed(1)}s)</span>
                        <input
                          type="range"
                          min={600}
                          max={2600}
                          step={100}
                          value={funnyMode.delayBeforeRevealMs}
                          onChange={(e) => updateFunnyMode({ delayBeforeRevealMs: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'background' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ['theme', 'Theme Default'],
                          ['gallery', 'Luxury Presets'],
                          ['color', 'Solid Color'],
                          ['image', 'Picture Background'],
                          ['video', 'Video Background'],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => updateBackground({ mode })}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                            background.mode === mode
                              ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                              : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteLocalAssetBlob(LOCAL_BACKGROUND_IDB_KEY);
                        setStore((prev) => ({ ...prev, background: DEFAULT_BACKGROUND_CONFIG }));
                        notify('Background reset to Theme Default.');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--t-border)] px-3 py-1.5 text-xs font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  {background.mode === 'gallery' && (
                    <div className="grid gap-3 sm:grid-cols-4">
                      {BUILTIN_BACKGROUND_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateBackground({
                              mode: 'gallery',
                              presetId: preset.id,
                              gradient: preset.gradient,
                            })
                          }
                          className={`overflow-hidden rounded-2xl border text-left transition-all ${
                            background.presetId === preset.id
                              ? 'border-[var(--t-accent)] ring-2 ring-[var(--t-gold)]'
                              : 'border-[var(--t-border)]'
                          }`}
                        >
                          <div className="h-16 w-full" style={{ background: preset.gradient }} />
                          <div className="bg-[var(--t-surface)] px-3 py-2">
                            <p className="text-xs font-semibold text-[var(--t-accent)]">{preset.label}</p>
                            <p className="text-[10px] text-[var(--t-text-muted)]">{preset.category}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {background.mode === 'color' && (
                    <div className="flex items-center gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <Palette className="h-5 w-5 text-[var(--t-gold)]" />
                      <span className="text-xs font-medium text-[var(--t-accent)]">Pick Solid Backdrop Color</span>
                      <input
                        type="color"
                        value={background.color || '#FAF3ED'}
                        onChange={(e) => updateBackground({ color: e.target.value })}
                        className="h-9 w-16 cursor-pointer rounded-lg border border-[var(--t-border)]"
                      />
                    </div>
                  )}

                  {(background.mode === 'image' || background.mode === 'video') && (
                    <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <div className="space-y-3">
                        <label className="block text-xs font-medium text-[var(--t-accent)]">
                          Paste {background.mode === 'video' ? 'MP4/WebM Video' : 'Picture'} URL
                        </label>
                        <input
                          type="url"
                          value={background.mediaUrl === LOCAL_BACKGROUND_MARKER ? '' : background.mediaUrl || ''}
                          onChange={(e) =>
                            updateBackground({
                              mediaUrl: e.target.value.trim(),
                              serverUrl: undefined,
                              hasLocalBlob: false,
                            })
                          }
                          placeholder={
                            background.mode === 'video'
                              ? 'https://example.com/loop.mp4'
                              : 'https://example.com/backdrop.jpg'
                          }
                          className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                        />

                        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--t-gold)] bg-[var(--t-bg)] px-4 py-3 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]">
                          <Upload className="h-4 w-4 text-[var(--t-secondary)]" />
                          <span>
                            Upload {background.mode === 'video' ? 'Background Video' : 'Background Picture'} from Device
                          </span>
                          <input
                            type="file"
                            accept={background.mode === 'video' ? 'video/*' : 'image/*'}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              if (background.mode === 'video') {
                                if (!isAcceptedVideoFile(file)) return;
                                await saveLocalAssetBlob(LOCAL_BACKGROUND_IDB_KEY, file);
                                updateBackground({
                                  mode: 'video',
                                  mediaUrl: LOCAL_BACKGROUND_MARKER,
                                  serverUrl: undefined,
                                  hasLocalBlob: true,
                                });
                                notify('Custom background video saved.');
                              } else {
                                const reader = new FileReader();
                                reader.onload = () => {
                                  updateBackground({
                                    mode: 'image',
                                    mediaUrl: String(reader.result || ''),
                                    serverUrl: undefined,
                                    hasLocalBlob: false,
                                  });
                                  notify('Custom background picture applied.');
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      <div className="relative h-36 overflow-hidden rounded-2xl border border-[var(--t-border)] bg-black/15">
                        {bgPreviewUrl && background.mode === 'image' && (
                          <img
                            src={bgPreviewUrl}
                            alt="Background preview"
                            style={{
                              filter: `brightness(${background.brightness}%) blur(${background.blur}px)`,
                              opacity: background.opacity / 100,
                              objectPosition: background.position,
                            }}
                            className="h-full w-full object-cover"
                          />
                        )}
                        {bgPreviewUrl && background.mode === 'video' && (
                          <video
                            src={bgPreviewUrl}
                            autoPlay
                            muted
                            loop
                            playsInline
                            style={{
                              filter: `brightness(${background.brightness}%) blur(${background.blur}px)`,
                              opacity: background.opacity / 100,
                            }}
                            className="h-full w-full object-cover"
                          />
                        )}
                        {!bgPreviewUrl && (
                          <div className="flex h-full items-center justify-center text-xs text-[var(--t-text-muted)]">
                            Live backdrop preview
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {background.mode !== 'theme' && (
                    <div className="grid gap-4 sm:grid-cols-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 text-xs">
                      <label className="space-y-1">
                        <span>Brightness ({background.brightness}%)</span>
                        <input
                          type="range"
                          min={40}
                          max={130}
                          value={background.brightness}
                          onChange={(e) => updateBackground({ brightness: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Soft Blur ({background.blur}px)</span>
                        <input
                          type="range"
                          min={0}
                          max={16}
                          value={background.blur}
                          onChange={(e) => updateBackground({ blur: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Opacity ({background.opacity}%)</span>
                        <input
                          type="range"
                          min={15}
                          max={100}
                          value={background.opacity}
                          onChange={(e) => updateBackground({ opacity: Number(e.target.value) })}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Focal Position</span>
                        <select
                          value={background.position}
                          onChange={(e) =>
                            updateBackground({ position: e.target.value as BackgroundCustomConfig['position'] })
                          }
                          className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5"
                        >
                          <option value="center">Center</option>
                          <option value="top">Top</option>
                          <option value="bottom">Bottom</option>
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {tab === 'effects' && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(
                      [
                        ['petals', 'Falling Flower Petals', 'petals'],
                        ['roses', 'Blooming Velvet Roses', 'roses'],
                        ['butterflies', 'Fluttering Butterflies', 'butterflies'],
                        ['hearts', 'Floating Romantic Hearts', 'hearts'],
                        ['balloons', 'Rising Gift Balloons', 'balloons'],
                        ['confetti', 'Confetti Celebration', 'confetti'],
                        ['fireworks', 'Golden Fireworks', 'fireworks'],
                        ['sparkles', 'Glow Sparkle Trail', 'sparkles'],
                        ['ribbons', 'Festival Ribbons', 'ribbons'],
                      ] as const
                    ).map(([field, label, effectType]) => {
                      const active = effects[field];
                      return (
                        <div
                          key={field}
                          className="flex items-center justify-between rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3"
                        >
                          <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--t-accent)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={(e) => updateEffects({ [field]: e.target.checked })}
                              className="h-4 w-4 accent-[var(--t-accent)]"
                            />
                            <span>{label}</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => triggerEffect(effectType, 50, 40)}
                            className="rounded-lg border border-[var(--t-border)] px-2.5 py-1 text-[10px] font-semibold text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                          >
                            Test
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                    <div>
                      <p className="text-xs font-semibold text-[var(--t-accent)]">Particle Density</p>
                      <div className="mt-2 flex gap-2">
                        {(['gentle', 'balanced', 'festive'] as const).map((level) => (
                          <button
                            key={level}
                            type="button"
                            onClick={() => updateEffects({ intensity: level })}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-medium capitalize ${
                              effects.intensity === level
                                ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[var(--t-accent)]">
                      <span>Lightweight Performance Mode (Smoother 60fps on Mobile)</span>
                      <input
                        type="checkbox"
                        checked={isLightweightActive}
                        onChange={(e) => toggleSyncedLightweight(e.target.checked)}
                        className="h-4 w-4 accent-[var(--t-accent)]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {tab === 'audio' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[var(--t-accent)]">
                        Celebration &amp; Funny Sound Effects Volume ({Math.round((store.sound.sfxVolume ?? 0.75) * 100)}%)
                      </p>
                      <button
                        type="button"
                        onClick={() => soundSynth.stopAllSfx()}
                        className="rounded-lg border border-[var(--t-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-secondary)]"
                      >
                        Stop SFX
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={store.sound.sfxVolume ?? 0.75}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setStore((prev) => ({
                          ...prev,
                          sound: { ...prev.sound, sfxVolume: v },
                        }));
                      }}
                      className="w-full accent-[var(--t-accent)]"
                    />
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom' && o.id !== 'none').map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          soundSynth.playEffectSound(
                            opt.id,
                            store.sound.sfxVolume ?? 0.75,
                            store.sound.muted,
                          )
                        }
                        className="flex items-center justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 text-left hover:border-[var(--t-gold)]"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[var(--t-accent)]">{opt.label}</p>
                          <p className="text-[10px] text-[var(--t-text-muted)]">{opt.hint}</p>
                        </div>
                        <Volume2 className="h-4 w-4 text-[var(--t-gold)]" />
                      </button>
                    ))}
                  </div>

                  {/* Built-in Voice / Funny Clip Tester */}
                  <div className="space-y-3">
                    <VoiceRecorderControl
                      title="Record a Voice Note or Funny Sound Preview"
                      subtitle="Microphone starts only after you tap Allow Microphone and press Record. Creators can also attach clips directly inside any Custom Section."
                      saveLabel="Preview Saved Clip"
                      onStateChange={(st) =>
                        setVoiceRecorderDirty(st.isRecording || st.hasUnsavedRecording)
                      }
                      onSaveRecording={(blob) => {
                        if (savedSampleUrl.startsWith('blob:')) {
                          URL.revokeObjectURL(savedSampleUrl);
                        }
                        const url = URL.createObjectURL(blob);
                        setSavedSampleUrl(url);
                        setVoiceRecorderDirty(false);
                        notify('Voice / funny sound clip saved for preview!');
                      }}
                    />
                    {savedSampleUrl && (
                      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--t-accent)]">
                          Last Saved Preview Clip:
                        </span>
                        <audio src={savedSampleUrl} controls className="h-9 max-w-xs" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3">
              <button
                type="button"
                onClick={attemptClose}
                className="min-h-[40px] rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-xl bg-[var(--t-accent)] px-6 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Save &amp; Return
              </button>
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={showDiscardConfirm}
            title="Discard Unsaved Recording?"
            message="You have an active or unsaved voice recording in the studio. Closing now will discard it."
            onConfirm={() => {
              setShowDiscardConfirm(false);
              setVoiceRecorderDirty(false);
              onClose();
            }}
            onCancel={() => setShowDiscardConfirm(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
