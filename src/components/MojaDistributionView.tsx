import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';

interface Props {
  onBackToStudio: () => void;
  onOpenAndroidStudio: () => void;
  onOpenAccountHub: () => void;
}

export const MojaDistributionView: React.FC<Props> = ({
  onBackToStudio,
  onOpenAndroidStudio,
  onOpenAccountHub,
}) => {
  const {
    canInstallNatively,
    isInstalled,
    updateAvailable,
    promptInstall,
    applyAppUpdate,
  } = usePWAInstall();
  const [copiedLink, setCopiedLink] = useState(false);

  const platform = useMemo(() => {
    if (typeof navigator === 'undefined') return 'desktop';
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }, []);

  const permanentInstallUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/install` : '/install';

  const handleCopyInstallLink = async () => {
    try {
      await navigator.clipboard.writeText(permanentInstallUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      data-testid="moja-install-landing"
      className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToStudio}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Enter Moja Surprise Studio</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccountHub}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-4 text-xs font-semibold text-[var(--t-accent)]"
        >
          <span>Client Sign In / Account</span>
        </button>
      </div>

      {/* Hero Card */}
      <div className="vellum-card rounded-3xl border border-[var(--t-gold)] p-6 sm:p-10 text-center space-y-5 shadow-xl">
        <div className="mx-auto h-24 w-24 overflow-hidden rounded-3xl border-2 border-[var(--t-gold)] shadow-lg bg-white">
          <img
            src="/pwa-512x512.png"
            alt="Moja – The Magical Gift"
            className="h-full w-full object-cover"
          />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--t-gold)]">
            Official Client App &amp; Gift Platform
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[var(--t-accent)]">
            Moja – The Magical Gift
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--t-text-muted)]">
            Create luxury 3D gift boxes, edited photography, secret wax-sealed letters, music rooms &amp; personal video greetings — install on any phone or open right in your browser.
          </p>
        </div>

        {/* Service Worker Update Ready */}
        {updateAvailable && (
          <div className="mx-auto max-w-md rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center justify-between gap-3">
            <span className="font-semibold">A new version of Moja App is ready!</span>
            <button
              type="button"
              onClick={() => void applyAppUpdate()}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Update Now</span>
            </button>
          </div>
        )}

        {/* Device-Aware Install Actions */}
        {isInstalled ? (
          <div className="mx-auto max-w-md rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-xs font-semibold text-emerald-900">
            Moja App is already installed on this device! Tap above to open the Studio.
          </div>
        ) : platform === 'ios' ? (
          /* iPhone / iPad Safari Guide — Never offers Android APK */
          <div className="mx-auto max-w-lg rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] p-5 text-left space-y-2.5 text-xs">
            <p className="font-serif text-base font-semibold text-[var(--t-accent)] flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Install Moja on iPhone / iPad (iOS Safari)</span>
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-[var(--t-text)]">
              <li>
                Open this page in <strong>Safari</strong> on your iPhone or iPad.
              </li>
              <li>
                Tap the <strong>Share</strong> icon (square with upward arrow) at the bottom/top bar.
              </li>
              <li>
                Scroll and tap <strong>Add to Home Screen</strong>, then confirm <strong>Add</strong>.
              </li>
            </ol>
            <p className="text-[11px] text-[var(--t-text-muted)]">
              Once added, Moja launches full-screen directly from your Home Screen with offline draft support.
            </p>
          </div>
        ) : (
          /* Android & Desktop Install Options */
          <div className="mx-auto max-w-xl space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {canInstallNatively && (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[var(--t-accent)] px-7 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-lg hover:opacity-95"
                >
                  <Download className="h-4 w-4" />
                  <span>Install Moja App (1-Tap)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onBackToStudio}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-surface)] px-6 py-3 text-sm font-semibold text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
                <span>Launch Web App Now</span>
              </button>
            </div>

            {!canInstallNatively && (
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-4 text-left text-xs space-y-1.5">
                <p className="font-semibold text-[var(--t-accent)]">
                  Install via Chrome / Edge Menu (All Android &amp; Desktop Browsers)
                </p>
                <p className="text-[var(--t-text-muted)]">
                  Tap the browser menu button (<strong>⋮</strong>) and choose{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>. Your browser will install Moja directly as a standalone app.
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 text-left text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[var(--t-gold)]" />
                    <span>Android APK &amp; Play Store Studio Source</span>
                  </p>
                  <p className="text-[var(--t-text-muted)] mt-0.5">
                    Ready-to-build Capacitor Android Studio bundle. Signed release <code>.apk</code> / <code>.aab</code> packages must be compiled with Android SDK / JDK or CI (we never distribute fake unsigned binaries).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAndroidStudio}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 font-semibold text-[var(--t-accent-contrast)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open APK &amp; Studio Guide</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Shareable Permanent App Link */}
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-4 text-left text-xs space-y-2">
          <p className="font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
            <Share2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
            <span>Permanent Client App Download Link</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              readOnly
              value={permanentInstallUrl}
              className="flex-1 min-w-[200px] rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={() => void handleCopyInstallLink()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 font-semibold text-[var(--t-accent-contrast)]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
