import React, { useState } from 'react';
import {
  Bell,
  Download,
  Globe,
  Monitor,
  Moon,
  Palette,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { AppLanguageCode, WorkspaceColorMode } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { LANGUAGE_OPTIONS } from '../utils/i18n';

interface Props {
  lightweightMode: boolean;
  onToggleLightweightMode: (enabled: boolean) => void;
  onOpenThemeSwitcher: () => void;
  onOpenAccount: () => void;
  onOpenPrivacy: () => void;
  onOpenOwnerControls: () => void;
  onOpenInstallPage: () => void;
  onOpenAndroidStudio: () => void;
}

export const SettingsView: React.FC<Props> = ({
  lightweightMode,
  onToggleLightweightMode,
  onOpenThemeSwitcher,
  onOpenAccount,
  onOpenPrivacy,
  onOpenOwnerControls,
  onOpenInstallPage,
  onOpenAndroidStudio,
}) => {
  const {
    user,
    isOwner,
    colorMode,
    setColorMode,
    language,
    setLanguage,
    notificationsEnabled,
    setNotificationsEnabled,
  } = useFirebaseAuth();

  const [notifStatus, setNotifStatus] = useState('');

  const handleToggleNotifications = async () => {
    setNotifStatus('');
    if (!notificationsEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await window.Notification.requestPermission();
        if (perm !== 'granted') {
          setNotifStatus('Browser notifications permission was not granted.');
          await setNotificationsEnabled(false);
          return;
        }
      } catch {
        setNotifStatus('Browser notifications are unavailable in this environment.');
        return;
      }
    }
    await setNotificationsEnabled(!notificationsEnabled);
  };

  const modeOptions: Array<{
    id: WorkspaceColorMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'light', label: 'Light Mode', icon: Sun },
    { id: 'dark', label: 'Dark Mode', icon: Moon },
    { id: 'system', label: 'Match Device', icon: Monitor },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
      <div className="border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
        <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
          Customize your workspace appearance, language, notifications, privacy, and app installation.
          {user ? ` Synced to ${user.email || user.uid.slice(0, 10)}.` : ' Saved locally on this device.'}
        </p>
      </div>

      {/* Appearance: Light / Dark / System + Theme Presets */}
      <section className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
              Appearance &amp; Theme
            </h2>
            <p className="text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
              Switch between Light, Dark, or System workspace colors anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenThemeSwitcher}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Gift Theme Presets</span>
          </button>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          {modeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = colorMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`settings-color-mode-${opt.id}`}
                onClick={() => void setColorMode(opt.id)}
                className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                    : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Language */}
      <section className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-[var(--t-gold)]" />
          <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            Workspace Language
          </h2>
        </div>
        <p className="mt-1 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
          Updates sidebar navigation and workspace controls across sessions.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-5">
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                data-testid={`settings-lang-${opt.code}`}
                onClick={() => void setLanguage(opt.code as AppLanguageCode)}
                className={`flex min-h-[42px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left text-xs transition ${
                  active
                    ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                    : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200'
                }`}
              >
                <span className="font-semibold">{opt.nativeLabel}</span>
                <span className="text-[10px] opacity-75">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Performance & Notifications */}
      <section className="space-y-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
          Performance &amp; Notifications
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 text-[var(--t-gold)]" />
            <div>
              <p className="text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                Lightweight 3D &amp; Animation Mode
              </p>
              <p className="text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                Reduces particle density for smoother battery life on mobile devices.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onToggleLightweightMode(!lightweightMode)}
            className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              lightweightMode
                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] dark:border-zinc-700 dark:bg-zinc-900'
            }`}
          >
            {lightweightMode ? 'Enabled' : 'Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-start gap-2.5">
            <Bell className="mt-0.5 h-4 w-4 text-[var(--t-gold)]" />
            <div>
              <p className="text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                Recipient Reply Alerts
              </p>
              <p className="text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                Notify in browser when a recipient sends a response to one of your shared gifts.
              </p>
              {notifStatus && <p className="mt-1 text-[11px] text-amber-600">{notifStatus}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleNotifications()}
            className={`min-h-[36px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold ${
              notificationsEnabled
                ? 'border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] dark:border-zinc-700 dark:bg-zinc-900'
            }`}
          >
            {notificationsEnabled ? 'Enabled' : 'Enable'}
          </button>
        </div>
      </section>

      {/* Account, Privacy & App Install */}
      <section className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
          Account, Privacy &amp; Installation
        </h2>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
          >
            <UserCheck className="h-4 w-4" />
            <span>{user ? 'Google Account & Isolation' : 'Sign In with Google'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
          >
            <Shield className="h-4 w-4" />
            <span>Privacy &amp; Data Export</span>
          </button>
          <button
            type="button"
            onClick={onOpenInstallPage}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
          >
            <Download className="h-4 w-4" />
            <span>Install Moja PWA (/install)</span>
          </button>
          <button
            type="button"
            onClick={onOpenAndroidStudio}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
          >
            <Smartphone className="h-4 w-4" />
            <span>Android Project Studio</span>
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={onOpenOwnerControls}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] dark:bg-zinc-800"
            >
              <ShieldCheck className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Owner Controls</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
