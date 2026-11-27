import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { GiftStoreState, LocalGiftProject } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import {
  estimateDeviceStorage,
  listAllStoredMediaKeys,
  type DeviceStorageEstimate,
  type StoredMediaInventoryItem,
} from '../utils/mediaDb';
import {
  archiveLocalProject,
  deleteLocalProject,
  duplicateLocalProject,
  listLocalProjects,
  renameLocalProject,
  setActiveLocalProjectId,
} from '../utils/projectsDb';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  activeProjectId: string | null;
  currentStore: GiftStoreState;
  onLoadProject: (project: LocalGiftProject) => void;
  onCreateNewProject: () => void;
  onExportBackup: (project: LocalGiftProject) => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ProjectsDashboardModal: React.FC<Props> = ({
  isOpen,
  onClose,
  activeProjectId,
  onLoadProject,
  onCreateNewProject,
  onExportBackup,
}) => {
  const {
    user,
    cloudProjects,
    archiveProjectInCloud,
    renameProjectInCloud,
    deleteProjectInCloud,
  } = useFirebaseAuth();

  const ownerUid = user?.uid || 'guest';
  const [localProjects, setLocalProjects] = useState<LocalGiftProject[]>([]);
  const [filter, setFilter] = useState<'all' | 'draft' | 'published' | 'archived'>('all');
  const [storageEst, setStorageEst] = useState<DeviceStorageEstimate | null>(null);
  const [mediaInventory, setMediaInventory] = useState<StoredMediaInventoryItem[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    const [list, est, inv] = await Promise.all([
      listLocalProjects(ownerUid),
      estimateDeviceStorage(),
      listAllStoredMediaKeys(),
    ]);
    setLocalProjects(list);
    setStorageEst(est);
    setMediaInventory(inv);
  }, [ownerUid]);

  useEffect(() => {
    if (isOpen) {
      void refreshAll();
    }
  }, [isOpen, refreshAll]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Merge strictly scoped UID local projects + UID cloud projects (deduplicated by ID)
  const projects = useMemo(() => {
    const byId = new Map<string, LocalGiftProject>();
    for (const lp of localProjects) {
      byId.set(lp.id, lp);
    }
    if (user) {
      for (const cp of cloudProjects) {
        const existing = byId.get(cp.id);
        if (!existing || (cp.updatedAt || '') > (existing.updatedAt || '')) {
          byId.set(cp.id, cp);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || ''),
    );
  }, [localProjects, cloudProjects, user]);

  const activeProjects = projects.filter((p) => !p.archived);
  const archivedProjects = projects.filter((p) => Boolean(p.archived));

  const filtered =
    filter === 'archived'
      ? archivedProjects
      : filter === 'all'
        ? activeProjects
        : activeProjects.filter((p) => p.status === filter);

  const totalMediaBytes = mediaInventory.reduce((acc, item) => acc + item.bytes, 0);

  const handleCopyShareUrl = async (p: LocalGiftProject) => {
    if (!p.shareUrl) return;
    try {
      await navigator.clipboard.writeText(p.shareUrl);
      setCopiedId(p.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleRenameSubmit = async (id: string) => {
    const clean = renameDraft.trim();
    if (clean) {
      await renameLocalProject(id, clean);
      if (user) {
        await renameProjectInCloud(id, clean).catch(() => {});
      }
    }
    setRenamingId(null);
    setRenameDraft('');
    await refreshAll();
  };

  const handleDuplicate = async (id: string) => {
    await duplicateLocalProject(id, ownerUid);
    await refreshAll();
  };

  const handleToggleArchive = async (p: LocalGiftProject) => {
    const nextArchived = !p.archived;
    await archiveLocalProject(p.id, nextArchived);
    if (user) {
      await archiveProjectInCloud(p.id, nextArchived).catch(() => {});
    }
    await refreshAll();
  };

  const handleDelete = async (id: string) => {
    await deleteLocalProject(id);
    if (user) {
      await deleteProjectInCloud(id).catch(() => {});
    }
    setConfirmDeleteId(null);
    await refreshAll();
  };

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
            aria-label="My Saved Gifts and Projects"
            className="vellum-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--t-gold)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back from Saved Gifts"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <div className="min-w-0">
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[var(--t-accent)] flex items-center gap-2">
                    <FolderOpen className="h-5 w-5 shrink-0 text-[var(--t-gold)]" />
                    <span className="truncate">My Saved Gifts &amp; Projects</span>
                  </h2>
                  <p className="truncate text-xs text-[var(--t-text-muted)]">
                    {user
                      ? `Private workspace for ${user.email} · Synced & isolated to your UID.`
                      : 'Saved locally on this device · Sign in with Google to sync across devices.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCreateNewProject();
                    onClose();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Gift Project</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Saved Gifts"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Storage Bar + Notice */}
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--t-accent)] flex items-center gap-1.5">
                      <HardDrive className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>Device Local Storage Status</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--t-text-muted)]">
                      {storageEst?.supported
                        ? `${formatBytes(storageEst.usageBytes)} / ${formatBytes(storageEst.quotaBytes)} (${storageEst.percentUsed}%)`
                        : `${mediaInventory.length} local media blob${mediaInventory.length === 1 ? '' : 's'} (${formatBytes(totalMediaBytes)})`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--t-surface-soft)]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        storageEst?.lowStorage ? 'bg-rose-500' : 'bg-[var(--t-accent)]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(4, storageEst?.percentUsed ?? 8))}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--t-text-muted)]">
                    <span>
                      Media cached on device: <strong className="text-[var(--t-accent)] tabular-nums">{mediaInventory.length}</strong> ({formatBytes(totalMediaBytes)})
                    </span>
                    {storageEst?.lowStorage && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        Device storage running low — export a backup or remove old media!
                      </span>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)]/70 p-4 text-[11px] leading-relaxed text-[var(--t-text-muted)]">
                  <p className="font-semibold text-[var(--t-accent)] mb-1">Private Account Isolation</p>
                  <p>
                    Each signed-in account only sees its own projects, archives, and media references. Use <strong>Backup</strong> anytime for a portable JSON file.
                  </p>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['all', `Active (${activeProjects.length})`],
                      ['draft', `Drafts (${activeProjects.filter((p) => p.status === 'draft').length})`],
                      ['published', `Published (${activeProjects.filter((p) => p.status === 'published').length})`],
                      ['archived', `Archived (${archivedProjects.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        filter === key
                          ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                          : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Project List */}
              {filtered.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 p-10 text-center space-y-3">
                  <Sparkles className="mx-auto h-8 w-8 text-[var(--t-gold)]" />
                  <p className="font-serif text-lg text-[var(--t-accent)]">
                    {filter === 'archived' ? 'No archived projects' : 'No saved gift projects yet'}
                  </p>
                  <p className="mx-auto max-w-md text-xs text-[var(--t-text-muted)]">
                    {filter === 'archived'
                      ? 'Archived projects can be restored here anytime without losing work.'
                      : 'As soon as you customize a title, add a message, photo, or 3D box, Moja automatically saves your project here.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filtered.map((project) => {
                    const isCurrent = project.id === activeProjectId;
                    const s = project.store;
                    const itemCount =
                      s.messages.length +
                      s.photos.length +
                      s.videos.length +
                      s.tracks.length +
                      s.secretLetters.length +
                      s.personalNotes.length +
                      (s.chatExperience?.messages?.length ?? 0) +
                      (s.customSections?.reduce((acc, sec) => acc + sec.items.length, 0) ?? 0);

                    return (
                      <div
                        key={project.id}
                        className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                          isCurrent
                            ? 'border-[var(--t-accent)] bg-[var(--t-surface-soft)] ring-1 ring-[var(--t-gold)]'
                            : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            {renamingId === project.id ? (
                              <div className="flex flex-1 items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void handleRenameSubmit(project.id);
                                  }}
                                  autoFocus
                                  className="w-full rounded-lg border border-[var(--t-accent)] bg-[var(--t-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--t-accent)]"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleRenameSubmit(project.id)}
                                  className="rounded-lg bg-[var(--t-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-accent-contrast)]"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="truncate font-serif text-base font-semibold text-[var(--t-accent)]">
                                    {project.name}
                                  </h3>
                                  {isCurrent && (
                                    <span className="text-[11px] font-semibold text-[var(--t-gold)]">
                                      · Active
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--t-text-muted)] tabular-nums">
                                  {project.archived
                                    ? 'Archived'
                                    : project.status === 'published'
                                      ? 'Published'
                                      : 'Draft'}{' '}
                                  · {s.welcome.recipientName ? `For ${s.welcome.recipientName}` : 'No recipient named'} ·{' '}
                                  {itemCount} item{itemCount === 1 ? '' : 's'} · {new Date(project.updatedAt).toLocaleDateString()}
                                </p>
                              </div>
                            )}
                          </div>

                          <p className="text-[11px] text-[var(--t-text-muted)]">
                            Theme: {s.theme}
                            {s.funnyMode?.enabled ? ' · Comedy Mode' : ''}
                            {s.chatExperience?.enabled ? ` · Chat (${s.chatExperience.messages.length})` : ''}
                            {s.welcome.introVideo?.enabled ? ' · Intro Video' : ''}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--t-border)]/70 pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLocalProjectId(project.id);
                              onLoadProject(project);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--t-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                          >
                            <FolderOpen className="h-3 w-3" />
                            <span>{isCurrent ? 'Continue' : 'Open'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(project.id);
                              setRenameDraft(project.name);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-gold)]"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>Rename</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleArchive(project)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-gold)]"
                          >
                            {project.archived ? (
                              <>
                                <ArchiveRestore className="h-3 w-3" />
                                <span>Restore</span>
                              </>
                            ) : (
                              <>
                                <Archive className="h-3 w-3" />
                                <span>Archive</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDuplicate(project.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-gold)]"
                          >
                            <Copy className="h-3 w-3" />
                            <span>Duplicate</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onExportBackup(project)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-gold)]"
                          >
                            <Download className="h-3 w-3" />
                            <span>Backup</span>
                          </button>

                          {project.shareUrl && (
                            <button
                              type="button"
                              onClick={() => void handleCopyShareUrl(project)}
                              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1.5 text-[11px] font-medium text-emerald-900 dark:text-emerald-200"
                            >
                              {copiedId === project.id ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <ExternalLink className="h-3 w-3" />
                              )}
                              <span>{copiedId === project.id ? 'Copied' : 'Copy Link'}</span>
                            </button>
                          )}

                          {confirmDeleteId === project.id ? (
                            <div className="ml-auto flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(project.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[var(--t-border)] px-2 py-1 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(project.id)}
                              title="Delete project"
                              className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end border-t border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-5 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
