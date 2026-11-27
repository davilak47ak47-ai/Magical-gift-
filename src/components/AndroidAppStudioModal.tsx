import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderArchive,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppBrandingConfig, GiftStoreState } from '../types/gift';
import { DEFAULT_APP_BRANDING } from '../utils/backgroundPresets';
import { usePWAInstall } from '../utils/usePWAInstall';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  setStore: React.Dispatch<React.SetStateAction<GiftStoreState>>;
}

interface ReadinessInfo {
  androidProjectPresent: boolean;
  capacitorConfigured: boolean;
  javaSdkInstalled: boolean;
  pwaIconsReady: boolean;
}

export const AndroidAppStudioModal: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  setStore,
}) => {
  const branding: AppBrandingConfig = store.appBranding ?? DEFAULT_APP_BRANDING;
  const { canInstallNatively, isInstalled, promptInstall } = usePWAInstall();
  const [readiness, setReadiness] = useState<ReadinessInfo | null>(null);
  const [installNote, setInstallNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/android-readiness')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setReadiness(data as ReadinessInfo);
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const updateBranding = (patch: Partial<AppBrandingConfig>) => {
    setStore((prev) => ({
      ...prev,
      appBranding: {
        ...(prev.appBranding ?? DEFAULT_APP_BRANDING),
        ...patch,
      },
    }));
  };

  const zipDownloadHref = `/api/android-project.zip?appName=${encodeURIComponent(
    branding.appName,
  )}&packageId=${encodeURIComponent(branding.packageId)}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-label="Moja Android and Mobile App Hub"
            className="vellum-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back from Android App Hub"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <img
                  src="/pwa-192x192.png"
                  alt="Moja App Icon"
                  className="hidden sm:block h-11 w-11 shrink-0 rounded-2xl border border-[var(--t-gold)] object-cover shadow"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-xl sm:text-2xl font-semibold text-[var(--t-accent)]">
                    Moja Android &amp; Mobile App Hub
                  </h2>
                  <p className="truncate text-xs text-[var(--t-text-muted)]">
                    Install directly on your phone (PWA) or download the complete Android 14 / Infinix Studio ZIP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Android App Hub"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Honest Toolchain Disclosure */}
              <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-amber-950 space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  <span>Important &amp; Honest APK Build Information</span>
                </p>
                <p className="leading-relaxed">
                  This web container runs Node.js without Java JDK or Android SDK tools installed ({readiness?.javaSdkInstalled ? 'JDK ready' : 'Java/Gradle unavailable in browser sandbox'}), so a compiled binary <code>.apk</code> cannot be built directly inside this sandbox. Instead, you get:
                </p>
                <ul className="list-disc pl-5 space-y-0.5">
                  <li>
                    <strong>Instant Phone Install (PWA)</strong> right now on your Infinix / Android phone via Chrome.
                  </li>
                  <li>
                    <strong>Complete Android 14 Capacitor Studio Project (.zip)</strong> with Camera, Microphone, Storage permissions &amp; custom icon ready for <code>./gradlew assembleDebug</code> or the included GitHub Actions APK workflow.
                  </li>
                  <li>
                    <strong>Zero-Install Gift Links:</strong> Anyone receiving a shared <code>/g/&lt;slug&gt;</code> surprise link opens everything directly in any mobile browser without installing any app.
                  </li>
                </ul>
              </div>

              {/* 2 Action Cards: PWA Instant Install vs Android Studio ZIP */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Ready Now · Zero Android Studio Needed</span>
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                      <Smartphone className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>Install Directly on Your Phone</span>
                    </h3>
                    <p className="text-[var(--t-text-muted)] leading-relaxed">
                      Installs Moja as a standalone app with our burgundy &amp; gold icon, full Camera/Mic support, and offline local draft persistence.
                    </p>
                  </div>

                  {isInstalled ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-900 font-semibold flex items-center gap-1.5">
                      <Check className="h-4 w-4" />
                      <span>Already Installed as Standalone App</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (canInstallNatively) {
                          await promptInstall();
                        } else {
                          setInstallNote(
                            'In Chrome on Android: tap the ⋮ menu in the top-right corner and choose "Install app" or "Add to Home screen".',
                          );
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 font-semibold text-[var(--t-accent-contrast)] shadow hover:opacity-95"
                    >
                      <Download className="h-4 w-4" />
                      <span>Install App on Phone (PWA)</span>
                    </button>
                  )}

                  {installNote && (
                    <p className="rounded-xl bg-[var(--t-surface-soft)] p-2.5 text-[11px] text-[var(--t-accent)]">
                      {installNote}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-900">
                      <ShieldCheck className="h-3 w-3" />
                      <span>Android 14 · compileSdk 34 / targetSdk 34</span>
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                      <FolderArchive className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>Download Android APK Project (.zip)</span>
                    </h3>
                    <p className="text-[var(--t-text-muted)] leading-relaxed">
                      Downloads the full Capacitor Gradle + AndroidManifest + launcher icons + GitHub Actions APK workflow pre-configured with your custom App Name and Package ID below.
                    </p>
                  </div>

                  <a
                    href={zipDownloadHref}
                    download="moja-android-project.zip"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--t-gold)] bg-gradient-to-r from-[#653B4A] to-[#874356] px-4 py-2.5 font-semibold text-white shadow hover:opacity-95"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Android Project (.zip)</span>
                  </a>
                </div>
              </div>

              {/* Editable App Branding & Configuration */}
              <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-3">
                <h3 className="font-serif text-base font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>App Name, Package ID &amp; Permissions</span>
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                      Android App Display Name
                    </label>
                    <input
                      type="text"
                      value={branding.appName}
                      onChange={(e) => updateBranding({ appName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                      Android Package ID (e.g. com.mojaapp.magicalgift)
                    </label>
                    <input
                      type="text"
                      value={branding.packageId}
                      onChange={(e) => updateBranding({ packageId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Step-by-Step Build & Infinix Sideload Guide */}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-2">
                  <h4 className="font-semibold text-[var(--t-accent)]">
                    Compile APK with Android Studio or GitHub Actions
                  </h4>
                  <ol className="list-decimal pl-5 space-y-1 text-[var(--t-text-muted)]">
                    <li>Download and unzip <code>moja-android-project.zip</code>.</li>
                    <li>
                      Run <code>npm install &amp;&amp; npm run build &amp;&amp; npx cap sync android</code>.
                    </li>
                    <li>
                      Open <code>android/</code> in Android Studio &rarr; <strong>Build APK(s)</strong>, OR run{' '}
                      <code>cd android &amp;&amp; ./gradlew assembleDebug</code>, OR push to GitHub to run the included <code>build-android-apk.yml</code> workflow.
                    </li>
                  </ol>
                </div>

                <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-2">
                  <h4 className="font-semibold text-[var(--t-accent)]">
                    Manual Install Guide for Infinix / Android 14
                  </h4>
                  <ol className="list-decimal pl-5 space-y-1 text-[var(--t-text-muted)]">
                    <li>Copy <code>app-debug.apk</code> to your phone&apos;s <strong>Downloads</strong> folder.</li>
                    <li>Open the Infinix <strong>Files</strong> app and tap the <code>.apk</code> file.</li>
                    <li>Allow <strong>Install unknown apps</strong> for your Files app if prompted.</li>
                    <li>Tap <strong>Install</strong> &mdash; Camera, Microphone &amp; Storage ask permission only when used.</li>
                  </ol>
                  <p className="pt-1 text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                    <ExternalLink className="h-3 w-3" />
                    <span>Shared gift links (/g/...) open directly in any recipient browser.</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[var(--t-accent)] px-6 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
