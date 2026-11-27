import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  LogOut,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { exportUserPrivateDataBundle } from '../utils/userWorkspaceSync';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenAdminPanel?: () => void;
  onSignedOutResetWorkspace?: () => void;
}

export const ClientAccountModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenAdminPanel,
  onSignedOutResetWorkspace,
}) => {
  const {
    user,
    isOwner,
    cloudProjects,
    contacts,
    savedLinks,
    mediaRefs,
    authBusy,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutGoogle,
  } = useFirebaseAuth();

  const [copiedUid, setCopiedUid] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleExportMyData = async () => {
    if (!user || exportBusy) return;
    setExportBusy(true);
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
      setNotice('Downloaded your private JSON data archive.');
    } catch {
      setNotice('Could not export your cloud archive right now.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleSignOut = async () => {
    setNotice('');
    await signOutGoogle();
    onSignedOutResetWorkspace?.();
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="client-account-backdrop"
          data-testid="client-account-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[72] flex items-center justify-center bg-black/60 p-3 sm:p-5 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            role="dialog"
            aria-label="Private Google Account"
            className="vellum-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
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
                    <UserCheck className="h-5 w-5 shrink-0 text-[var(--t-gold)]" />
                    <span className="truncate">
                      {user ? 'Private Account & Cloud Sync' : 'Sign In with Google'}
                    </span>
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Account Modal"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {authError && (
              <div className="flex items-center justify-between gap-2 border-b border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/60 px-5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200">
                <span>{authError}</span>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {notice && (
              <div className="border-b border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {notice}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
              {!user ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[var(--t-surface-soft)]">
                      <User className="h-7 w-7 text-[var(--t-accent)]" />
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                      Your Private Moja Workspace
                    </h3>
                    <p className="text-[var(--t-text-muted)] leading-relaxed">
                      Sign in with your Gmail account to get an isolated Firebase workspace. Your gift projects, saved social links, contacts, settings, and media library are locked strictly to your unique UID and never shared with other users.
                    </p>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void signInWithGoogle()}
                      data-testid="google-signin-btn"
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--t-accent)] px-5 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-95 disabled:opacity-60"
                    >
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.24 0-.7-.06-1.38-.18-2.04z"
                        />
                        <path
                          fill="currentColor"
                          d="M12.18 22c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.75-1.73-5.53-4.07H3.38v2.56A9.82 9.82 0 0 0 12.18 22z"
                        />
                        <path
                          fill="currentColor"
                          d="M6.65 14.01a5.9 5.9 0 0 1 0-3.79V7.66H3.38a9.83 9.83 0 0 0 0 8.91l3.27-2.56z"
                        />
                        <path
                          fill="currentColor"
                          d="M12.18 6.14c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.05 3.2 14.83 2.2 12.18 2.2a9.82 9.82 0 0 0-8.8 5.46l3.27 2.56c.78-2.34 2.96-4.08 5.53-4.08z"
                        />
                      </svg>
                      <span>{authBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
                    </button>
                  </div>

                  <p className="text-center text-[11px] text-[var(--t-text-muted)]">
                    Recipients opening shared links never need to sign in or install Moja.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Profile Card */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[var(--t-gold)] bg-[var(--t-surface-soft)] flex items-center justify-center">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName || 'User avatar'}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <User className="h-7 w-7 text-[var(--t-secondary)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)]">
                          {user.displayName || user.email?.split('@')[0] || 'Moja Creator'}
                        </p>
                        <p className="truncate text-[var(--t-text-muted)]">{user.email}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--t-text-muted)]">
                          {isOwner ? 'Verified Owner Account · Isolated UID' : 'Verified Google Account · Isolated UID'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyUid()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 font-mono text-[11px] text-[var(--t-text)] hover:border-[var(--t-gold)]"
                    >
                      {copiedUid ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>UID Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                          <span>UID: {user.uid.slice(0, 10)}…</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Isolated Cloud Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Projects</p>
                      <p className="mt-1 font-serif text-xl font-bold tabular-nums text-[var(--t-accent)]">
                        {cloudProjects.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Contacts</p>
                      <p className="mt-1 font-serif text-xl font-bold tabular-nums text-[var(--t-accent)]">
                        {contacts.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Saved Links</p>
                      <p className="mt-1 font-serif text-xl font-bold tabular-nums text-[var(--t-accent)]">
                        {savedLinks.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                      <p className="text-[11px] text-[var(--t-text-muted)]">Media Refs</p>
                      <p className="mt-1 font-serif text-xl font-bold tabular-nums text-[var(--t-accent)]">
                        {mediaRefs.length}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--t-border)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={exportBusy}
                        onClick={() => void handleExportMyData()}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)] disabled:opacity-60"
                      >
                        <Download className="h-4 w-4" />
                        <span>{exportBusy ? 'Preparing Export...' : 'Export Private Data (JSON)'}</span>
                      </button>

                      {isOwner && onOpenAdminPanel && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenAdminPanel();
                          }}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2 font-semibold text-[var(--t-accent)]"
                        >
                          <ShieldCheck className="h-4 w-4 text-[var(--t-gold)]" />
                          <span>Owner Controls</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignOut()}
                      data-testid="google-signout-btn"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-2 font-semibold text-rose-700 dark:text-rose-200 hover:opacity-90"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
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
