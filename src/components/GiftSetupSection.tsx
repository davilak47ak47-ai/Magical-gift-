import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, ImagePlus, Link2, Palette, Share2, Sparkles, Trash2 } from 'lucide-react';
import type { GiftStoreState, ThemeId } from '../types/gift';
import {
  GIFT_PURPOSE_SUGGESTIONS,
  buildPreviewSlug,
  slugifyGiftSegment,
} from '../utils/giftLogic';
import { THEMES } from '../utils/themes';

interface Props {
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
  activeSurpriseId: string | null;
  activeSurpriseSlug: string | null;
  onOpenShareModal: () => void;
  onOpenThemeSwitcher: () => void;
}

export const GiftSetupSection: React.FC<Props> = ({
  store,
  setStore,
  activeSurpriseId,
  activeSurpriseSlug,
  onOpenShareModal,
  onOpenThemeSwitcher,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [imageError, setImageError] = useState('');

  const { welcome } = store;
  const previewSlug = buildPreviewSlug(welcome);
  const displaySlug =
    activeSurpriseId && activeSurpriseSlug && !welcome.preferredSlug?.trim()
      ? activeSurpriseSlug
      : previewSlug;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const livePreviewUrl = `${origin}/g/${displaySlug}`;

  const suggestedSmartTitle = (() => {
    const recipient = welcome.recipientName?.trim();
    const purpose = welcome.purpose?.trim();
    if (recipient && purpose) return `${recipient}'s ${purpose}`;
    if (recipient) return `A Special Gift for ${recipient}`;
    if (purpose) return purpose;
    return 'The Magical Gift';
  })();

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setImageError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const resultUrl = reader.result;
        setStore((prev) => ({
          ...prev,
          welcome: { ...prev.welcome, coverImageUrl: resultUrl },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      data-testid="gift-setup-section"
      aria-labelledby="gift-setup-heading"
      className="vellum-card mt-8 overflow-hidden rounded-3xl border border-[var(--t-border)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-6 py-4 sm:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--t-secondary)]">
            Step 1 · Personalized Gift Details
          </p>
          <h2
            id="gift-setup-heading"
            className="font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl"
          >
            Gift Information &amp; Link Setup
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
        >
          <span>{expanded ? 'Hide Setup' : 'Edit Gift Details'}</span>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-6 p-6 sm:p-8">
          {/* Recipient, Sender & Smart Purpose */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setup-recipient-name"
                className="block text-xs font-semibold text-[var(--t-accent)]"
              >
                Recipient Name
              </label>
              <input
                id="setup-recipient-name"
                data-testid="setup-recipient-input"
                type="text"
                value={welcome.recipientName ?? ''}
                onChange={(e) =>
                  setStore((prev) => ({
                    ...prev,
                    welcome: { ...prev.welcome, recipientName: e.target.value },
                  }))
                }
                placeholder="e.g. Naeem, Ayesha, Sarah..."
                className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setup-sender-name"
                className="block text-xs font-semibold text-[var(--t-accent)]"
              >
                Sender Name (Your Name)
              </label>
              <input
                id="setup-sender-name"
                data-testid="setup-sender-input"
                type="text"
                value={welcome.creatorName ?? ''}
                onChange={(e) =>
                  setStore((prev) => ({
                    ...prev,
                    welcome: { ...prev.welcome, creatorName: e.target.value },
                  }))
                }
                placeholder="e.g. Ahmad Ali"
                className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
          </div>

          {/* Gift Purpose (Smart suggestions + custom input) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="setup-gift-purpose"
                className="block text-xs font-semibold text-[var(--t-accent)]"
              >
                Gift Purpose / Occasion
              </label>
              <span className="text-[11px] text-[var(--t-text-muted)]">
                Pick a suggestion or write your own
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {GIFT_PURPOSE_SUGGESTIONS.map((suggestion) => {
                const isSelected = welcome.purpose?.trim().toLowerCase() === suggestion.toLowerCase();
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() =>
                      setStore((prev) => ({
                        ...prev,
                        welcome: { ...prev.welcome, purpose: suggestion },
                      }))
                    }
                    className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                        : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] hover:border-[var(--t-gold)]'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>

            <input
              id="setup-gift-purpose"
              data-testid="setup-purpose-input"
              type="text"
              value={welcome.purpose ?? ''}
              onChange={(e) =>
                setStore((prev) => ({
                  ...prev,
                  welcome: { ...prev.welcome, purpose: e.target.value },
                }))
              }
              placeholder="Or type any custom purpose (e.g. Wedding Day, Eid Mubarak, Just Because...)"
              className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
            />
          </div>

          {/* Gift Title & Welcome Message */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="setup-gift-title"
                  className="block text-xs font-semibold text-[var(--t-accent)]"
                >
                  Gift Title
                </label>
                {(welcome.recipientName?.trim() || welcome.purpose?.trim()) && (
                  <button
                    type="button"
                    onClick={() =>
                      setStore((prev) => ({
                        ...prev,
                        welcome: { ...prev.welcome, title: suggestedSmartTitle },
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Use &ldquo;{suggestedSmartTitle}&rdquo;</span>
                  </button>
                )}
              </div>
              <input
                id="setup-gift-title"
                data-testid="setup-title-input"
                type="text"
                value={welcome.title}
                onChange={(e) =>
                  setStore((prev) => ({
                    ...prev,
                    welcome: { ...prev.welcome, title: e.target.value },
                  }))
                }
                placeholder={suggestedSmartTitle}
                className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="setup-custom-slug"
                className="block text-xs font-semibold text-[var(--t-accent)]"
              >
                Custom Link Name (Optional)
              </label>
              <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] focus-within:border-[var(--t-gold)]">
                <span className="border-r border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2.5 text-xs font-medium text-[var(--t-text-muted)]">
                  /g/
                </span>
                <input
                  id="setup-custom-slug"
                  data-testid="setup-slug-input"
                  type="text"
                  value={welcome.preferredSlug ?? ''}
                  onChange={(e) =>
                    setStore((prev) => ({
                      ...prev,
                      welcome: {
                        ...prev.welcome,
                        preferredSlug: slugifyGiftSegment(e.target.value).slice(0, 56),
                      },
                    }))
                  }
                  placeholder={buildPreviewSlug({ ...welcome, preferredSlug: '' })}
                  className="w-full bg-transparent px-3 py-2.5 text-sm text-[var(--t-text)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="setup-welcome-message"
              className="block text-xs font-semibold text-[var(--t-accent)]"
            >
              Welcome Message
            </label>
            <textarea
              id="setup-welcome-message"
              data-testid="setup-welcome-message-input"
              rows={2}
              value={welcome.subtitle}
              onChange={(e) =>
                setStore((prev) => ({
                  ...prev,
                  welcome: { ...prev.welcome, subtitle: e.target.value },
                }))
              }
              placeholder="Write a warm opening greeting for the recipient..."
              className="mt-1.5 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
            />
          </div>

          {/* Cover Image & Theme Selector */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Cover Image */}
            <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--t-accent)]">
                  Cover Image (Optional · Also used for Link Previews)
                </p>
                {welcome.coverImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setStore((prev) => ({
                        ...prev,
                        welcome: { ...prev.welcome, coverImageUrl: '' },
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  aria-label="Cover image URL"
                  value={welcome.coverImageUrl?.startsWith('data:') ? '' : (welcome.coverImageUrl ?? '')}
                  onChange={(e) =>
                    setStore((prev) => ({
                      ...prev,
                      welcome: { ...prev.welcome, coverImageUrl: e.target.value },
                    }))
                  }
                  placeholder="Paste cover image URL (https://...)"
                  className="min-w-[180px] flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
                />
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]">
                  <ImagePlus className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              {imageError && (
                <p role="alert" className="text-[11px] font-medium text-[var(--t-accent)]">
                  {imageError}
                </p>
              )}
              {welcome.coverImageUrl && (
                <div className="overflow-hidden rounded-xl border border-[var(--t-border)] bg-black/5">
                  <img
                    src={welcome.coverImageUrl}
                    alt="Gift cover preview"
                    referrerPolicy="no-referrer"
                    className="h-28 w-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Theme Quick Picker */}
            <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--t-accent)]">Gift Theme</p>
                <button
                  type="button"
                  onClick={onOpenThemeSwitcher}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                >
                  <Palette className="h-3 w-3" />
                  <span>All Theme Details</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {THEMES.map((t) => {
                  const active = store.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStore((prev) => ({ ...prev, theme: t.id as ThemeId }))}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                          : 'border-[var(--t-border)] bg-[var(--t-bg)] hover:border-[var(--t-gold)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--t-accent)]">{t.name}</p>
                        <div className="mt-1 flex items-center gap-1">
                          {t.swatches.map((hex) => (
                            <span
                              key={hex}
                              style={{ backgroundColor: hex }}
                              className="h-2.5 w-2.5 rounded-full border border-black/15"
                            />
                          ))}
                        </div>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--t-gold)]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Share Link Preview & Save Action */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-gold)]/70 bg-[var(--t-surface)] px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--t-secondary)]">
                <Link2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                <span>Personalized Gift Link Preview</span>
              </p>
              <p
                data-testid="live-slug-preview"
                className="mt-0.5 truncate font-mono text-xs font-medium text-[var(--t-accent)] sm:text-sm"
              >
                {livePreviewUrl}
              </p>
            </div>

            <button
              type="button"
              data-testid="setup-share-btn"
              onClick={onOpenShareModal}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
            >
              <Share2 className="h-4 w-4" />
              <span>{activeSurpriseId ? 'Update & Share Link' : 'Save & Get Share Link'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
