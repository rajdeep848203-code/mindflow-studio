import React, { useEffect, useState } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  Eye,
  Lock,
  Globe,
  RefreshCw,
  Loader2,
  AlertCircle,
  LogIn,
  ShieldCheck,
  WifiOff,
  RotateCcw,
} from 'lucide-react';
import { ProjectItem } from '../../types/workspace';

interface ShareModalProps {
  isOpen: boolean;
  project: ProjectItem | null;
  isAuthenticated: boolean;
  isFirebaseConfigured: boolean;
  isOnline: boolean;
  onClose: () => void;
  onEnableShare: (project: ProjectItem) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onToggleShare: (
    project: ProjectItem,
    enabled: boolean
  ) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onRegenerateShare: (project: ProjectItem) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onSyncSnapshot: (project: ProjectItem) => Promise<void>;
  onOpenAuth: () => void;
  onPreviewShare: (shareId: string) => void;
}

export function buildShareUrl(shareId: string): string {
  if (typeof window === 'undefined') return `?share=${encodeURIComponent(shareId)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('share', shareId);
  return url.toString();
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  project,
  isAuthenticated,
  isFirebaseConfigured,
  isOnline,
  onClose,
  onEnableShare,
  onToggleShare,
  onRegenerateShare,
  onSyncSnapshot,
  onOpenAuth,
  onPreviewShare,
}) => {
  const [busyAction, setBusyAction] = useState<
    'enable' | 'toggle' | 'regenerate' | 'refresh' | null
  >(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setStatusMessage(null);
      setCopied(false);
      setBusyAction(null);
    }
  }, [isOpen, project?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyAction) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, busyAction, onClose]);

  if (!isOpen || !project) return null;

  const hasShareLink = Boolean(project.shareId);
  const isShareEnabled = Boolean(project.shareId && project.shareEnabled);
  const shareUrl = project.shareId ? buildShareUrl(project.shareId) : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. Please select and copy the link manually.');
    }
  };

  const handleCreateOrEnable = async () => {
    if (!isOnline) {
      setError('Internet connection is required to publish a cloud share link.');
      return;
    }
    setBusyAction('enable');
    setError(null);
    setStatusMessage(null);
    try {
      await onEnableShare(project);
      setStatusMessage('Read-only share link is active.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create share link. Please try again.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggle = async (nextEnabled: boolean) => {
    if (!isOnline) {
      setError('Internet connection is required to change sharing permissions.');
      return;
    }
    setBusyAction('toggle');
    setError(null);
    setStatusMessage(null);
    try {
      await onToggleShare(project, nextEnabled);
      setStatusMessage(
        nextEnabled
          ? 'Read-only sharing re-enabled.'
          : 'Sharing disabled. Existing links can no longer access this project.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update sharing permissions.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRegenerate = async () => {
    if (!isOnline) {
      setError('Internet connection is required to regenerate a share link.');
      return;
    }
    setBusyAction('regenerate');
    setError(null);
    setStatusMessage(null);
    try {
      await onRegenerateShare(project);
      setCopied(false);
      setStatusMessage('New share link generated. Previous link has been revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate share link.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshSnapshot = async () => {
    if (!isOnline) {
      setError('Internet connection is required to update the shared snapshot.');
      return;
    }
    setBusyAction('refresh');
    setError(null);
    setStatusMessage(null);
    try {
      await onSyncSnapshot(project);
      setStatusMessage('Shared snapshot updated with your latest changes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh shared snapshot.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={() => !busyAction && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Mobile drag handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#2196F3]/15 border border-[#2196F3]/30 flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <h3
                id="share-modal-title"
                className="font-display text-base font-semibold text-white truncate"
              >
                Share Project
              </h3>
              <p className="text-xs text-[#9CA3AF] truncate">{project.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !busyAction && onClose()}
            disabled={Boolean(busyAction)}
            aria-label="Close share dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {!isFirebaseConfigured ? (
            <div className="rounded-2xl bg-[#191B24] border border-amber-500/30 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-display text-sm font-semibold text-white">
                    Firebase Cloud Configuration Required
                  </p>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    Real share links require an active Firebase project with Cloud Firestore and
                    Firebase Authentication configured in <code className="text-amber-200">firebase-applet-config.json</code>.
                  </p>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Configure Firebase credentials and deploy <code className="text-[#D1D5DB]">firestore.rules</code> before creating public read-only links.
                  </p>
                </div>
              </div>
            </div>
          ) : !isAuthenticated ? (
            <div className="rounded-2xl bg-[#191B24] border border-[#2196F3]/30 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-[#2196F3] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-display text-sm font-semibold text-white">
                    Sign In Required for Cloud Sharing
                  </p>
                  <p className="text-xs text-[#D1D5DB] leading-relaxed">
                    Share links are stored and permission-checked in Cloud Firestore so you retain
                    ownership and can enable, update, or disable links anytime. Local-only projects
                    cannot be shared without signing in.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#20232E] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-xs font-medium text-white transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In to Share</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {!isOnline && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-3 text-xs text-amber-200"
                >
                  <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    You appear to be offline. Reconnect to the internet to enable, disable, or update
                    cloud share permissions.
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-3 text-xs text-red-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-3 text-xs text-emerald-200"
                >
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Sharing Status & Control Card */}
              <div className="rounded-2xl bg-[#191B24] border border-white/[0.08] p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {isShareEnabled ? (
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4 text-emerald-400" />
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4 text-[#9CA3AF]" />
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-semibold text-white">
                          {isShareEnabled
                            ? 'Read-Only Link Active'
                            : hasShareLink
                              ? 'Sharing Disabled'
                              : 'Private Project'}
                        </span>
                      </div>
                      <p className="text-xs text-[#9CA3AF] leading-relaxed">
                        {isShareEnabled
                          ? 'Anyone with this link can view a read-only copy of this project.'
                          : hasShareLink
                            ? 'Public access is currently turned off. Existing links return unavailable.'
                            : 'Only your account can access this project right now.'}
                      </p>
                    </div>
                  </div>

                  {hasShareLink && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction) || !isOnline}
                      onClick={() => void handleToggle(!isShareEnabled)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors shrink-0 disabled:opacity-50 ${
                        isShareEnabled
                          ? 'bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-200'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200'
                      }`}
                    >
                      {busyAction === 'toggle' ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating...</span>
                        </span>
                      ) : isShareEnabled ? (
                        'Disable Sharing'
                      ) : (
                        'Enable Sharing'
                      )}
                    </button>
                  )}
                </div>

                {!hasShareLink ? (
                  <button
                    type="button"
                    disabled={Boolean(busyAction) || !isOnline}
                    onClick={() => void handleCreateOrEnable()}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-50 text-sm font-medium text-white transition-colors"
                  >
                    {busyAction === 'enable' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Share Link...</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>Create Read-Only Share Link</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="space-y-3 pt-1 border-t border-white/[0.06]">
                    <div>
                      <label
                        htmlFor="share-link-input"
                        className="block text-[11px] font-medium text-[#9CA3AF] mb-1.5"
                      >
                        Shareable Link (Read-Only)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="share-link-input"
                          type="text"
                          readOnly
                          value={shareUrl}
                          onFocus={(e) => e.currentTarget.select()}
                          className={`flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#101116] border border-white/[0.1] text-xs font-mono focus:outline-none focus:border-[#2196F3] ${
                            isShareEnabled ? 'text-[#E5E7EB]' : 'text-[#6B7280] line-through'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopy()}
                          disabled={!isShareEnabled}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-40 text-xs font-medium text-white inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isShareEnabled && project.shareId && (
                        <button
                          type="button"
                          onClick={() => {
                            const id = project.shareId;
                            if (id) {
                              onClose();
                              onPreviewShare(id);
                            }
                          }}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#20232E] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-white transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>Preview Read-Only</span>
                        </button>
                      )}

                      {isShareEnabled && (
                        <button
                          type="button"
                          disabled={Boolean(busyAction) || !isOnline}
                          onClick={() => void handleRefreshSnapshot()}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#20232E] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white disabled:opacity-45 transition-colors"
                        >
                          {busyAction === 'refresh' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5 text-[#9CA3AF]" />
                          )}
                          <span>Sync Snapshot</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={Boolean(busyAction) || !isOnline}
                        onClick={() => void handleRegenerate()}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#20232E] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white disabled:opacity-45 transition-colors"
                      >
                        {busyAction === 'regenerate' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5 text-[#9CA3AF]" />
                        )}
                        <span>Regenerate Link</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Privacy & Security Summary */}
              <div className="flex items-start gap-2.5 rounded-xl bg-[#191B24]/70 border border-white/[0.06] px-3.5 py-3 text-xs text-[#9CA3AF]">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Viewers receive read-only access to this project snapshot only. Your account
                  email, profile details, and other workspace projects are never exposed.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
