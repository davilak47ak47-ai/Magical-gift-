import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Check,
  Download,
  Heart,
  Inbox,
  Link2,
  Menu,
  Moon,
  Palette,
  PanelLeft,
  Pencil,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GiftStoreState, SectionId, SoundSettings, WorkspaceRouteId } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { getTranslations } from '../utils/i18n';
import { buildShareUrl } from '../utils/surpriseApi';
import { SectionCustomIcon } from './LuxuryIcons';
import { isClassicCardPopulated } from './HomeView';

export interface NavItem {
  id: SectionId;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'messages', label: 'Messages' },
  { id: 'funny-corner', label: 'Funny Corner' },
  { id: 'jokes', label: 'Jokes' },
  { id: 'video-gallery', label: 'Video Gallery' },
  { id: 'music-room', label: 'Music Room' },
  { id: 'gifts', label: 'Gifts' },
  { id: 'secret-letters', label: 'Secret Letters' },
  { id: 'personal-notes', label: 'Notes & Poetry' },
  { id: 'chat', label: 'Personal Chat' },
  { id: 'final-surprise', label: 'Final Surprise' },
];

interface Props {
  activeSection: SectionId;
  activeCustomSectionId?: string | null;
  activeWorkspaceRoute?: WorkspaceRouteId;
  store?: GiftStoreState;
  onSelectSection: (section: SectionId) => void;
  onSelectCustomSection?: (customSectionId: string) => void;
  onOpenSidebarMobile?: () => void;
  onOpenSearch?: () => void;
  onOpenContentManager: () => void;
  onOpenThemeSwitcher: () => void;
  onOpenShareModal: () => void;
  onOpenBackup?: () => void;
  sound: SoundSettings;
  onOpenSoundSettings: () => void;
  readOnly?: boolean;
  canSwitchToEditor?: boolean;
  onSwitchToEditor?: () => void;
  onOpenInbox?: () => void;
  unreadResponseCount?: number;
  hasPublishedSurprises?: boolean;
  onOpenCompletion?: () => void;
  hasSentResponse?: boolean;
  onOpenAccount?: () => void;
  onOpenAdminPanel?: () => void;
  onOpenInstallPage?: () => void;
  activeSurpriseId?: string | null;
  activeSurpriseSlug?: string | null;
}

interface QuickShareToastState {
  kind: 'success' | 'info' | 'error';
  title: string;
  detail?: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}

export const Navbar: React.FC<Props> = ({
  activeSection,
  activeCustomSectionId = null,
  activeWorkspaceRoute = 'home',
  store,
  onSelectSection,
  onSelectCustomSection,
  onOpenSidebarMobile,
  onOpenSearch,
  onOpenContentManager,
  onOpenThemeSwitcher,
  onOpenShareModal,
  onOpenBackup,
  sound,
  onOpenSoundSettings,
  readOnly = false,
  canSwitchToEditor = false,
  onSwitchToEditor,
  onOpenInbox,
  unreadResponseCount = 0,
  hasPublishedSurprises = false,
  onOpenCompletion,
  hasSentResponse = false,
  onOpenAccount,
  onOpenAdminPanel,
  onOpenInstallPage,
  activeSurpriseId = null,
  activeSurpriseSlug = null,
}) => {
  const { user, isOwner, effectiveDark, setColorMode, language } = useFirebaseAuth();
  const t = getTranslations(language);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedQuickShare, setCopiedQuickShare] = useState(false);
  const [quickShareToast, setQuickShareToast] = useState<QuickShareToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const showQuickShareToast = (toast: QuickShareToastState) => {
    setQuickShareToast(toast);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setQuickShareToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const resolveCurrentPublicUrl = (): string | null => {
    if (activeSurpriseId || activeSurpriseSlug) {
      return buildShareUrl(activeSurpriseId || '', activeSurpriseSlug);
    }
    if (readOnly && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (/^\/(g|s)\//.test(window.location.pathname) || params.has('s')) {
        return window.location.href;
      }
    }
    return null;
  };

  const handleQuickShare = async () => {
    const publicUrl = resolveCurrentPublicUrl();
    if (!publicUrl) {
      showQuickShareToast({
        kind: 'info',
        title: 'Publish your surprise first',
        detail: 'Save and publish to generate a public share link.',
      });
      if (!readOnly) {
        onOpenShareModal();
      }
      return;
    }

    const copied = await copyTextToClipboard(publicUrl);
    if (copied) {
      setCopiedQuickShare(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedQuickShare(false);
        copiedTimerRef.current = null;
      }, 2000);

      showQuickShareToast({
        kind: 'success',
        title: 'Public link copied to clipboard',
        detail: publicUrl,
      });
    } else {
      showQuickShareToast({
        kind: 'error',
        title: 'Could not copy automatically',
        detail: publicUrl,
      });
    }
  };

  const canShowQuickShare = !readOnly || Boolean(resolveCurrentPublicUrl());

  const handleSelect = (id: SectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  const handleSelectCustom = (secId: string) => {
    onSelectCustomSection?.(secId);
    setMobileOpen(false);
  };

  const visibleClassicItems = store
    ? NAV_ITEMS.filter(
        (item) =>
          item.id === 'home' ||
          (!readOnly && item.id === activeSection) ||
          isClassicCardPopulated(item.id, store),
      )
    : NAV_ITEMS;

  const drawerClassicItems =
    readOnly && store
      ? NAV_ITEMS.filter((item) => item.id === 'home' || isClassicCardPopulated(item.id, store))
      : NAV_ITEMS;

  const visibleCustomSections = store
    ? (store.customSections ?? []).filter((sec) =>
        readOnly
          ? sec.enabled !== false && (sec.items.length > 0 || sec.description.trim().length > 0)
          : sec.enabled !== false,
      )
    : [];

  return (
    <>
      <header
        style={{ backgroundColor: 'var(--t-header-bg)' }}
        className="sticky top-0 z-40 border-b border-[var(--t-border)] backdrop-blur-md dark:border-zinc-800"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Zone 1: Mobile Sidebar Drawer Toggle + Brand */}
          <div className="flex items-center gap-2 shrink-0">
            {!readOnly && onOpenSidebarMobile && (
              <button
                type="button"
                data-testid="navbar-sidebar-toggle-btn"
                onClick={onOpenSidebarMobile}
                aria-label="Open workspace sidebar"
                className="lg:hidden inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelect('home')}
              className={`font-serif text-base font-semibold tracking-tight text-[var(--t-accent)] whitespace-nowrap shrink-0 transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-[var(--t-accent)] sm:text-lg ${
                !readOnly ? 'lg:hidden' : ''
              }`}
            >
              Moja · Magical Gift
            </button>

            {!readOnly && (
              <span className="hidden lg:inline-block font-serif text-sm font-semibold text-[var(--t-accent)] whitespace-nowrap dark:text-zinc-100">
                {store?.welcome.title?.trim() || 'Moja Studio'}
              </span>
            )}
          </div>

          {/* Zone 2: Section / Chapter Quick Switcher */}
          {(readOnly || activeWorkspaceRoute === 'home') && (
            <nav
              aria-label="Primary sections"
              className="hidden xl:flex min-w-0 items-center gap-0.5 overflow-x-auto"
            >
              {visibleClassicItems.map((item) => {
                const isActive =
                  activeWorkspaceRoute === 'home' &&
                  !activeCustomSectionId &&
                  activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--t-accent)] ${
                      isActive
                        ? 'text-[var(--t-accent)]'
                        : 'text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <SectionCustomIcon
                      section={item.id}
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[var(--t-gold)]' : 'text-[var(--t-secondary)]'
                      }`}
                    />
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-1.5 -bottom-0.5 h-0.5 rounded-full bg-[var(--t-gold)]"
                      />
                    )}
                  </button>
                );
              })}
              {visibleCustomSections.slice(0, 4).map((sec) => {
                const isActive = activeCustomSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSelectCustom(sec.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--t-accent)] ${
                      isActive
                        ? 'text-[var(--t-accent)]'
                        : 'text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Sparkles
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[var(--t-gold)]' : 'text-[var(--t-secondary)]'
                      }`}
                    />
                    <span className="max-w-[130px] truncate">{sec.name}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Focused Header Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                aria-label="Search workspace"
                title="Search Projects & Links"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                <Search className="h-4 w-4 text-[var(--t-secondary)]" />
              </button>
            )}

            {!readOnly && (
              <button
                type="button"
                data-testid="navbar-color-mode-btn"
                onClick={() => void setColorMode(effectiveDark ? 'light' : 'dark')}
                aria-label={effectiveDark ? t.lightMode : t.darkMode}
                title={effectiveDark ? t.lightMode : t.darkMode}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                {effectiveDark ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-[var(--t-secondary)]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSoundSettings}
              aria-label="Sound and music settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] transition hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
            >
              {sound.muted ? (
                <VolumeX className="h-4 w-4 text-[var(--t-secondary)]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[var(--t-accent)]" />
              )}
            </button>

            {!readOnly && (
              <>
                {(hasPublishedSurprises || unreadResponseCount > 0) && onOpenInbox && (
                  <button
                    type="button"
                    onClick={onOpenInbox}
                    aria-label="Open private response inbox"
                    className="relative hidden md:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-xs font-medium text-[var(--t-accent)] whitespace-nowrap shrink-0 hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <Inbox className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    <span className="hidden xl:inline">Inbox</span>
                    {unreadResponseCount > 0 && (
                      <span className="tabular-nums text-[11px] font-bold text-[var(--t-gold)]">
                        {unreadResponseCount}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenContentManager}
                  className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 text-xs font-medium text-[var(--t-accent)] whitespace-nowrap shrink-0 hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>Edit Content</span>
                </button>

                {canShowQuickShare && (
                  <button
                    type="button"
                    data-testid="navbar-quick-share-btn"
                    onClick={() => void handleQuickShare()}
                    aria-label="Quick Share public gift URL"
                    title="Copy public gift link"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 sm:px-3 text-xs font-medium text-[var(--t-accent)] whitespace-nowrap shrink-0 transition hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {copiedQuickShare ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    )}
                    <span className="hidden sm:inline">
                      {copiedQuickShare ? 'Copied!' : 'Quick Share'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="navbar-create-surprise-btn"
                  onClick={onOpenShareModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3 text-xs font-semibold text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 shadow-xs transition hover:opacity-90"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{t.createSurprise}</span>
                </button>
              </>
            )}

            {readOnly && canShowQuickShare && (
              <button
                type="button"
                data-testid="navbar-quick-share-btn"
                onClick={() => void handleQuickShare()}
                aria-label="Quick Share public gift URL"
                title="Copy public gift link"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 sm:px-3 text-xs font-medium text-[var(--t-accent)] whitespace-nowrap shrink-0 transition hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                {copiedQuickShare ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                )}
                <span className="hidden sm:inline">
                  {copiedQuickShare ? 'Copied!' : 'Quick Share'}
                </span>
              </button>
            )}

            {readOnly && onOpenCompletion && (
              <button
                type="button"
                onClick={onOpenCompletion}
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-accent)] px-3 text-xs font-medium text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 shadow-xs hover:opacity-90"
              >
                <Heart className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                <span>{hasSentResponse ? 'My Response ❤️' : 'Send Response ❤️'}</span>
              </button>
            )}

            {readOnly && canSwitchToEditor && onSwitchToEditor && (
              <button
                type="button"
                onClick={onSwitchToEditor}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-3 text-xs font-medium text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 shadow-xs hover:opacity-90"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Back to Editor</span>
              </button>
            )}

            {readOnly && onOpenInstallPage && (
              <button
                type="button"
                data-testid="navbar-install-btn"
                onClick={onOpenInstallPage}
                aria-label="Open Moja App download page"
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>Install App</span>
              </button>
            )}

            {!readOnly && onOpenAccount && (
              <button
                type="button"
                data-testid="navbar-account-btn"
                onClick={onOpenAccount}
                aria-label={user ? `Account ${user.displayName || user.email}` : 'Google Sign In'}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-xs font-medium text-[var(--t-accent)] whitespace-nowrap shrink-0 hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900"
              >
                {user ? (
                  <>
                    <UserCheck className="h-4 w-4 text-emerald-500" />
                    <span className="hidden md:inline max-w-[90px] truncate">
                      {(user.displayName || user.email || 'Account').split(' ')[0]}
                    </span>
                  </>
                ) : (
                  <>
                    <User className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span className="hidden md:inline">{t.account}</span>
                  </>
                )}
              </button>
            )}

            {!readOnly && isOwner && onOpenAdminPanel && (
              <button
                type="button"
                data-testid="navbar-admin-btn"
                onClick={onOpenAdminPanel}
                aria-label="Open owner controls"
                title="Private Owner Controls"
                className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-2.5 text-xs font-semibold text-[var(--t-accent)] whitespace-nowrap shrink-0 hover:opacity-90 dark:bg-zinc-900"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--t-gold)]" />
                <span className="hidden xl:inline">Owner</span>
              </button>
            )}

            {readOnly && (
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                className="xl:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)]"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Recipient Chapters Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs xl:hidden"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Mobile navigation menu"
              style={{ backgroundColor: 'var(--t-bg)' }}
              className="flex h-full w-full max-w-xs flex-col justify-between border-l border-[var(--t-border)] p-6 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--t-border)] pb-4">
                  <span className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                    Keepsake Menu
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-accent)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-4 flex max-h-[calc(100vh-230px)] flex-col gap-1 overflow-y-auto">
                  {drawerClassicItems.map((item) => {
                    const isActive = !activeCustomSectionId && activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                          isActive
                            ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                            : 'text-[var(--t-text)] hover:bg-[var(--t-surface-soft)]'
                        }`}
                      >
                        <SectionCustomIcon section={item.id} className="h-4 w-4 text-[var(--t-secondary)]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  {visibleCustomSections.map((sec) => {
                    const isActive = activeCustomSectionId === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => handleSelectCustom(sec.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                          isActive
                            ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)]'
                            : 'text-[var(--t-text)] hover:bg-[var(--t-surface-soft)]'
                        }`}
                      >
                        <Sparkles className="h-4 w-4 shrink-0 text-[var(--t-secondary)]" />
                        <span className="truncate">{sec.name}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {readOnly ? (
                <div className="space-y-2 border-t border-[var(--t-border)] pt-4">
                  {canShowQuickShare && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void handleQuickShare();
                      }}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)]"
                    >
                      <Link2 className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Quick Share Link</span>
                    </button>
                  )}
                  {onOpenBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenBackup();
                      }}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)]"
                    >
                      <Archive className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Backup Keepsake</span>
                    </button>
                  )}
                  {onOpenCompletion && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenCompletion();
                      }}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-gold)] bg-[var(--t-accent)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent-contrast)]"
                    >
                      <Heart className="h-4 w-4 text-[var(--t-gold)]" />
                      <span>{hasSentResponse ? 'View or Edit Response ❤️' : 'Send Your Response ❤️'}</span>
                    </button>
                  )}
                  {onOpenInstallPage && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenInstallPage();
                      }}
                      className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)]"
                    >
                      <Download className="h-4 w-4 text-[var(--t-secondary)]" />
                      <span>Download &amp; Install Moja App</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2 border-t border-[var(--t-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void handleQuickShare();
                    }}
                    className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)]"
                  >
                    <Link2 className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span>Quick Share Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenShareModal();
                    }}
                    className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent-contrast)]"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>{t.createSurprise}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenThemeSwitcher();
                    }}
                    className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2.5 text-sm font-medium text-[var(--t-accent)]"
                  >
                    <Palette className="h-4 w-4 text-[var(--t-secondary)]" />
                    <span>Theme Settings</span>
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Share Toast Confirmation */}
      <AnimatePresence>
        {quickShareToast && (
          <motion.div
            key="quick-share-toast"
            role="status"
            aria-live="polite"
            data-testid="quick-share-toast"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-5 right-4 left-4 sm:left-auto sm:right-5 z-50 sm:w-full sm:max-w-sm rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-3 text-[var(--t-accent)] shadow-lg backdrop-blur-md dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                  quickShareToast.kind === 'success'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : quickShareToast.kind === 'error'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {quickShareToast.kind === 'success' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold leading-snug">{quickShareToast.title}</p>
                {quickShareToast.detail && (
                  <p className="mt-0.5 truncate text-[11px] text-[var(--t-text-muted)] dark:text-zinc-400">
                    {quickShareToast.detail}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setQuickShareToast(null)}
                aria-label="Dismiss notification"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--t-text-muted)] transition hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
