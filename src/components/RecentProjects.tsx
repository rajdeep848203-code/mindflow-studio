import React, { useState, useEffect, useRef } from 'react';
import {
  FolderOpen,
  Plus,
  LayoutGrid,
  Rows3,
  MoreVertical,
  Network,
  GitBranch,
  List,
  SearchX,
  Pencil,
  Trash2,
  Star,
  BookmarkPlus,
} from 'lucide-react';
import { CreationMode, ProjectFilter, ProjectItem } from '../types/workspace';
import { formatLastModified } from '../utils/projectStorage';

interface RecentProjectsProps {
  projects: ProjectItem[];
  searchQuery: string;
  onClearSearch: () => void;
  onOpenCreate: (mode?: CreationMode) => void;
  onSelectProject: (project: ProjectItem) => void;
  onRenameProject: (project: ProjectItem) => void;
  onDeleteProject: (project: ProjectItem) => void;
  onToggleFavorite: (id: string) => void;
  onSaveAsTemplate?: (project: ProjectItem) => void;
  title?: string;
  maxItems?: number;
  onViewAll?: () => void;
}

const FILTER_OPTIONS: { id: ProjectFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mindmap', label: 'Mind Maps' },
  { id: 'orgchart', label: 'Org Charts' },
  { id: 'list', label: 'Lists' },
];

const TYPE_ICONS: Record<CreationMode, React.ComponentType<{ className?: string }>> = {
  mindmap: Network,
  orgchart: GitBranch,
  list: List,
};

const TYPE_LABELS: Record<CreationMode, string> = {
  mindmap: 'Mind Map',
  orgchart: 'Org Chart',
  list: 'List',
};

const ProjectPreviewThumb: React.FC<{ project: ProjectItem }> = ({ project }) => {
  if (project.type === 'mindmap') {
    return (
      <div className="relative h-28 bg-[#191B24] border-b border-white/[0.06] flex items-center justify-center overflow-hidden px-4">
        <svg viewBox="0 0 200 90" className="w-44 h-20 opacity-85" aria-hidden="true">
          <path d="M100 45 L48 22 M100 45 L44 66 M100 45 L154 22 M100 45 L156 66" stroke="#2196F3" strokeOpacity="0.45" strokeWidth="1.6" />
          <rect x="20" y="14" width="38" height="14" rx="5" fill="#20232E" stroke="#2196F3" strokeOpacity="0.4" />
          <rect x="18" y="60" width="38" height="14" rx="5" fill="#20232E" stroke="#8B5CF6" strokeOpacity="0.4" />
          <rect x="142" y="14" width="38" height="14" rx="5" fill="#20232E" stroke="#2196F3" strokeOpacity="0.4" />
          <rect x="144" y="60" width="38" height="14" rx="5" fill="#20232E" stroke="#38BDF8" strokeOpacity="0.4" />
          <rect x="74" y="34" width="52" height="22" rx="7" fill="#2196F3" fillOpacity="0.2" stroke="#2196F3" strokeWidth="1.4" />
        </svg>
        {project.centralTopic && (
          <span className="absolute bottom-2 left-3 right-3 text-center text-[11px] text-[#9CA3AF] truncate">
            {project.centralTopic}
          </span>
        )}
      </div>
    );
  }

  if (project.type === 'orgchart') {
    return (
      <div className="relative h-28 bg-[#191B24] border-b border-white/[0.06] flex items-center justify-center overflow-hidden px-4">
        <svg viewBox="0 0 200 90" className="w-44 h-20 opacity-85" aria-hidden="true">
          <path d="M100 28 V44 M52 44 H148 M52 44 V58 M100 44 V58 M148 44 V58" stroke="#8B5CF6" strokeOpacity="0.45" strokeWidth="1.6" fill="none" />
          <rect x="75" y="10" width="50" height="18" rx="5" fill="#8B5CF6" fillOpacity="0.2" stroke="#8B5CF6" strokeWidth="1.4" />
          <rect x="32" y="58" width="40" height="14" rx="4" fill="#20232E" stroke="#8B5CF6" strokeOpacity="0.4" />
          <rect x="80" y="58" width="40" height="14" rx="4" fill="#20232E" stroke="#2196F3" strokeOpacity="0.4" />
          <rect x="128" y="58" width="40" height="14" rx="4" fill="#20232E" stroke="#8B5CF6" strokeOpacity="0.4" />
        </svg>
        {project.organizationName && (
          <span className="absolute bottom-2 left-3 right-3 text-center text-[11px] text-[#9CA3AF] truncate">
            {project.organizationName}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-28 bg-[#191B24] border-b border-white/[0.06] flex flex-col justify-center gap-2 px-5 overflow-hidden">
      {(project.listItems && project.listItems.length > 0
        ? project.listItems.slice(0, 3)
        : ['Structured items ready', 'Organize priorities', 'Track progress']
      ).map((line, i) => (
        <div key={`${project.id}-preview-${i}`} className="flex items-center gap-2.5 text-xs">
          <span className="w-2 h-2 rounded-full bg-[#38BDF8]/70 shrink-0" />
          <span className="text-[#9CA3AF] truncate">{line}</span>
        </div>
      ))}
    </div>
  );
};

export const RecentProjects: React.FC<RecentProjectsProps> = ({
  projects,
  searchQuery,
  onClearSearch,
  onOpenCreate,
  onSelectProject,
  onRenameProject,
  onDeleteProject,
  onToggleFavorite,
  onSaveAsTemplate,
  title = 'Recent Projects',
  maxItems,
  onViewAll,
}) => {
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [openMenuId]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredProjects = projects.filter((project) => {
    const matchesType = filter === 'all' || project.type === filter;
    const matchesQuery =
      normalizedSearch.length === 0 ||
      project.title.toLowerCase().includes(normalizedSearch) ||
      (project.centralTopic?.toLowerCase().includes(normalizedSearch) ?? false) ||
      (project.organizationName?.toLowerCase().includes(normalizedSearch) ?? false);
    return matchesType && matchesQuery;
  });

  const visibleProjects =
    typeof maxItems === 'number' ? filteredProjects.slice(0, maxItems) : filteredProjects;

  return (
    <section aria-labelledby="recent-projects-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id="recent-projects-heading" className="font-display text-base sm:text-lg font-semibold text-white">
            {title}
          </h2>
          {projects.length > 0 && (
            <span className="font-mono text-xs tabular-nums text-[#8E94A8]">
              {filteredProjects.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap max-w-full">
          {/* Type Filter Controls */}
          <div
            role="group"
            aria-label="Filter projects by type"
            className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#191B24] border border-white/[0.07] max-w-full"
          >
            {FILTER_OPTIONS.map((opt) => {
              const isActive = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#20232E] text-white border border-white/[0.08]'
                      : 'text-[#8E94A8] hover:text-white border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Grid / List View Switcher */}
          <div
            role="group"
            aria-label="Project layout view"
            className="hidden sm:inline-flex items-center p-1 rounded-xl bg-[#191B24] border border-white/[0.07]"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                viewMode === 'grid' ? 'bg-[#20232E] text-white' : 'text-[#8E94A8] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                viewMode === 'list' ? 'bg-[#20232E] text-white' : 'text-[#8E94A8] hover:text-white'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State or Populated Project Grid/List */}
      {visibleProjects.length === 0 ? (
        <div className="rounded-2xl bg-[#191B24] border border-dashed border-white/[0.12] px-5 py-9 sm:py-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#20232E] border border-white/[0.08] flex items-center justify-center text-[#2196F3]">
            {normalizedSearch || filter !== 'all' ? (
              <SearchX className="w-6 h-6" />
            ) : (
              <FolderOpen className="w-6 h-6" />
            )}
          </div>

          {normalizedSearch ? (
            <>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                No matching projects found
              </h3>
              <p className="mt-1.5 text-sm text-[#9CA3AF] max-w-md mx-auto">
                No workspace items matched &ldquo;{searchQuery}&rdquo;. Clear your search or start a new canvas.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] text-sm font-medium text-white transition-colors"
                >
                  Clear Search
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreate('mindmap')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Mind Map</span>
                </button>
              </div>
            </>
          ) : filter !== 'all' ? (
            <>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                No {TYPE_LABELS[filter]} projects yet
              </h3>
              <p className="mt-1.5 text-sm text-[#9CA3AF] max-w-md mx-auto">
                Create a new {TYPE_LABELS[filter].toLowerCase()} or switch filters to view all saved projects.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] text-sm font-medium text-white transition-colors"
                >
                  Show All
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreate(filter)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create {TYPE_LABELS[filter]}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                No projects yet. Create your first mind map!
              </h3>
              <p className="mt-1.5 text-sm text-[#9CA3AF] max-w-md mx-auto">
                Your mind maps, organizational charts, and structured lists will appear here with previews and quick actions.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onOpenCreate('mindmap')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] active:scale-[0.98] text-sm font-medium text-white transition-all shadow-lg shadow-[#2196F3]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Mind Map</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div ref={menuContainerRef} className="space-y-4">
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                : 'flex flex-col divide-y divide-white/[0.07] rounded-2xl bg-[#20232E] border border-white/[0.07]'
            }
          >
            {visibleProjects.map((project) => {
              const TypeIcon = TYPE_ICONS[project.type];
              const isMenuOpen = openMenuId === project.id;

              return (
                <div
                  key={project.id}
                  className={
                    viewMode === 'grid'
                      ? 'group rounded-2xl bg-[#20232E] border border-white/[0.07] hover:border-white/[0.18] transition-colors flex flex-col'
                      : 'px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors'
                  }
                >
                  {viewMode === 'grid' && (
                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="w-full text-left rounded-t-2xl overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2196F3]"
                    >
                      <ProjectPreviewThumb project={project} />
                    </button>
                  )}

                  <div
                    className={
                      viewMode === 'grid'
                        ? 'p-4 flex items-start justify-between gap-2'
                        : 'flex items-center gap-3 min-w-0 flex-1'
                    }
                  >
                    {viewMode === 'list' && (
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        aria-label={`Open ${project.title}`}
                        className="w-9 h-9 rounded-lg bg-[#191B24] border border-white/[0.07] flex items-center justify-center text-[#2196F3] shrink-0"
                      >
                        <TypeIcon className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3] rounded-lg"
                    >
                      <h3 className="font-display text-sm font-semibold text-white truncate">
                        {project.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-[#8E94A8] flex-wrap">
                        <span>{TYPE_LABELS[project.type]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {project.type === 'mindmap'
                            ? `${project.mindMapData?.nodes.length ?? project.nodeCount} nodes`
                            : project.type === 'list'
                              ? `${project.listItems?.length ?? project.nodeCount} items`
                              : 'Org Chart'}
                        </span>
                        {project.aiMetadata && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#A78BFA]">
                              AI · {project.aiMetadata.language}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatLastModified(project.updatedAt)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(project.id)}
                        aria-label={project.isFavorite ? `Remove ${project.title} from favorites` : `Add ${project.title} to favorites`}
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-amber-300 hover:bg-white/[0.06] transition-colors"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            project.isFavorite ? 'text-amber-400 fill-amber-400' : ''
                          }`}
                        />
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(isMenuOpen ? null : project.id)}
                          aria-label={`Options for ${project.title}`}
                          aria-expanded={isMenuOpen}
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.06] transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div
                            role="menu"
                            aria-label={`Actions for ${project.title}`}
                            className="absolute right-0 mt-1 w-44 rounded-xl bg-[#191B24] border border-white/[0.12] shadow-2xl shadow-black/60 p-1.5 z-30 space-y-0.5"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onRenameProject(project);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#8E94A8]" />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onToggleFavorite(project.id);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors"
                            >
                              <Star className="w-3.5 h-3.5 text-[#8E94A8]" />
                              <span>{project.isFavorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
                            </button>
                            {project.type === 'mindmap' && onSaveAsTemplate && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onSaveAsTemplate(project);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition-colors"
                              >
                                <BookmarkPlus className="w-3.5 h-3.5 text-[#2196F3]" />
                                <span>Save as Template</span>
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onDeleteProject(project);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {typeof maxItems === 'number' && filteredProjects.length > maxItems && onViewAll && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
              >
                View all {filteredProjects.length} projects in My Maps
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
