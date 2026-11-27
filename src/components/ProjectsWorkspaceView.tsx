import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { LocalGiftProject, WorkspaceRouteId } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { countGiftItems } from '../utils/giftLogic';
import {
  archiveLocalProject,
  deleteLocalProject,
  duplicateLocalProject,
  listLocalProjects,
  renameLocalProject,
} from '../utils/projectsDb';

interface Props {
  route: Extract<
    WorkspaceRouteId,
    | 'projects-all'
    | 'projects-recent'
    | 'projects-archived'
    | 'saved-gifts'
    | 'generated-links'
    | 'search'
  >;
  activeProjectId: string;
  onLoadProject: (project: LocalGiftProject) => void;
  onCreateNewProject: () => void;
  onExportBackup: (project: LocalGiftProject) => void;
}

const ROUTE_META: Record<
  Props['route'],
  { title: string; subtitle: string }
> = {
  'projects-all': {
    title: 'All Projects',
    subtitle: 'Every active gift project and saved draft isolated to your account.',
  },
  'projects-recent': {
    title: 'Recent Projects',
    subtitle: 'Your most recently updated gift creations ready to continue.',
  },
  'projects-archived': {
    title: 'Archived Projects',
    subtitle: 'Archived projects preserved safely. Restore any project with one click.',
  },
  'saved-gifts': {
    title: 'Saved Gifts',
    subtitle: 'Completed and saved gift keepsakes in your personal library.',
  },
  'generated-links': {
    title: 'Generated Links',
    subtitle: 'Published recipient links ready to copy, test, or update.',
  },
  search: {
    title: 'Search Workspace',
    subtitle: 'Find any gift project, recipient name, link slug, or section by keyword.',
  },
};

export const ProjectsWorkspaceView: React.FC<Props> = ({
  route,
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

  const scopeUid = user?.uid || 'guest';
  const [localProjects, setLocalProjects] = useState<LocalGiftProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refreshLocal = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listLocalProjects(scopeUid);
      setLocalProjects(list);
    } finally {
      setLoading(false);
    }
  }, [scopeUid]);

  useEffect(() => {
    void refreshLocal();
  }, [refreshLocal, route]);

  // Strict per-UID merge of IndexedDB local cache + private Firestore projects
  const mergedProjects = useMemo(() => {
    const byId = new Map<string, LocalGiftProject>();
    for (const p of localProjects) {
      byId.set(p.id, p);
    }
    if (user) {
      for (const cp of cloudProjects) {
        const prev = byId.get(cp.id);
        if (!prev || (cp.updatedAt || '') >= (prev.updatedAt || '')) {
          byId.set(cp.id, cp);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || ''),
    );
  }, [localProjects, cloudProjects, user]);

  const filteredProjects = useMemo(() => {
    let base = mergedProjects;
    if (route === 'projects-archived') {
      base = base.filter((p) => Boolean(p.archived));
    } else if (route !== 'search') {
      base = base.filter((p) => !p.archived);
    }

    if (route === 'saved-gifts') {
      base = base.filter((p) => countGiftItems(p.store) > 0 || p.status === 'published');
    } else if (route === 'generated-links') {
      base = base.filter((p) => Boolean(p.shareUrl || p.slug || p.remoteId));
    } else if (route === 'projects-recent') {
      base = base.slice(0, 12);
    }

    const q = queryText.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) => {
      const haystack = [
        p.name,
        p.recipientName || '',
        p.slug || '',
        p.store.welcome.title || '',
        p.store.welcome.purpose || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [mergedProjects, route, queryText]);

  const handleRenameSubmit = async (proj: LocalGiftProject) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    await renameLocalProject(proj.id, trimmed);
    if (user) {
      await renameProjectInCloud(proj.id, trimmed).catch(() => undefined);
    }
    setRenamingId(null);
    await refreshLocal();
  };

  const handleArchiveToggle = async (proj: LocalGiftProject) => {
    const nextArchived = !proj.archived;
    await archiveLocalProject(proj.id, nextArchived);
    if (user) {
      await archiveProjectInCloud(proj.id, nextArchived).catch(() => undefined);
    }
    await refreshLocal();
  };

  const handleDelete = async (proj: LocalGiftProject) => {
    await deleteLocalProject(proj.id);
    if (user) {
      await deleteProjectInCloud(proj.id).catch(() => undefined);
    }
    setConfirmDeleteId(null);
    await refreshLocal();
  };

  const handleDuplicate = async (proj: LocalGiftProject) => {
    await duplicateLocalProject(proj.id, scopeUid);
    await refreshLocal();
  };

  const handleCopyLink = (proj: LocalGiftProject) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link =
      proj.shareUrl ||
      (proj.slug ? `${origin}/g/${proj.slug}` : proj.remoteId ? `${origin}/s/${proj.remoteId}` : '');
    if (!link) return;
    void navigator.clipboard?.writeText(link);
    setCopiedId(proj.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === proj.id ? null : prev)), 2000);
  };

  const meta = ROUTE_META[route];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            {meta.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
            {meta.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNewProject}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--t-text-muted)]" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            autoFocus={route === 'search'}
            placeholder="Search by project title, recipient name, or link slug..."
            aria-label="Search projects"
            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
        <p className="text-xs font-medium tabular-nums text-[var(--t-text-muted)] dark:text-zinc-400">
          {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} ·{' '}
          {user ? `Account: ${user.email || user.uid.slice(0, 8)}` : 'Local Private Drafts'}
        </p>
      </div>

      {loading && filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-8 text-center text-sm text-[var(--t-text-muted)] dark:border-zinc-800 dark:bg-zinc-900">
          Loading your private projects...
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <FolderOpen className="mx-auto h-9 w-9 text-[var(--t-secondary)] opacity-75" />
          <h2 className="mt-3 font-serif text-xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
            {route === 'projects-archived'
              ? 'No archived projects'
              : route === 'generated-links'
                ? 'No generated gift links yet'
                : 'No matching projects found'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
            {route === 'generated-links'
              ? 'Publish any gift project using Create Surprise to generate a shareable recipient URL.'
              : 'Start a fresh gift project or clear your search filter.'}
          </p>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>Create Blank Project</span>
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filteredProjects.map((proj) => {
            const isCurrent = proj.id === activeProjectId;
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const resolvedShareUrl =
              proj.shareUrl ||
              (proj.slug
                ? `${origin}/g/${proj.slug}`
                : proj.remoteId
                  ? `${origin}/s/${proj.remoteId}`
                  : '');
            const itemsCount = countGiftItems(proj.store);
            const updatedLabel = new Date(proj.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <article
                key={proj.id}
                className={`flex flex-col justify-between rounded-2xl border bg-[var(--t-surface)] p-5 transition dark:bg-zinc-900 ${
                  isCurrent
                    ? 'border-[var(--t-gold)]'
                    : 'border-[var(--t-border)] dark:border-zinc-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    {renamingId === proj.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRenameSubmit(proj);
                        }}
                        className="flex flex-1 items-center gap-2"
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          autoFocus
                          className="min-w-0 flex-1 rounded-lg border border-[var(--t-gold)] bg-[var(--t-bg)] px-2.5 py-1.5 text-sm text-[var(--t-text)] dark:bg-zinc-950 dark:text-zinc-100"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[var(--t-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)]"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-serif text-lg font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                          {proj.name}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                          {proj.recipientName ? `For ${proj.recipientName} · ` : ''}
                          <span className="tabular-nums">{itemsCount} items</span> ·{' '}
                          {proj.status === 'published' ? 'Published' : 'Draft'} · Updated {updatedLabel}
                          {isCurrent ? ' · Open now' : ''}
                        </p>
                      </div>
                    )}
                  </div>

                  {resolvedShareUrl && (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                      <span className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-[var(--t-text-muted)] dark:text-zinc-300">
                        <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--t-gold)]" />
                        <span className="truncate">{resolvedShareUrl}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(proj)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          {copiedId === proj.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <a
                          href={resolvedShareUrl}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Open</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--t-border)] pt-3 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoadProject(proj)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>{isCurrent ? 'Continue' : 'Open'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(proj.id);
                        setRenameValue(proj.name);
                      }}
                      title="Rename project"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(proj)}
                      title="Duplicate project"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportBackup(proj)}
                      title="Export JSON backup"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleArchiveToggle(proj)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-text-muted)] hover:border-[var(--t-gold)] hover:text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                    >
                      {proj.archived ? (
                        <>
                          <ArchiveRestore className="h-3.5 w-3.5" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <Archive className="h-3.5 w-3.5" />
                          <span>Archive</span>
                        </>
                      )}
                    </button>

                    {confirmDeleteId === proj.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(proj)}
                          className="min-h-[36px] rounded-xl bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] rounded-xl border border-[var(--t-border)] px-2 py-1.5 text-xs text-[var(--t-text-muted)] dark:border-zinc-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        title="Delete project"
                        className="inline-flex min-h-[36px] items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-1.5 text-xs text-red-600 hover:border-red-400 dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
