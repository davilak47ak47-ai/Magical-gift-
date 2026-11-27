import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Crop,
  Download,
  Eye,
  FlipHorizontal,
  FlipVertical,
  Loader2,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import type { PhotoEditAdjustments, PhotoFilterId } from '../types/gift';
import {
  PHOTO_FILTERS,
  createDefaultPhotoRecipe,
  exportEditedPhotoBlob,
  loadImageElement,
  renderPhotoRecipeToCanvas,
} from '../utils/photoEditorEngine';
import { uploadMediaBlob } from '../utils/surpriseApi';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';

export interface PhotoEditorSaveResult {
  imageUrl: string;
  originalImageUrl: string;
  editRecipe: PhotoEditAdjustments;
  caption?: string;
}

interface Props {
  isOpen: boolean;
  initialImageUrl: string;
  originalImageUrl?: string;
  initialRecipe?: PhotoEditAdjustments;
  initialCaption?: string;
  uploadEditedToServer?: boolean;
  onSaveEdited: (result: PhotoEditorSaveResult) => void;
  onClose: () => void;
}

type StudioTab = 'filters' | 'light' | 'detail' | 'crop';
type CropAspect = 'free' | '1:1' | '4:5' | '9:16' | '16:9';

export const PhotoEditorModal: React.FC<Props> = ({
  isOpen,
  initialImageUrl,
  originalImageUrl,
  initialRecipe,
  initialCaption = '',
  uploadEditedToServer = true,
  onSaveEdited,
  onClose,
}) => {
  const sourceUrl = originalImageUrl || initialImageUrl;

  const [tab, setTab] = useState<StudioTab>('filters');
  const [recipe, setRecipe] = useState<PhotoEditAdjustments>(
    () => initialRecipe || createDefaultPhotoRecipe(),
  );
  const [history, setHistory] = useState<PhotoEditAdjustments[]>(() => [
    initialRecipe || createDefaultPhotoRecipe(),
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [caption, setCaption] = useState(initialCaption);
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [cropAspect, setCropAspect] = useState<CropAspect>('free');
  const [dirty, setDirty] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [imageReady, setImageReady] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const base = initialRecipe || createDefaultPhotoRecipe();
    setRecipe(base);
    setHistory([base]);
    setHistoryIdx(0);
    setCaption(initialCaption);
    setComparingOriginal(false);
    setDirty(false);
    setErrorMsg('');
    setImageReady(false);

    let cancelled = false;
    loadImageElement(sourceUrl)
      .then((img) => {
        if (cancelled) return;
        imgRef.current = img;
        setImageReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load image into Photo Studio. If this is an external link, try downloading and uploading it locally.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, sourceUrl, initialRecipe, initialCaption]);

  const drawPreview = useCallback(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !imageReady) return;

    const activeRecipe = comparingOriginal ? createDefaultPhotoRecipe() : recipe;
    const rendered = renderPhotoRecipeToCanvas(img, activeRecipe, 960);
    canvas.width = rendered.width;
    canvas.height = rendered.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [recipe, comparingOriginal, imageReady]);

  useEffect(() => {
    if (!isOpen || !imageReady) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      drawPreview();
      rafRef.current = null;
    });
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isOpen, imageReady, drawPreview]);

  const commitRecipe = (next: PhotoEditAdjustments) => {
    const sliced = history.slice(0, historyIdx + 1);
    const updated = [...sliced, next].slice(-30);
    setHistory(updated);
    setHistoryIdx(updated.length - 1);
    setRecipe(next);
    setDirty(true);
  };

  const previewRecipe = (patch: Partial<PhotoEditAdjustments>) => {
    setRecipe((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const commitCurrentToHistory = () => {
    const current = history[historyIdx];
    if (JSON.stringify(current) === JSON.stringify(recipe)) return;
    commitRecipe(recipe);
  };

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setRecipe(history[nextIdx]);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setRecipe(history[nextIdx]);
  };

  const handleResetAll = () => {
    const def = createDefaultPhotoRecipe();
    setCropAspect('free');
    commitRecipe(def);
  };

  const applyAspectCrop = (aspect: CropAspect) => {
    setCropAspect(aspect);
    const img = imgRef.current;
    if (!img || aspect === 'free') {
      commitRecipe({ ...recipe, crop: { x: 0, y: 0, width: 1, height: 1 } });
      return;
    }
    const imgW = img.naturalWidth || img.width || 1;
    const imgH = img.naturalHeight || img.height || 1;
    const imgRatio = imgW / imgH;
    const ratioMap: Record<Exclude<CropAspect, 'free'>, number> = {
      '1:1': 1,
      '4:5': 4 / 5,
      '9:16': 9 / 16,
      '16:9': 16 / 9,
    };
    const targetRatio = ratioMap[aspect];
    let width = 1;
    let height = 1;
    if (imgRatio > targetRatio) {
      width = Math.max(0.1, Math.min(1, targetRatio / imgRatio));
    } else {
      height = Math.max(0.1, Math.min(1, imgRatio / targetRatio));
    }
    const x = Number(((1 - width) / 2).toFixed(4));
    const y = Number(((1 - height) / 2).toFixed(4));
    commitRecipe({
      ...recipe,
      crop: {
        x,
        y,
        width: Number(width.toFixed(4)),
        height: Number(height.toFixed(4)),
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const { blob, dataUrl } = await exportEditedPhotoBlob(sourceUrl, recipe, 'image/jpeg', 0.92);
      let finalUrl = dataUrl;
      if (uploadEditedToServer) {
        try {
          finalUrl = await uploadMediaBlob(blob, 'image');
        } catch {
          // Keep Data URL offline / if media server unavailable
          finalUrl = dataUrl;
        }
      }
      onSaveEdited({
        imageUrl: finalUrl,
        originalImageUrl: sourceUrl,
        editRecipe: recipe,
        caption: caption.trim() || undefined,
      });
      setDirty(false);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to export edited photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCopy = async () => {
    try {
      const { dataUrl } = await exportEditedPhotoBlob(sourceUrl, recipe, 'image/jpeg', 0.94);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `moja-edited-${Date.now()}.jpg`;
      a.click();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download copy.');
    }
  };

  const attemptClose = () => {
    if (dirty && !saving) {
      setConfirmDiscardOpen(true);
    } else {
      onClose();
    }
  };

  const sliderRow = (
    label: string,
    key: keyof Pick<
      PhotoEditAdjustments,
      | 'exposure'
      | 'brightness'
      | 'contrast'
      | 'highlights'
      | 'shadows'
      | 'saturation'
      | 'warmth'
      | 'sharpness'
      | 'vignette'
      | 'backgroundBlur'
    >,
    min: number,
    max: number,
  ) => {
    const val = recipe[key];
    return (
      <label key={key} className="block space-y-1 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-[var(--t-text)]">{label}</span>
          <span className="font-mono text-[11px] text-[var(--t-accent)]">
            {val > 0 && min < 0 ? `+${val}` : val}
          </span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          value={val}
          onChange={(e) => previewRecipe({ [key]: Number(e.target.value) })}
          onMouseUp={commitCurrentToHistory}
          onTouchEnd={commitCurrentToHistory}
          className="w-full accent-[var(--t-accent)]"
        />
      </label>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="photo-editor-backdrop"
          data-testid="photo-editor-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            className="vellum-card flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={attemptClose}
                  aria-label="Back from Photo Studio"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-semibold text-[var(--t-accent)] flex items-center gap-2">
                    <Wand2 className="h-4 w-4 text-[var(--t-gold)]" />
                    <span>Moja Photo Editing Studio</span>
                  </h2>
                  <p className="text-[11px] text-[var(--t-text-muted)]">
                    Non-destructive Lightroom controls · 14 filters · Original photo stays safe for re-editing
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyIdx <= 0}
                  title="Undo"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs font-medium text-[var(--t-accent)] disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyIdx >= history.length - 1}
                  title="Redo"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs font-medium text-[var(--t-accent)] disabled:opacity-40"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Redo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setComparingOriginal((c) => !c)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                    comparingOriginal
                      ? 'border-[var(--t-gold)] bg-amber-100 text-amber-900'
                      : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-accent)]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{comparingOriginal ? 'Viewing Original' : 'Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs font-medium text-[var(--t-text-muted)] hover:text-rose-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
                <button
                  type="button"
                  onClick={attemptClose}
                  aria-label="Close Photo Studio"
                  className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="border-b border-rose-200 bg-rose-50 px-5 py-2 text-xs font-medium text-rose-800">
                {errorMsg}
              </div>
            )}

            {/* Main Workspace */}
            <div className="grid flex-1 overflow-hidden lg:grid-cols-12">
              {/* Live Canvas Preview */}
              <div className="relative flex flex-col items-center justify-center bg-neutral-950 p-4 lg:col-span-7 overflow-hidden">
                {!imageReady && !errorMsg && (
                  <div className="flex flex-col items-center gap-2 text-white/75 text-xs">
                    <Loader2 className="h-6 w-6 animate-spin text-[#D8B878]" />
                    <span>Loading photograph...</span>
                  </div>
                )}
                <canvas
                  ref={canvasRef}
                  className={`max-h-[44vh] lg:max-h-[70vh] max-w-full rounded-xl object-contain shadow-2xl ${
                    imageReady ? 'block' : 'hidden'
                  }`}
                />
                {comparingOriginal && (
                  <span className="absolute left-4 top-4 rounded-full bg-amber-500/90 px-3 py-1 text-[11px] font-bold text-neutral-950">
                    Original Unedited Photo
                  </span>
                )}
              </div>

              {/* Studio Controls */}
              <div className="flex flex-col border-t lg:border-l lg:border-t-0 border-[var(--t-border)] bg-[var(--t-surface)] lg:col-span-5 overflow-hidden">
                {/* Tabs */}
                <div className="grid grid-cols-4 gap-1 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] p-2 text-[11px] font-semibold">
                  {(
                    [
                      { id: 'filters', label: 'Filters (14)', icon: Sparkles },
                      { id: 'light', label: 'Light & Color', icon: Sun },
                      { id: 'detail', label: 'Portrait & Blur', icon: SlidersHorizontal },
                      { id: 'crop', label: 'Crop & Rotate', icon: Crop },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 transition ${
                          active
                            ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                            : 'text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tab Panel */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {tab === 'filters' && (
                    <div className="space-y-4">
                      <label className="block space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--t-accent)]">
                            Filter Intensity
                          </span>
                          <span className="font-mono text-[11px] text-[var(--t-accent)]">
                            {recipe.filterIntensity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={recipe.filterIntensity}
                          onChange={(e) =>
                            previewRecipe({ filterIntensity: Number(e.target.value) })
                          }
                          onMouseUp={commitCurrentToHistory}
                          onTouchEnd={commitCurrentToHistory}
                          className="w-full accent-[var(--t-accent)]"
                        />
                      </label>

                      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
                        {PHOTO_FILTERS.map((f) => {
                          const selected = recipe.filterId === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() =>
                                commitRecipe({
                                  ...recipe,
                                  filterId: f.id as PhotoFilterId,
                                })
                              }
                              className={`group overflow-hidden rounded-xl border text-left transition ${
                                selected
                                  ? 'border-[var(--t-accent)] ring-2 ring-[var(--t-gold)]'
                                  : 'border-[var(--t-border)] hover:border-[var(--t-gold)]'
                              }`}
                            >
                              <div className="h-14 w-full overflow-hidden bg-neutral-900">
                                <img
                                  src={sourceUrl}
                                  alt={f.name}
                                  style={{ filter: f.cssFilterPreview }}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="flex items-center justify-between px-2 py-1.5 bg-[var(--t-bg)]">
                                <span className="truncate text-[11px] font-semibold text-[var(--t-text)]">
                                  {f.name}
                                </span>
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: f.badgeColor }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {tab === 'light' && (
                    <div className="space-y-3.5">
                      {sliderRow('Exposure', 'exposure', -100, 100)}
                      {sliderRow('Brightness', 'brightness', -100, 100)}
                      {sliderRow('Contrast', 'contrast', -100, 100)}
                      {sliderRow('Highlights', 'highlights', -100, 100)}
                      {sliderRow('Shadows', 'shadows', -100, 100)}
                      {sliderRow('Saturation', 'saturation', -100, 100)}
                      {sliderRow('Warmth / Cool', 'warmth', -100, 100)}
                    </div>
                  )}

                  {tab === 'detail' && (
                    <div className="space-y-4">
                      {sliderRow('Sharpness', 'sharpness', 0, 100)}
                      {sliderRow('Luxury Vignette', 'vignette', 0, 100)}
                      <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3 space-y-2">
                        {sliderRow('Portrait Background Blur', 'backgroundBlur', 0, 100)}
                        <p className="text-[11px] leading-relaxed text-[var(--t-text-muted)]">
                          Creates a center-focused radial depth blur keeping faces or central subjects crisp while softening edges.
                        </p>
                      </div>
                    </div>
                  )}

                  {tab === 'crop' && (
                    <div className="space-y-4 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--t-accent)] mb-2">Aspect Ratio Presets</p>
                        <div className="grid grid-cols-5 gap-1.5">
                          {(
                            [
                              { id: 'free', label: 'Full' },
                              { id: '1:1', label: '1:1' },
                              { id: '4:5', label: '4:5' },
                              { id: '9:16', label: '9:16' },
                              { id: '16:9', label: '16:9' },
                            ] as const
                          ).map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => applyAspectCrop(preset.id)}
                              className={`rounded-xl border py-2 font-semibold ${
                                cropAspect === preset.id
                                  ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                  : 'border-[var(--t-border)] bg-[var(--t-bg)]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3 space-y-3">
                        <p className="font-semibold text-[var(--t-accent)]">Crop Frame &amp; Position</p>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Crop Zoom ({Math.round((1 / Math.max(0.2, recipe.crop.width)) * 100)}%)</span>
                          </div>
                          <input
                            type="range"
                            min={35}
                            max={100}
                            value={Math.round(recipe.crop.width * 100)}
                            onChange={(e) => {
                              const pct = Number(e.target.value) / 100;
                              const ratio = recipe.crop.height / Math.max(0.1, recipe.crop.width);
                              const nextW = Math.min(1, pct);
                              const nextH = Math.min(1, nextW * ratio);
                              previewRecipe({
                                crop: {
                                  width: Number(nextW.toFixed(4)),
                                  height: Number(nextH.toFixed(4)),
                                  x: Number(Math.min(1 - nextW, recipe.crop.x).toFixed(4)),
                                  y: Number(Math.min(1 - nextH, recipe.crop.y).toFixed(4)),
                                },
                              });
                            }}
                            onMouseUp={commitCurrentToHistory}
                            className="w-full accent-[var(--t-accent)]"
                          />
                        </label>
                        {recipe.crop.width < 0.99 && (
                          <label className="block space-y-1">
                            <span>Horizontal Position</span>
                            <input
                              type="range"
                              min={0}
                              max={Math.round((1 - recipe.crop.width) * 100)}
                              value={Math.round(recipe.crop.x * 100)}
                              onChange={(e) =>
                                previewRecipe({
                                  crop: { ...recipe.crop, x: Number(e.target.value) / 100 },
                                })
                              }
                              onMouseUp={commitCurrentToHistory}
                              className="w-full accent-[var(--t-accent)]"
                            />
                          </label>
                        )}
                        {recipe.crop.height < 0.99 && (
                          <label className="block space-y-1">
                            <span>Vertical Position</span>
                            <input
                              type="range"
                              min={0}
                              max={Math.round((1 - recipe.crop.height) * 100)}
                              value={Math.round(recipe.crop.y * 100)}
                              onChange={(e) =>
                                previewRecipe({
                                  crop: { ...recipe.crop, y: Number(e.target.value) / 100 },
                                })
                              }
                              onMouseUp={commitCurrentToHistory}
                              className="w-full accent-[var(--t-accent)]"
                            />
                          </label>
                        )}
                      </div>

                      <div className="space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3">
                        <p className="font-semibold text-[var(--t-accent)]">Rotate &amp; Straighten</p>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              commitRecipe({
                                ...recipe,
                                rotationDeg: ((recipe.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] py-2 font-semibold"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>90°</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitRecipe({ ...recipe, flipH: !recipe.flipH })
                            }
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                              recipe.flipH
                                ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                            }`}
                          >
                            <FlipHorizontal className="h-3.5 w-3.5" />
                            <span>Flip H</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitRecipe({ ...recipe, flipV: !recipe.flipV })
                            }
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${
                              recipe.flipV
                                ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                                : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                            }`}
                          >
                            <FlipVertical className="h-3.5 w-3.5" />
                            <span>Flip V</span>
                          </button>
                        </div>
                        <label className="block space-y-1">
                          <div className="flex justify-between">
                            <span>Straighten Angle</span>
                            <span className="font-mono">{recipe.straightenDeg}°</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={0.5}
                            value={recipe.straightenDeg}
                            onChange={(e) =>
                              previewRecipe({ straightenDeg: Number(e.target.value) })
                            }
                            onMouseUp={commitCurrentToHistory}
                            className="w-full accent-[var(--t-accent)]"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Caption Input */}
                  <div className="pt-2 border-t border-[var(--t-border)]">
                    <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                      Photo Caption
                    </label>
                    <input
                      type="text"
                      value={caption}
                      onChange={(e) => {
                        setCaption(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="Add a warm memory caption..."
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Sticky Footer Actions */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--t-border)] bg-[var(--t-bg)] p-3.5">
                  <button
                    type="button"
                    onClick={() => void handleDownloadCopy()}
                    disabled={!imageReady || saving}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-45"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={!imageReady || saving}
                    className="flex-1 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    <span>{saving ? 'Exporting & Saving...' : 'Save Photo Changes'}</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>

          <ConfirmCloseDialog
            isOpen={confirmDiscardOpen}
            title="Discard photo studio edits?"
            message="You have unsaved filters or adjustments in the Photo Studio. Closing now will discard them and keep your original photo untouched."
            confirmLabel="Discard Edits"
            cancelLabel="Keep Editing"
            onConfirmDiscard={() => {
              setConfirmDiscardOpen(false);
              onClose();
            }}
            onCancelKeepEditing={() => setConfirmDiscardOpen(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
