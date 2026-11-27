import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Cookie,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import {
  STORAGE_AND_COOKIE_MATRIX,
  loadConsentState,
  saveConsentState,
  type ConsentState,
} from '../utils/consentManager';
import { exportUserPrivateDataBundle } from '../utils/userWorkspaceSync';

interface BannerProps {
  onOpenPrivacyCenter: () => void;
}

export const PrivacyConsentBanner: React.FC<BannerProps> = ({ onOpenPrivacyCenter }) => {
  const [consent, setConsent] = useState<ConsentState>(() => loadConsentState());

  useEffect(() => {
    const sync = () => setConsent(loadConsentState());
    window.addEventListener('moja-consent-updated', sync);
    return () => window.removeEventListener('moja-consent-updated', sync);
  }, []);

  if (consent.decided) return null;

  const acceptAll = () => {
    setConsent(saveConsentState({ preferences: true, analytics: true, ccpaOptOut: false }));
  };

  const rejectNonEssential = () => {
    setConsent(saveConsentState({ preferences: false, analytics: false, ccpaOptOut: true }));
  };

  return (
    <div
      data-testid="privacy-consent-banner"
      role="region"
      aria-label="Cookie and Privacy Consent"
      className="fixed bottom-3 left-3 right-3 z-40 mx-auto max-w-4xl rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)]/95 p-3.5 sm:p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--t-accent)] text-[var(--t-accent-contrast)]">
            <Cookie className="h-4 w-4" />
          </div>
          <div className="text-xs leading-relaxed text-[var(--t-text)]">
            <p className="font-serif text-sm font-semibold text-[var(--t-accent)]">
              Your Privacy &amp; Storage Choices
            </p>
            <p className="mt-0.5 text-[var(--t-text-muted)]">
              Moja uses Firebase Authentication session storage for your private UID workspace, HttpOnly cookies for gift edit links, and browser IndexedDB for offline media. We never sell personal data or load ad trackers.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPrivacyCenter}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Customize</span>
          </button>
          <button
            type="button"
            onClick={rejectNonEssential}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] px-3 text-xs font-semibold text-[var(--t-text)] hover:border-[var(--t-accent)]"
          >
            Reject Non-Essential
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs hover:opacity-95"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Accept All</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAccountHub: () => void;
  initialTab?: 'settings' | 'privacy-policy' | 'cookie-policy' | 'rights';
}

export const PrivacyComplianceModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onOpenAccountHub,
  initialTab = 'settings',
}) => {
  const { user } = useFirebaseAuth();
  const [tab, setTab] = useState<'settings' | 'privacy-policy' | 'cookie-policy' | 'rights'>(initialTab);
  const [consent, setConsent] = useState<ConsentState>(() => loadConsentState());
  const [notice, setNotice] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConsent(loadConsentState());
      setTab(initialTab);
      setNotice('');
    }
  }, [isOpen, initialTab]);

  const handleSavePreferences = () => {
    const saved = saveConsentState({
      preferences: consent.preferences,
      analytics: consent.analytics,
      ccpaOptOut: consent.ccpaOptOut,
    });
    setConsent(saved);
    setNotice('Your privacy & cookie preferences have been saved.');
  };

  const handleExportData = async () => {
    if (!user || exporting) return;
    setExporting(true);
    setNotice('');
    try {
      const bundle = await exportUserPrivateDataBundle(user.uid);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moja-private-export-${user.uid.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Your private data archive has been downloaded.');
    } catch {
      setNotice('Unable to export private cloud data right now.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="privacy-compliance-backdrop"
          data-testid="privacy-compliance-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-label="Privacy Center"
            className="vellum-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-semibold text-[var(--t-accent)] flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[var(--t-gold)]" />
                    <span>Privacy Center, Cookies &amp; Data Isolation</span>
                  </h2>
                  <p className="text-[11px] text-[var(--t-text-muted)]">
                    GDPR, UK GDPR &amp; CCPA/CPRA Controls · Policy Version {consent.policyVersion}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Privacy Center"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 border-b border-[var(--t-border)] bg-[var(--t-surface-soft)] px-4 py-2.5 text-xs font-semibold">
              {(
                [
                  { id: 'settings', label: 'Consent Settings', icon: SlidersHorizontal },
                  { id: 'cookie-policy', label: 'Cookies & Storage', icon: Cookie },
                  { id: 'privacy-policy', label: 'Privacy Policy', icon: FileText },
                  { id: 'rights', label: 'Data Portability', icon: Lock },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl py-2 px-2 transition ${
                      tab === t.id
                        ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow-xs'
                        : 'text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {notice && (
              <div className="border-b border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {notice}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs leading-relaxed text-[var(--t-text)]">
              {tab === 'settings' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[var(--t-accent)]">Strictly Necessary Security Storage</p>
                        <p className="text-[var(--t-text-muted)] mt-0.5">
                          Required for Firebase Google sign-in isolation, surprise edit links, and passcode unlocks. Always active.
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                        Always Active
                      </span>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 cursor-pointer">
                    <div>
                      <p className="font-semibold text-[var(--t-accent)]">Offline Projects &amp; Theme Preferences Storage</p>
                      <p className="text-[var(--t-text-muted)] mt-0.5">
                        Saves your Light/Dark mode, theme preset, and local IndexedDB media clips on this device.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={consent.preferences}
                      onChange={(e) => setConsent((prev) => ({ ...prev, preferences: e.target.checked }))}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 cursor-pointer">
                    <div>
                      <p className="font-semibold text-[var(--t-accent)]">CCPA / CPRA: Do Not Sell or Share Personal Info</p>
                      <p className="text-[var(--t-text-muted)] mt-0.5">
                        Moja never sells or rents user data. Toggle on to formally record your opt-out preference.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={consent.ccpaOptOut}
                      onChange={(e) => setConsent((prev) => ({ ...prev, ccpaOptOut: e.target.checked }))}
                      className="h-4 w-4 accent-[var(--t-accent)]"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleSavePreferences}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-5 py-2 font-semibold text-[var(--t-accent-contrast)] shadow-md"
                    >
                      <Check className="h-4 w-4" />
                      <span>Save Privacy Preferences</span>
                    </button>
                  </div>
                </div>
              )}

              {tab === 'cookie-policy' && (
                <div className="space-y-4">
                  <p className="text-[var(--t-text-muted)]">
                    This disclosure explains how Moja uses browser storage, Firebase UID authentication sessions, and HttpOnly server cookies:
                  </p>
                  <div className="overflow-x-auto rounded-2xl border border-[var(--t-border)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--t-surface-soft)] text-[var(--t-accent)]">
                        <tr>
                          <th className="p-3 font-semibold">Mechanism</th>
                          <th className="p-3 font-semibold">Identifiers</th>
                          <th className="p-3 font-semibold">Category</th>
                          <th className="p-3 font-semibold">Purpose &amp; Retention</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--t-border)] bg-[var(--t-surface)]">
                        {STORAGE_AND_COOKIE_MATRIX.map((row) => (
                          <tr key={row.mechanism}>
                            <td className="p-3 font-semibold text-[var(--t-accent)] align-top">{row.mechanism}</td>
                            <td className="p-3 font-mono text-[11px] align-top">{row.names}</td>
                            <td className="p-3 align-top">{row.category}</td>
                            <td className="p-3 align-top text-[var(--t-text-muted)]">
                              <p className="text-[var(--t-text)]">{row.purpose}</p>
                              <p className="mt-1 text-[11px]">Retention: {row.retention}</p>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'privacy-policy' && (
                <div className="space-y-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5">
                  <h3 className="font-serif text-base font-semibold text-[var(--t-accent)]">
                    Moja – The Magical Gift Privacy Policy
                  </h3>
                  <p>
                    <strong>1. Independent UID Isolation:</strong> When you sign in with Google, Moja stores your private profile, projects, saved links, contacts, and settings strictly under your unique Firebase UID path (<code>/users/&#123;uid&#125;/...</code>). Firestore security rules block every other user from reading, listing, modifying, or deleting your private collections.
                  </p>
                  <p>
                    <strong>2. Shared Gift Links:</strong> Recipients who open a shared link (<code>/g/:slug</code> or <code>/s/:id</code>) view only the specific published keepsake without seeing your saved links, contacts, drafts, or other projects.
                  </p>
                  <p>
                    <strong>3. Third-Party Embeds &amp; Links:</strong> External URLs (YouTube, TikTok, Instagram, X, Facebook, Pinterest, Vimeo, Spotify, SoundCloud) play inside Moja only when a user pastes or opens them.
                  </p>
                </div>
              )}

              {tab === 'rights' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-2.5">
                    <h3 className="font-serif text-base font-semibold text-[var(--t-accent)]">
                      Export Your Private Data (GDPR Art. 20)
                    </h3>
                    <p className="text-[var(--t-text-muted)]">
                      {user
                        ? `Signed in as ${user.email}. Download a JSON archive of your private profile, cloud projects, contacts, saved links, and media references.`
                        : 'Sign in with Google to export your cloud-synced projects, contacts, saved links, and preferences.'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      {user ? (
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={() => void handleExportData()}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-60"
                        >
                          <Download className="h-4 w-4" />
                          <span>{exporting ? 'Preparing Archive...' : 'Download My JSON Data'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenAccountHub();
                          }}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 font-semibold text-[var(--t-accent-contrast)]"
                        >
                          <span>Sign In with Google</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
