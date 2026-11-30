import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  X,
  CheckCheck,
  User as UserIcon,
  SlidersHorizontal,
  Keyboard,
  Plus,
  Wand2,
  Cloud,
  CloudOff,
  Loader2,
  AlertCircle,
  LogOut,
  LogIn,
  RefreshCw,
  LayoutTemplate,
} from 'lucide-react';
import { NavTab, NotificationItem, SyncStatus } from '../types/workspace';
import { BrandLogo } from './BrandLogo';

interface TopNavBarProps {
  activeTab: NavTab;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenCreate: () => void;
  onOpenShortcuts: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  userDisplayName?: string;
  userEmail?: string | null;
  isAuthenticated: boolean;
  syncStatus: SyncStatus;
  onRetrySync?: () => void;
  onLogout?: () => void;
  onOpenAuth?: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  home: 'Dashboard',
  templates: 'Template Library',
  ai: 'AI Mind Map Generator',
  maps: 'My Maps',
  favorites: 'Favorites',
  profile: 'Profile & Workspace',
};

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeTab,
  searchQuery,
  onSearchChange,
  notifications,
  onMarkAllRead,
  onSelectTab,
  onOpenCreate,
  onOpenShortcuts,
  searchInputRef,
  userDisplayName,
  userEmail,
  isAuthenticated,
  syncStatus,
  onRetrySync,
  onLogout,
  onOpenAuth,
}) => {
  const initials = React.useMemo(() => {
    const source = (userDisplayName || userEmail || 'MF').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase() || 'MF';
  }, [userDisplayName, userEmail]);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-[#101116]/90 backdrop-blur-md border-b border-white/[0.07]">
      <div className="h-[52px] md:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left Zone: Brand on mobile, Page Context on desktop */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex md:hidden items-center gap-2.5 min-w-0">
            <BrandLogo size={30} className="shrink-0" />
            <span className="font-display font-semibold text-sm tracking-tight text-white whitespace-nowrap truncate">
              MindFlow Studio
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2.5 min-w-0">
            <span className="text-sm text-[#7B8196] whitespace-nowrap">Workspace</span>
            <span className="text-[#4B5166]" aria-hidden="true">/</span>
            <h2 className="font-display text-[15px] font-semibold text-white whitespace-nowrap truncate">
              {TAB_TITLES[activeTab]}
            </h2>
          </div>
        </div>

        {/* Center/Right Search Bar (Desktop) */}
        <div className="hidden md:flex flex-1 max-w-md mx-4">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search maps, org charts, lists..."
              aria-label="Search projects and templates"
              className="w-full h-9.5 pl-10 pr-16 rounded-xl bg-[#191B24] border border-white/[0.08] text-sm text-white placeholder-[#7B8196] focus:outline-none focus:border-[#2196F3] focus:ring-1 focus:ring-[#2196F3] transition-colors"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.08]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden lg:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-mono text-[#7B8196] bg-[#20232E] border border-white/[0.08] rounded-md pointer-events-none">
                ⌘K
              </kbd>
            )}
          </div>
        </div>

        {/* Right Actions Zone */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Cloud Sync Status */}
          <div className="hidden sm:flex items-center">
            {syncStatus === 'syncing' ? (
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#191B24] border border-white/[0.07] text-xs text-[#9CA3AF] whitespace-nowrap"
              >
                <Loader2 className="w-3.5 h-3.5 text-[#2196F3] animate-spin" />
                <span>Syncing...</span>
              </span>
            ) : syncStatus === 'synced' ? (
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#191B24] border border-white/[0.07] text-xs text-emerald-300 whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                <span>Synced</span>
              </span>
            ) : syncStatus === 'failed' ? (
              <button
                type="button"
                onClick={onRetrySync}
                title="Retry cloud synchronization"
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs text-red-200 whitespace-nowrap transition-colors"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                <span>Sync Failed</span>
                <RefreshCw className="w-3 h-3" />
              </button>
            ) : syncStatus === 'offline' ? (
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 whitespace-nowrap"
              >
                <CloudOff className="w-3.5 h-3.5 text-amber-400" />
                <span>Offline</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#191B24] hover:bg-white/[0.06] border border-white/[0.08] text-xs text-[#9CA3AF] hover:text-white whitespace-nowrap transition-colors"
              >
                <CloudOff className="w-3.5 h-3.5 text-[#8E94A8]" />
                <span>Local Only</span>
              </button>
            )}
          </div>

          {/* Mobile AI Assistant Shortcut */}
          <button
            type="button"
            onClick={() => onSelectTab('ai')}
            aria-label="Open AI Mind Map Generator"
            className={`md:hidden min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors ${
              activeTab === 'ai'
                ? 'text-[#A78BFA] bg-[#8B5CF6]/15'
                : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Wand2 className="w-5 h-5" />
          </button>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label="Toggle search"
            aria-expanded={mobileSearchOpen}
            className="md:hidden min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          {/* Desktop Quick Create */}
          <button
            type="button"
            onClick={onOpenCreate}
            className="hidden sm:inline-flex md:hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Map</span>
          </button>

          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              aria-expanded={notifOpen}
              className="relative min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
            >
              <Bell className="w-[19px] h-[19px]" />
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 md:top-2 md:right-2 w-2 h-2 rounded-full bg-[#2196F3]" />
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Notifications"
                className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#20232E] border border-white/[0.1] shadow-2xl shadow-black/50 overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-white">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark read</span>
                    </button>
                  )}
                </div>
                <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`px-4 py-3 text-left transition-colors ${
                        notif.read ? 'opacity-70' : 'bg-[#2196F3]/[0.05]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-white">{notif.title}</p>
                        <span className="text-[11px] font-mono text-[#7B8196] shrink-0">
                          {notif.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed">{notif.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Profile Avatar & Compact Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
              className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl flex items-center justify-center hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2196F3]/25 to-[#8B5CF6]/25 border border-white/15 text-xs font-display font-semibold text-white flex items-center justify-center select-none">
                {initials}
              </span>
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Workspace menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#20232E] border border-white/[0.1] shadow-2xl shadow-black/50 overflow-hidden z-50"
              >
                <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2196F3]/25 to-[#8B5CF6]/25 border border-white/15 text-xs font-display font-semibold text-white flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {isAuthenticated ? userDisplayName || 'MindFlow User' : 'Local Workspace'}
                    </p>
                    <p className="text-[11px] text-[#8E94A8] truncate">
                      {isAuthenticated && userEmail ? userEmail : 'Offline browser storage'}
                    </p>
                  </div>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTab('profile');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors min-h-[38px]"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#8E94A8]" />
                    <span>Profile &amp; Account</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTab('maps');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors min-h-[38px]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#8E94A8]" />
                    <span>My Maps</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTab('templates');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors min-h-[38px]"
                  >
                    <LayoutTemplate className="w-3.5 h-3.5 text-[#8E94A8]" />
                    <span>Template Library</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenShortcuts();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors min-h-[38px]"
                  >
                    <Keyboard className="w-3.5 h-3.5 text-[#8E94A8]" />
                    <span>Keyboard Shortcuts</span>
                  </button>
                  {isAuthenticated && onLogout ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10 transition-colors min-h-[38px]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  ) : (
                    onOpenAuth && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          onOpenAuth();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#64B5F6] hover:text-white hover:bg-[#2196F3]/15 transition-colors min-h-[38px]"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign In for Cloud Sync</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Mobile Search Strip */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-white/[0.05] bg-[#101116]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search maps, org charts, lists..."
              aria-label="Search workspace"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#7B8196] focus:outline-none focus:border-[#2196F3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
