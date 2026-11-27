import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';

interface Props {
  onOpenAndroidStudio: () => void;
}

export const PWAInstallBanner: React.FC<Props> = ({ onOpenAndroidStudio }) => {
  const {
    canInstallNatively,
    isInstalled,
    updateAvailable,
    promptInstall,
    applyAppUpdate,
  } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <>
      {isOffline && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-950/90 px-4 py-2 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-md">
          <WifiOff className="h-3.5 w-3.5 text-amber-300" />
          <span>Offline Mode — Local drafts &amp; cached gifts remain saved on this device.</span>
        </div>
      )}

      {updateAvailable && (
        <div className="fixed top-20 right-4 z-40 flex max-w-xs items-center gap-2.5 rounded-2xl border border-emerald-400 bg-emerald-950/95 px-4 py-3 text-xs text-emerald-50 shadow-2xl backdrop-blur-md">
          <RefreshCw className="h-4 w-4 shrink-0 text-emerald-300" />
          <div className="flex-1">
            <p className="font-semibold">Moja Update Ready</p>
            <p className="text-[11px] text-emerald-200/85">Tap refresh to load the latest features.</p>
          </div>
          <button
            type="button"
            onClick={() => void applyAppUpdate()}
            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-neutral-950 hover:bg-emerald-400"
          >
            Update
          </button>
        </div>
      )}

      {canInstallNatively && !isInstalled && !dismissed && (
        <div className="fixed bottom-4 right-4 z-40 flex max-w-sm items-center gap-3 rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)]/95 px-4 py-3 text-xs shadow-2xl backdrop-blur-md">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--t-accent)] text-[var(--t-accent-contrast)]">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[var(--t-accent)]">Install Moja App on Device</p>
            <p className="text-[11px] text-[var(--t-text-muted)]">
              Add to your home screen for quick gift creation
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--t-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent-contrast)]"
            >
              <Download className="h-3 w-3" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={onOpenAndroidStudio}
              className="text-[10px] font-medium text-[var(--t-secondary)] underline hover:text-[var(--t-accent)]"
            >
              Android APK Guide
            </button>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install banner"
            className="rounded-lg p-1 text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
