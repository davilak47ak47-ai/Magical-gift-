import React, { useEffect } from 'react';
import {
  Archive,
  BookmarkCheck,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderKanban,
  Home,
  Image as ImageIcon,
  Inbox,
  Link2,
  Moon,
  Music,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import type { WorkspaceRouteId } from '../types/gift';
import { useFirebaseAuth } from '../contexts/FirebaseAuthContext';
import { getTranslations } from '../utils/i18n';

interface SidebarNavProps {
  activeRoute: WorkspaceRouteId;
  onSelectRoute: (route: WorkspaceRouteId) => void;
  onNewProject: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenAccount: () => void;
  onOpenOwnerControls: () => void;
  unreadResponseCount?: number;
  projectCounts?: {
    all: number;
    archived: number;
    published: number;
  };
}

interface NavEntry {
  id: WorkspaceRouteId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeRoute,
  onSelectRoute,
  onNewProject,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenAccount,
  onOpenOwnerControls,
  unreadResponseCount = 0,
  projectCounts,
}) => {
  const { user, isOwner, language, effectiveDark, setColorMode, authReady } = useFirebaseAuth();
  const t = getTranslations(language);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const projectItems: NavEntry[] = [
    { id: 'projects-all', label: t.allProjects, icon: FolderKanban, badgeCount: projectCounts?.all },
    { id: 'projects-recent', label: t.recentProjects, icon: Clock },
    {
      id: 'projects-archived',
      label: t.archivedProjects,
      icon: Archive,
      badgeCount: projectCounts?.archived,
    },
    { id: 'saved-gifts', label: t.savedGifts, icon: BookmarkCheck },
    {
      id: 'generated-links',
      label: t.generatedLinks,
      icon: Link2,
      badgeCount: projectCounts?.published,
    },
    { id: 'conversations', label: t.conversations, icon: Inbox, badgeCount: unreadResponseCount },
    { id: 'search', label: t.search, icon: Search },
    { id: 'contacts-links', label: t.contactsLinks, icon: Users },
  ];

  const studioItems: NavEntry[] = [
    { id: 'gift-studio', label: t.giftStudio, icon: Box },
    { id: 'photo-editor', label: t.photoEditor, icon: Wand2 },
    { id: 'video-studio', label: t.videoStudio, icon: Video },
    { id: 'audio-studio', label: t.audioStudio, icon: Music },
    { id: 'media-library', label: t.mediaLibrary, icon: ImageIcon },
  ];

  const handleSelect = (route: WorkspaceRouteId) => {
    onSelectRoute(route);
    onCloseMobile();
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isSlim = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col justify-between bg-[var(--t-surface)] text-[var(--t-text)] dark:bg-zinc-950 dark:text-zinc-100">
        {/* Top Brand + Primary Actions */}
        <div className="flex flex-col gap-2 border-b border-[var(--t-border)] p-3 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-2">
            {!isSlim && (
              <button
                type="button"
                onClick={() => handleSelect('home')}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-left transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-900">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                </span>
                <span className="font-serif text-base font-semibold tracking-tight text-[var(--t-accent)] whitespace-nowrap">
                  Moja
                </span>
              </button>
            )}

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close sidebar navigation"
                className="ml-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--t-border)] text-[var(--t-accent)] hover:border-[var(--t-gold)] dark:border-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={isSlim ? 'Expand sidebar' : 'Collapse sidebar'}
                title={isSlim ? 'Expand sidebar' : 'Collapse sidebar'}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--t-border)] text-[var(--t-text-muted)] transition hover:border-[var(--t-gold)] hover:text-[var(--t-accent)] dark:border-zinc-800 ${
                  isSlim ? 'mx-auto' : ''
                }`}
              >
                {isSlim ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="sidebar-new-project-btn"
            onClick={() => {
              onNewProject();
              onCloseMobile();
            }}
            title={t.newProject}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--t-accent)] px-3 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] whitespace-nowrap shrink-0 transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--t-accent)] ${
              isSlim ? 'w-10 self-center px-0' : 'w-full justify-start'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!isSlim && <span>{t.newProject}</span>}
          </button>

          <button
            type="button"
            data-testid="sidebar-home-btn"
            onClick={() => handleSelect('home')}
            title={t.home}
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className={`inline-flex min-h-[40px] items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              activeRoute === 'home'
                ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:bg-zinc-900'
                : 'border border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
            } ${isSlim ? 'w-10 self-center justify-center px-0' : 'w-full'}`}
          >
            <Home className="h-4 w-4 shrink-0" />
            {!isSlim && <span>{t.home}</span>}
          </button>
        </div>

        {/* Scrollable Sections */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3"
        >
          {/* Projects Group */}
          <div>
            {!isSlim && (
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--t-text-muted)] dark:text-zinc-500">
                {t.projectsSection}
              </p>
            )}
            <div className="space-y-0.5">
              {projectItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`sidebar-route-${item.id}`}
                    onClick={() => handleSelect(item.id)}
                    title={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap shrink-0 transition ${
                      isActive
                        ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:bg-zinc-900'
                        : 'border border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
                    } ${isSlim ? 'justify-center px-0' : 'justify-between'}`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {!isSlim && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isSlim && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="tabular-nums text-[11px] font-semibold text-[var(--t-secondary)] dark:text-zinc-400">
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Creative Studios Group */}
          <div>
            {!isSlim && (
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--t-text-muted)] dark:text-zinc-500">
                {t.studiosSection}
              </p>
            )}
            <div className="space-y-0.5">
              {studioItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`sidebar-route-${item.id}`}
                    onClick={() => handleSelect(item.id)}
                    title={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap shrink-0 transition ${
                      isActive
                        ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:bg-zinc-900'
                        : 'border border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
                    } ${isSlim ? 'justify-center px-0' : ''}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isSlim && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Bottom Footer: Theme Mode, Settings, Account, Owner Controls (strictly owner-only) */}
        <div className="space-y-1.5 border-t border-[var(--t-border)] p-2.5 dark:border-zinc-800">
          <button
            type="button"
            data-testid="sidebar-color-mode-btn"
            onClick={() => void setColorMode(effectiveDark ? 'light' : 'dark')}
            title={effectiveDark ? t.lightMode : t.darkMode}
            className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--t-text-muted)] whitespace-nowrap shrink-0 transition hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900 ${
              isSlim ? 'justify-center px-0' : ''
            }`}
          >
            {effectiveDark ? (
              <Sun className="h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" />
            )}
            {!isSlim && <span>{effectiveDark ? t.lightMode : t.darkMode}</span>}
          </button>

          <button
            type="button"
            data-testid="sidebar-route-settings"
            onClick={() => handleSelect('settings')}
            title={t.settings}
            aria-current={activeRoute === 'settings' ? 'page' : undefined}
            className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              activeRoute === 'settings'
                ? 'border border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] dark:bg-zinc-900'
                : 'border border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)] dark:text-zinc-300 dark:hover:bg-zinc-900'
            } ${isSlim ? 'justify-center px-0' : ''}`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!isSlim && <span>{t.settings}</span>}
          </button>

          {isOwner && (
            <button
              type="button"
              data-testid="sidebar-owner-btn"
              onClick={() => {
                onOpenOwnerControls();
                onCloseMobile();
              }}
              title="Owner Controls"
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--t-accent)] whitespace-nowrap shrink-0 transition hover:opacity-90 dark:bg-zinc-900 ${
                isSlim ? 'justify-center px-0' : ''
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--t-gold)]" />
              {!isSlim && <span>Owner Controls</span>}
            </button>
          )}

          <button
            type="button"
            data-testid="sidebar-account-btn"
            onClick={() => {
              onOpenAccount();
              onCloseMobile();
            }}
            title={user ? user.email || user.displayName || t.account : t.signInGoogle}
            className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 py-2 text-left text-xs transition hover:border-[var(--t-gold)] dark:border-zinc-800 dark:bg-zinc-900 ${
              isSlim ? 'justify-center px-0' : ''
            }`}
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Google avatar'}
                referrerPolicy="no-referrer"
                className="h-7 w-7 shrink-0 rounded-lg border border-[var(--t-border)] object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-soft)] text-[11px] font-semibold text-[var(--t-accent)] dark:border-zinc-700 dark:bg-zinc-800">
                {(user?.displayName || user?.email || 'M').slice(0, 1).toUpperCase()}
              </span>
            )}
            {!isSlim && (
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[var(--t-accent)] dark:text-zinc-100">
                  {user ? user.displayName || 'Moja Account' : authReady ? t.signInGoogle : t.account}
                </p>
                <p className="truncate text-[10px] text-[var(--t-text-muted)] dark:text-zinc-400">
                  {user ? user.email || user.uid.slice(0, 12) : 'Isolated private workspace'}
                </p>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Collapsible Rail */}
      <aside
        aria-label="Workspace sidebar"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[var(--t-border)] dark:border-zinc-800 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        >
          <aside
            aria-label="Mobile workspace sidebar"
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[280px] max-w-[85vw] border-r border-[var(--t-border)] shadow-xl dark:border-zinc-800"
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
