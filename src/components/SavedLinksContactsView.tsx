import React, { useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { SavedLinkCategory } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { resolveUniversalMedia } from '../utils/embedResolver';
import { UniversalMediaPlayer } from './UniversalMediaPlayer';

interface Props {
  onPlayMediaStart?: () => void;
}

export const SavedLinksContactsView: React.FC<Props> = ({ onPlayMediaStart }) => {
  const { user, contacts, savedLinks, saveContact, removeContact, saveLink, removeLink } =
    useFirebaseAuth();

  const [tab, setTab] = useState<'links' | 'contacts'>('links');

  // Saved link form state
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkCategory, setLinkCategory] = useState<SavedLinkCategory>('media');
  const [linkNotes, setLinkNotes] = useState('');
  const [linkError, setLinkError] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactNotes, setContactNotes] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Embedded player state (keeps all playback strictly inside Moja App)
  const [playingLink, setPlayingLink] = useState<{ title: string; url: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    const rawUrl = linkUrl.trim();
    if (!rawUrl) {
      setLinkError('Please paste a URL.');
      return;
    }
    const resolved = resolveUniversalMedia(rawUrl);
    if (!resolved.ok) {
      setLinkError(resolved.error || 'Please enter a valid http/https URL.');
      return;
    }
    setSavingLink(true);
    try {
      await saveLink({
        title: linkTitle.trim() || `${resolved.platformLabel} Link`,
        url: resolved.normalizedUrl,
        platform: resolved.platform,
        category: linkCategory,
        notes: linkNotes.trim(),
      });
      setLinkTitle('');
      setLinkUrl('');
      setLinkNotes('');
    } finally {
      setSavingLink(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim()) return;
    setSavingContact(true);
    try {
      await saveContact({
        name: contactName.trim(),
        relationship: contactRel.trim(),
        email: contactEmail.trim(),
        phone: contactPhone.trim(),
        notes: contactNotes.trim(),
      });
      setContactName('');
      setContactRel('');
      setContactEmail('');
      setContactPhone('');
      setContactNotes('');
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            Contacts &amp; Saved Links
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>
              {user
                ? `Private to ${user.email || user.uid.slice(0, 10)} · Never shared between accounts.`
                : 'Private local browser vault · Sign in with Google to sync across devices.'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('links')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'links'
                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] dark:border-zinc-800 dark:bg-zinc-900'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Saved Links ({savedLinks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('contacts')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'contacts'
                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] dark:border-zinc-800 dark:bg-zinc-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Contacts ({contacts.length})</span>
          </button>
        </div>
      </div>

      {tab === 'links' ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Add Saved Link Form */}
          <form
            onSubmit={handleAddLink}
            className="h-fit space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
              Save URL Inside Moja
            </h2>
            <p className="text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
              Save YouTube, TikTok, Instagram Reels, Facebook, X, Pinterest, or web URLs and play them inside Moja&apos;s built-in media browser.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Link URL *
              </label>
              <input
                type="url"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://youtube.com/... or tiktok.com/..."
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Label / Title
              </label>
              <input
                type="text"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Anniversary Song, Birthday Reel..."
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Category
              </label>
              <select
                value={linkCategory}
                onChange={(e) => setLinkCategory(e.target.value as SavedLinkCategory)}
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="media">Media / Social Video</option>
                <option value="generated-gift">Generated Gift Link</option>
                <option value="reference">Reference / Inspiration</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Notes
              </label>
              <input
                type="text"
                value={linkNotes}
                onChange={(e) => setLinkNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            {linkError && <p className="text-xs font-medium text-red-600">{linkError}</p>}
            <button
              type="submit"
              disabled={savingLink}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{savingLink ? 'Saving...' : 'Save Link'}</span>
            </button>
          </form>

          {/* Saved Links List */}
          <div className="space-y-3 lg:col-span-7">
            {savedLinks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-8 text-center text-sm text-[var(--t-text-muted)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                No saved links yet. Add your favorite social media videos or reference links on the left.
              </div>
            ) : (
              savedLinks.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                      {item.platform.toUpperCase()} · {item.category} · {item.url}
                    </p>
                    {item.notes && (
                      <p className="mt-1 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onPlayMediaStart?.();
                        setPlayingLink({ title: item.title, url: item.url });
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Open in Moja</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(item.url);
                        setCopiedId(item.id);
                        window.setTimeout(() => setCopiedId(null), 1800);
                      }}
                      className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-950"
                      title="Copy URL"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeLink(item.id)}
                      className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs text-red-600 hover:border-red-400 dark:border-zinc-700 dark:bg-zinc-950"
                      title="Delete link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Add Contact Form */}
          <form
            onSubmit={handleAddContact}
            className="h-fit space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
              Add Private Contact
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Recipient name"
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Relationship
              </label>
              <input
                type="text"
                value={contactRel}
                onChange={(e) => setContactRel(e.target.value)}
                placeholder="Friend, Sister, Partner..."
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                  Email
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                  Phone
                </label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+1 ..."
                  className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--t-accent)] dark:text-zinc-200">
                Gift Notes
              </label>
              <input
                type="text"
                value={contactNotes}
                onChange={(e) => setContactNotes(e.target.value)}
                placeholder="Favorite color, birthday date..."
                className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <button
              type="submit"
              disabled={savingContact}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90 disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{savingContact ? 'Saving...' : 'Save Contact'}</span>
            </button>
          </form>

          {/* Contacts List */}
          <div className="space-y-3 lg:col-span-7">
            {contacts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-8 text-center text-sm text-[var(--t-text-muted)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                No private contacts added yet.
              </div>
            ) : (
              contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-base font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                      {c.name}
                      {c.relationship ? (
                        <span className="ml-2 font-sans text-xs font-normal text-[var(--t-text-muted)] dark:text-zinc-400">
                          · {c.relationship}
                        </span>
                      ) : null}
                    </p>
                    {(c.email || c.phone) && (
                      <p className="mt-0.5 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                        {[c.email, c.phone].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {c.notes && (
                      <p className="mt-1 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                        {c.notes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeContact(c.id)}
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-xs text-red-600 hover:border-red-400 dark:border-zinc-700 dark:bg-zinc-950"
                    title="Delete contact"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Embedded Universal In-App Player Modal */}
      {playingLink && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setPlayingLink(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-[#140F12] shadow-2xl"
          >
            <UniversalMediaPlayer
              url={playingLink.url}
              title={playingLink.title}
              allowAddressEdit
              onChangeUrl={(nextUrl) =>
                setPlayingLink((prev) => (prev ? { ...prev, url: nextUrl } : null))
              }
              onPlaybackStart={onPlayMediaStart}
              onClose={() => setPlayingLink(null)}
            />
            <div className="flex items-center justify-end border-t border-white/10 bg-[#1B1317] px-4 py-2">
              <button
                type="button"
                onClick={() => setPlayingLink(null)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
                <span>Done</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
