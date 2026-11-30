import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  Eye,
  ArrowRight,
  BookmarkPlus,
  Trash2,
  SearchX,
  LayoutTemplate,
} from 'lucide-react';
import { MindMapTemplate, ProjectItem, TemplateCategory } from '../../types/workspace';
import { BUILT_IN_TEMPLATES, TEMPLATE_CATEGORIES } from '../../data/mindMapTemplates';
import { NODE_COLOR_PALETTE } from '../editor/mindMapTheme';
import { TemplateGraphPreview, TemplateIcon } from './TemplateGraphPreview';
import { TemplatePreviewModal } from './TemplatePreviewModal';

interface TemplateLibraryViewProps {
  userTemplates: MindMapTemplate[];
  userProjects: ProjectItem[];
  globalSearchQuery: string;
  onUseTemplate: (template: MindMapTemplate) => void;
  onOpenSaveTemplate: () => void;
  onDeleteUserTemplate: (template: MindMapTemplate) => Promise<void>;
}

export const TemplateLibraryView: React.FC<TemplateLibraryViewProps> = ({
  userTemplates,
  userProjects,
  globalSearchQuery,
  onUseTemplate,
  onOpenSaveTemplate,
  onDeleteUserTemplate,
}) => {
  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | TemplateCategory>('All');
  const [previewTarget, setPreviewTarget] = useState<MindMapTemplate | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const effectiveSearch = (localSearch || globalSearchQuery).trim().toLowerCase();

  const allTemplates = useMemo(
    () => [...userTemplates, ...BUILT_IN_TEMPLATES],
    [userTemplates]
  );

  const filteredTemplates = useMemo(() => {
    return allTemplates.filter((tpl) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        (selectedCategory === 'My Templates'
          ? Boolean(tpl.isCustom) || tpl.category === 'My Templates'
          : tpl.category === selectedCategory);

      if (!matchesCategory) return false;
      if (!effectiveSearch) return true;

      const haystack = [
        tpl.title,
        tpl.description,
        tpl.category,
        tpl.centralTopic,
        ...tpl.mindMapData.nodes.map((n) => n.data.label),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(effectiveSearch);
    });
  }, [allTemplates, selectedCategory, effectiveSearch]);

  const mindMapProjectsCount = useMemo(
    () => userProjects.filter((p) => p.type === 'mindmap').length,
    [userProjects]
  );

  const handleDeleteCustom = async (tpl: MindMapTemplate) => {
    setDeletingId(tpl.id);
    try {
      await onDeleteUserTemplate(tpl);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
            Template Library
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl leading-relaxed">
            Start with a proven visual framework or reuse one of your saved mind maps. Every
            template opens as a fully editable project.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSaveTemplate}
          disabled={mindMapProjectsCount === 0}
          title={
            mindMapProjectsCount === 0
              ? 'Create a Mind Map first to save it as a template'
              : 'Save an existing Mind Map as a reusable template'
          }
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] disabled:opacity-45 border border-white/[0.1] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
        >
          <BookmarkPlus className="w-4 h-4 text-[#2196F3]" />
          <span>Save Map as Template</span>
        </button>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-[#7B8196] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search templates by name or topic..."
            aria-label="Search templates"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#191B24] border border-white/[0.08] text-sm text-white placeholder-[#7B8196] focus:outline-none focus:border-[#2196F3] transition-colors"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => setLocalSearch('')}
              aria-label="Clear template search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.08]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Segmented Filter */}
        <div
          role="group"
          aria-label="Filter templates by category"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#191B24] border border-white/[0.07]"
        >
          {TEMPLATE_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            const customCount = category === 'My Templates' ? userTemplates.length : null;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#20232E] text-white border border-white/[0.09]'
                    : 'text-[#8E94A8] hover:text-white border border-transparent'
                }`}
              >
                <span>{category}</span>
                {customCount !== null && customCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#64B5F6]">
                    {customCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#8E94A8]">
        <span>
          Showing{' '}
          <span className="font-mono tabular-nums text-[#D1D5DB]">
            {filteredTemplates.length}
          </span>{' '}
          {filteredTemplates.length === 1 ? 'template' : 'templates'}
        </span>
        {selectedCategory !== 'All' && (
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="text-[#2196F3] hover:text-[#64B5F6] font-medium"
          >
            Reset filter
          </button>
        )}
      </div>

      {/* Template Grid or Empty State */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-2xl bg-[#191B24] border border-dashed border-white/[0.12] px-6 py-12 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#20232E] border border-white/[0.08] flex items-center justify-center text-[#2196F3]">
            {selectedCategory === 'My Templates' && !effectiveSearch ? (
              <LayoutTemplate className="w-6 h-6" />
            ) : (
              <SearchX className="w-6 h-6" />
            )}
          </div>

          {selectedCategory === 'My Templates' && !effectiveSearch ? (
            <>
              <div className="space-y-1.5">
                <h2 className="font-display text-base font-semibold text-white">
                  No custom templates saved yet
                </h2>
                <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
                  Save any of your existing Mind Maps as a custom template to reuse your layout
                  and branch structure anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] text-sm font-medium text-white"
                >
                  Browse Built-In Templates
                </button>
                {mindMapProjectsCount > 0 && (
                  <button
                    type="button"
                    onClick={onOpenSaveTemplate}
                    className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Save Map as Template</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <h2 className="font-display text-base font-semibold text-white">
                  No matching templates found
                </h2>
                <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
                  Try clearing your search or switching back to all template categories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  setSelectedCategory('All');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] text-sm font-medium text-white"
              >
                Show All Templates
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((template) => {
            const accentHex = NODE_COLOR_PALETTE[template.accentColor]?.hex ?? '#2196F3';
            const isDeleting = deletingId === template.id;

            return (
              <article
                key={template.id}
                className="group rounded-2xl bg-[#20232E] border border-white/[0.07] hover:border-white/[0.18] transition-colors flex flex-col overflow-hidden"
              >
                {/* Interactive Preview Trigger */}
                <button
                  type="button"
                  onClick={() => setPreviewTarget(template)}
                  aria-label={`Preview ${template.title} template`}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2196F3]"
                >
                  <TemplateGraphPreview
                    mindMapData={template.mindMapData}
                    accentColor={template.accentColor}
                    centralTopic={template.centralTopic}
                  />
                </button>

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            backgroundColor: `${accentHex}1F`,
                            borderColor: `${accentHex}45`,
                            color: accentHex,
                          }}
                        >
                          <TemplateIcon icon={template.icon} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display text-[15px] font-semibold text-white truncate">
                            {template.title}
                          </h2>
                          <p className="mt-0.5 text-xs text-[#8E94A8] truncate">
                            {template.isCustom ? 'Saved by You' : template.category}
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{template.nodeCount} nodes</span>
                          </p>
                        </div>
                      </div>

                      {template.isCustom && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteCustom(template)}
                          aria-label={`Delete ${template.title} template`}
                          title="Delete custom template"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-red-300 hover:bg-red-500/10 transition-colors shrink-0 disabled:opacity-40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#A1A6B8] leading-relaxed line-clamp-3">
                      {template.description}
                    </p>
                  </div>

                  {/* Card Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreviewTarget(template)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onUseTemplate(template)}
                      className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <span>Use Template</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Template Preview Modal */}
      <TemplatePreviewModal
        template={previewTarget}
        onUseTemplate={onUseTemplate}
        onDeleteTemplate={previewTarget?.isCustom ? handleDeleteCustom : undefined}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
