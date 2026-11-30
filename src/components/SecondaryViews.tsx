import React, { useState, useEffect } from 'react';
import {
  Star,
  Plus,
  Bell,
  Moon,
  Keyboard,
  Shield,
  Pencil,
  Check,
  X,
  LogOut,
  LogIn,
  Cloud,
  CloudOff,
  CloudUpload,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { CreationMode, ProjectItem, SyncStatus, UserProfileDoc } from '../types/workspace';
import { RecentProjects } from './RecentProjects';

interface MapsViewProps {
  projects: ProjectItem[];
  searchQuery: string;
  onClearSearch: () => void;
  onOpenCreate: (mode?: CreationMode) => void;
  onSelectProject: (project: ProjectItem) => void;
  onRenameProject: (project: ProjectItem) => void;
  onDeleteProject: (project: ProjectItem) => void;
  onToggleFavorite: (id: string) => void;
  onSaveAsTemplate?: (project: ProjectItem) => void;
}

export const MyMapsView: React.FC<MapsViewProps> = ({
  projects,
  searchQuery,
  onClearSearch,
  onOpenCreate,
  onSelectProject,
  onRenameProject,
  onDeleteProject,
  onToggleFavorite,
  onSaveAsTemplate,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            My Maps
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            Browse and manage all your mind maps, org charts, and structured lists.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenCreate()}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      <RecentProjects
        projects={projects}
        searchQuery={searchQuery}
        onClearSearch={onClearSearch}
        onOpenCreate={onOpenCreate}
        onSelectProject={onSelectProject}
        onRenameProject={onRenameProject}
        onDeleteProject={onDeleteProject}
        onToggleFavorite={onToggleFavorite}
        onSaveAsTemplate={onSaveAsTemplate}
        title="All Saved Projects"
      />
    </div>
  );
};

interface FavoritesViewProps {
  projects: ProjectItem[];
  searchQuery: string;
  onClearSearch: () => void;
  onOpenCreate: (mode?: CreationMode) => void;
  onSelectProject: (project: ProjectItem) => void;
  onRenameProject: (project: ProjectItem) => void;
  onDeleteProject: (project: ProjectItem) => void;
  onToggleFavorite: (id: string) => void;
  onSaveAsTemplate?: (project: ProjectItem) => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  projects,
  searchQuery,
  onClearSearch,
  onOpenCreate,
  onSelectProject,
  onRenameProject,
  onDeleteProject,
  onToggleFavorite,
  onSaveAsTemplate,
}) => {
  const favorites = projects.filter((p) => p.isFavorite);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          Favorites
        </h1>
        <p className="mt-1.5 text-sm text-[#9CA3AF]">
          Pin your most frequently referenced maps and charts for instant access.
        </p>
      </div>

      {favorites.length === 0 ? (
        <div className="rounded-2xl bg-[#191B24] border border-dashed border-white/[0.12] px-6 py-12 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#20232E] border border-white/[0.08] flex items-center justify-center text-[#8B5CF6]">
            <Star className="w-6 h-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-semibold text-white">
            No favorites yet
          </h2>
          <p className="mt-1.5 text-sm text-[#9CA3AF] max-w-md mx-auto">
            Click the star icon on any saved mind map, org chart, or list to pin it here.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => onOpenCreate('mindmap')}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Map</span>
            </button>
          </div>
        </div>
      ) : (
        <RecentProjects
          projects={favorites}
          searchQuery={searchQuery}
          onClearSearch={onClearSearch}
          onOpenCreate={onOpenCreate}
          onSelectProject={onSelectProject}
          onRenameProject={onRenameProject}
          onDeleteProject={onDeleteProject}
          onToggleFavorite={onToggleFavorite}
          onSaveAsTemplate={onSaveAsTemplate}
          title="Starred Maps"
        />
      )}
    </div>
  );
};

interface ProfileViewProps {
  onOpenShortcuts: () => void;
  userProfile: UserProfileDoc | null;
  isAuthenticated: boolean;
  syncStatus: SyncStatus;
  syncErrorMessage?: string | null;
  localPendingMigrationCount: number;
  onUpdateDisplayName: (newName: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenAuth: () => void;
  onOpenMigrationModal: () => void;
  onRetrySync: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onOpenShortcuts,
  userProfile,
  isAuthenticated,
  syncStatus,
  syncErrorMessage,
  localPendingMigrationCount,
  onUpdateDisplayName,
  onLogout,
  onOpenAuth,
  onOpenMigrationModal,
  onRetrySync,
}) => {
  const [compactCards, setCompactCards] = useState(false);
  const [digestAlerts, setDigestAlerts] = useState(true);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userProfile?.displayName ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(userProfile?.displayName ?? '');
  }, [userProfile?.displayName]);

  const initials = React.useMemo(() => {
    const source = (userProfile?.displayName || userProfile?.email || 'MF').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase() || 'MF';
  }, [userProfile?.displayName, userProfile?.email]);

  const formattedCreatedAt = React.useMemo(() => {
    if (!userProfile?.createdAt) return null;
    const d = new Date(userProfile.createdAt);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [userProfile?.createdAt]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) {
      setNameError('Display name must be at least 2 characters.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    setNameFeedback(null);
    try {
      await onUpdateDisplayName(trimmed);
      setEditingName(false);
      setNameFeedback('Display name updated.');
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Failed to update display name.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          Profile &amp; Account
        </h1>
        <p className="mt-1.5 text-sm text-[#9CA3AF]">
          Manage your account profile, cloud synchronization, and workspace preferences.
        </p>
      </div>

      {/* User Account Card */}
      <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#2196F3]/25 to-[#8B5CF6]/25 border border-white/15 flex items-center justify-center font-display text-xl font-semibold text-white shrink-0 select-none">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              {isAuthenticated && userProfile ? (
                <>
                  {editingName ? (
                    <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        value={nameDraft}
                        onChange={(e) => {
                          setNameDraft(e.target.value);
                          if (nameError) setNameError(null);
                        }}
                        aria-label="Edit display name"
                        className="h-9 px-3 rounded-lg bg-[#101116] border border-[#2196F3] text-sm font-medium text-white focus:outline-none w-52 max-w-full"
                      />
                      <button
                        type="submit"
                        disabled={savingName}
                        aria-label="Save display name"
                        className="min-w-[36px] min-h-[36px] px-2.5 rounded-lg bg-[#2196F3] hover:bg-[#1E88E5] text-white inline-flex items-center justify-center gap-1 text-xs font-medium disabled:opacity-60"
                      >
                        {savingName ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingName}
                        onClick={() => {
                          setEditingName(false);
                          setNameDraft(userProfile.displayName);
                          setNameError(null);
                        }}
                        aria-label="Cancel display name edit"
                        className="min-w-[36px] min-h-[36px] px-2.5 rounded-lg bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs text-[#9CA3AF] hover:text-white inline-flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="font-display text-lg font-semibold text-white truncate">
                        {userProfile.displayName}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingName(true);
                          setNameFeedback(null);
                          setNameError(null);
                        }}
                        aria-label="Edit display name"
                        title="Edit display name"
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="text-sm text-[#9CA3AF] truncate">{userProfile.email}</p>
                  {formattedCreatedAt && (
                    <p className="mt-1 text-xs text-[#7B8196]">
                      Member since {formattedCreatedAt}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h2 className="font-display text-lg font-semibold text-white">Local Workspace</h2>
                  <p className="text-sm text-[#9CA3AF]">Projects stored only on this browser</p>
                  <p className="mt-1 text-xs text-[#7B8196]">
                    Sign in to enable Firebase cloud backup and multi-device sync
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              <Keyboard className="w-4 h-4 text-[#2196F3]" />
              <span>Shortcuts</span>
            </button>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-medium text-red-200 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {nameError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs text-red-200">
            {nameError}
          </div>
        )}
        {nameFeedback && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 text-xs text-emerald-200">
            {nameFeedback}
          </div>
        )}
      </div>

      {/* Cloud Sync & Migration Status */}
      <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#191B24] border border-white/[0.07] flex items-center justify-center shrink-0">
            {syncStatus === 'syncing' ? (
              <Loader2 className="w-4 h-4 text-[#2196F3] animate-spin" />
            ) : syncStatus === 'synced' ? (
              <Cloud className="w-4 h-4 text-emerald-400" />
            ) : syncStatus === 'failed' ? (
              <AlertCircle className="w-4 h-4 text-red-400" />
            ) : (
              <CloudOff className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-white">
              Cloud Synchronization:{' '}
              <span className="font-semibold">
                {syncStatus === 'synced'
                  ? 'Synced'
                  : syncStatus === 'syncing'
                    ? 'Syncing...'
                    : syncStatus === 'failed'
                      ? 'Sync Failed'
                      : syncStatus === 'offline'
                        ? 'Offline (Cached Locally)'
                        : 'Local Only'}
              </span>
            </p>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              {syncErrorMessage
                ? syncErrorMessage
                : isAuthenticated
                  ? 'Projects, Mind Map nodes, edges, and AI notes sync automatically across signed-in devices.'
                  : 'Sign in with Firebase Authentication to synchronize your projects to Cloud Firestore.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAuthenticated && syncStatus === 'failed' && (
            <button
              type="button"
              onClick={onRetrySync}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-white"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Sync</span>
            </button>
          )}
          {isAuthenticated && localPendingMigrationCount > 0 && (
            <button
              type="button"
              onClick={onOpenMigrationModal}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2196F3]/15 hover:bg-[#2196F3]/25 border border-[#2196F3]/35 text-xs font-medium text-[#64B5F6]"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Migrate {localPendingMigrationCount} Local</span>
            </button>
          )}
        </div>
      </div>

      {/* Preferences List */}
      <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] divide-y divide-white/[0.07]">
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#191B24] border border-white/[0.07] flex items-center justify-center text-[#2196F3] shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Deep Charcoal Theme</p>
              <p className="text-xs text-[#9CA3AF]">Optimized high-contrast dark studio surface</p>
            </div>
          </div>
          <span className="text-xs font-mono text-[#8E94A8]">Active</span>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#191B24] border border-white/[0.07] flex items-center justify-center text-[#8B5CF6] shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Workspace Notifications</p>
              <p className="text-xs text-[#9CA3AF]">Receive updates for sync events and workspace features</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={digestAlerts}
            aria-label="Toggle workspace notifications"
            onClick={() => setDigestAlerts((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              digestAlerts ? 'bg-[#2196F3]' : 'bg-[#101116] border border-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                digestAlerts ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#191B24] border border-white/[0.07] flex items-center justify-center text-[#38BDF8] shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Compact Dashboard Density</p>
              <p className="text-xs text-[#9CA3AF]">Reduce card spacing on large desktop displays</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={compactCards}
            aria-label="Toggle compact dashboard density"
            onClick={() => setCompactCards((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              compactCards ? 'bg-[#2196F3]' : 'bg-[#101116] border border-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                compactCards ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};
