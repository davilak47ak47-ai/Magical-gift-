import type { GiftStoreState, LocalGiftProject } from '../types/gift';
import {
  STORAGE_KEY,
  createId,
  isStoreMeaningfullyEdited,
  sanitizeStorageState,
} from './giftLogic';

const PROJECTS_DB_NAME = 'the_magical_gift_projects_v1';
const PROJECTS_DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const ACTIVE_PROJECT_ID_KEY = 'the_magical_gift_active_project_id_v1';
const LEGACY_MIGRATION_DONE_KEY = 'moja_legacy_draft_migrated_v1';

export function normalizeProjectOwnerUid(ownerUid?: string | null): string {
  const trimmed = (ownerUid || '').trim();
  return trimmed || 'guest';
}

function openProjectsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(PROJECTS_DB_NAME, PROJECTS_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
          db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getActiveLocalProjectId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_PROJECT_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveLocalProjectId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_PROJECT_ID_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_PROJECT_ID_KEY);
    }
  } catch {
    // Ignore private-mode storage failures
  }
}

export function buildProjectDisplayName(state: GiftStoreState): string {
  const recipient = state.welcome.recipientName?.trim();
  const title = state.welcome.title?.trim();
  if (recipient && title && title !== 'The Magical Gift') {
    return `${recipient} — ${title}`;
  }
  if (recipient) return `Gift for ${recipient}`;
  if (title && title !== 'The Magical Gift') return title;
  if (state.welcome.purpose?.trim()) return state.welcome.purpose.trim();
  return 'Untitled Gift Project';
}

function hydrateLocalProjectRecord(rawProj: Record<string, unknown>, fallbackId?: string): LocalGiftProject {
  const p = rawProj as Partial<LocalGiftProject> & { state?: unknown };
  const sanitizedStore = sanitizeStorageState(p.store ?? p.state);
  const name =
    typeof p.name === 'string' && p.name.trim()
      ? p.name.trim()
      : typeof p.title === 'string' && p.title.trim()
        ? p.title.trim()
        : buildProjectDisplayName(sanitizedStore);
  const remoteId = p.remoteId ?? p.publishedId ?? null;
  const slug = p.slug ?? p.publishedSlug ?? null;
  return {
    id: String(p.id || fallbackId || createId('prj')),
    ownerUid: normalizeProjectOwnerUid(p.ownerUid),
    name,
    title: name,
    recipientName: sanitizedStore.welcome.recipientName || '',
    status: p.status === 'published' || remoteId ? 'published' : 'draft',
    archived: Boolean(p.archived),
    archivedAt: p.archivedAt ?? null,
    remoteId,
    slug,
    publishedId: remoteId,
    publishedSlug: slug,
    editToken: p.editToken ?? null,
    shareUrl: p.shareUrl ?? null,
    createdAt: p.createdAt || new Date().toISOString(),
    updatedAt: p.updatedAt || new Date().toISOString(),
    store: sanitizedStore,
  };
}

export async function listLocalProjects(ownerUid?: string | null): Promise<LocalGiftProject[]> {
  const scopeUid = ownerUid === undefined ? undefined : normalizeProjectOwnerUid(ownerUid);
  const db = await openProjectsDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_STORE).getAll();
      let out: LocalGiftProject[] = [];
      req.onsuccess = () => {
        const raw = Array.isArray(req.result) ? req.result : [];
        out = raw
          .filter((p): p is Record<string, unknown> =>
            Boolean(p && typeof p === 'object' && typeof (p as { id?: unknown }).id === 'string'),
          )
          .map((rawProj) => hydrateLocalProjectRecord(rawProj))
          .filter((proj) => (scopeUid ? normalizeProjectOwnerUid(proj.ownerUid) === scopeUid : true))
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      };
      tx.oncomplete = () => {
        db.close();
        resolve(out);
      };
      tx.onerror = () => {
        db.close();
        resolve([]);
      };
      tx.onabort = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function getLocalProject(id: string): Promise<LocalGiftProject | null> {
  if (!id) return null;
  const db = await openProjectsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_STORE).get(id);
      let found: LocalGiftProject | null = null;
      req.onsuccess = () => {
        if (req.result && typeof req.result === 'object') {
          found = hydrateLocalProjectRecord(req.result as Record<string, unknown>, id);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(found);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function upsertLocalProject(options: {
  id?: string | null;
  ownerUid?: string | null;
  name?: string;
  status?: 'draft' | 'published';
  archived?: boolean;
  archivedAt?: string | null;
  store: GiftStoreState;
  remoteId?: string | null;
  slug?: string | null;
  shareUrl?: string | null;
}): Promise<LocalGiftProject> {
  const now = new Date().toISOString();
  const id = options.id || getActiveLocalProjectId() || createId('prj');
  const existing = await getLocalProject(id);
  const resolvedOwnerUid = normalizeProjectOwnerUid(options.ownerUid ?? existing?.ownerUid);
  const remoteId = options.remoteId ?? existing?.remoteId ?? null;
  const slug = options.slug ?? existing?.slug ?? null;
  const name = options.name?.trim() || existing?.name || buildProjectDisplayName(options.store);
  const archived =
    typeof options.archived === 'boolean' ? options.archived : Boolean(existing?.archived);
  const project: LocalGiftProject = {
    id,
    ownerUid: resolvedOwnerUid,
    name,
    title: name,
    recipientName: options.store.welcome.recipientName || '',
    status: options.status ?? (remoteId || existing?.status === 'published' ? 'published' : 'draft'),
    archived,
    archivedAt: archived ? options.archivedAt ?? existing?.archivedAt ?? now : null,
    remoteId,
    slug,
    publishedId: remoteId,
    publishedSlug: slug,
    shareUrl: options.shareUrl ?? existing?.shareUrl ?? null,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    store: options.store,
  };

  setActiveLocalProjectId(project.id);

  const db = await openProjectsDb();
  if (!db) return project;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      tx.objectStore(PROJECTS_STORE).put(project);
      tx.oncomplete = () => {
        db.close();
        resolve(project);
      };
      tx.onerror = () => {
        db.close();
        resolve(project);
      };
      tx.onabort = () => {
        db.close();
        resolve(project);
      };
    } catch {
      db.close();
      resolve(project);
    }
  });
}

export async function archiveLocalProject(
  id: string,
  archived: boolean,
): Promise<LocalGiftProject | null> {
  const existing = await getLocalProject(id);
  if (!existing) return null;
  return upsertLocalProject({
    id: existing.id,
    ownerUid: existing.ownerUid,
    name: existing.name,
    status: existing.status,
    archived,
    archivedAt: archived ? new Date().toISOString() : null,
    store: existing.store,
    remoteId: existing.remoteId,
    slug: existing.slug,
    shareUrl: existing.shareUrl,
  });
}

export async function renameLocalProject(id: string, newName: string): Promise<LocalGiftProject | null> {
  const existing = await getLocalProject(id);
  if (!existing) return null;
  return upsertLocalProject({
    id: existing.id,
    ownerUid: existing.ownerUid,
    name: newName.trim() || existing.name,
    status: existing.status,
    archived: existing.archived,
    archivedAt: existing.archivedAt,
    store: existing.store,
    remoteId: existing.remoteId,
    slug: existing.slug,
    shareUrl: existing.shareUrl,
  });
}

export async function duplicateLocalProject(
  id: string,
  targetOwnerUid?: string | null,
): Promise<LocalGiftProject | null> {
  const existing = await getLocalProject(id);
  if (!existing) return null;
  const copyId = createId('prj');
  return upsertLocalProject({
    id: copyId,
    ownerUid: targetOwnerUid ?? existing.ownerUid,
    name: `${existing.name} (Copy)`,
    status: 'draft',
    archived: false,
    archivedAt: null,
    store: existing.store,
    remoteId: null,
    slug: null,
    shareUrl: null,
  });
}

export async function deleteLocalProject(id: string): Promise<void> {
  if (getActiveLocalProjectId() === id) {
    setActiveLocalProjectId(null);
  }
  const db = await openProjectsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      tx.objectStore(PROJECTS_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Preserves any legacy draft previously saved in localStorage (STORAGE_KEY)
 * into IndexedDB before launching a fresh blank workspace on normal startup.
 */
export async function migrateLegacyLocalDraftToProjectsDb(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(LEGACY_MIGRATION_DONE_KEY) === '1') {
      return false;
    }
    const rawDraft = window.localStorage.getItem(STORAGE_KEY);
    if (!rawDraft) {
      window.localStorage.setItem(LEGACY_MIGRATION_DONE_KEY, '1');
      return false;
    }
    const parsed = sanitizeStorageState(JSON.parse(rawDraft));
    if (!isStoreMeaningfullyEdited(parsed)) {
      window.localStorage.setItem(LEGACY_MIGRATION_DONE_KEY, '1');
      return false;
    }
    const prevId = getActiveLocalProjectId();
    const existing = prevId ? await getLocalProject(prevId) : null;
    if (!existing) {
      await upsertLocalProject({
        id: prevId || createId('prj'),
        ownerUid: 'guest',
        name: buildProjectDisplayName(parsed),
        status: 'draft',
        store: parsed,
      });
    }
    window.localStorage.setItem(LEGACY_MIGRATION_DONE_KEY, '1');
    return true;
  } catch {
    return false;
  }
}
