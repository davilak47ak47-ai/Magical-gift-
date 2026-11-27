import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import type {
  AppLanguageCode,
  LocalGiftProject,
  MediaRefKind,
  PublicAppConfig,
  ThemeId,
  UserContact,
  UserMediaRef,
  UserPrivateProfile,
  UserSavedLink,
  WorkspaceColorMode,
} from '../types/gift';
import { OWNER_EMAIL, auth, googleProvider } from '../firebase';
import { createId } from '../utils/giftLogic';
import {
  archiveCloudProject,
  deleteCloudContact,
  deleteCloudMediaRef,
  deleteCloudProject,
  deleteCloudSavedLink,
  ensurePrivateProfileOnSignIn,
  renameCloudProject,
  saveOwnerAppConfig,
  subscribeCloudContacts,
  subscribeCloudMediaRefs,
  subscribeCloudProjects,
  subscribeCloudSavedLinks,
  subscribePrivateProfile,
  subscribePublicAppConfig,
  updatePrivateProfilePreferences,
  upsertCloudContact,
  upsertCloudMediaRef,
  upsertCloudProject,
  upsertCloudSavedLink,
} from '../utils/userWorkspaceSync';

const GUEST_CONTACTS_KEY = 'moja_private_contacts_guest_v1';
const GUEST_LINKS_KEY = 'moja_private_links_guest_v1';
const COLOR_MODE_KEY = 'moja_color_mode_v1';
const LANGUAGE_KEY = 'moja_language_v1';
const NOTIF_PREF_KEY = 'moja_notifications_pref_v1';

function readLocalJsonArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalJsonArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function readLocalColorMode(): WorkspaceColorMode {
  if (typeof window === 'undefined') return 'light';
  const raw = window.localStorage.getItem(COLOR_MODE_KEY);
  return raw === 'dark' || raw === 'light' || raw === 'system' ? raw : 'light';
}

function readLocalLanguage(): AppLanguageCode {
  if (typeof window === 'undefined') return 'en';
  const raw = window.localStorage.getItem(LANGUAGE_KEY);
  return raw === 'en' || raw === 'ur' || raw === 'ar' || raw === 'es' || raw === 'fr' ? raw : 'en';
}

export interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  isOwner: boolean;
  ownerEmail: string;
  profile: UserPrivateProfile | null;
  cloudProjects: LocalGiftProject[];
  contacts: UserContact[];
  savedLinks: UserSavedLink[];
  mediaRefs: UserMediaRef[];
  appConfig: PublicAppConfig | null;
  colorMode: WorkspaceColorMode;
  effectiveDark: boolean;
  language: AppLanguageCode;
  notificationsEnabled: boolean;
  authBusy: boolean;
  authError: string;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutGoogle: () => Promise<void>;
  setColorMode: (mode: WorkspaceColorMode) => Promise<void>;
  setLanguage: (lang: AppLanguageCode) => Promise<void>;
  setThemePreference: (theme: ThemeId) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  saveProjectToCloud: (project: LocalGiftProject) => Promise<void>;
  archiveProjectInCloud: (projectId: string, archived: boolean) => Promise<void>;
  renameProjectInCloud: (projectId: string, name: string) => Promise<void>;
  deleteProjectInCloud: (projectId: string) => Promise<void>;
  saveContact: (contact: Partial<UserContact> & { name: string }) => Promise<void>;
  removeContact: (contactId: string) => Promise<void>;
  saveLink: (link: Partial<UserSavedLink> & { title: string; url: string }) => Promise<void>;
  removeLink: (linkId: string) => Promise<void>;
  saveMediaRef: (
    media: Partial<UserMediaRef> & { title: string; url: string; kind: MediaRefKind },
  ) => Promise<void>;
  removeMediaRef: (mediaId: string) => Promise<void>;
  updateOwnerAppConfig: (patch: {
    announcementBanner: string;
    maintenanceNotice: string;
    maintenanceMode: boolean;
  }) => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export const FirebaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserPrivateProfile | null>(null);
  const [cloudProjects, setCloudProjects] = useState<LocalGiftProject[]>([]);
  const [cloudContacts, setCloudContacts] = useState<UserContact[]>([]);
  const [cloudLinks, setCloudLinks] = useState<UserSavedLink[]>([]);
  const [mediaRefs, setMediaRefs] = useState<UserMediaRef[]>([]);
  const [appConfig, setAppConfig] = useState<PublicAppConfig | null>(null);

  const [guestContacts, setGuestContacts] = useState<UserContact[]>(() =>
    readLocalJsonArray<UserContact>(GUEST_CONTACTS_KEY),
  );
  const [guestLinks, setGuestLinks] = useState<UserSavedLink[]>(() =>
    readLocalJsonArray<UserSavedLink>(GUEST_LINKS_KEY),
  );

  const [colorMode, setColorModeState] = useState<WorkspaceColorMode>(() => readLocalColorMode());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [language, setLanguageState] = useState<AppLanguageCode>(() => readLocalLanguage());
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(NOTIF_PREF_KEY) === '1';
  });

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveDark = colorMode === 'dark' || (colorMode === 'system' && systemDark);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', effectiveDark);
    root.setAttribute('data-color-mode', effectiveDark ? 'dark' : 'light');
  }, [effectiveDark]);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubProjects: (() => void) | null = null;
    let unsubContacts: (() => void) | null = null;
    let unsubLinks: (() => void) | null = null;
    let unsubMedia: (() => void) | null = null;
    let unsubConfig: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubProfile?.();
      unsubProjects?.();
      unsubContacts?.();
      unsubLinks?.();
      unsubMedia?.();
      unsubConfig?.();
      unsubProfile = null;
      unsubProjects = null;
      unsubContacts = null;
      unsubLinks = null;
      unsubMedia = null;
      unsubConfig = null;
    };

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      cleanupSubs();
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        // Strict isolation: wipe all prior signed-in account data from memory immediately
        setProfile(null);
        setCloudProjects([]);
        setCloudContacts([]);
        setCloudLinks([]);
        setMediaRefs([]);
        setAppConfig(null);
        return;
      }

      if (nextUser.emailVerified) {
        void ensurePrivateProfileOnSignIn(nextUser, {
          colorMode,
          language,
          notificationsEnabled,
        })
          .then((p) => {
            setProfile(p);
            setColorModeState(p.colorMode);
            setLanguageState(p.language);
            setNotificationsEnabledState(p.notificationsEnabled);
          })
          .catch(() => {
            // Handled via handleFirestoreError
          });
      }

      unsubProfile = subscribePrivateProfile(nextUser.uid, (p) => {
        setProfile(p);
        if (p) {
          setColorModeState(p.colorMode);
          setLanguageState(p.language);
          setNotificationsEnabledState(p.notificationsEnabled);
        }
      });
      unsubProjects = subscribeCloudProjects(nextUser.uid, setCloudProjects);
      unsubContacts = subscribeCloudContacts(nextUser.uid, setCloudContacts);
      unsubLinks = subscribeCloudSavedLinks(nextUser.uid, setCloudLinks);
      unsubMedia = subscribeCloudMediaRefs(nextUser.uid, setMediaRefs);
      unsubConfig = subscribePublicAppConfig(setAppConfig);
    });

    return () => {
      cleanupSubs();
      unsubAuth();
    };
  }, []);

  const isOwner = Boolean(
    user && user.emailVerified && user.email?.trim().toLowerCase() === OWNER_EMAIL,
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in could not be completed.';
      setAuthError(msg);
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const setColorMode = useCallback(
    async (mode: WorkspaceColorMode) => {
      setColorModeState(mode);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(COLOR_MODE_KEY, mode);
      }
      if (user && user.emailVerified) {
        await updatePrivateProfilePreferences(user.uid, { colorMode: mode });
      }
    },
    [user],
  );

  const setLanguage = useCallback(
    async (lang: AppLanguageCode) => {
      setLanguageState(lang);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LANGUAGE_KEY, lang);
      }
      if (user && user.emailVerified) {
        await updatePrivateProfilePreferences(user.uid, { language: lang });
      }
    },
    [user],
  );

  const setThemePreference = useCallback(
    async (themePreset: ThemeId) => {
      if (user && user.emailVerified) {
        await updatePrivateProfilePreferences(user.uid, { themePreset });
      }
    },
    [user],
  );

  const setNotificationsEnabled = useCallback(
    async (enabled: boolean) => {
      setNotificationsEnabledState(enabled);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(NOTIF_PREF_KEY, enabled ? '1' : '0');
      }
      if (user && user.emailVerified) {
        await updatePrivateProfilePreferences(user.uid, { notificationsEnabled: enabled });
      }
    },
    [user],
  );

  const saveProjectToCloud = useCallback(
    async (project: LocalGiftProject) => {
      if (!user || !user.emailVerified) return;
      await upsertCloudProject(user.uid, project);
    },
    [user],
  );

  const archiveProjectInCloud = useCallback(
    async (projectId: string, archived: boolean) => {
      if (!user || !user.emailVerified) return;
      await archiveCloudProject(user.uid, projectId, archived);
    },
    [user],
  );

  const renameProjectInCloud = useCallback(
    async (projectId: string, name: string) => {
      if (!user || !user.emailVerified) return;
      await renameCloudProject(user.uid, projectId, name);
    },
    [user],
  );

  const deleteProjectInCloud = useCallback(
    async (projectId: string) => {
      if (!user || !user.emailVerified) return;
      await deleteCloudProject(user.uid, projectId);
    },
    [user],
  );

  const saveContact = useCallback(
    async (contact: Partial<UserContact> & { name: string }) => {
      if (user && user.emailVerified) {
        await upsertCloudContact(user.uid, contact);
        return;
      }
      const now = new Date().toISOString();
      const id = contact.id || createId('cnt');
      const next: UserContact = {
        id,
        ownerUid: 'guest',
        name: contact.name.trim(),
        relationship: (contact.relationship || '').trim(),
        email: (contact.email || '').trim(),
        phone: (contact.phone || '').trim(),
        notes: (contact.notes || '').trim(),
        createdAt: contact.createdAt || now,
        updatedAt: now,
      };
      setGuestContacts((prev) => {
        const filtered = prev.filter((c) => c.id !== id);
        const list = [next, ...filtered];
        writeLocalJsonArray(GUEST_CONTACTS_KEY, list);
        return list;
      });
    },
    [user],
  );

  const removeContact = useCallback(
    async (contactId: string) => {
      if (user && user.emailVerified) {
        await deleteCloudContact(user.uid, contactId);
        return;
      }
      setGuestContacts((prev) => {
        const list = prev.filter((c) => c.id !== contactId);
        writeLocalJsonArray(GUEST_CONTACTS_KEY, list);
        return list;
      });
    },
    [user],
  );

  const saveLink = useCallback(
    async (link: Partial<UserSavedLink> & { title: string; url: string }) => {
      if (user && user.emailVerified) {
        await upsertCloudSavedLink(user.uid, link);
        return;
      }
      const now = new Date().toISOString();
      const id = link.id || createId('lnk');
      const next: UserSavedLink = {
        id,
        ownerUid: 'guest',
        title: link.title.trim(),
        url: link.url.trim(),
        platform: (link.platform || 'web').trim(),
        category: link.category || 'media',
        notes: (link.notes || '').trim(),
        createdAt: link.createdAt || now,
        updatedAt: now,
      };
      setGuestLinks((prev) => {
        const filtered = prev.filter((l) => l.id !== id);
        const list = [next, ...filtered];
        writeLocalJsonArray(GUEST_LINKS_KEY, list);
        return list;
      });
    },
    [user],
  );

  const removeLink = useCallback(
    async (linkId: string) => {
      if (user && user.emailVerified) {
        await deleteCloudSavedLink(user.uid, linkId);
        return;
      }
      setGuestLinks((prev) => {
        const list = prev.filter((l) => l.id !== linkId);
        writeLocalJsonArray(GUEST_LINKS_KEY, list);
        return list;
      });
    },
    [user],
  );

  const saveMediaRef = useCallback(
    async (media: Partial<UserMediaRef> & { title: string; url: string; kind: MediaRefKind }) => {
      if (!user || !user.emailVerified) return;
      await upsertCloudMediaRef(user.uid, media);
    },
    [user],
  );

  const removeMediaRef = useCallback(
    async (mediaId: string) => {
      if (!user || !user.emailVerified) return;
      await deleteCloudMediaRef(user.uid, mediaId);
    },
    [user],
  );

  const updateOwnerAppConfig = useCallback(
    async (patch: {
      announcementBanner: string;
      maintenanceNotice: string;
      maintenanceMode: boolean;
    }) => {
      if (!user || !isOwner) return;
      await saveOwnerAppConfig(user.uid, patch);
    },
    [user, isOwner],
  );

  const contacts = user ? cloudContacts : guestContacts;
  const savedLinks = user ? cloudLinks : guestLinks;

  const value = useMemo<FirebaseAuthContextValue>(
    () => ({
      user,
      authReady,
      isOwner,
      ownerEmail: OWNER_EMAIL,
      profile,
      cloudProjects,
      contacts,
      savedLinks,
      mediaRefs,
      appConfig,
      colorMode,
      effectiveDark,
      language,
      notificationsEnabled,
      authBusy,
      authError,
      clearAuthError: () => setAuthError(''),
      signInWithGoogle,
      signOutGoogle,
      setColorMode,
      setLanguage,
      setThemePreference,
      setNotificationsEnabled,
      saveProjectToCloud,
      archiveProjectInCloud,
      renameProjectInCloud,
      deleteProjectInCloud,
      saveContact,
      removeContact,
      saveLink,
      removeLink,
      saveMediaRef,
      removeMediaRef,
      updateOwnerAppConfig,
    }),
    [
      user,
      authReady,
      isOwner,
      profile,
      cloudProjects,
      contacts,
      savedLinks,
      mediaRefs,
      appConfig,
      colorMode,
      effectiveDark,
      language,
      notificationsEnabled,
      authBusy,
      authError,
      signInWithGoogle,
      signOutGoogle,
      setColorMode,
      setLanguage,
      setThemePreference,
      setNotificationsEnabled,
      saveProjectToCloud,
      archiveProjectInCloud,
      renameProjectInCloud,
      deleteProjectInCloud,
      saveContact,
      removeContact,
      saveLink,
      removeLink,
      saveMediaRef,
      removeMediaRef,
      updateOwnerAppConfig,
    ],
  );

  return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
};

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
