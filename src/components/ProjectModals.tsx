import React, { useEffect, useState } from 'react';
import {
  X,
  AlertTriangle,
  Pencil,
  Trash2,
  Star,
  Network,
  GitBranch,
  List,
  AlertCircle,
  Share2,
} from 'lucide-react';
import { CreationMode, ProjectItem } from '../types/workspace';
import { formatLastModified } from '../utils/projectStorage';

interface RenameProjectModalProps {
  project: ProjectItem | null;
  onConfirm: (id: string, newTitle: string) => void;
  onClose: () => void;
}

export const RenameProjectModal: React.FC<RenameProjectModalProps> = ({
  project,
  onConfirm,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (project) {
      setTitle(project.title);
      setError(null);
    }
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  if (!project) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Project name cannot be empty.');
      return;
    }
    onConfirm(project.id, trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Pencil className="w-4 h-4 text-[#2196F3]" />
            <h3 id="rename-modal-title" className="font-display text-base font-semibold text-white">
              Rename Project
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rename modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="rename-input" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              Project Name
            </label>
            <input
              id="rename-input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors"
            >
              Save Name
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeleteProjectModalProps {
  project: ProjectItem | null;
  onConfirm: (id: string) => void;
  onClose: () => void;
}

export const DeleteProjectModal: React.FC<DeleteProjectModalProps> = ({
  project,
  onConfirm,
  onClose,
}) => {
  useEffect(() => {
    if (!project) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <h3 id="delete-modal-title" className="font-display text-base font-semibold text-white">
              Delete Project
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete confirmation"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#D1D5DB] leading-relaxed">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-white">&ldquo;{project.title}&rdquo;</span>? This
            will permanently remove it from your workspace.
          </p>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(project.id)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-medium text-white transition-colors"
            >
              Delete Project
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  onRename: (project: ProjectItem) => void;
  onDelete: (project: ProjectItem) => void;
  onToggleFavorite: (id: string) => void;
  onShare?: (project: ProjectItem) => void;
  onClose: () => void;
}

const MODE_META: Record<
  CreationMode,
  { label: string; icon: React.ComponentType<{ className?: string }>; accent: string }
> = {
  mindmap: { label: 'Mind Map', icon: Network, accent: 'text-[#2196F3]' },
  orgchart: { label: 'Org Chart', icon: GitBranch, accent: 'text-[#8B5CF6]' },
  list: { label: 'List', icon: List, accent: 'text-[#38BDF8]' },
};

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  onRename,
  onDelete,
  onToggleFavorite,
  onShare,
  onClose,
}) => {
  useEffect(() => {
    if (!project) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [project, onClose]);

  if (!project) return null;

  const meta = MODE_META[project.type];
  const Icon = meta.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Icon className={`w-4 h-4 shrink-0 ${meta.accent}`} />
            <h3 id="detail-modal-title" className="font-display text-base font-semibold text-white truncate">
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <span>{meta.label}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatLastModified(project.updatedAt)}</span>
          </div>

          {/* Type-specific saved setup summary */}
          <div className="rounded-2xl bg-[#191B24] border border-white/[0.07] p-4 space-y-2.5 text-sm">
            {project.type === 'mindmap' && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Central Topic</span>
                  <span className="text-white font-medium text-right">{project.centralTopic || project.title}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Layout</span>
                  <span className="text-white capitalize">{project.mindMapLayout || 'radial'}</span>
                </div>
                {project.description && (
                  <p className="pt-2 border-t border-white/[0.06] text-xs text-[#9CA3AF] leading-relaxed">
                    {project.description}
                  </p>
                )}
              </>
            )}

            {project.type === 'orgchart' && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Organization</span>
                  <span className="text-white font-medium text-right">{project.organizationName || 'Team'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Top-Level Role</span>
                  <span className="text-white text-right">{project.rootRole || 'Lead'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Orientation</span>
                  <span className="text-white capitalize">
                    {project.orgOrientation === 'left-right' ? 'Left-to-Right' : 'Top-Down'}
                  </span>
                </div>
              </>
            )}

            {project.type === 'list' && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8E94A8]">Format</span>
                  <span className="text-white capitalize">{project.listFormat || 'checklist'}</span>
                </div>
                <div className="pt-2 border-t border-white/[0.06]">
                  <span className="block text-xs text-[#8E94A8] mb-2">
                    Saved Items ({project.listItems?.length ?? 0})
                  </span>
                  {project.listItems && project.listItems.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-[#E5E7EB]">
                      {project.listItems.map((item, idx) => (
                        <li key={`${project.id}-item-${idx}`} className="flex items-start gap-2">
                          <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#38BDF8] shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#7B8196]">No initial items added yet.</p>
                  )}
                </div>
              </>
            )}
          </div>

          <p className="text-xs text-[#8E94A8]">
            {project.ownerId
              ? 'Synchronized with your MindFlow Studio cloud workspace.'
              : 'Saved locally in this browser.'}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(project.id)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-white transition-colors"
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    project.isFavorite ? 'text-amber-400 fill-amber-400' : 'text-[#8E94A8]'
                  }`}
                />
                <span>{project.isFavorite ? 'Starred' : 'Favorite'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRename(project);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-white transition-colors"
              >
                <Pencil className="w-3.5 h-3.5 text-[#8E94A8]" />
                <span>Rename</span>
              </button>
              {onShare && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onShare(project);
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-white transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Share</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(project);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
