import React, { useRef, useState } from 'react';
import { ArrowLeft, Layers, RotateCcw, RotateCw, Search, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { StickerPlacement } from '../types/gift';
import {
  createStickerPlacement,
  getStickerById,
  MOJA_STICKER_CATALOG,
  STICKER_CATEGORIES,
  type StickerCategory,
} from '../utils/stickerCatalog';

interface PickerProps {
  onSelectSticker: (stickerId: string) => void;
  title?: string;
  onBack?: () => void;
  onClose?: () => void;
}

export const StickerGalleryPicker: React.FC<PickerProps> = ({
  onSelectSticker,
  title = 'Moja Premium Sticker Gallery',
  onBack,
  onClose,
}) => {
  const [category, setCategory] = useState<StickerCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = MOJA_STICKER_CATALOG.filter((stk) => {
    const catOk = category === 'all' || stk.category === category;
    const q = query.trim().toLowerCase();
    const textOk = !q || stk.label.toLowerCase().includes(q) || stk.category.toLowerCase().includes(q);
    return catOk && textOk;
  });

  return (
    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back from sticker gallery"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--t-accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)]">{title}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-[140px] max-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--t-text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stickers..."
              className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--t-text)]"
            />
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sticker gallery"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STICKER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              category === cat.id
                ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 max-h-52 overflow-y-auto pr-1">
        {filtered.map((stk) => (
          <button
            key={stk.id}
            type="button"
            onClick={() => onSelectSticker(stk.id)}
            className="group flex flex-col items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-2 text-center transition-transform hover:scale-105 hover:border-[var(--t-gold)]"
          >
            <div
              className={`h-10 w-10 ${stk.motion === 'pulse' ? 'animate-pulse' : ''}`}
              dangerouslySetInnerHTML={{ __html: stk.svgMarkup }}
            />
            <span className="line-clamp-1 text-[10px] font-medium text-[var(--t-text-muted)] group-hover:text-[var(--t-accent)]">
              {stk.label}
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full py-4 text-center text-xs text-[var(--t-text-muted)]">
            No matching stickers found.
          </p>
        )}
      </div>
    </div>
  );
};

interface LayerProps {
  stickers: StickerPlacement[];
  editable?: boolean;
  onChange?: (next: StickerPlacement[]) => void;
}

export const InteractiveStickerLayer: React.FC<LayerProps> = ({
  stickers,
  editable = false,
  onChange,
}) => {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const dragState = useRef<{
    id: string;
    rect: DOMRect;
  } | null>(null);

  if (!stickers || stickers.length === 0) return null;

  const updateSticker = (id: string, patch: Partial<StickerPlacement>) => {
    if (!onChange) return;
    onChange(stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handlePointerDown = (e: React.PointerEvent, id: string) => {
    if (!editable || !layerRef.current) return;
    e.stopPropagation();
    setSelectedId(id);
    dragState.current = {
      id,
      rect: layerRef.current.getBoundingClientRect(),
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!editable || !dragState.current || !onChange) return;
    const { id, rect } = dragState.current;
    const xPct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const yPct = Math.max(4, Math.min(96, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
    updateSticker(id, { x: Math.round(xPct * 10) / 10, y: Math.round(yPct * 10) / 10 });
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  const selectedSticker = editable ? stickers.find((s) => s.id === selectedId) : undefined;

  return (
    <div
      ref={layerRef}
      onClick={() => editable && setSelectedId(null)}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${editable ? 'z-20' : 'z-10'}`}
    >
      {stickers.map((placement) => {
        const def = getStickerById(placement.stickerId);
        if (!def) return null;
        const isSelected = editable && selectedId === placement.id;
        return (
          <div
            key={placement.id}
            onPointerDown={(e) => handlePointerDown(e, placement.id)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{
              left: `${placement.x}%`,
              top: `${placement.y}%`,
              zIndex: placement.zIndex,
              transform: `translate(-50%, -50%) scale(${placement.scale}) rotate(${placement.rotation}deg)`,
            }}
            className={`absolute select-none ${
              editable ? 'pointer-events-auto cursor-move touch-none' : 'pointer-events-none'
            } ${isSelected ? 'rounded-xl ring-2 ring-[var(--t-gold)] bg-white/30 backdrop-blur-[1px]' : ''}`}
          >
            <div
              className={`h-12 w-12 sm:h-14 sm:w-14 drop-shadow-sm ${
                def.motion === 'pulse' ? 'animate-pulse' : ''
              }`}
              dangerouslySetInnerHTML={{ __html: def.svgMarkup }}
            />
          </div>
        );
      })}

      {editable && selectedSticker && onChange && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute bottom-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--t-gold)] bg-[var(--t-surface)]/95 px-2.5 py-1 shadow-lg backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() =>
              updateSticker(selectedSticker.id, {
                scale: Math.max(0.45, Math.round((selectedSticker.scale - 0.15) * 100) / 100),
              })
            }
            aria-label="Shrink sticker"
            className="rounded-full p-1 text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateSticker(selectedSticker.id, {
                scale: Math.min(2.4, Math.round((selectedSticker.scale + 0.15) * 100) / 100),
              })
            }
            aria-label="Enlarge sticker"
            className="rounded-full p-1 text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateSticker(selectedSticker.id, { rotation: selectedSticker.rotation - 15 })
            }
            aria-label="Rotate left"
            className="rounded-full p-1 text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateSticker(selectedSticker.id, { rotation: selectedSticker.rotation + 15 })
            }
            aria-label="Rotate right"
            className="rounded-full p-1 text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              updateSticker(selectedSticker.id, { zIndex: Math.min(49, selectedSticker.zIndex + 1) })
            }
            aria-label="Bring forward"
            className="rounded-full p-1 text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
          >
            <Layers className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(stickers.filter((s) => s.id !== selectedSticker.id));
              setSelectedId(null);
            }}
            aria-label="Delete sticker"
            className="rounded-full p-1 text-rose-500 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export { createStickerPlacement };
