import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Eye, Palette, Sparkles, X } from 'lucide-react';
import type { ThemeId } from '../types/gift';
import { THEMES } from '../utils/themes';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  activeTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onPreviewTheme?: (theme: ThemeId | null) => void;
}

export const ThemeSwitcherModal: React.FC<Props> = ({
  isOpen,
  onClose,
  activeTheme,
  onSelectTheme,
  onPreviewTheme,
}) => {
  const [draftTheme, setDraftTheme] = useState<ThemeId>(activeTheme);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftTheme(activeTheme);
      setSavedNotice(false);
    }
  }, [isOpen, activeTheme]);

  const handleCancel = useCallback(() => {
    onPreviewTheme?.(null);
    onClose();
  }, [onPreviewTheme, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') handleCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleCancel]);

  const handleCardSelect = (themeId: ThemeId) => {
    setDraftTheme(themeId);
    setSavedNotice(false);
    onPreviewTheme?.(themeId);
  };

  const handleApplyAndSave = () => {
    onSelectTheme(draftTheme);
    onPreviewTheme?.(null);
    setSavedNotice(true);
    window.setTimeout(() => {
      onClose();
    }, 180);
  };

  const previewMeta = THEMES.find((t) => t.id === draftTheme) ?? THEMES[0];
  const hasPendingChange = draftTheme !== activeTheme;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="theme-switcher-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCancel();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label="Theme customization"
            data-testid="theme-settings-dialog"
            className="vellum-card max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--t-border)] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleCancel}
                  aria-label="Back from theme settings"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)]">
                  <Palette className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                    Theme Settings
                  </h2>
                  <p className="text-xs text-[var(--t-text-muted)]">
                    Select any palette to preview it live across your app, then click Apply &amp; Save.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                aria-label="Close theme settings"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:opacity-80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Preview Banner */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--t-gold)]/60 bg-[var(--t-surface)] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Eye className="h-4 w-4 text-[var(--t-gold)]" />
                <div>
                  <p className="text-xs font-semibold text-[var(--t-accent)]">
                    {hasPendingChange ? `Previewing: ${previewMeta.name}` : `Active Saved Theme: ${previewMeta.name}`}
                  </p>
                  <p className="text-[11px] text-[var(--t-text-muted)]">
                    {previewMeta.fontLabel} · {previewMeta.motifLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {previewMeta.swatches.map((hex) => (
                  <span
                    key={hex}
                    style={{ backgroundColor: hex }}
                    className="h-4 w-4 rounded-full border border-black/15"
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {THEMES.map((theme) => {
                const isSelected = draftTheme === theme.id;
                const isSavedActive = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    data-testid={`theme-card-${theme.id}`}
                    onClick={() => handleCardSelect(theme.id)}
                    aria-pressed={isSelected}
                    className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-[border-color,box-shadow] duration-150 ${
                      isSelected
                        ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] ring-2 ring-[var(--t-gold)]/55'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)] hover:border-[var(--t-gold)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                          {theme.name}
                        </h3>
                        <div className="flex items-center gap-1.5">
                          {isSavedActive && (
                            <span className="rounded-full border border-[var(--t-border)] bg-[var(--t-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--t-accent)]">
                              Saved
                            </span>
                          )}
                          {isSelected && (
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--t-accent)] text-[var(--t-accent-contrast)]">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--t-text-muted)]">
                        {theme.subtitle}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-[var(--t-border)] pt-3">
                      <div className="flex items-center gap-2">
                        {theme.swatches.map((hex) => (
                          <span
                            key={hex}
                            style={{ backgroundColor: hex }}
                            className="h-5 w-5 rounded-full border border-black/15 shadow-xs"
                            title={hex}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-medium text-[var(--t-text)]">
                        {theme.fontLabel}
                      </p>
                      <p className="text-[11px] text-[var(--t-text-muted)]">
                        {theme.motifLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] pt-4">
              <p className="text-[11px] text-[var(--t-text-muted)]">
                {savedNotice
                  ? 'Theme saved! Active across all pages.'
                  : 'Your saved theme remains active across every room and reload.'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="min-h-[42px] rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:opacity-85"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="theme-apply-save-btn"
                  onClick={handleApplyAndSave}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                  <span>Apply &amp; Save Theme</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
