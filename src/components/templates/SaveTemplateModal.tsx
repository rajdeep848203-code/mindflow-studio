import React, { useEffect, useState } from 'react';
import { X, BookmarkPlus, Loader2, AlertCircle, Check } from 'lucide-react';
import {
  MindMapNodeColor,
  ProjectItem,
  TemplateCategory,
} from '../../types/workspace';
import { NODE_COLOR_PALETTE } from '../editor/mindMapTheme';

interface SaveTemplateModalProps {
  isOpen: boolean;
  sourceProject: ProjectItem | null;
  availableMindMaps?: ProjectItem[];
  onSaveTemplate: (payload: {
    sourceProject: ProjectItem;
    title: string;
    description: string;
    category: TemplateCategory;
    accentColor: MindMapNodeColor;
  }) => Promise<void>;
  onClose: () => void;
}

const SAVE_CATEGORIES: TemplateCategory[] = [
  'My Templates',
  'Education & Learning',
  'Productivity & Planning',
  'Business & Strategy',
  'Engineering & Analysis',
];

export const SaveTemplateModal: React.FC<SaveTemplateModalProps> = ({
  isOpen,
  sourceProject,
  availableMindMaps = [],
  onSaveTemplate,
  onClose,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('My Templates');
  const [accentColor, setAccentColor] = useState<MindMapNodeColor>('blue');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const resolvedProject =
    sourceProject ??
    availableMindMaps.find((p) => p.id === selectedProjectId) ??
    availableMindMaps[0] ??
    null;

  useEffect(() => {
    if (!isOpen) {
      setSaving(false);
      setError(null);
      setSavedSuccess(false);
      return;
    }

    const initial = sourceProject ?? availableMindMaps[0] ?? null;
    if (initial) {
      setSelectedProjectId(initial.id);
      setTitle(`${initial.title} Template`.slice(0, 120));
      setDescription(
        initial.description?.trim() ||
          `Reusable structure based on ${initial.centralTopic || initial.title}.`
      );
      setAccentColor(initial.themeColor ?? 'blue');
    } else {
      setSelectedProjectId('');
      setTitle('');
      setDescription('');
      setAccentColor('blue');
    }
    setCategory('My Templates');
    setError(null);
    setSavedSuccess(false);
  }, [isOpen, sourceProject, availableMindMaps]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleSelectDifferentProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    const chosen = availableMindMaps.find((p) => p.id === projectId);
    if (chosen) {
      setTitle(`${chosen.title} Template`.slice(0, 120));
      setDescription(
        chosen.description?.trim() ||
          `Reusable structure based on ${chosen.centralTopic || chosen.title}.`
      );
      setAccentColor(chosen.themeColor ?? 'blue');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedProject) {
      setError('Select a mind map project to save as a template.');
      return;
    }
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (!cleanTitle) {
      setError('Template title is required.');
      return;
    }
    if (!cleanDesc) {
      setError('Template description is required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSaveTemplate({
        sourceProject: resolvedProject,
        title: cleanTitle,
        description: cleanDesc,
        category,
        accentColor,
      });
      setSavedSuccess(true);
      window.setTimeout(() => {
        onClose();
      }, 750);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save template. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-template-title"
      onClick={() => !saving && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#2196F3]/15 border border-[#2196F3]/30 flex items-center justify-center shrink-0">
              <BookmarkPlus className="w-4 h-4 text-[#2196F3]" />
            </div>
            <h3
              id="save-template-title"
              className="font-display text-base font-semibold text-white truncate"
            >
              Save Map as Template
            </h3>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            disabled={saving}
            aria-label="Close save template dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {savedSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Template saved to your Template Library.</span>
            </div>
          )}

          {!sourceProject && (
            <div>
              <label
                htmlFor="source-mindmap-select"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Source Mind Map
              </label>
              {availableMindMaps.length === 0 ? (
                <div className="rounded-xl bg-[#191B24] border border-white/[0.08] px-3.5 py-3 text-xs text-[#9CA3AF]">
                  You do not have any Mind Map projects yet. Create a Mind Map first, then save it
                  as a reusable template.
                </div>
              ) : (
                <select
                  id="source-mindmap-select"
                  value={resolvedProject?.id ?? ''}
                  onChange={(e) => handleSelectDifferentProject(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-[#2196F3]"
                >
                  {availableMindMaps.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.title} ({proj.mindMapData?.nodes.length ?? proj.nodeCount} nodes)
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="template-title-input"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Template Name
            </label>
            <input
              id="template-title-input"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Sprint Retrospective Map"
              className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
            />
          </div>

          <div>
            <label
              htmlFor="template-desc-input"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              Description
            </label>
            <textarea
              id="template-desc-input"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Briefly describe what this template helps organize..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="template-category-select"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Category
              </label>
              <select
                id="template-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                className="w-full h-11 px-3 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-[#2196F3]"
              >
                {SAVE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-2">
                Accent Color
              </span>
              <div className="flex items-center gap-2 h-9">
                {Object.values(NODE_COLOR_PALETTE).map((swatch) => {
                  const active = accentColor === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => setAccentColor(swatch.id)}
                      aria-label={`Accent ${swatch.label}`}
                      title={swatch.label}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        active
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#20232E] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.07]">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !resolvedProject}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-50 text-sm font-medium text-white transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4" />
                  <span>Save Template</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
