import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Download,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { exportUserPrivateDataBundle } from '../utils/userWorkspaceSync';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const OwnerAdminModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    user,
    isOwner,
    appConfig,
    cloudProjects,
    contacts,
    savedLinks,
    mediaRefs,
    updateOwnerAppConfig,
  } = useFirebaseAuth();

  const [bannerDraft, setBannerDraft] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceNotice, setMaintenanceNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setBannerDraft(appConfig?.announcementBanner || '');
    setMaintenanceMode(Boolean(appConfig?.maintenanceMode));
    setMaintenanceNotice(appConfig?.maintenanceNotice || '');
  }, [isOpen, appConfig]);

  const handleSaveConfig = async () => {
    if (!isOwner || saving) return;
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await updateOwnerAppConfig({
        announcementBanner: bannerDraft,
        maintenanceNotice,
        maintenanceMode,
      });
      setSuccessMsg('Personal app notice and status updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save owner settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!user || !isOwner || exporting) return;
    setExporting(true);
    setErrorMsg('');
    try {
      const bundle = await exportUserPrivateDataBundle(user.uid);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moja-owner-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessMsg('Downloaded private owner backup JSON.');
    } catch {
      setErrorMsg('Failed to export owner workspace backup.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="owner-admin-backdrop"
          data-testid="owner-admin-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[74] flex items-center justify-center bg-black/65 p-3 sm:p-5 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-label="Private Owner Controls"
            className="vellum-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2.5 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-semibold text-[var(--t-accent)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h2 className="font-serif text-lg sm:text-xl font-semibold text-[var(--t-accent)] flex items-center gap-2 truncate">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--t-gold)]" />
                    <span className="truncate">Owner Controls</span>
                  </h2>
                  <p className="truncate text-[11px] text-[var(--t-text-muted)]">
                    Private personal controls for your Moja app configuration and personal workspace backup.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Owner Controls"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="border-b border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/60 px-5 py-2 text-xs font-medium text-rose-800 dark:text-rose-200">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="border-b border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {successMsg}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
              {!isOwner ? (
                <div className="mx-auto max-w-md rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 text-center space-y-3">
                  <ShieldAlert className="mx-auto h-9 w-9 text-amber-600 dark:text-amber-400" />
                  <h3 className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                    Private Access Restricted
                  </h3>
                  <p className="text-[var(--t-text-muted)]">
                    These settings are restricted strictly to the verified application owner.
                  </p>
                </div>
              ) : (
                <>
                  {/* Personal Workspace Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Your Projects</p>
                      <p className="mt-1 font-serif text-2xl font-bold tabular-nums text-[var(--t-accent)]">
                        {cloudProjects.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Private Contacts</p>
                      <p className="mt-1 font-serif text-2xl font-bold tabular-nums text-[var(--t-accent)]">
                        {contacts.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Saved Links</p>
                      <p className="mt-1 font-serif text-2xl font-bold tabular-nums text-[var(--t-accent)]">
                        {savedLinks.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Media Refs</p>
                      <p className="mt-1 font-serif text-2xl font-bold tabular-nums text-[var(--t-accent)]">
                        {mediaRefs.length}
                      </p>
                    </div>
                  </div>

                  {/* App Notice & Status Control */}
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-4">
                    <h3 className="font-serif text-base font-semibold text-[var(--t-accent)] flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>App Announcement &amp; Maintenance Notice</span>
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Announcement Banner
                        </label>
                        <input
                          type="text"
                          value={bannerDraft}
                          onChange={(e) => setBannerDraft(e.target.value)}
                          placeholder="Leave blank to hide banner"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-[var(--t-text)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--t-text-muted)]">
                          Maintenance Notice
                        </label>
                        <input
                          type="text"
                          value={maintenanceNotice}
                          onChange={(e) => setMaintenanceNotice(e.target.value)}
                          placeholder="Optional notice when maintenance mode is on"
                          className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-[var(--t-text)]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[var(--t-accent)]">
                        <input
                          type="checkbox"
                          checked={maintenanceMode}
                          onChange={(e) => setMaintenanceMode(e.target.checked)}
                          className="h-4 w-4 accent-[var(--t-accent)]"
                        />
                        <span>Display Maintenance Notice</span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={() => void handleDownloadBackup()}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{exporting ? 'Exporting...' : 'Download Workspace Backup'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveConfig()}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 font-semibold text-[var(--t-accent-contrast)] disabled:opacity-60"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
