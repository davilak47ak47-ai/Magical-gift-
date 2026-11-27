import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type {
  AppLanguageCode,
  GiftStoreState,
  LocalGiftProject,
  MediaRefKind,
  PublicAppConfig,
  SavedLinkCategory,
  ThemeId,
  UserContact,
  UserMediaRef,
  UserPrivateProfile,
  UserSavedLink,
  WorkspaceColorMode,
} from '../types/gift';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  countGiftItems,
  createId,
  sanitizeStorageState,
} from './giftLogic';
import { buildProjectDisplayName } from './projectsDb';

const VALID_THEMES: ThemeId[] = [
  'classic-blush',
  'celestial-dreams',
  'enchanted-forest',
  'art-deco-romance',
];

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

export function sanitizeDocId(raw: string, prefix = 'doc'): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || createId(prefix).slice(0, 128);
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

/**
 * Recursively converts any workspace value into a Firestore-safe native object:
 * - Drops `undefined` keys (Firestore rejects undefined)
 * - Strips giant inline `data:` URIs (> 20 KB) so documents remain well below 1 MB
 */
function toFirestoreSafeValue(val: unknown, depth = 0): unknown {
  if (depth > 14) return null;
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    if (val.startsWith('data:') && val.length > 20000) {
      return '';
    }
    return val.slice(0, 20000);
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'boolean') {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .slice(0, 250)
      .map((item) => toFirestoreSafeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined) continue;
      const safe = toFirestoreSafeValue(v, depth + 1);
      if (safe !== undefined) {
        out[k] = safe;
      }
    }
    return out;
  }
  return null;
}

export function sanitizeWorkspaceForCloud(store: GiftStoreState): Record<string, unknown> {
  const raw = toFirestoreSafeValue(store) as Record<string, unknown>;
  const keys = Object.keys(raw).slice(0, 40);
  const limited: Record<string, unknown> = {};
  for (const k of keys) {
    limited[k] = raw[k];
  }
  return limited;
}

export async function ensurePrivateProfileOnSignIn(
  user: User,
  defaults?: {
    themePreset?: ThemeId;
    colorMode?: WorkspaceColorMode;
    language?: AppLanguageCode;
    notificationsEnabled?: boolean;
  },
): Promise<UserPrivateProfile> {
  const uid = sanitizeDocId(user.uid, 'usr');
  const path = `users/${uid}/private/info`;
  const ref = doc(db, 'users', uid, 'private', 'info');
  try {
    const snap = await getDoc(ref);
    const displayName = clampStr(user.displayName || user.email?.split('@')[0], 120, 'Moja User');
    const email = clampStr(user.email, 160, '');
    const photoUrl = clampStr(user.photoURL, 500, '');
    const themePreset: ThemeId =
      defaults?.themePreset && VALID_THEMES.includes(defaults.themePreset)
        ? defaults.themePreset
        : 'classic-blush';
    const colorMode: WorkspaceColorMode = defaults?.colorMode || 'light';
    const language: AppLanguageCode = defaults?.language || 'en';
    const notificationsEnabled = Boolean(defaults?.notificationsEnabled ?? false);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        email,
        photoUrl,
        themePreset,
        colorMode,
        language,
        notificationsEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid,
        displayName,
        email,
        photoUrl,
        themePreset,
        colorMode,
        language,
        notificationsEnabled,
      };
    }

    const existing = snap.data() as Record<string, unknown>;
    await updateDoc(ref, {
      displayName,
      email,
      photoUrl,
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      displayName,
      email,
      photoUrl,
      themePreset: VALID_THEMES.includes(existing.themePreset as ThemeId)
        ? (existing.themePreset as ThemeId)
        : themePreset,
      colorMode:
        existing.colorMode === 'dark' || existing.colorMode === 'light' || existing.colorMode === 'system'
          ? (existing.colorMode as WorkspaceColorMode)
          : 'light',
      language: (clampStr(existing.language, 16, 'en') as AppLanguageCode) || 'en',
      notificationsEnabled: Boolean(existing.notificationsEnabled),
      createdAt: timestampToIso(existing.createdAt),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updatePrivateProfilePreferences(
  uidRaw: string,
  patch: Partial<{
    displayName: string;
    themePreset: ThemeId;
    colorMode: WorkspaceColorMode;
    language: AppLanguageCode;
    notificationsEnabled: boolean;
  }>,
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/private/info`;
  const ref = doc(db, 'users', uid, 'private', 'info');
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    payload.displayName = clampStr(patch.displayName, 120, 'Moja User');
  }
  if (patch.themePreset && VALID_THEMES.includes(patch.themePreset)) {
    payload.themePreset = patch.themePreset;
  }
  if (patch.colorMode === 'light' || patch.colorMode === 'dark' || patch.colorMode === 'system') {
    payload.colorMode = patch.colorMode;
  }
  if (typeof patch.language === 'string' && patch.language.trim()) {
    payload.language = clampStr(patch.language, 16, 'en');
  }
  if (typeof patch.notificationsEnabled === 'boolean') {
    payload.notificationsEnabled = patch.notificationsEnabled;
  }
  try {
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribePrivateProfile(
  uidRaw: string,
  onData: (profile: UserPrivateProfile | null) => void,
): () => void {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/private/info`;
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'info'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onData({
        uid,
        displayName: clampStr(d.displayName, 120, 'Moja User'),
        email: clampStr(d.email, 160, ''),
        photoUrl: clampStr(d.photoUrl, 500, ''),
        themePreset: VALID_THEMES.includes(d.themePreset as ThemeId)
          ? (d.themePreset as ThemeId)
          : 'classic-blush',
        colorMode:
          d.colorMode === 'dark' || d.colorMode === 'light' || d.colorMode === 'system'
            ? (d.colorMode as WorkspaceColorMode)
            : 'light',
        language: (clampStr(d.language, 16, 'en') as AppLanguageCode) || 'en',
        notificationsEnabled: Boolean(d.notificationsEnabled),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, path),
  );
}

export async function upsertCloudProject(
  uidRaw: string,
  project: LocalGiftProject,
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const projectId = sanitizeDocId(project.id, 'prj');
  const path = `users/${uid}/projects/${projectId}`;
  const ref = doc(db, 'users', uid, 'projects', projectId);

  const name = clampStr(project.name || buildProjectDisplayName(project.store), 160, 'Untitled Gift Project');
  const recipientName = clampStr(project.store.welcome.recipientName, 120, '');
  const theme = VALID_THEMES.includes(project.store.theme) ? project.store.theme : 'classic-blush';
  const status = project.status === 'published' || project.remoteId ? 'published' : 'draft';
  const archived = Boolean(project.archived);
  const remoteId = clampStr(project.remoteId, 128, '');
  const slug = clampStr(project.slug, 128, '');
  const shareUrl = clampStr(project.shareUrl, 300, '');
  const itemCount = Math.min(5000, Math.max(0, Math.floor(countGiftItems(project.store))));
  const workspace = sanitizeWorkspaceForCloud(project.store);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: projectId,
        ownerUid: uid,
        name,
        recipientName,
        theme,
        status,
        archived,
        remoteId,
        slug,
        shareUrl,
        itemCount,
        workspace,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name,
        recipientName,
        theme,
        status,
        archived,
        remoteId,
        slug,
        shareUrl,
        itemCount,
        workspace,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function archiveCloudProject(
  uidRaw: string,
  projectIdRaw: string,
  archived: boolean,
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const projectId = sanitizeDocId(projectIdRaw, 'prj');
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'projects', projectId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function renameCloudProject(
  uidRaw: string,
  projectIdRaw: string,
  newName: string,
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const projectId = sanitizeDocId(projectIdRaw, 'prj');
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'projects', projectId), {
      name: clampStr(newName, 160, 'Untitled Gift Project'),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProject(uidRaw: string, projectIdRaw: string): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const projectId = sanitizeDocId(projectIdRaw, 'prj');
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeCloudProjects(
  uidRaw: string,
  onData: (projects: LocalGiftProject[]) => void,
): () => void {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/projects`;
  const q = query(collection(db, 'users', uid, 'projects'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const out: LocalGiftProject[] = snap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const store = sanitizeStorageState(d.workspace);
        const name = clampStr(d.name, 160, buildProjectDisplayName(store));
        const remoteId = clampStr(d.remoteId, 128, '') || null;
        const slug = clampStr(d.slug, 128, '') || null;
        const shareUrl = clampStr(d.shareUrl, 300, '') || null;
        const archived = Boolean(d.archived);
        return {
          id: docSnap.id,
          ownerUid: uid,
          name,
          title: name,
          recipientName: clampStr(d.recipientName, 120, store.welcome.recipientName || ''),
          status: d.status === 'published' || remoteId ? 'published' : 'draft',
          archived,
          archivedAt: archived ? timestampToIso(d.updatedAt) : null,
          remoteId,
          slug,
          publishedId: remoteId,
          publishedSlug: slug,
          shareUrl,
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
          store,
        };
      });
      onData(out);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

// --- Contacts ---
export async function upsertCloudContact(
  uidRaw: string,
  contact: Partial<UserContact> & { name: string },
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const contactId = sanitizeDocId(contact.id || createId('cnt'), 'cnt');
  const path = `users/${uid}/contacts/${contactId}`;
  const ref = doc(db, 'users', uid, 'contacts', contactId);
  const name = clampStr(contact.name, 120, 'Unnamed Contact');
  const relationship = clampStr(contact.relationship, 80, '');
  const email = clampStr(contact.email, 160, '');
  const phone = clampStr(contact.phone, 40, '');
  const notes = clampStr(contact.notes, 500, '');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: contactId,
        ownerUid: uid,
        name,
        relationship,
        email,
        phone,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name,
        relationship,
        email,
        phone,
        notes,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudContact(uidRaw: string, contactIdRaw: string): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const contactId = sanitizeDocId(contactIdRaw, 'cnt');
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeCloudContacts(
  uidRaw: string,
  onData: (items: UserContact[]) => void,
): () => void {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/contacts`;
  const q = query(collection(db, 'users', uid, 'contacts'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            ownerUid: uid,
            name: clampStr(d.name, 120, 'Contact'),
            relationship: clampStr(d.relationship, 80, ''),
            email: clampStr(d.email, 160, ''),
            phone: clampStr(d.phone, 40, ''),
            notes: clampStr(d.notes, 500, ''),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

// --- Saved Links ---
export async function upsertCloudSavedLink(
  uidRaw: string,
  link: Partial<UserSavedLink> & { title: string; url: string },
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const linkId = sanitizeDocId(link.id || createId('lnk'), 'lnk');
  const path = `users/${uid}/savedLinks/${linkId}`;
  const ref = doc(db, 'users', uid, 'savedLinks', linkId);
  const title = clampStr(link.title, 160, 'Saved Link');
  const url = clampStr(link.url, 1000, 'https://');
  const platform = clampStr(link.platform, 40, 'web');
  const category: SavedLinkCategory =
    link.category === 'generated-gift' || link.category === 'reference' ? link.category : 'media';
  const notes = clampStr(link.notes, 500, '');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: linkId,
        ownerUid: uid,
        title,
        url,
        platform,
        category,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        url,
        platform,
        category,
        notes,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudSavedLink(uidRaw: string, linkIdRaw: string): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const linkId = sanitizeDocId(linkIdRaw, 'lnk');
  const path = `users/${uid}/savedLinks/${linkId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedLinks', linkId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeCloudSavedLinks(
  uidRaw: string,
  onData: (items: UserSavedLink[]) => void,
): () => void {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/savedLinks`;
  const q = query(collection(db, 'users', uid, 'savedLinks'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            ownerUid: uid,
            title: clampStr(d.title, 160, 'Saved Link'),
            url: clampStr(d.url, 1000, ''),
            platform: clampStr(d.platform, 40, 'web'),
            category:
              d.category === 'generated-gift' || d.category === 'reference'
                ? (d.category as SavedLinkCategory)
                : 'media',
            notes: clampStr(d.notes, 500, ''),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

// --- Media Refs ---
export async function upsertCloudMediaRef(
  uidRaw: string,
  media: Partial<UserMediaRef> & { title: string; url: string; kind: MediaRefKind },
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const mediaId = sanitizeDocId(media.id || createId('med'), 'med');
  const path = `users/${uid}/mediaRefs/${mediaId}`;
  const ref = doc(db, 'users', uid, 'mediaRefs', mediaId);
  const title = clampStr(media.title, 160, 'Media Asset');
  const url = clampStr(media.url, 1000, '');
  if (!url) return;
  const kind: MediaRefKind =
    media.kind === 'photo' ||
    media.kind === 'video' ||
    media.kind === 'audio' ||
    media.kind === 'background' ||
    media.kind === 'template'
      ? media.kind
      : 'photo';
  const mimeType = clampStr(media.mimeType, 120, 'application/octet-stream');
  const sizeBytes = Math.min(536870912, Math.max(0, Math.floor(Number(media.sizeBytes) || 0)));

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: mediaId,
        ownerUid: uid,
        title,
        kind,
        url,
        mimeType,
        sizeBytes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        kind,
        url,
        mimeType,
        sizeBytes,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudMediaRef(uidRaw: string, mediaIdRaw: string): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const mediaId = sanitizeDocId(mediaIdRaw, 'med');
  const path = `users/${uid}/mediaRefs/${mediaId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'mediaRefs', mediaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeCloudMediaRefs(
  uidRaw: string,
  onData: (items: UserMediaRef[]) => void,
): () => void {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = `users/${uid}/mediaRefs`;
  const q = query(collection(db, 'users', uid, 'mediaRefs'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            ownerUid: uid,
            title: clampStr(d.title, 160, 'Media'),
            kind:
              d.kind === 'video' || d.kind === 'audio' || d.kind === 'background' || d.kind === 'template'
                ? (d.kind as MediaRefKind)
                : 'photo',
            url: clampStr(d.url, 1000, ''),
            mimeType: clampStr(d.mimeType, 120, 'application/octet-stream'),
            sizeBytes: Math.max(0, Math.floor(Number(d.sizeBytes) || 0)),
            createdAt: timestampToIso(d.createdAt),
            updatedAt: timestampToIso(d.updatedAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

// --- Public App Config (Owner-only writable) ---
export function subscribePublicAppConfig(
  onData: (config: PublicAppConfig | null) => void,
): () => void {
  const path = 'appConfig/public';
  return onSnapshot(
    doc(db, 'appConfig', 'public'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onData({
        id: 'public',
        ownerUid: clampStr(d.ownerUid, 128, ''),
        announcementBanner: clampStr(d.announcementBanner, 320, ''),
        maintenanceNotice: clampStr(d.maintenanceNotice, 400, ''),
        maintenanceMode: Boolean(d.maintenanceMode),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, path),
  );
}

export async function saveOwnerAppConfig(
  uidRaw: string,
  patch: {
    announcementBanner: string;
    maintenanceNotice: string;
    maintenanceMode: boolean;
  },
): Promise<void> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  const path = 'appConfig/public';
  const ref = doc(db, 'appConfig', 'public');
  const announcementBanner = clampStr(patch.announcementBanner, 320, '');
  const maintenanceNotice = clampStr(patch.maintenanceNotice, 400, '');
  const maintenanceMode = Boolean(patch.maintenanceMode);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: 'public',
        ownerUid: uid,
        announcementBanner,
        maintenanceNotice,
        maintenanceMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        announcementBanner,
        maintenanceNotice,
        maintenanceMode,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- GDPR Export Bundle ---
export async function exportUserPrivateDataBundle(uidRaw: string): Promise<Record<string, unknown>> {
  const uid = sanitizeDocId(uidRaw, 'usr');
  try {
    const [profileSnap, projectsSnap, contactsSnap, linksSnap, mediaSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid, 'private', 'info')),
      getDocs(collection(db, 'users', uid, 'projects')),
      getDocs(collection(db, 'users', uid, 'contacts')),
      getDocs(collection(db, 'users', uid, 'savedLinks')),
      getDocs(collection(db, 'users', uid, 'mediaRefs')),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      service: 'Moja – The Magical Gift',
      firebaseUid: uid,
      profile: profileSnap.exists() ? profileSnap.data() : null,
      projects: projectsSnap.docs.map((d) => d.data()),
      contacts: contactsSnap.docs.map((d) => d.data()),
      savedLinks: linksSnap.docs.map((d) => d.data()),
      mediaRefs: mediaSnap.docs.map((d) => d.data()),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}
