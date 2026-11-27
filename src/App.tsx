import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Gift, Lock, Megaphone, Music, Play, ShieldAlert, Sparkles } from 'lucide-react';
import type {
  CustomSectionItem,
  GiftStoreState,
  LocalGiftProject,
  MagicalEffectType,
  PhotoEntry,
  SectionId,
  SoundSettings,
  SurpriseResponseDTO,
  ThemeId,
  WorkspaceRouteId,
} from './types/gift';
import {
  LOCAL_AMBIENT_IDB_KEY,
  LOCAL_AMBIENT_MARKER,
  STORAGE_KEY,
  createDefaultGiftState,
  createId,
  isAcceptedAudioFile,
  isServerMediaPath,
  isStoreMeaningfullyEdited,
  removeById,
  upsertLetter,
  upsertNote,
  upsertPhoto,
  upsertTextEntry,
  upsertTrack,
  upsertVideo,
} from './utils/giftLogic';
import {
  getLocalAssetBlob,
  getLocalAudioBlob,
  LOCAL_BACKGROUND_IDB_KEY,
  LOCAL_BACKGROUND_MARKER,
  saveLocalAudioBlob,
} from './utils/mediaDb';
import {
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_CELEBRATION_EFFECTS,
  DEFAULT_CHAT_EXPERIENCE,
  DEFAULT_GIFT_3D_CONFIG,
} from './utils/backgroundPresets';
import {
  buildProjectDisplayName,
  listLocalProjects,
  migrateLegacyLocalDraftToProjectsDb,
  setActiveLocalProjectId,
  upsertLocalProject,
} from './utils/projectsDb';
import { mediaCoordinator } from './utils/mediaCoordinator';
import { soundSynth } from './utils/soundSynth';
import { type AppStatusResponse, fetchAppStatus } from './utils/accountApi';
import { useFirebaseAuth } from './contexts/FirebaseAuthContext';
import {
  type SurpriseSummaryDTO,
  fetchMySurpriseResponse,
  fetchMySurprises,
  fetchOwnedSurprise,
  fetchPublicSurprise,
  parseSurpriseRoute,
  unlockPublicSurprise,
} from './utils/surpriseApi';
import { LoadingScreen } from './components/LoadingScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Navbar } from './components/Navbar';
import { SidebarNav } from './components/SidebarNav';
import { HomeView } from './components/HomeView';
import { ProjectsWorkspaceView } from './components/ProjectsWorkspaceView';
import { SavedLinksContactsView } from './components/SavedLinksContactsView';
import { MediaLibraryView } from './components/MediaLibraryView';
import { VideoStudioView } from './components/VideoStudioView';
import { AudioStudioView } from './components/AudioStudioView';
import { SettingsView } from './components/SettingsView';
import { MagicalEffectsOverlay, type ActiveBurst } from './components/MagicalEffectsOverlay';
import { SoundSettingsPopover } from './components/SoundSettingsPopover';
import { ThemeSwitcherModal } from './components/ThemeSwitcherModal';
import { GiftCustomizationHub } from './components/GiftCustomizationHub';
import { ContentManagerModal, type ManagerTab } from './components/ContentManagerModal';
import { ShareSurpriseModal } from './components/ShareSurpriseModal';
import { SurpriseCompletedModal } from './components/SurpriseCompletedModal';
import { ResponseEditorModal } from './components/ResponseEditorModal';
import { ResponseInboxModal } from './components/ResponseInboxModal';
import { BackupModal } from './components/BackupModal';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { StepByStepSurpriseView } from './components/StepByStepSurpriseView';
import { CustomSectionRoomView } from './components/CustomSectionRoomView';
import { ProjectsDashboardModal } from './components/ProjectsDashboardModal';
import { ChatRoomView } from './components/ChatRoomView';
import { ChatSurpriseStudio } from './components/ChatSurpriseStudio';
import { CameraVideoStudioModal } from './components/CameraVideoStudioModal';
import { AndroidAppStudioModal } from './components/AndroidAppStudioModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { ClientAccountModal } from './components/ClientAccountModal';
import { OwnerAdminModal } from './components/OwnerAdminModal';
import { FullscreenGiftExperience } from './components/FullscreenGiftExperience';
import {
  PrivacyComplianceModal,
  PrivacyConsentBanner,
} from './components/PrivacyComplianceModal';
import { MojaDistributionView } from './components/MojaDistributionView';
import { MessagesAndPromptsView } from './components/sections/MessagesAndPromptsView';
import { VideoGalleryView } from './components/sections/VideoGalleryView';
import { MusicRoomView } from './components/sections/MusicRoomView';
import { GiftsView } from './components/sections/GiftsView';
import { SecretLettersView } from './components/sections/SecretLettersView';
import { PersonalNotesView } from './components/sections/PersonalNotesView';
import { FinalSurpriseView } from './components/sections/FinalSurpriseView';

type AppStage = 'loading' | 'welcome' | 'main';
type SharedLoadStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'locked-passcode'
  | 'locked-private'
  | 'not-found'
  | 'error';
type ViewExperienceMode = 'steps' | 'chapters';

export default function App() {
  const initialRouteRef = useRef(parseSurpriseRoute());
  const initialRoute = initialRouteRef.current;
  const isInitialSharedRoute = Boolean(initialRoute.surpriseId);

  const {
    user: firebaseUser,
    authReady,
    isOwner,
    cloudProjects,
    appConfig,
    saveProjectToCloud,
    setThemePreference,
  } = useFirebaseAuth();

  // Normal creator startup opens directly into a fresh blank workspace; shared links play splash/welcome
  const [stage, setStage] = useState<AppStage>(
    initialRoute.isAutostart || initialRoute.isInstallPage || !isInitialSharedRoute
      ? 'main'
      : 'loading',
  );
  const [isInstallPage, setIsInstallPage] = useState<boolean>(initialRoute.isInstallPage);
  const [activeWorkspaceRoute, setActiveWorkspaceRoute] = useState<WorkspaceRouteId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('moja_sidebar_collapsed_v1') === '1';
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [localProjectCounts, setLocalProjectCounts] = useState({
    all: 0,
    archived: 0,
    published: 0,
  });
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const [activeCustomSectionId, setActiveCustomSectionId] = useState<string | null>(null);
  const [isContentManagerOpen, setIsContentManagerOpen] = useState(false);
  const [contentManagerInitialTab, setContentManagerInitialTab] = useState<ManagerTab>('welcome');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSoundOpen, setIsSoundOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isCustomizationStudioOpen, setIsCustomizationStudioOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isProjectsDashboardOpen, setIsProjectsDashboardOpen] = useState(false);
  const [isChatStudioOpen, setIsChatStudioOpen] = useState(false);
  const [isCameraStudioOpen, setIsCameraStudioOpen] = useState(false);
  const [isAndroidStudioOpen, setIsAndroidStudioOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isFullscreenExperienceOpen, setIsFullscreenExperienceOpen] = useState(false);
  const [appStatus, setAppStatus] = useState<AppStatusResponse | null>(null);
  const [lockedSurpriseMeta, setLockedSurpriseMeta] = useState<{
    id: string;
    title?: string;
    recipientName?: string;
    creatorName?: string;
    passcodeHint?: string;
    error?: string;
  } | null>(null);
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [activeLocalProjectId, setActiveLocalProjectIdState] = useState<string>(() =>
    createId('proj'),
  );
  const savedProjectIdsRef = useRef<Set<string>>(new Set());
  const prevFirebaseUidRef = useRef<string | null | undefined>(undefined);
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    photos: PhotoEntry[];
    index: number;
  } | null>(null);
  const [editingPhotoTarget, setEditingPhotoTarget] = useState<{
    photo: PhotoEntry;
    sectionId?: string;
  } | null>(null);
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);

  // Platform & Isolation State
  const [activeSurpriseId, setActiveSurpriseId] = useState<string | null>(
    initialRoute.surpriseId,
  );
  const [activeSurpriseSlug, setActiveSurpriseSlug] = useState<string | null>(null);
  const [editTokenInMemory, setEditTokenInMemory] = useState<string | null>(
    initialRoute.editToken,
  );
  const [isRecipientMode, setIsRecipientMode] = useState<boolean>(
    isInitialSharedRoute && !initialRoute.editToken,
  );
  const [isPreviewingRecipient, setIsPreviewingRecipient] = useState(false);
  const [viewExperienceMode, setViewExperienceMode] = useState<ViewExperienceMode>(() =>
    isInitialSharedRoute && !initialRoute.editToken ? 'steps' : 'chapters',
  );
  const [sharedLoadStatus, setSharedLoadStatus] = useState<SharedLoadStatus>(
    isInitialSharedRoute ? 'loading' : 'idle',
  );

  // Two-Way Response & Creator Inbox State
  const [isCompletedModalOpen, setIsCompletedModalOpen] = useState(false);
  const [isResponseEditorOpen, setIsResponseEditorOpen] = useState(false);
  const [isResponseInboxOpen, setIsResponseInboxOpen] = useState(false);
  const [inboxInitialSurpriseId, setInboxInitialSurpriseId] = useState<string | null>(null);
  const [myResponse, setMyResponse] = useState<SurpriseResponseDTO | null>(null);
  const [responseEditTokenInMemory, setResponseEditTokenInMemory] = useState<string | null>(null);
  const [creatorSummaries, setCreatorSummaries] = useState<SurpriseSummaryDTO[]>([]);
  const [newResponseBanner, setNewResponseBanner] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const prevUnreadCountRef = useRef(0);
  const autoCompletedPromptedRef = useRef(false);
  const visitedSectionsRef = useRef<Set<string>>(new Set());

  // Always start normal creator launch in a fresh blank project; legacy drafts are migrated safely on mount
  const [store, setStore] = useState<GiftStoreState>(() => createDefaultGiftState());

  const isReadOnlyView = isRecipientMode || isPreviewingRecipient;
  const effectiveTheme = previewTheme ?? store.theme;
  const globalLightweightMode = Boolean(
    store.lightweightMode || store.effects?.lightweightMode || store.giftBox3D?.lightweightMode,
  );
  const handleToggleLightweightMode = useCallback((enabled: boolean) => {
    setStore((prev) => ({
      ...prev,
      lightweightMode: enabled,
      giftBox3D: {
        ...(prev.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG),
        lightweightMode: enabled,
      },
      effects: {
        ...(prev.effects ?? DEFAULT_CELEBRATION_EFFECTS),
        lightweightMode: enabled,
      },
    }));
  }, []);
  const totalUnreadResponses = creatorSummaries.reduce(
    (sum, s) => sum + (s.unreadResponseCount || 0),
    0,
  );

  const closeAllCreatorModals = useCallback(() => {
    setIsThemeOpen(false);
    setIsContentManagerOpen(false);
    setIsShareModalOpen(false);
    setIsBackupOpen(false);
    setIsSoundOpen(false);
    setIsResponseInboxOpen(false);
    setIsCustomizationStudioOpen(false);
    setIsProjectsDashboardOpen(false);
    setIsChatStudioOpen(false);
    setIsCameraStudioOpen(false);
    setIsAndroidStudioOpen(false);
    setIsAccountModalOpen(false);
    setIsAdminModalOpen(false);
    setIsPrivacyModalOpen(false);
  }, []);

  const openInstallPage = useCallback(() => {
    closeAllCreatorModals();
    setIsInstallPage(true);
    setStage('main');
    if (typeof window !== 'undefined' && !/^\/install\/?$/i.test(window.location.pathname)) {
      window.history.pushState({ mojaInstall: true }, '', '/install');
    }
  }, [closeAllCreatorModals]);

  const closeInstallPage = useCallback(() => {
    setIsInstallPage(false);
    if (typeof window !== 'undefined' && /^\/(install|download)\/?$/i.test(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const updatePhotoEverywhere = useCallback(
    (photoId: string, patch: Partial<PhotoEntry>) => {
      setStore((prev) => ({
        ...prev,
        photos: prev.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
        customSections: (prev.customSections ?? []).map((sec) => ({
          ...sec,
          items: sec.items.map((it) =>
            it.id === photoId && it.itemType === 'photo'
              ? {
                  ...it,
                  url: patch.imageUrl ?? it.url,
                  title: patch.caption ?? it.title,
                  originalImageUrl: patch.originalImageUrl ?? it.originalImageUrl,
                  editRecipe: patch.editRecipe ?? it.editRecipe,
                  viewerBackground: patch.viewerBackground ?? it.viewerBackground,
                }
              : it,
          ),
        })),
      }));
      setLightboxState((prev) =>
        prev
          ? {
              ...prev,
              photos: prev.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
            }
          : null,
      );
    },
    [],
  );

  const openThemeSettings = useCallback(() => {
    closeAllCreatorModals();
    setIsThemeOpen(true);
  }, [closeAllCreatorModals]);

  const openCustomizationStudio = useCallback(() => {
    closeAllCreatorModals();
    setIsCustomizationStudioOpen(true);
  }, [closeAllCreatorModals]);

  const openContentManagerTab = useCallback(
    (tab: ManagerTab = 'welcome') => {
      closeAllCreatorModals();
      setContentManagerInitialTab(tab);
      setIsContentManagerOpen(true);
    },
    [closeAllCreatorModals],
  );

  const openBackupCenter = useCallback(() => {
    closeAllCreatorModals();
    setIsBackupOpen(true);
  }, [closeAllCreatorModals]);

  const openProjectsDashboard = useCallback(() => {
    closeAllCreatorModals();
    setIsProjectsDashboardOpen(true);
  }, [closeAllCreatorModals]);

  const openChatStudio = useCallback(() => {
    closeAllCreatorModals();
    setIsChatStudioOpen(true);
  }, [closeAllCreatorModals]);

  const openCameraStudio = useCallback(() => {
    closeAllCreatorModals();
    setIsCameraStudioOpen(true);
  }, [closeAllCreatorModals]);

  const openAndroidStudio = useCallback(() => {
    closeAllCreatorModals();
    setIsAndroidStudioOpen(true);
  }, [closeAllCreatorModals]);

  const refreshCreatorSummaries = useCallback(async () => {
    const list = await fetchMySurprises();
    setCreatorSummaries(list);
    const nextUnread = list.reduce((sum, s) => sum + (s.unreadResponseCount || 0), 0);
    if (nextUnread > 0 && nextUnread > prevUnreadCountRef.current) {
      const latestItem = list.find((s) => s.unreadResponseCount > 0);
      const label = latestItem?.recipientName
        ? `Response received from ${latestItem.recipientName}!`
        : 'A new surprise response has arrived!';
      setNewResponseBanner(label);
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification('The Magical Gift', { body: label });
        } catch {
          // Ignore notification construction restriction
        }
      }
    }
    prevUnreadCountRef.current = nextUnread;
  }, []);

  useEffect(() => {
    if (!isInitialSharedRoute) {
      void migrateLegacyLocalDraftToProjectsDb();
    }
    void fetchAppStatus().then(setAppStatus);
  }, [isInitialSharedRoute]);

  useEffect(() => {
    if (isReadOnlyView) return;
    const scopeUid = firebaseUser?.uid || 'guest';
    void listLocalProjects(scopeUid).then((localList) => {
      const byId = new Map<string, LocalGiftProject>();
      for (const p of localList) byId.set(p.id, p);
      if (firebaseUser) {
        for (const cp of cloudProjects) byId.set(cp.id, cp);
      }
      const merged = Array.from(byId.values());
      setLocalProjectCounts({
        all: merged.filter((p) => !p.archived).length,
        archived: merged.filter((p) => Boolean(p.archived)).length,
        published: merged.filter(
          (p) => !p.archived && Boolean(p.shareUrl || p.slug || p.remoteId),
        ).length,
      });
    });
  }, [isReadOnlyView, firebaseUser, cloudProjects, activeWorkspaceRoute, store]);

  // Load remote surprise when arriving via /s/<id> or /?s=<id>&edit=<token>
  useEffect(() => {
    if (!initialRoute.surpriseId) return;
    let cancelled = false;

    const loadShared = async () => {
      setSharedLoadStatus('loading');
      if (initialRoute.editToken || !initialRoute.isPathShareRoute) {
        const owned = await fetchOwnedSurprise(
          initialRoute.surpriseId!,
          initialRoute.editToken,
        );
        if (cancelled) return;
        if (owned) {
          setStore(owned.surprise);
          setActiveSurpriseId(owned.id);
          setActiveSurpriseSlug(owned.slug ?? null);
          setIsRecipientMode(false);
          setViewExperienceMode('chapters');
          setSharedLoadStatus('ready');
          void refreshCreatorSummaries();
          return;
        }
      }

      const publicRes = await fetchPublicSurprise(initialRoute.surpriseId!);
      if (cancelled) return;
      if (publicRes.status === 'found') {
        setStore(publicRes.data.surprise);
        setActiveSurpriseId(publicRes.data.id);
        setActiveSurpriseSlug(publicRes.data.slug ?? null);
        setIsRecipientMode(true);
        setViewExperienceMode('steps');
        setSharedLoadStatus('ready');
        if (publicRes.data.surprise.cinematicSettings?.autoStartFullscreenOnOpen) {
          setIsFullscreenExperienceOpen(true);
        }
        const ownResp = await fetchMySurpriseResponse(publicRes.data.id, null);
        if (!cancelled && ownResp) {
          setMyResponse(ownResp);
        }
      } else if (publicRes.status === 'locked-passcode') {
        setLockedSurpriseMeta({
          id: initialRoute.surpriseId!,
          title: publicRes.title,
          recipientName: publicRes.recipientName,
          creatorName: publicRes.creatorName,
          passcodeHint: publicRes.passcodeHint,
        });
        setSharedLoadStatus('locked-passcode');
      } else if (publicRes.status === 'locked-private') {
        setLockedSurpriseMeta({
          id: initialRoute.surpriseId!,
          error: publicRes.error,
        });
        setSharedLoadStatus('locked-private');
      } else if (publicRes.status === 'not-found') {
        setSharedLoadStatus('not-found');
      } else {
        setSharedLoadStatus('error');
      }
    };

    void loadShared();
    return () => {
      cancelled = true;
    };
  }, [initialRoute, refreshCreatorSummaries]);

  // Prevent Splash screen from ever hanging after shared surprise resolves
  useEffect(() => {
    if (isInitialSharedRoute && stage === 'loading' && sharedLoadStatus === 'ready') {
      setStage(initialRouteRef.current.isAutostart ? 'main' : 'welcome');
    }
  }, [isInitialSharedRoute, stage, sharedLoadStatus]);

  // Creator summary & unread response notification polling (only when in creator mode)
  useEffect(() => {
    if (isReadOnlyView) return;
    void refreshCreatorSummaries();
    const timer = window.setInterval(() => {
      void refreshCreatorSummaries();
    }, 20000);
    const onFocus = () => {
      void refreshCreatorSummaries();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [isReadOnlyView, refreshCreatorSummaries]);

  // Sync active/preview theme attribute onto <html> and persist creator edits ONLY when meaningfully edited or already saved
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', effectiveTheme);
    }
    if (!isRecipientMode && !isPreviewingRecipient) {
      const isDirtyOrSaved =
        isStoreMeaningfullyEdited(store) ||
        savedProjectIdsRef.current.has(activeLocalProjectId) ||
        Boolean(activeSurpriseId);
      if (!isDirtyOrSaved) return;

      savedProjectIdsRef.current.add(activeLocalProjectId);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      } catch {
        // Ignore quota errors on large embedded data URLs gracefully
      }
      setActiveLocalProjectId(activeLocalProjectId);
      const scopeUid = firebaseUser?.uid || 'guest';
      const saveTimer = window.setTimeout(() => {
        void upsertLocalProject({
          id: activeLocalProjectId,
          ownerUid: scopeUid,
          name: buildProjectDisplayName(store),
          status: activeSurpriseId ? 'published' : 'draft',
          remoteId: activeSurpriseId ?? undefined,
          slug: activeSurpriseSlug ?? undefined,
          shareUrl:
            activeSurpriseSlug && typeof window !== 'undefined'
              ? `${window.location.origin}/g/${activeSurpriseSlug}`
              : activeSurpriseId && typeof window !== 'undefined'
                ? `${window.location.origin}/s/${activeSurpriseId}`
                : undefined,
          store,
        }).then((savedProj) => {
          if (firebaseUser && firebaseUser.emailVerified) {
            void saveProjectToCloud(savedProj).catch(() => undefined);
          }
        });
      }, 850);
      return () => window.clearTimeout(saveTimer);
    }
  }, [
    store,
    effectiveTheme,
    isRecipientMode,
    isPreviewingRecipient,
    activeLocalProjectId,
    activeSurpriseId,
    activeSurpriseSlug,
    firebaseUser,
    saveProjectToCloud,
  ]);

  // Hydrate any IndexedDB local audio used as background music (track or dedicated ambient_bg)
  const [ambientBlobUrl, setAmbientBlobUrl] = useState('');
  const [ambientBlobKey, setAmbientBlobKey] = useState('');
  const ambientBlobUrlRef = useRef('');
  ambientBlobUrlRef.current = ambientBlobUrl;

  const selectedBgTrack = useMemo(() => {
    if (!store.sound.backgroundTrackId) return undefined;
    return store.tracks.find(
      (t) => t.id === store.sound.backgroundTrackId && t.sourceType !== 'youtube',
    );
  }, [store.sound.backgroundTrackId, store.tracks]);

  useEffect(() => {
    let cancelled = false;
    const neededKey = selectedBgTrack
      ? selectedBgTrack.hasLocalBlob || selectedBgTrack.sourceType === 'local'
        ? selectedBgTrack.id
        : ''
      : store.sound.customAmbientUrl.trim() === LOCAL_AMBIENT_MARKER
        ? LOCAL_AMBIENT_IDB_KEY
        : '';

    const neededTag = selectedBgTrack ? `track:${selectedBgTrack.id}` : 'ambient_bg';

    if (!neededKey) {
      if (ambientBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(ambientBlobUrlRef.current);
      }
      setAmbientBlobUrl('');
      setAmbientBlobKey('');
      return;
    }

    const hydrate = async () => {
      const blob = await getLocalAudioBlob(neededKey);
      if (cancelled) return;
      if (blob) {
        if (ambientBlobUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(ambientBlobUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        setAmbientBlobUrl(nextUrl);
        setAmbientBlobKey(neededTag);
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [selectedBgTrack, store.sound.customAmbientUrl]);

  useEffect(() => {
    return () => {
      if (ambientBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(ambientBlobUrlRef.current);
      }
    };
  }, []);

  // Hydrate custom background image/video stored locally in IndexedDB
  const [bgBlobUrl, setBgBlobUrl] = useState('');
  const bgBlobUrlRef = useRef('');
  bgBlobUrlRef.current = bgBlobUrl;

  const bgConfig = store.background ?? DEFAULT_BACKGROUND_CONFIG;
  const needsLocalBgBlob =
    (bgConfig.mode === 'image' || bgConfig.mode === 'video') &&
    (bgConfig.mediaUrl === LOCAL_BACKGROUND_MARKER || Boolean(bgConfig.hasLocalBlob));

  useEffect(() => {
    let cancelled = false;
    if (!needsLocalBgBlob) {
      if (bgBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(bgBlobUrlRef.current);
      }
      setBgBlobUrl('');
      return;
    }

    const hydrateBg = async () => {
      const blob = await getLocalAssetBlob(LOCAL_BACKGROUND_IDB_KEY);
      if (cancelled) return;
      if (blob) {
        if (bgBlobUrlRef.current.startsWith('blob:')) {
          URL.revokeObjectURL(bgBlobUrlRef.current);
        }
        setBgBlobUrl(URL.createObjectURL(blob));
      }
    };

    void hydrateBg();
    return () => {
      cancelled = true;
    };
  }, [needsLocalBgBlob]);

  useEffect(() => {
    return () => {
      if (bgBlobUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(bgBlobUrlRef.current);
      }
    };
  }, []);

  const resolvedBgMediaUrl = useMemo(() => {
    if (bgConfig.mode !== 'image' && bgConfig.mode !== 'video') return '';
    if (bgConfig.serverUrl && isServerMediaPath(bgConfig.serverUrl)) {
      return bgConfig.serverUrl;
    }
    if (needsLocalBgBlob) {
      return bgBlobUrl;
    }
    return bgConfig.mediaUrl || '';
  }, [bgConfig, bgBlobUrl, needsLocalBgBlob]);

  const resolvedAmbientAudioSrc = useMemo(() => {
    if (selectedBgTrack) {
      if (ambientBlobKey === `track:${selectedBgTrack.id}` && ambientBlobUrl) {
        return ambientBlobUrl;
      }
      if (selectedBgTrack.serverUrl && isServerMediaPath(selectedBgTrack.serverUrl)) {
        return selectedBgTrack.serverUrl;
      }
      if (
        !selectedBgTrack.hasLocalBlob &&
        selectedBgTrack.audioUrl &&
        !selectedBgTrack.audioUrl.startsWith('blob:')
      ) {
        return selectedBgTrack.audioUrl;
      }
      return '';
    }
    const rawUrl = store.sound.customAmbientUrl.trim();
    if (!rawUrl) return '';
    if (rawUrl === LOCAL_AMBIENT_MARKER) {
      return ambientBlobKey === 'ambient_bg' ? ambientBlobUrl : '';
    }
    return rawUrl;
  }, [selectedBgTrack, store.sound.customAmbientUrl, ambientBlobUrl, ambientBlobKey]);

  // Background Ambient Audio / Music-Box Synth controller
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);
  const soundRef = useRef(store.sound);
  soundRef.current = store.sound;

  useEffect(() => {
    const audioEl = ambientAudioRef.current;
    const { backgroundPlaying, volume, muted } = store.sound;

    if (!backgroundPlaying) {
      soundSynth.stopAmbientMusicBox();
      if (audioEl) {
        audioEl.pause();
      }
      return;
    }

    mediaCoordinator.notifyPlay('background-ambient', { keepSfx: true });

    if (resolvedAmbientAudioSrc) {
      soundSynth.stopAmbientMusicBox();
      if (audioEl) {
        audioEl.volume = muted ? 0 : volume;
        audioEl.muted = muted;
        void audioEl.play().catch((err: unknown) => {
          const errName = err instanceof DOMException ? err.name : '';
          if (errName === 'NotAllowedError') {
            setAutoplayBlocked(true);
            setStore((prev) => ({
              ...prev,
              sound: { ...prev.sound, backgroundPlaying: false },
            }));
          } else {
            soundSynth.startAmbientMusicBox(
              () => soundRef.current.volume,
              () => soundRef.current.muted,
            );
          }
        });
      }
    } else {
      if (audioEl) audioEl.pause();
      soundSynth.startAmbientMusicBox(
        () => soundRef.current.volume,
        () => soundRef.current.muted,
      );
    }

    return () => {
      soundSynth.stopAmbientMusicBox();
    };
  }, [
    store.sound.backgroundPlaying,
    resolvedAmbientAudioSrc,
    store.sound.volume,
    store.sound.muted,
  ]);

  // Register background ambient audio with global mediaCoordinator & pause all playing media when backgrounded
  useEffect(() => {
    const unregisterAmbient = mediaCoordinator.registerSource('background-ambient', () => {
      soundSynth.stopAmbientMusicBox();
      if (ambientAudioRef.current) {
        ambientAudioRef.current.pause();
      }
      setStore((prev) =>
        prev.sound.backgroundPlaying
          ? { ...prev, sound: { ...prev.sound, backgroundPlaying: false } }
          : prev,
      );
    });

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        mediaCoordinator.pauseAll();
        soundSynth.stopAmbientMusicBox();
        if (ambientAudioRef.current) {
          ambientAudioRef.current.pause();
        }
        setStore((prev) =>
          prev.sound.backgroundPlaying
            ? { ...prev, sound: { ...prev.sound, backgroundPlaying: false } }
            : prev,
        );
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      unregisterAmbient();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Synchronous gesture-safe background music starter (for desktop & mobile Safari/Chrome)
  const startBackgroundMusicGesture = useCallback(
    (forceEvenIfSettingOff = false) => {
      const s = soundRef.current;
      if (!forceEvenIfSettingOff && !s.autoPlayEnabled) {
        return;
      }

      mediaCoordinator.notifyPlay('background-ambient', { keepSfx: true });
      setAutoplayBlocked(false);
      setStore((prev) => ({
        ...prev,
        sound: { ...prev.sound, backgroundPlaying: true },
      }));

      if (resolvedAmbientAudioSrc && ambientAudioRef.current) {
        const el = ambientAudioRef.current;
        el.volume = s.muted ? 0 : s.volume;
        el.muted = s.muted;
        void el.play().catch((err: unknown) => {
          const errName = err instanceof DOMException ? err.name : '';
          if (errName === 'NotAllowedError') {
            setAutoplayBlocked(true);
            setStore((prev) => ({
              ...prev,
              sound: { ...prev.sound, backgroundPlaying: false },
            }));
          }
        });
      } else {
        soundSynth.startAmbientMusicBox(
          () => soundRef.current.volume,
          () => soundRef.current.muted,
        );
      }
    },
    [resolvedAmbientAudioSrc],
  );

  const stopBackgroundMusicCleanly = useCallback(() => {
    setAutoplayBlocked(false);
    soundSynth.stopAmbientMusicBox();
    if (ambientAudioRef.current) {
      ambientAudioRef.current.pause();
    }
    setStore((prev) =>
      prev.sound.backgroundPlaying
        ? { ...prev, sound: { ...prev.sound, backgroundPlaying: false } }
        : prev,
    );
  }, []);

  const handleUploadAmbientFile = useCallback(async (file: File) => {
    if (!isAcceptedAudioFile(file)) {
      throw new Error('Please choose a valid audio file (MP3, WAV, OGG, M4A, AAC).');
    }
    const saved = await saveLocalAudioBlob(LOCAL_AMBIENT_IDB_KEY, file);
    if (!saved) {
      throw new Error('Could not store this audio file in browser storage.');
    }
    if (ambientBlobUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(ambientBlobUrlRef.current);
    }
    const objUrl = URL.createObjectURL(file);
    setAmbientBlobUrl(objUrl);
    setAmbientBlobKey('ambient_bg');
    setStore((prev) => ({
      ...prev,
      sound: {
        ...prev.sound,
        autoPlayEnabled: true,
        customAmbientUrl: LOCAL_AMBIENT_MARKER,
        backgroundTrackId: '',
        backgroundTrackTitle: file.name.replace(/\.[^/.]+$/, ''),
      },
    }));
  }, []);

  const triggerEffect = useCallback(
    (type: MagicalEffectType, originX = 50, originY = 45) => {
      const id = createId('fx');
      setBursts((prev) => [...prev.slice(-5), { id, type, originX, originY }]);
      if (soundRef.current.chimesEnabled && !soundRef.current.muted) {
        soundSynth.playChime(soundRef.current.volume, soundRef.current.muted);
      }
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 3400);
    },
    [],
  );

  const playGiftRevealSound = useCallback(() => {
    if (soundRef.current.chimesEnabled && !soundRef.current.muted) {
      soundSynth.playGiftReveal(soundRef.current.volume, soundRef.current.muted);
    }
  }, []);

  const handleUpdateSound = (patch: Partial<SoundSettings>) => {
    setAutoplayBlocked(false);
    setStore((prev) => ({
      ...prev,
      sound: { ...prev.sound, ...patch },
    }));
  };

  const pauseAmbientOnMediaStart = useCallback(() => {
    soundSynth.stopAmbientMusicBox();
    if (ambientAudioRef.current) {
      ambientAudioRef.current.pause();
    }
    setStore((prev) =>
      prev.sound.backgroundPlaying
        ? { ...prev, sound: { ...prev.sound, backgroundPlaying: false } }
        : prev,
    );
  }, []);

  const triggerCompletionCelebration = useCallback(() => {
    setIsCompletedModalOpen(true);
    triggerEffect('fireworks', 35, 35);
    triggerEffect('hearts', 65, 45);
  }, [triggerEffect]);

  const checkAutoCompletionPrompt = useCallback(
    (visitedKey: string) => {
      if (!isReadOnlyView || autoCompletedPromptedRef.current) return;
      visitedSectionsRef.current.add(visitedKey);

      const nonFinaleKeys: string[] = [];
      for (const sec of store.customSections ?? []) {
        if (sec.enabled !== false && (sec.items.length > 0 || sec.description.trim())) {
          nonFinaleKeys.push(`custom:${sec.id}`);
        }
      }
      if (store.messages.length > 0 || store.photos.length > 0) nonFinaleKeys.push('messages');
      if (store.funnyQuestions.length > 0) nonFinaleKeys.push('funny-corner');
      if (store.jokes.length > 0) nonFinaleKeys.push('jokes');
      if (store.videos.length > 0) nonFinaleKeys.push('video-gallery');
      if (store.tracks.length > 0) nonFinaleKeys.push('music-room');
      if (store.gifts.some((g) => g.message.trim())) nonFinaleKeys.push('gifts');
      if (store.secretLetters.length > 0) nonFinaleKeys.push('secret-letters');
      if (store.personalNotes.length > 0) nonFinaleKeys.push('personal-notes');
      if (store.chatExperience?.enabled && (store.chatExperience.messages?.length ?? 0) > 0) {
        nonFinaleKeys.push('chat');
      }

      if (
        visitedKey !== 'final-surprise' &&
        !store.finalSurprise.message.trim() &&
        nonFinaleKeys.length > 0 &&
        nonFinaleKeys.every((k) => visitedSectionsRef.current.has(k))
      ) {
        autoCompletedPromptedRef.current = true;
        window.setTimeout(() => {
          triggerCompletionCelebration();
        }, 1400);
      }
    },
    [isReadOnlyView, store, triggerCompletionCelebration],
  );

  const handleOpenSection = (
    section: SectionId,
    effect: MagicalEffectType = 'sparkles',
    e?: React.MouseEvent,
  ) => {
    setActiveWorkspaceRoute('home');
    setActiveCustomSectionId(null);
    setActiveSection(section);
    if (section !== 'home') {
      if (e) {
        const rect = e.currentTarget.getBoundingClientRect();
        triggerEffect(
          effect,
          ((rect.left + rect.width / 2) / window.innerWidth) * 100,
          ((rect.top + rect.height / 2) / window.innerHeight) * 100,
        );
      } else {
        triggerEffect(effect, 50, 35);
      }
      checkAutoCompletionPrompt(section);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCustomSection = (customSectionId: string, e?: React.MouseEvent) => {
    setActiveWorkspaceRoute('home');
    setActiveSection('home');
    setActiveCustomSectionId(customSectionId);
    if (e) {
      const rect = e.currentTarget.getBoundingClientRect();
      triggerEffect(
        'sparkles',
        ((rect.left + rect.width / 2) / window.innerWidth) * 100,
        ((rect.top + rect.height / 2) / window.innerHeight) * 100,
      );
    } else {
      triggerEffect('sparkles', 50, 35);
    }
    checkAutoCompletionPrompt(`custom:${customSectionId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchToOwnCreatorWorkspace = () => {
    stopBackgroundMusicCleanly();
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
    setActiveSurpriseId(null);
    setActiveSurpriseSlug(null);
    setActiveCustomSectionId(null);
    setEditTokenInMemory(null);
    setIsRecipientMode(false);
    setIsPreviewingRecipient(false);
    setViewExperienceMode('chapters');
    setMyResponse(null);
    setResponseEditTokenInMemory(null);
    setSharedLoadStatus('idle');
    setStore(createDefaultGiftState());
    setActiveWorkspaceRoute('home');
    setActiveSection('home');
    setStage('main');
  };

  const handleStartNewBlankSurprise = useCallback(() => {
    stopBackgroundMusicCleanly();
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
    const fresh = createDefaultGiftState();
    const newProjId = createId('proj');
    setActiveLocalProjectId(newProjId);
    setActiveLocalProjectIdState(newProjId);
    setActiveSurpriseId(null);
    setActiveSurpriseSlug(null);
    setActiveCustomSectionId(null);
    setEditTokenInMemory(null);
    setIsRecipientMode(false);
    setIsPreviewingRecipient(false);
    setViewExperienceMode('chapters');
    setMyResponse(null);
    setResponseEditTokenInMemory(null);
    setSharedLoadStatus('idle');
    setStore(fresh);
    setActiveWorkspaceRoute('home');
    setActiveSection('home');
    setStage('main');
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, [stopBackgroundMusicCleanly]);

  // Strict UID isolation: reset active workspace whenever Firebase user signs out or switches accounts
  useEffect(() => {
    if (!authReady) return;
    const currentUid = firebaseUser?.uid ?? null;
    if (prevFirebaseUidRef.current === undefined) {
      prevFirebaseUidRef.current = currentUid;
      return;
    }
    if (prevFirebaseUidRef.current !== currentUid) {
      prevFirebaseUidRef.current = currentUid;
      if (!isReadOnlyView) {
        handleStartNewBlankSurprise();
      }
    }
  }, [authReady, firebaseUser?.uid, isReadOnlyView, handleStartNewBlankSurprise]);

  const handleSelectWorkspaceRoute = useCallback(
    (route: WorkspaceRouteId) => {
      if (route === 'new-project') {
        handleStartNewBlankSurprise();
        return;
      }
      setIsInstallPage(false);
      setActiveCustomSectionId(null);
      setActiveSection('home');
      setActiveWorkspaceRoute(route);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleStartNewBlankSurprise],
  );

  const handleCloseStepByStepSurprise = useCallback(() => {
    stopBackgroundMusicCleanly();
    setIsPreviewingRecipient(false);
    setViewExperienceMode('chapters');
    setActiveCustomSectionId(null);
    setActiveWorkspaceRoute('home');
    setActiveSection('home');
  }, [stopBackgroundMusicCleanly]);

  // Android Hardware Back Button + Browser Back Navigation (popstate) across layered screens/modals
  const hasNavigableLayer = Boolean(
    isFullscreenExperienceOpen ||
      editingPhotoTarget ||
      lightboxState ||
      isAccountModalOpen ||
      isAdminModalOpen ||
      isPrivacyModalOpen ||
      isResponseEditorOpen ||
      isCompletedModalOpen ||
      isSoundOpen ||
      isThemeOpen ||
      isCameraStudioOpen ||
      isChatStudioOpen ||
      isCustomizationStudioOpen ||
      isContentManagerOpen ||
      isShareModalOpen ||
      isBackupOpen ||
      isProjectsDashboardOpen ||
      isResponseInboxOpen ||
      isAndroidStudioOpen ||
      isInstallPage ||
      mobileSidebarOpen ||
      activeCustomSectionId ||
      activeWorkspaceRoute !== 'home' ||
      activeSection !== 'home' ||
      (stage === 'main' && viewExperienceMode === 'steps'),
  );

  const closeTopmostNavigationLayer = useCallback((): boolean => {
    if (isFullscreenExperienceOpen) {
      setIsFullscreenExperienceOpen(false);
      return true;
    }
    if (editingPhotoTarget) {
      setEditingPhotoTarget(null);
      return true;
    }
    if (lightboxState) {
      setLightboxState(null);
      return true;
    }
    if (isAccountModalOpen) {
      setIsAccountModalOpen(false);
      return true;
    }
    if (isAdminModalOpen) {
      setIsAdminModalOpen(false);
      return true;
    }
    if (isPrivacyModalOpen) {
      setIsPrivacyModalOpen(false);
      return true;
    }
    if (isResponseEditorOpen) {
      setIsResponseEditorOpen(false);
      return true;
    }
    if (isCompletedModalOpen) {
      setIsCompletedModalOpen(false);
      return true;
    }
    if (isSoundOpen) {
      setIsSoundOpen(false);
      return true;
    }
    if (isThemeOpen) {
      setPreviewTheme(null);
      setIsThemeOpen(false);
      return true;
    }
    if (isCameraStudioOpen) {
      setIsCameraStudioOpen(false);
      return true;
    }
    if (isChatStudioOpen) {
      setIsChatStudioOpen(false);
      return true;
    }
    if (isCustomizationStudioOpen) {
      setIsCustomizationStudioOpen(false);
      return true;
    }
    if (isContentManagerOpen) {
      setIsContentManagerOpen(false);
      return true;
    }
    if (isShareModalOpen) {
      setIsShareModalOpen(false);
      return true;
    }
    if (isBackupOpen) {
      setIsBackupOpen(false);
      return true;
    }
    if (isProjectsDashboardOpen) {
      setIsProjectsDashboardOpen(false);
      return true;
    }
    if (isResponseInboxOpen) {
      setIsResponseInboxOpen(false);
      return true;
    }
    if (isAndroidStudioOpen) {
      setIsAndroidStudioOpen(false);
      return true;
    }
    if (mobileSidebarOpen) {
      setMobileSidebarOpen(false);
      return true;
    }
    if (isInstallPage) {
      closeInstallPage();
      return true;
    }
    if (activeCustomSectionId) {
      setActiveCustomSectionId(null);
      return true;
    }
    if (activeWorkspaceRoute !== 'home') {
      setActiveWorkspaceRoute('home');
      return true;
    }
    if (activeSection !== 'home') {
      setActiveSection('home');
      return true;
    }
    if (stage === 'main' && viewExperienceMode === 'steps') {
      handleCloseStepByStepSurprise();
      return true;
    }
    return false;
  }, [
    isFullscreenExperienceOpen,
    editingPhotoTarget,
    lightboxState,
    isAccountModalOpen,
    isAdminModalOpen,
    isPrivacyModalOpen,
    isResponseEditorOpen,
    isCompletedModalOpen,
    isSoundOpen,
    isThemeOpen,
    isCameraStudioOpen,
    isChatStudioOpen,
    isCustomizationStudioOpen,
    isContentManagerOpen,
    isShareModalOpen,
    isBackupOpen,
    isProjectsDashboardOpen,
    isResponseInboxOpen,
    isAndroidStudioOpen,
    mobileSidebarOpen,
    isInstallPage,
    closeInstallPage,
    activeCustomSectionId,
    activeWorkspaceRoute,
    activeSection,
    stage,
    viewExperienceMode,
    handleCloseStepByStepSurprise,
  ]);

  const backLayerFnRef = useRef(closeTopmostNavigationLayer);
  backLayerFnRef.current = closeTopmostNavigationLayer;
  const pushedLayerRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasNavigableLayer && !pushedLayerRef.current) {
      try {
        window.history.pushState({ mojaNavLayer: true }, '');
        pushedLayerRef.current = true;
      } catch {
        // Ignore history pushState restrictions
      }
    } else if (!hasNavigableLayer) {
      pushedLayerRef.current = false;
    }
  }, [hasNavigableLayer]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      pushedLayerRef.current = false;
      const handled = backLayerFnRef.current();
      if (handled) {
        // Re-arm a history entry if more layers remain open so Back doesn't exit the site
        window.setTimeout(() => {
          // Next render effect handles re-pushing if hasNavigableLayer is still true
        }, 0);
      }
    };

    const handleHardwareBack = (ev: Event) => {
      if (backLayerFnRef.current()) {
        ev.preventDefault();
      }
    };

    window.addEventListener('popstate', handlePopState);
    document.addEventListener('backbutton', handleHardwareBack);

    const capApp = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (
                event: string,
                cb: () => void,
              ) => Promise<{ remove: () => void }> | { remove: () => void };
            };
          };
        };
      }
    ).Capacitor?.Plugins?.App;

    let capRemove: (() => void) | null = null;
    if (capApp?.addListener) {
      const maybeSub = capApp.addListener('backButton', () => {
        backLayerFnRef.current();
      });
      if (maybeSub && typeof (maybeSub as Promise<{ remove: () => void }>).then === 'function') {
        void (maybeSub as Promise<{ remove: () => void }>).then((sub) => {
          capRemove = () => sub.remove();
        });
      } else if (maybeSub && 'remove' in maybeSub) {
        capRemove = () => (maybeSub as { remove: () => void }).remove();
      }
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('backbutton', handleHardwareBack);
      capRemove?.();
    };
  }, []);

  const navEffectMap: Record<SectionId, MagicalEffectType> = {
    home: 'light',
    messages: 'hearts',
    'funny-corner': 'balloons',
    jokes: 'sparkles',
    'video-gallery': 'stars',
    'music-room': 'light',
    gifts: 'balloons',
    'secret-letters': 'petals',
    'personal-notes': 'stars',
    chat: 'hearts',
    'final-surprise': 'fireworks',
  };

  const editTokensById = useMemo(() => {
    const map: Record<string, string> = {};
    if (activeSurpriseId && editTokenInMemory) {
      map[activeSurpriseId] = editTokenInMemory;
    }
    return map;
  }, [activeSurpriseId, editTokenInMemory]);

  // Dedicated Passcode Lock / Private Gate / Not-Found screen for protected share links
  if (sharedLoadStatus === 'locked-passcode' && lockedSurpriseMeta) {
    return (
      <div
        data-theme={effectiveTheme}
        className="luxury-damask-bg flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center text-[var(--t-text)]"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!unlockPasscode.trim() || unlockBusy) return;
            setUnlockBusy(true);
            setUnlockError('');
            try {
              const unlocked = await unlockPublicSurprise(
                lockedSurpriseMeta.id,
                unlockPasscode.trim(),
              );
              setStore(unlocked.surprise);
              setActiveSurpriseId(unlocked.id);
              setActiveSurpriseSlug(unlocked.slug ?? null);
              setIsRecipientMode(true);
              setViewExperienceMode('steps');
              setSharedLoadStatus('ready');
              setLockedSurpriseMeta(null);
              setStage('welcome');
              if (unlocked.surprise.cinematicSettings?.autoStartFullscreenOnOpen) {
                setIsFullscreenExperienceOpen(true);
              }
              const ownResp = await fetchMySurpriseResponse(unlocked.id, null);
              if (ownResp) setMyResponse(ownResp);
            } catch (err) {
              setUnlockError(err instanceof Error ? err.message : 'Incorrect passcode.');
            } finally {
              setUnlockBusy(false);
            }
          }}
          className="vellum-card w-full max-w-md rounded-3xl p-8 space-y-4"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[var(--t-surface)] text-[var(--t-accent)]">
            <Lock className="h-6 w-6 text-[var(--t-gold)]" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--t-secondary)]">
              Passcode Protected Surprise
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)]">
              {lockedSurpriseMeta.title || 'Unlock Your Magical Gift'}
            </h1>
            {(lockedSurpriseMeta.recipientName || lockedSurpriseMeta.creatorName) && (
              <p className="mt-1 text-xs text-[var(--t-text-muted)]">
                {lockedSurpriseMeta.recipientName ? `For ${lockedSurpriseMeta.recipientName}` : ''}
                {lockedSurpriseMeta.recipientName && lockedSurpriseMeta.creatorName ? ' · ' : ''}
                {lockedSurpriseMeta.creatorName ? `From ${lockedSurpriseMeta.creatorName}` : ''}
              </p>
            )}
          </div>
          {lockedSurpriseMeta.passcodeHint && (
            <p className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] px-3.5 py-2 text-xs text-[var(--t-accent)]">
              Hint: {lockedSurpriseMeta.passcodeHint}
            </p>
          )}
          <input
            type="password"
            required
            autoFocus
            value={unlockPasscode}
            onChange={(e) => setUnlockPasscode(e.target.value)}
            placeholder="Enter gift passcode"
            aria-label="Enter gift passcode"
            className="w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-center text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
          />
          {unlockError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {unlockError}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={unlockBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-6 py-3 text-xs font-semibold tracking-wide text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>{unlockBusy ? 'Unlocking...' : 'Unlock Surprise'}</span>
            </button>
            <button
              type="button"
              onClick={handleSwitchToOwnCreatorWorkspace}
              className="text-xs font-medium text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
            >
              Or create your own Moja gift
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (
    sharedLoadStatus === 'locked-private' ||
    sharedLoadStatus === 'not-found' ||
    sharedLoadStatus === 'error'
  ) {
    return (
      <div
        data-theme={effectiveTheme}
        className="luxury-damask-bg flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center text-[var(--t-text)]"
      >
        <div className="vellum-card max-w-md rounded-3xl p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[var(--t-surface)] text-[var(--t-accent)]">
            {sharedLoadStatus === 'locked-private' ? (
              <Lock className="h-6 w-6 text-[var(--t-secondary)]" />
            ) : (
              <Gift className="h-6 w-6 text-[var(--t-secondary)]" />
            )}
          </div>
          <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)]">
            {sharedLoadStatus === 'locked-private'
              ? 'Private Surprise Draft'
              : sharedLoadStatus === 'not-found'
                ? 'Surprise Not Found'
                : 'Unable to Load Surprise'}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--t-text-muted)]">
            {sharedLoadStatus === 'locked-private'
              ? lockedSurpriseMeta?.error ||
                'This surprise is set to Private by its creator. Ask the sender to switch privacy to Anyone With Link or Passcode Lock.'
              : sharedLoadStatus === 'not-found'
                ? 'This surprise link may have been removed or the address is incomplete.'
                : 'We could not connect right now. Please try refreshing the page.'}
          </p>
          <button
            type="button"
            onClick={handleSwitchToOwnCreatorWorkspace}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--t-accent)] px-6 py-3 text-xs font-semibold tracking-wide text-[var(--t-accent-contrast)] shadow-sm hover:opacity-90"
          >
            <Sparkles className="h-4 w-4" />
            <span>Create Your Own Surprise</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme={effectiveTheme}
      className="luxury-damask-bg relative min-h-screen text-[var(--t-text)] transition-colors duration-300"
    >
      {/* Persistent Global Custom Background Layer */}
      {bgConfig.mode !== 'theme' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          {(bgConfig.mode === 'color' || bgConfig.mode === 'gallery') && (
            <div
              className="h-full w-full transition-all duration-500"
              style={{
                background:
                  bgConfig.mode === 'gallery'
                    ? bgConfig.gradient || bgConfig.color || 'var(--t-bg)'
                    : bgConfig.color || 'var(--t-bg)',
                opacity: (bgConfig.opacity ?? 85) / 100,
                filter: `brightness(${bgConfig.brightness ?? 100}%) blur(${bgConfig.blur ?? 0}px)`,
              }}
            />
          )}
          {bgConfig.mode === 'image' && resolvedBgMediaUrl && (
            <img
              src={resolvedBgMediaUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-all duration-500"
              style={{
                objectPosition: bgConfig.position ?? 'center',
                opacity: (bgConfig.opacity ?? 85) / 100,
                filter: `brightness(${bgConfig.brightness ?? 100}%) blur(${bgConfig.blur ?? 0}px)`,
              }}
            />
          )}
          {bgConfig.mode === 'video' && resolvedBgMediaUrl && (
            <video
              src={resolvedBgMediaUrl}
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full object-cover transition-all duration-500"
              style={{
                objectPosition: bgConfig.position ?? 'center',
                opacity: (bgConfig.opacity ?? 85) / 100,
                filter: `brightness(${bgConfig.brightness ?? 100}%) blur(${bgConfig.blur ?? 0}px)`,
              }}
            />
          )}
        </div>
      )}

      {/* Persistent Background Audio Element */}
      <audio
        ref={ambientAudioRef}
        src={resolvedAmbientAudioSrc || undefined}
        loop
        preload="auto"
      />

      {/* Magical Effects Overlay */}
      <MagicalEffectsOverlay
        bursts={bursts}
        effectsConfig={store.effects ?? DEFAULT_CELEBRATION_EFFECTS}
        lightweightMode={globalLightweightMode}
      />

      <AnimatePresence mode="wait">
        {stage === 'loading' && (
          <LoadingScreen
            key="loading"
            fastSkip={isInitialSharedRoute && sharedLoadStatus === 'ready'}
            onComplete={() => {
              if (sharedLoadStatus !== 'loading') {
                setStage('welcome');
              }
            }}
          />
        )}

        {stage === 'welcome' && (
          <WelcomeScreen
            key="welcome"
            theme={effectiveTheme}
            welcome={store.welcome}
            giftBox3D={store.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG}
            sfxVolume={store.sound.sfxVolume ?? 0.75}
            sfxMuted={store.sound.muted}
            onUpdateWelcome={(next) => setStore((prev) => ({ ...prev, welcome: next }))}
            onEnterMain={() => {
              setStage('main');
              setActiveCustomSectionId(null);
              setActiveSection('home');
              if (isReadOnlyView) {
                setViewExperienceMode('steps');
              }
            }}
            onOpenThemeSwitcher={openThemeSettings}
            onOpenCustomizationStudio={openCustomizationStudio}
            onOpenFullscreenCinema={() => {
              startBackgroundMusicGesture(false);
              setIsFullscreenExperienceOpen(true);
            }}
            hasCinematicScene={Boolean(
              (store.cinematicTimeline?.length ?? 0) > 0 ||
                (store.giftBox3D?.sceneObjects?.length ?? 0) > 0 ||
                store.cinematicSettings?.autoStartFullscreenOnOpen,
            )}
            fogEnabled={Boolean(store.cinematicSettings?.fogEnabled)}
            fogIntensity={store.cinematicSettings?.fogIntensity ?? 0.45}
            onOpenBackup={openBackupCenter}
            onOpenSurpriseStart={() => startBackgroundMusicGesture(false)}
            triggerEffect={triggerEffect}
            onGiftRevealSound={playGiftRevealSound}
            readOnly={isReadOnlyView}
            lightweightMode={globalLightweightMode}
          />
        )}

        {stage === 'main' && viewExperienceMode === 'steps' && (
          <StepByStepSurpriseView
            key="step-by-step"
            store={store}
            onClose={handleCloseStepByStepSurprise}
            onReplay={() => {
              startBackgroundMusicGesture(false);
            }}
            onOpenBackup={openBackupCenter}
            onOpenResponseModal={() => {
              if (myResponse) {
                setIsResponseEditorOpen(true);
              } else {
                setIsCompletedModalOpen(true);
              }
            }}
            onOpenLightbox={(photos, index) => setLightboxState({ photos, index })}
            triggerEffect={triggerEffect}
            onGiftRevealSound={playGiftRevealSound}
            sound={store.sound}
            onUpdateSound={handleUpdateSound}
            autoplayBlocked={autoplayBlocked}
            onManualPlayMusic={() => startBackgroundMusicGesture(true)}
            onMediaPlaybackStart={pauseAmbientOnMediaStart}
            hasSentResponse={Boolean(myResponse)}
            readOnly={isReadOnlyView}
            lightweightMode={globalLightweightMode}
          />
        )}

        {stage === 'main' && viewExperienceMode === 'chapters' && (
          <div key="main" className="relative z-10 flex min-h-screen">
            {!isReadOnlyView && !isInstallPage && (
              <SidebarNav
                activeRoute={activeWorkspaceRoute}
                onSelectRoute={handleSelectWorkspaceRoute}
                onNewProject={handleStartNewBlankSurprise}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => {
                  setSidebarCollapsed((prev) => {
                    const next = !prev;
                    try {
                      window.localStorage.setItem('moja_sidebar_collapsed_v1', next ? '1' : '0');
                    } catch {
                      // ignore
                    }
                    return next;
                  });
                }}
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                onOpenAccount={() => {
                  closeAllCreatorModals();
                  setIsAccountModalOpen(true);
                }}
                onOpenOwnerControls={() => {
                  if (!isOwner) return;
                  closeAllCreatorModals();
                  setIsAdminModalOpen(true);
                }}
                unreadResponseCount={totalUnreadResponses}
                projectCounts={localProjectCounts}
              />
            )}

            <div className="flex min-w-0 flex-1 flex-col">
              <Navbar
                activeSection={activeSection}
                activeCustomSectionId={activeCustomSectionId}
                activeWorkspaceRoute={activeWorkspaceRoute}
                store={store}
                onSelectSection={(sec) => handleOpenSection(sec, navEffectMap[sec])}
                onSelectCustomSection={(secId) => handleOpenCustomSection(secId)}
                onOpenSidebarMobile={() => setMobileSidebarOpen(true)}
                onOpenSearch={() => handleSelectWorkspaceRoute('search')}
                onOpenContentManager={() => openContentManagerTab('welcome')}
                onOpenThemeSwitcher={openThemeSettings}
                onOpenShareModal={() => setIsShareModalOpen(true)}
                onOpenBackup={openBackupCenter}
                sound={store.sound}
                onOpenSoundSettings={() => setIsSoundOpen((prev) => !prev)}
                readOnly={isReadOnlyView}
                canSwitchToEditor={isPreviewingRecipient && !isRecipientMode}
                onSwitchToEditor={() => {
                  stopBackgroundMusicCleanly();
                  setIsPreviewingRecipient(false);
                }}
                onOpenInbox={() => {
                  setNewResponseBanner(null);
                  setInboxInitialSurpriseId(null);
                  setIsResponseInboxOpen(true);
                }}
                unreadResponseCount={totalUnreadResponses}
                hasPublishedSurprises={creatorSummaries.length > 0 || Boolean(activeSurpriseId)}
                onOpenCompletion={() => setIsCompletedModalOpen(true)}
                hasSentResponse={Boolean(myResponse)}
                onOpenAccount={() => {
                  closeAllCreatorModals();
                  setIsAccountModalOpen(true);
                }}
                onOpenAdminPanel={() => {
                  if (!isOwner) return;
                  closeAllCreatorModals();
                  setIsAdminModalOpen(true);
                }}
                onOpenInstallPage={openInstallPage}
                activeSurpriseId={activeSurpriseId}
                activeSurpriseSlug={activeSurpriseSlug}
              />

              {(appConfig?.maintenanceMode || appStatus?.maintenanceMode) && (
                <div className="border-b border-amber-400 bg-amber-950/90 px-4 py-2 text-center text-xs font-medium text-amber-100">
                  <div className="mx-auto flex max-w-6xl items-center justify-center gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      {appConfig?.maintenanceNotice ||
                        appStatus?.maintenanceMessage ||
                        'Scheduled platform maintenance is currently active.'}
                    </span>
                  </div>
                </div>
              )}

              {(appConfig?.announcementBanner || appStatus?.announcementBanner) && (
                <div className="border-b border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2 text-center text-xs font-medium text-[var(--t-accent)]">
                  <div className="mx-auto flex max-w-6xl items-center justify-center gap-2">
                    <Megaphone className="h-3.5 w-3.5 shrink-0 text-[var(--t-gold)]" />
                    <span>{appConfig?.announcementBanner || appStatus?.announcementBanner}</span>
                  </div>
                </div>
              )}

              {autoplayBlocked && (
                <div className="border-b border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2 text-center text-xs text-[var(--t-accent)]">
                  <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Music className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                      <span>Tap Play Music to start the background soundtrack.</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => startBackgroundMusicGesture(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--t-accent)] px-3.5 py-1 text-[11px] font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      <Play className="h-3 w-3" />
                      <span>Play Music</span>
                    </button>
                  </div>
                </div>
              )}

              {!isReadOnlyView && newResponseBanner && (
                <div className="border-b border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2.5 text-center text-xs text-[var(--t-accent)]">
                  <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
                    <span className="font-medium">✨ {newResponseBanner}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewResponseBanner(null);
                        setIsResponseInboxOpen(true);
                      }}
                      className="rounded-lg bg-[var(--t-accent)] px-3 py-1 text-[11px] font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      Open Inbox
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewResponseBanner(null)}
                      className="text-[11px] text-[var(--t-text-muted)] hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <main className="flex-1">
                {isInstallPage ? (
                  <MojaDistributionView
                    onBackToStudio={closeInstallPage}
                    onOpenAndroidStudio={openAndroidStudio}
                    onOpenAccountHub={() => {
                      closeInstallPage();
                      setIsAccountModalOpen(true);
                    }}
                  />
                ) : activeCustomSectionId ? (
                  (() => {
                    const foundCustom = (store.customSections ?? []).find(
                      (s) => s.id === activeCustomSectionId,
                    );
                    return foundCustom ? (
                      <CustomSectionRoomView
                        section={foundCustom}
                        readOnly={isReadOnlyView}
                        lightweightMode={globalLightweightMode}
                        onClose={() => setActiveCustomSectionId(null)}
                        onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                        onMediaPlaybackStart={pauseAmbientOnMediaStart}
                        onEditSection={() => {
                          setActiveCustomSectionId(null);
                          setActiveSection('home');
                        }}
                        triggerEffect={triggerEffect}
                        funnyMode={store.funnyMode}
                        sfxVolume={store.sound.sfxVolume ?? 0.75}
                        sfxMuted={store.sound.muted}
                      />
                    ) : null;
                  })()
                ) : !isReadOnlyView && activeWorkspaceRoute !== 'home' ? (
                  <>
                    {(activeWorkspaceRoute === 'projects-all' ||
                      activeWorkspaceRoute === 'projects-recent' ||
                      activeWorkspaceRoute === 'projects-archived' ||
                      activeWorkspaceRoute === 'saved-gifts' ||
                      activeWorkspaceRoute === 'generated-links' ||
                      activeWorkspaceRoute === 'search') && (
                      <ProjectsWorkspaceView
                        route={activeWorkspaceRoute}
                        activeProjectId={activeLocalProjectId}
                        onLoadProject={(proj: LocalGiftProject) => {
                          savedProjectIdsRef.current.add(proj.id);
                          setActiveLocalProjectId(proj.id);
                          setActiveLocalProjectIdState(proj.id);
                          setActiveSurpriseId(proj.remoteId ?? null);
                          setActiveSurpriseSlug(proj.slug ?? null);
                          setActiveCustomSectionId(null);
                          setActiveWorkspaceRoute('home');
                          setActiveSection('home');
                          setStore(proj.store);
                          triggerEffect('sparkles', 50, 35);
                        }}
                        onCreateNewProject={handleStartNewBlankSurprise}
                        onExportBackup={(proj: LocalGiftProject) => {
                          const json = JSON.stringify(
                            {
                              app: 'The Magical Gift',
                              exportedAt: new Date().toISOString(),
                              project: proj,
                            },
                            null,
                            2,
                          );
                          const blob = new Blob([json], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `magical-gift-${
                            proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'backup'
                          }.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                      />
                    )}

                    {activeWorkspaceRoute === 'contacts-links' && (
                      <SavedLinksContactsView onPlayMediaStart={pauseAmbientOnMediaStart} />
                    )}

                    {activeWorkspaceRoute === 'conversations' && (
                      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
                          <div>
                            <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                              Conversations &amp; Recipient Replies
                            </h1>
                            <p className="mt-1 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
                              Manage interactive personal chat threads and read replies sent from recipients.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={openChatStudio}
                              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                            >
                              <span>Edit Chat Thread</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInboxInitialSurpriseId(null);
                                setIsResponseInboxOpen(true);
                              }}
                              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] dark:bg-zinc-900"
                            >
                              <span>Open Response Inbox ({totalUnreadResponses} Unread)</span>
                            </button>
                          </div>
                        </div>

                        <ChatRoomView
                          chat={store.chatExperience ?? DEFAULT_CHAT_EXPERIENCE}
                          isRecipientView={false}
                          sfxVolume={store.sound.sfxVolume ?? 0.75}
                          sfxMuted={store.sound.muted}
                          onTriggerEffect={triggerEffect}
                          onEditChat={openChatStudio}
                          onBack={() => handleSelectWorkspaceRoute('home')}
                          onClose={() => handleSelectWorkspaceRoute('home')}
                          onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                        />
                      </div>
                    )}

                    {activeWorkspaceRoute === 'gift-studio' && (
                      <div>
                        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
                          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 dark:border-zinc-800 dark:bg-zinc-900">
                            <div>
                              <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                                3D Gift Studio &amp; Effects
                              </h1>
                              <p className="mt-0.5 text-xs text-[var(--t-text-muted)] dark:text-zinc-400">
                                Customize interactive 3D gift boxes, backgrounds, themes, funny effects, and celebration animations.
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={openCustomizationStudio}
                                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                              >
                                <Sparkles className="h-4 w-4" />
                                <span>3D Box &amp; Effects Hub</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsFullscreenExperienceOpen(true)}
                                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] dark:bg-zinc-950"
                              >
                                <span>Preview 3D Cinema</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        <GiftsView
                          gifts={store.gifts}
                          readOnly={false}
                          onUpdateGift={(updated) =>
                            setStore((prev) => ({
                              ...prev,
                              gifts: prev.gifts.map((g) => (g.id === updated.id ? updated : g)),
                            }))
                          }
                          onClose={() => handleSelectWorkspaceRoute('home')}
                          triggerEffect={triggerEffect}
                          onGiftRevealSound={playGiftRevealSound}
                          funnyMode={store.funnyMode}
                          sfxVolume={store.sound.sfxVolume ?? 0.75}
                          sfxMuted={store.sound.muted}
                        />
                      </div>
                    )}

                    {activeWorkspaceRoute === 'photo-editor' && (
                      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--t-border)] pb-5 dark:border-zinc-800">
                          <div>
                            <h1 className="font-serif text-3xl font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                              Photo Editor Studio
                            </h1>
                            <p className="mt-1 text-sm text-[var(--t-text-muted)] dark:text-zinc-400">
                              Pick any photo from your active gift or upload a photo from your device to adjust filters, crop, light, and background blur.
                            </p>
                          </div>
                          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:opacity-90">
                            <span>Upload &amp; Edit New Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  const dataUrl =
                                    typeof reader.result === 'string' ? reader.result : '';
                                  if (!dataUrl) return;
                                  const newPhoto: PhotoEntry = {
                                    id: createId('photo'),
                                    caption: file.name.replace(/\.[^/.]+$/, '') || 'Photo',
                                    imageUrl: dataUrl,
                                    originalImageUrl: dataUrl,
                                    dateLabel: new Date().toLocaleDateString(),
                                  };
                                  setStore((prev) => ({
                                    ...prev,
                                    photos: [newPhoto, ...prev.photos],
                                  }));
                                  setEditingPhotoTarget({ photo: newPhoto });
                                };
                                reader.readAsDataURL(file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        {store.photos.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] p-10 text-center text-sm text-[var(--t-text-muted)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                            No photos in this project yet. Upload a photo above to open the editor.
                          </div>
                        ) : (
                          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {store.photos.map((photo) => (
                              <div
                                key={photo.id}
                                className="overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] dark:border-zinc-800 dark:bg-zinc-900"
                              >
                                <img
                                  src={photo.imageUrl}
                                  alt={photo.caption}
                                  className="h-44 w-full object-cover"
                                />
                                <div className="flex items-center justify-between gap-2 p-3">
                                  <p className="truncate text-xs font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                                    {photo.caption || 'Photo'}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPhotoTarget({ photo })}
                                    className="shrink-0 rounded-lg bg-[var(--t-accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--t-accent-contrast)] hover:opacity-90"
                                  >
                                    Open Editor
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {activeWorkspaceRoute === 'video-studio' && (
                      <VideoStudioView
                        videos={store.videos}
                        onSaveVideo={(vid) =>
                          setStore((prev) => ({
                            ...prev,
                            videos: upsertVideo(prev.videos, vid),
                          }))
                        }
                        onDeleteVideo={(id) =>
                          setStore((prev) => ({
                            ...prev,
                            videos: removeById(prev.videos, id),
                          }))
                        }
                        onOpenCameraStudio={openCameraStudio}
                        onBackHome={() => handleSelectWorkspaceRoute('home')}
                        triggerEffect={triggerEffect}
                        onMediaPlaybackStart={pauseAmbientOnMediaStart}
                      />
                    )}

                    {activeWorkspaceRoute === 'audio-studio' && (
                      <AudioStudioView
                        tracks={store.tracks}
                        sound={store.sound}
                        onUpdateSound={handleUpdateSound}
                        onUploadAmbientFile={handleUploadAmbientFile}
                        onSaveTrack={(track) =>
                          setStore((prev) => ({
                            ...prev,
                            tracks: upsertTrack(prev.tracks, track),
                          }))
                        }
                        onDeleteTrack={(id) =>
                          setStore((prev) => ({
                            ...prev,
                            tracks: removeById(prev.tracks, id),
                          }))
                        }
                        onBackHome={() => handleSelectWorkspaceRoute('home')}
                        triggerEffect={triggerEffect}
                        onMediaPlaybackStart={pauseAmbientOnMediaStart}
                      />
                    )}

                    {activeWorkspaceRoute === 'media-library' && (
                      <MediaLibraryView
                        store={store}
                        setStore={setStore}
                        onOpenPhotoEditor={(photo) => setEditingPhotoTarget({ photo })}
                        onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                        onOpenVideoStudio={() => handleSelectWorkspaceRoute('video-studio')}
                        onOpenAudioStudio={() => handleSelectWorkspaceRoute('audio-studio')}
                      />
                    )}

                    {activeWorkspaceRoute === 'settings' && (
                      <SettingsView
                        lightweightMode={globalLightweightMode}
                        onToggleLightweightMode={handleToggleLightweightMode}
                        onOpenThemeSwitcher={openThemeSettings}
                        onOpenAccount={() => {
                          closeAllCreatorModals();
                          setIsAccountModalOpen(true);
                        }}
                        onOpenPrivacy={() => {
                          closeAllCreatorModals();
                          setIsPrivacyModalOpen(true);
                        }}
                        onOpenOwnerControls={() => {
                          if (!isOwner) return;
                          closeAllCreatorModals();
                          setIsAdminModalOpen(true);
                        }}
                        onOpenInstallPage={openInstallPage}
                        onOpenAndroidStudio={openAndroidStudio}
                      />
                    )}
                  </>
                ) : (
                  <>
                    {activeSection === 'home' && (
                      <HomeView
                        store={store}
                        setStore={isReadOnlyView ? undefined : setStore}
                        onOpenSection={(sec, fx, e) => handleOpenSection(sec, fx, e)}
                        onOpenCustomSection={(secId, e) => handleOpenCustomSection(secId, e)}
                        onOpenContentManager={() => openContentManagerTab('welcome')}
                        onOpenThemeSwitcher={openThemeSettings}
                        onOpenFullscreenCinema={() => {
                          startBackgroundMusicGesture(false);
                          setIsFullscreenExperienceOpen(true);
                        }}
                        onOpenShareModal={() => setIsShareModalOpen(true)}
                        onOpenBackup={openBackupCenter}
                        onOpenStepsBuilder={() => openContentManagerTab('steps')}
                        onOpenStepByStepPreview={() => {
                          startBackgroundMusicGesture(false);
                          setViewExperienceMode('steps');
                        }}
                        onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                        onOpenCustomPhotoEditor={(_secId, item: CustomSectionItem) => {
                          if (!item.url) return;
                          setEditingPhotoTarget({
                            photo: {
                              id: item.id,
                              caption: item.title,
                              imageUrl: item.url,
                              originalImageUrl: item.originalImageUrl,
                              editRecipe: item.editRecipe,
                              viewerBackground: item.viewerBackground,
                              dateLabel: item.createdAt,
                            },
                            sectionId: _secId,
                          });
                        }}
                        onMediaPlaybackStart={pauseAmbientOnMediaStart}
                        triggerEffect={triggerEffect}
                        onReplayWelcome={() => setStage('welcome')}
                        readOnly={isReadOnlyView}
                        activeSurpriseId={activeSurpriseId}
                        activeSurpriseSlug={activeSurpriseSlug}
                        onOpenInbox={() => {
                          setNewResponseBanner(null);
                          setInboxInitialSurpriseId(null);
                          setIsResponseInboxOpen(true);
                        }}
                        unreadResponseCount={totalUnreadResponses}
                        hasPublishedSurprises={creatorSummaries.length > 0 || Boolean(activeSurpriseId)}
                        onOpenCompletion={() => setIsCompletedModalOpen(true)}
                        hasSentResponse={Boolean(myResponse)}
                        creatorReplyMessage={myResponse?.creatorReply?.message ?? null}
                        onOpenAccount={() => {
                          closeAllCreatorModals();
                          setIsAccountModalOpen(true);
                        }}
                        onOpenPrivacy={() => {
                          closeAllCreatorModals();
                          setIsPrivacyModalOpen(true);
                        }}
                        onOpenInstallPage={openInstallPage}
                      />
                    )}

              {activeSection === 'messages' && (
                <MessagesAndPromptsView
                  mode="messages"
                  items={store.messages}
                  photos={store.photos}
                  readOnly={isReadOnlyView}
                  onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                  onOpenPhotoEditor={(photo) => setEditingPhotoTarget({ photo })}
                  onSaveEntry={(entry) =>
                    setStore((prev) => ({
                      ...prev,
                      messages: upsertTextEntry(prev.messages, entry),
                    }))
                  }
                  onDeleteEntry={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      messages: removeById(prev.messages, id),
                    }))
                  }
                  onSavePhoto={(photo) =>
                    setStore((prev) => ({
                      ...prev,
                      photos: upsertPhoto(prev.photos, photo),
                    }))
                  }
                  onDeletePhoto={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      photos: removeById(prev.photos, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  funnyMode={store.funnyMode}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'funny-corner' && (
                <MessagesAndPromptsView
                  mode="funny-corner"
                  items={store.funnyQuestions}
                  readOnly={isReadOnlyView}
                  onSaveEntry={(entry) =>
                    setStore((prev) => ({
                      ...prev,
                      funnyQuestions: upsertTextEntry(prev.funnyQuestions, entry),
                    }))
                  }
                  onDeleteEntry={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      funnyQuestions: removeById(prev.funnyQuestions, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  funnyMode={store.funnyMode}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'jokes' && (
                <MessagesAndPromptsView
                  mode="jokes"
                  items={store.jokes}
                  readOnly={isReadOnlyView}
                  onSaveEntry={(entry) =>
                    setStore((prev) => ({
                      ...prev,
                      jokes: upsertTextEntry(prev.jokes, entry),
                    }))
                  }
                  onDeleteEntry={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      jokes: removeById(prev.jokes, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  funnyMode={store.funnyMode}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'video-gallery' && (
                <VideoGalleryView
                  videos={store.videos}
                  readOnly={isReadOnlyView}
                  onSaveVideo={(vid) =>
                    setStore((prev) => ({
                      ...prev,
                      videos: upsertVideo(prev.videos, vid),
                    }))
                  }
                  onDeleteVideo={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      videos: removeById(prev.videos, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  onMediaPlaybackStart={pauseAmbientOnMediaStart}
                />
              )}

              {activeSection === 'music-room' && (
                <MusicRoomView
                  tracks={store.tracks}
                  readOnly={isReadOnlyView}
                  onSaveTrack={(track) =>
                    setStore((prev) => ({
                      ...prev,
                      tracks: upsertTrack(prev.tracks, track),
                    }))
                  }
                  onDeleteTrack={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      tracks: removeById(prev.tracks, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  onMediaPlaybackStart={pauseAmbientOnMediaStart}
                />
              )}

              {activeSection === 'gifts' && (
                <GiftsView
                  gifts={store.gifts}
                  readOnly={isReadOnlyView}
                  onUpdateGift={(updated) =>
                    setStore((prev) => ({
                      ...prev,
                      gifts: prev.gifts.map((g) => (g.id === updated.id ? updated : g)),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  onGiftRevealSound={playGiftRevealSound}
                  funnyMode={store.funnyMode}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'secret-letters' && (
                <SecretLettersView
                  letters={store.secretLetters}
                  readOnly={isReadOnlyView}
                  onSaveLetter={(letter) =>
                    setStore((prev) => ({
                      ...prev,
                      secretLetters: upsertLetter(prev.secretLetters, letter),
                    }))
                  }
                  onDeleteLetter={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      secretLetters: removeById(prev.secretLetters, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'personal-notes' && (
                <PersonalNotesView
                  notes={store.personalNotes}
                  readOnly={isReadOnlyView}
                  onSaveNote={(note) =>
                    setStore((prev) => ({
                      ...prev,
                      personalNotes: upsertNote(prev.personalNotes, note),
                    }))
                  }
                  onDeleteNote={(id) =>
                    setStore((prev) => ({
                      ...prev,
                      personalNotes: removeById(prev.personalNotes, id),
                    }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  funnyMode={store.funnyMode}
                  sfxVolume={store.sound.sfxVolume ?? 0.75}
                  sfxMuted={store.sound.muted}
                />
              )}

              {activeSection === 'chat' && (
                <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
                  <ChatRoomView
                    chat={store.chatExperience ?? DEFAULT_CHAT_EXPERIENCE}
                    isRecipientView={isReadOnlyView}
                    sfxVolume={store.sound.sfxVolume ?? 0.75}
                    sfxMuted={store.sound.muted}
                    onTriggerEffect={triggerEffect}
                    onEditChat={isReadOnlyView ? undefined : openChatStudio}
                    onBack={() => setActiveSection('home')}
                    onClose={() => setActiveSection('home')}
                    onOpenPhotoLightbox={(photos, index) => setLightboxState({ photos, index })}
                  />
                </div>
              )}

              {activeSection === 'final-surprise' && (
                <FinalSurpriseView
                  finalSurprise={store.finalSurprise}
                  readOnly={isReadOnlyView}
                  onUpdateFinalSurprise={(next) =>
                    setStore((prev) => ({ ...prev, finalSurprise: next }))
                  }
                  onClose={() => setActiveSection('home')}
                  triggerEffect={triggerEffect}
                  onGiftRevealSound={playGiftRevealSound}
                  onSurpriseCompleted={() => {
                    autoCompletedPromptedRef.current = true;
                    triggerCompletionCelebration();
                  }}
                  hasSentResponse={Boolean(myResponse)}
                />
              )}
                </>
              )}
            </main>

            <footer
              style={{ backgroundColor: 'var(--t-header-bg)' }}
              className="border-t border-[var(--t-border)] px-6 py-6 text-center text-xs text-[var(--t-text-muted)]"
            >
              <p className="font-serif text-base font-medium text-[var(--t-accent)]">
                Moja – The Magical Gift
              </p>
              {isRecipientMode ? (
                <div className="mt-2 flex flex-col items-center gap-2">
                  <p>Want to craft a personalized keepsake for someone special?</p>
                  <button
                    type="button"
                    onClick={handleSwitchToOwnCreatorWorkspace}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    <span>Create Your Own Surprise</span>
                  </button>
                </div>
              ) : (
                <p className="mt-1">
                  Personalize your keepsake and click Create Surprise anytime to generate a unique shareable link.
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={openInstallPage}
                  className="underline hover:text-[var(--t-accent)]"
                >
                  Download Moja App (/install)
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsPrivacyModalOpen(true)}
                  className="underline hover:text-[var(--t-accent)]"
                >
                  Privacy, Cookies &amp; GDPR Rights
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(true)}
                  className="underline hover:text-[var(--t-accent)]"
                >
                  {firebaseUser
                    ? `Signed In: ${firebaseUser.displayName || firebaseUser.email}`
                    : 'Google Account'}
                </button>
              </div>
            </footer>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Premium Lightbox, Photo Editing Studio & Backup Modal */}
      <PhotoLightboxModal
        photos={lightboxState?.photos ?? []}
        activeIndex={lightboxState ? lightboxState.index : null}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(nextIdx) =>
          setLightboxState((prev) => (prev ? { ...prev, index: nextIdx } : null))
        }
        canEdit={!isReadOnlyView}
        onEditPhoto={(photo) => setEditingPhotoTarget({ photo })}
        onUpdateViewerBackground={(photo, _idx, background) =>
          updatePhotoEverywhere(photo.id, { viewerBackground: background })
        }
      />

      {editingPhotoTarget && (
        <PhotoEditorModal
          isOpen={Boolean(editingPhotoTarget)}
          initialImageUrl={editingPhotoTarget.photo.imageUrl}
          originalImageUrl={editingPhotoTarget.photo.originalImageUrl}
          initialRecipe={editingPhotoTarget.photo.editRecipe}
          initialCaption={editingPhotoTarget.photo.caption}
          onSaveEdited={(res) => {
            updatePhotoEverywhere(editingPhotoTarget.photo.id, {
              imageUrl: res.imageUrl,
              originalImageUrl: res.originalImageUrl,
              editRecipe: res.editRecipe,
              caption: res.caption ?? editingPhotoTarget.photo.caption,
            });
            setEditingPhotoTarget(null);
            triggerEffect('sparkles', 50, 45);
          }}
          onClose={() => setEditingPhotoTarget(null)}
        />
      )}

      <BackupModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        store={store}
        onRestoreState={(nextState) => {
          setStore(nextState);
          triggerEffect('sparkles', 50, 35);
        }}
        mySurprises={creatorSummaries}
        activeSurpriseId={activeSurpriseId}
        editTokensById={editTokensById}
        onSurprisesRestored={() => void refreshCreatorSummaries()}
        readOnly={isReadOnlyView}
      />

      {/* Sound Popover */}
      <SoundSettingsPopover
        isOpen={isSoundOpen}
        onClose={() => setIsSoundOpen(false)}
        sound={store.sound}
        onUpdateSound={handleUpdateSound}
        tracks={store.tracks}
        onUploadAmbientFile={handleUploadAmbientFile}
        readOnly={isReadOnlyView}
        lightweightMode={globalLightweightMode}
        onToggleLightweightMode={handleToggleLightweightMode}
      />

      {!isReadOnlyView && (
        <>
          <ThemeSwitcherModal
            isOpen={isThemeOpen}
            onClose={() => {
              setPreviewTheme(null);
              setIsThemeOpen(false);
            }}
            activeTheme={store.theme}
            onPreviewTheme={(candidate) => setPreviewTheme(candidate)}
            onSelectTheme={(nextTheme) => {
              setPreviewTheme(null);
              setStore((prev) => ({ ...prev, theme: nextTheme }));
              void setThemePreference(nextTheme).catch(() => undefined);
              triggerEffect('sparkles', 50, 30);
            }}
          />

          <GiftCustomizationHub
            isOpen={isCustomizationStudioOpen}
            onClose={() => setIsCustomizationStudioOpen(false)}
            store={store}
            setStore={setStore}
            triggerEffect={triggerEffect}
            lightweightMode={globalLightweightMode}
            onToggleLightweightMode={handleToggleLightweightMode}
            onLaunchFullscreenPreview={() => setIsFullscreenExperienceOpen(true)}
          />

          <ContentManagerModal
            isOpen={isContentManagerOpen}
            onClose={() => setIsContentManagerOpen(false)}
            store={store}
            setStore={setStore}
            initialTab={contentManagerInitialTab}
            onOpenStepByStepPreview={() => {
              startBackgroundMusicGesture(false);
              setViewExperienceMode('steps');
              setStage('main');
            }}
            onOpenBackup={openBackupCenter}
          />

          <ShareSurpriseModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            store={store}
            setStore={setStore}
            activeSurpriseId={activeSurpriseId}
            activeSurpriseSlug={activeSurpriseSlug}
            editTokenInMemory={editTokenInMemory}
            onPublishedSurprise={({ id, slug, editToken, surprise }) => {
              setActiveSurpriseId(id);
              const resolvedSlug = slug || activeSurpriseSlug || null;
              if (slug) {
                setActiveSurpriseSlug(slug);
              }
              if (editToken) {
                setEditTokenInMemory(editToken);
              }
              setStore(surprise);
              savedProjectIdsRef.current.add(activeLocalProjectId);
              void upsertLocalProject({
                id: activeLocalProjectId,
                ownerUid: firebaseUser?.uid || 'guest',
                name: buildProjectDisplayName(surprise),
                status: 'published',
                remoteId: id,
                slug: resolvedSlug,
                shareUrl:
                  typeof window !== 'undefined'
                    ? `${window.location.origin}${resolvedSlug ? `/g/${resolvedSlug}` : `/s/${id}`}`
                    : undefined,
                store: surprise,
              }).then((savedProj) => {
                if (firebaseUser && firebaseUser.emailVerified) {
                  void saveProjectToCloud(savedProj).catch(() => undefined);
                }
              });
              void refreshCreatorSummaries();
            }}
            onLoadSurpriseForEdit={(id, loadedSurprise, slug) => {
              setActiveSurpriseId(id);
              setActiveSurpriseSlug(slug ?? null);
              setActiveCustomSectionId(null);
              setIsRecipientMode(false);
              setIsPreviewingRecipient(false);
              setViewExperienceMode('chapters');
              setStore(loadedSurprise);
            }}
            onStartNewBlank={handleStartNewBlankSurprise}
            onPreviewRecipient={() => {
              setIsShareModalOpen(false);
              setIsPreviewingRecipient(true);
              setViewExperienceMode('steps');
              setActiveCustomSectionId(null);
              setActiveSection('home');
              setStage('welcome');
            }}
            onOpenResponseInbox={(targetId) => {
              setInboxInitialSurpriseId(targetId ?? null);
              setIsResponseInboxOpen(true);
            }}
            onOpenStepsBuilder={() => openContentManagerTab('steps')}
            onBackupSingleSurprise={() => openBackupCenter()}
            onCelebrate={() => triggerEffect('fireworks', 50, 40)}
          />

          <ResponseInboxModal
            isOpen={isResponseInboxOpen}
            onClose={() => setIsResponseInboxOpen(false)}
            activeSurpriseId={inboxInitialSurpriseId || activeSurpriseId}
            editTokenInMemory={editTokenInMemory}
            onInboxUpdated={() => void refreshCreatorSummaries()}
            onOpenLightbox={(photos, index) => setLightboxState({ photos, index })}
          />

          <ProjectsDashboardModal
            isOpen={isProjectsDashboardOpen}
            onClose={() => setIsProjectsDashboardOpen(false)}
            activeProjectId={activeLocalProjectId}
            currentStore={store}
            onLoadProject={(proj: LocalGiftProject) => {
              savedProjectIdsRef.current.add(proj.id);
              setActiveLocalProjectId(proj.id);
              setActiveLocalProjectIdState(proj.id);
              setActiveSurpriseId(proj.remoteId ?? null);
              setActiveSurpriseSlug(proj.slug ?? null);
              setActiveCustomSectionId(null);
              setActiveWorkspaceRoute('home');
              setActiveSection('home');
              setStore(proj.store);
              setIsProjectsDashboardOpen(false);
              triggerEffect('sparkles', 50, 35);
            }}
            onCreateNewProject={() => {
              setIsProjectsDashboardOpen(false);
              handleStartNewBlankSurprise();
            }}
            onExportBackup={(proj: LocalGiftProject) => {
              const json = JSON.stringify(
                {
                  app: 'The Magical Gift',
                  exportedAt: new Date().toISOString(),
                  project: proj,
                },
                null,
                2,
              );
              const blob = new Blob([json], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `magical-gift-${proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'backup'}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          />

          <ChatSurpriseStudio
            isOpen={isChatStudioOpen}
            onClose={() => setIsChatStudioOpen(false)}
            store={store}
            setStore={setStore}
            triggerEffect={triggerEffect}
          />

          <CameraVideoStudioModal
            isOpen={isCameraStudioOpen}
            onClose={() => setIsCameraStudioOpen(false)}
            store={store}
            setStore={setStore}
          />

          <AndroidAppStudioModal
            isOpen={isAndroidStudioOpen}
            onClose={() => setIsAndroidStudioOpen(false)}
            store={store}
            setStore={setStore}
          />
        </>
      )}

      {/* PWA Install & Offline Indicator */}
      <PWAInstallBanner onOpenAndroidStudio={openAndroidStudio} />

      {/* Privacy / Cookies / GDPR / CCPA Banner & Compliance Center */}
      <PrivacyConsentBanner onOpenPrivacyCenter={() => setIsPrivacyModalOpen(true)} />

      <PrivacyComplianceModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        onOpenAccountHub={() => {
          setIsPrivacyModalOpen(false);
          setIsAccountModalOpen(true);
        }}
      />

      <ClientAccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        onOpenAdminPanel={() => {
          if (!isOwner) return;
          setIsAccountModalOpen(false);
          setIsAdminModalOpen(true);
        }}
        onSignedOutResetWorkspace={handleStartNewBlankSurprise}
      />

      <OwnerAdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
      />

      {/* Recipient Two-Way Completion & Response Flow */}
      <SurpriseCompletedModal
        isOpen={isCompletedModalOpen}
        onClose={() => setIsCompletedModalOpen(false)}
        onOpenResponseEditor={() => {
          setIsCompletedModalOpen(false);
          setIsResponseEditorOpen(true);
        }}
        creatorName={store.welcome.creatorName}
        recipientName={store.welcome.recipientName}
        hasSentResponse={Boolean(myResponse)}
      />

      <ResponseEditorModal
        isOpen={isResponseEditorOpen}
        onClose={() => setIsResponseEditorOpen(false)}
        surpriseId={activeSurpriseId}
        creatorName={store.welcome.creatorName}
        recipientName={store.welcome.recipientName}
        existingResponse={myResponse}
        responseEditToken={responseEditTokenInMemory}
        onResponseSaved={(saved, newToken) => {
          setMyResponse(saved);
          if (newToken) {
            setResponseEditTokenInMemory(newToken);
          }
        }}
        onCelebrate={() => {
          triggerEffect('fireworks', 45, 40);
          triggerEffect('hearts', 55, 50);
        }}
      />

      <FullscreenGiftExperience
        isOpen={isFullscreenExperienceOpen}
        onClose={() => setIsFullscreenExperienceOpen(false)}
        store={store}
        soundVolume={store.sound.sfxVolume ?? store.sound.volume}
        soundMuted={store.sound.muted}
        onToggleMute={() =>
          handleUpdateSound({ muted: !store.sound.muted })
        }
        triggerEffect={triggerEffect}
        isReadOnly={isReadOnlyView}
        onEnterKeepsakeChapters={() => {
          setIsFullscreenExperienceOpen(false);
          setStage('main');
          if (isReadOnlyView) {
            setViewExperienceMode('steps');
          } else {
            setViewExperienceMode('chapters');
          }
        }}
      />
    </div>
  );
}
