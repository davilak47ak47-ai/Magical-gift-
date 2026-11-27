import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PhotoEntry, PhotoViewerBackground } from '../types/gift';

interface Props {
  photos: PhotoEntry[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  canEdit?: boolean;
  onEditPhoto?: (photo: PhotoEntry, index: number) => void;
  onUpdateViewerBackground?: (
    photo: PhotoEntry,
    index: number,
    background: PhotoViewerBackground,
  ) => void;
}

const SOLID_COLOR_PRESETS = [
  '#110D10',
  '#231520',
  '#12212E',
  '#182820',
  '#3A1929',
  '#2C2217',
];

const GRADIENT_PRESETS = [
  { id: 'rose-velvet', label: 'Rose Velvet', css: 'linear-gradient(135deg, #2b101d 0%, #6b2442 50%, #1c0c14 100%)' },
  { id: 'champagne-dusk', label: 'Champagne Dusk', css: 'linear-gradient(135deg, #2c2013 0%, #7d5b2b 50%, #18130f 100%)' },
  { id: 'midnight-aurora', label: 'Midnight Aurora', css: 'linear-gradient(135deg, #0b132b 0%, #1c2541 48%, #3a506b 100%)' },
  { id: 'emerald-mist', label: 'Emerald Mist', css: 'linear-gradient(135deg, #0b2019 0%, #1c4c3b 52%, #0e1c17 100%)' },
  { id: 'lavender-twilight', label: 'Lavender Twilight', css: 'linear-gradient(135deg, #1f1636 0%, #4a3470 50%, #161026 100%)' },
];

export const PhotoLightboxModal: React.FC<Props> = ({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
  canEdit = false,
  onEditPhoto,
  onUpdateViewerBackground,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loadingImg, setLoadingImg] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [bgDrawerOpen, setBgDrawerOpen] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < photos.length;
  const activePhoto = isOpen && activeIndex !== null ? photos[activeIndex] : null;
  const activeBg: PhotoViewerBackground = activePhoto?.viewerBackground || {
    mode: 'dark',
    animation: 'none',
  };

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setLoadingImg(true);
    setImgError(false);
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bgDrawerOpen) setBgDrawerOpen(false);
        else onClose();
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((activeIndex + 1) % photos.length);
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, Number((z + 0.35).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.35).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeIndex, photos.length, onClose, onChangeIndex, bgDrawerOpen]);

  const handlePrev = () => {
    if (activeIndex === null || photos.length <= 1) return;
    onChangeIndex((activeIndex - 1 + photos.length) % photos.length);
  };

  const handleNext = () => {
    if (activeIndex === null || photos.length <= 1) return;
    onChangeIndex((activeIndex + 1) % photos.length);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.35).toFixed(2))));
  const handleZoomOut = () =>
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.35).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleBgChange = (nextBg: PhotoViewerBackground) => {
    if (!activePhoto || activeIndex === null || !onUpdateViewerBackground) return;
    onUpdateViewerBackground(activePhoto, activeIndex, nextBg);
  };

  const handleUploadBgImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        handleBgChange({
          ...activeBg,
          mode: 'image',
          imageUrl: dataUrl,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const stageStyle: React.CSSProperties =
    activeBg.mode === 'color' && activeBg.color
      ? { backgroundColor: activeBg.color }
      : activeBg.mode === 'gradient' && activeBg.gradient
        ? { backgroundImage: activeBg.gradient }
        : { backgroundColor: '#0c080a' };

  return (
    <AnimatePresence>
      {isOpen && activePhoto && activeIndex !== null && (
        <motion.div
          key="photo-lightbox-backdrop"
          data-testid="photo-lightbox-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label="Premium photo viewer"
          style={stageStyle}
          className="fixed inset-0 z-[70] flex flex-col text-[#FFF9F2] overflow-hidden"
        >
          {/* Optional Custom Background Image Layer */}
          {activeBg.mode === 'image' && activeBg.imageUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-50 blur-sm scale-105"
              style={{ backgroundImage: `url("${activeBg.imageUrl}")` }}
            />
          )}

          {/* Optional Ambient Floating Glow Backdrop Animation */}
          {activeBg.animation === 'floating-glow' && (
            <motion.div
              aria-hidden="true"
              animate={{
                opacity: [0.22, 0.48, 0.22],
                scale: [1, 1.08, 1],
              }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, rgba(216,184,120,0.34), transparent 62%)',
              }}
            />
          )}

          {/* Top Toolbar */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-black/50 px-3 py-2.5 backdrop-blur-md sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to gallery"
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-[#FFF9F2] transition hover:bg-white/20"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#D8B878]">
                  Photo {activeIndex + 1} of {photos.length}
                  {zoom > 1 ? ` · ${Math.round(zoom * 100)}%` : ''}
                </p>
                <h2 className="truncate font-serif text-base font-semibold text-[#FFF9F2] sm:text-lg">
                  {activePhoto.caption || activePhoto.dateLabel || 'Memory Photograph'}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {canEdit && onEditPhoto && (
                <button
                  type="button"
                  onClick={() => onEditPhoto(activePhoto, activeIndex)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D8B878]/60 bg-[#D8B878]/15 px-3 text-xs font-semibold text-[#F6E2B3] transition hover:bg-[#D8B878]/30"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Edit Photo</span>
                </button>
              )}

              {canEdit && onUpdateViewerBackground && (
                <button
                  type="button"
                  onClick={() => setBgDrawerOpen((v) => !v)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    bgDrawerOpen
                      ? 'border-[#D8B878] bg-[#D8B878] text-[#1D171B]'
                      : 'border-white/25 bg-white/10 text-[#FFF9F2] hover:bg-white/20'
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Viewer Backdrop</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out photo"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-medium text-[#FFF9F2] transition hover:bg-white/20 disabled:opacity-40"
              >
                <ZoomOut className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 3}
                aria-label="Zoom in photo"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-medium text-[#FFF9F2] transition hover:bg-white/20 disabled:opacity-40"
              >
                <ZoomIn className="h-4 w-4" />
              </button>

              {zoom > 1 && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  aria-label="Reset zoom"
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-xs font-medium text-[#FFF9F2] transition hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>100%</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo viewer"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#D8B878] px-3 text-xs font-semibold text-[#1D171B] transition hover:opacity-90"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          {/* Creator Viewer Background Customization Drawer */}
          {bgDrawerOpen && canEdit && onUpdateViewerBackground && (
            <div className="relative z-20 border-b border-white/15 bg-black/75 px-4 py-3 text-xs backdrop-blur-md sm:px-6 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#D8B878] flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Customize Premium Photo Viewer Background (keeps original image untouched)</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBgDrawerOpen(false)}
                  className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] hover:bg-white/10"
                >
                  Done
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBgChange({ ...activeBg, mode: 'dark' })}
                  className={`rounded-lg border px-2.5 py-1.5 font-medium ${
                    activeBg.mode === 'dark' ? 'border-[#D8B878] bg-white/15' : 'border-white/20'
                  }`}
                >
                  Velvet Dark
                </button>
                {SOLID_COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => handleBgChange({ ...activeBg, mode: 'color', color: hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      activeBg.mode === 'color' && activeBg.color === hex
                        ? 'border-[#D8B878] scale-110'
                        : 'border-white/30'
                    }`}
                  />
                ))}
                {GRADIENT_PRESETS.map((grad) => (
                  <button
                    key={grad.id}
                    type="button"
                    onClick={() =>
                      handleBgChange({ ...activeBg, mode: 'gradient', gradient: grad.css })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      activeBg.mode === 'gradient' && activeBg.gradient === grad.css
                        ? 'border-[#D8B878] ring-1 ring-[#D8B878]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundImage: grad.css }}
                  >
                    {grad.label}
                  </button>
                ))}
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 font-medium hover:bg-white/20">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Backdrop</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadBgImage}
                  />
                </label>

                <span className="ml-2 text-white/60 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[#D8B878]" /> Effect:
                </span>
                {(
                  [
                    { id: 'none', label: 'Still' },
                    { id: 'gentle-zoom', label: 'Gentle Float' },
                    { id: 'floating-glow', label: 'Golden Glow' },
                  ] as const
                ).map((anim) => (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => handleBgChange({ ...activeBg, animation: anim.id })}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      (activeBg.animation || 'none') === anim.id
                        ? 'border-[#D8B878] bg-[#D8B878]/20 text-[#F6E2B3]'
                        : 'border-white/20 text-white/80'
                    }`}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Main Image Stage with Touch Swipe & Zoom Pan */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && zoom === 1) onClose();
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 1 && zoom === 1) {
                touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
              }
            }}
            onTouchEnd={(e) => {
              if (!touchStartRef.current || zoom > 1) return;
              const touch = e.changedTouches[0];
              const dx = touch.clientX - touchStartRef.current.x;
              const dy = touch.clientY - touchStartRef.current.y;
              touchStartRef.current = null;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                if (dx < 0) handleNext();
                else handlePrev();
              }
            }}
            onPointerDown={(e) => {
              if (zoom <= 1) return;
              dragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragStartRef.current || zoom <= 1) return;
              setPan({
                x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
                y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
              });
            }}
            onPointerUp={() => {
              dragStartRef.current = null;
            }}
            className="relative z-10 flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
          >
            {photos.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photo"
                className="fixed left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-[#FFF9F2] shadow-lg transition hover:bg-black/90 sm:left-6"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}

            {loadingImg && !imgError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-[#D8B878]" />
              </div>
            )}

            {imgError ? (
              <div className="flex max-w-sm flex-col items-center rounded-2xl border border-white/15 bg-black/75 p-6 text-center">
                <AlertCircle className="h-8 w-8 text-rose-400" />
                <p className="mt-2 text-sm font-medium text-white">Unable to display this photograph</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImgError(false);
                      setLoadingImg(true);
                      setRetryNonce((n) => n + 1);
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D8B878] px-4 py-2 text-xs font-semibold text-[#1D171B]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/25 px-4 py-2 text-xs font-medium text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Close</span>
                  </button>
                </div>
              </div>
            ) : (
              <motion.img
                key={`${activePhoto.id}_${retryNonce}`}
                src={activePhoto.imageUrl}
                alt={activePhoto.caption || 'Memory photograph'}
                referrerPolicy="no-referrer"
                decoding="async"
                draggable={false}
                onLoad={() => setLoadingImg(false)}
                onError={() => {
                  setLoadingImg(false);
                  setImgError(true);
                }}
                onDoubleClick={() => {
                  if (zoom > 1) {
                    handleResetZoom();
                  } else {
                    setZoom(2);
                  }
                }}
                animate={
                  activeBg.animation === 'gentle-zoom' && zoom === 1
                    ? { scale: [1, 1.025, 1] }
                    : undefined
                }
                transition={
                  activeBg.animation === 'gentle-zoom' && zoom === 1
                    ? { duration: 7, repeat: Infinity, ease: 'easeInOut' }
                    : undefined
                }
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  cursor: zoom > 1 ? 'grab' : 'zoom-in',
                }}
                className="max-h-[72vh] max-w-full origin-center rounded-2xl border border-white/15 object-contain shadow-2xl transition-transform duration-150 select-none"
              />
            )}

            {photos.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photo"
                className="fixed right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-[#FFF9F2] shadow-lg transition hover:bg-black/90 sm:right-6"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>

          {/* Bottom Caption, Thumbnail Sequence & Navigation Strip */}
          <div className="relative z-20 flex flex-col gap-2 border-t border-white/15 bg-black/55 px-4 py-2.5 backdrop-blur-md sm:px-6">
            {photos.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1">
                {photos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeIndex(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      idx === activeIndex
                        ? 'border-[#D8B878] scale-105'
                        : 'border-white/20 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#FFF9F2]/80">
              <span className="truncate">
                {activePhoto.dateLabel
                  ? `Added ${activePhoto.dateLabel} · Swipe or use arrows`
                  : 'Double-tap to zoom · Drag to pan · Swipe on mobile'}
              </span>
              {photos.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/20 px-3 py-1 font-medium text-[#FFF9F2] hover:bg-white/10"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/20 px-3 py-1 font-medium text-[#FFF9F2] hover:bg-white/10"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
