import React, { useEffect, useState } from 'react';
import {
  Network,
  GitBranch,
  List,
  X,
  ArrowLeft,
  ChevronRight,
  Keyboard,
  AlertCircle,
} from 'lucide-react';
import {
  CreateProjectInput,
  CreationMode,
  ListFormat,
  MindMapLayout,
  OrgChartOrientation,
} from '../types/workspace';

interface CreateSheetModalProps {
  isOpen: boolean;
  selectedMode: CreationMode | null;
  onSelectMode: (mode: CreationMode | null) => void;
  onCreateProject: (input: CreateProjectInput) => void;
  onClose: () => void;
}

const MENU_OPTIONS: {
  id: CreationMode;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accentText: string;
  accentBg: string;
}[] = [
  {
    id: 'mindmap',
    title: 'New Mind Map',
    subtitle: 'Radial & hierarchical canvas for visual brainstorming',
    icon: Network,
    accentText: 'text-[#2196F3]',
    accentBg: 'bg-[#2196F3]/14 border-[#2196F3]/30',
  },
  {
    id: 'orgchart',
    title: 'Org Chart',
    subtitle: 'Structured team hierarchy and reporting trees',
    icon: GitBranch,
    accentText: 'text-[#8B5CF6]',
    accentBg: 'bg-[#8B5CF6]/14 border-[#8B5CF6]/30',
  },
  {
    id: 'list',
    title: 'Create List',
    subtitle: 'Outliner and structured task breakdown',
    icon: List,
    accentText: 'text-[#38BDF8]',
    accentBg: 'bg-[#38BDF8]/14 border-[#38BDF8]/30',
  },
];

export const CreateSheetModal: React.FC<CreateSheetModalProps> = ({
  isOpen,
  selectedMode,
  onSelectMode,
  onCreateProject,
  onClose,
}) => {
  // Mind Map form state
  const [mmTitle, setMmTitle] = useState('');
  const [mmTopic, setMmTopic] = useState('');
  const [mmLayout, setMmLayout] = useState<MindMapLayout>('radial');
  const [mmDescription, setMmDescription] = useState('');

  // Org Chart form state
  const [ocTitle, setOcTitle] = useState('');
  const [ocOrgName, setOcOrgName] = useState('');
  const [ocRootRole, setOcRootRole] = useState('');
  const [ocOrientation, setOcOrientation] = useState<OrgChartOrientation>('top-down');

  // List form state
  const [listTitle, setListTitle] = useState('');
  const [listFormat, setListFormat] = useState<ListFormat>('checklist');
  const [listRawItems, setListRawItems] = useState('');

  const [formError, setFormError] = useState<string | null>(null);

  // Reset form fields when opening or switching modes
  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setMmTitle('');
    setMmTopic('');
    setMmLayout('radial');
    setMmDescription('');
    setOcTitle('');
    setOcOrgName('');
    setOcRootRole('');
    setOcOrientation('top-down');
    setListTitle('');
    setListFormat('checklist');
    setListRawItems('');
  }, [isOpen, selectedMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeOption = selectedMode
    ? MENU_OPTIONS.find((opt) => opt.id === selectedMode) ?? null
    : null;

  const handleMindMapSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mmTitle.trim()) {
      setFormError('Please enter a project title.');
      return;
    }
    if (!mmTopic.trim()) {
      setFormError('Please enter a central topic for your mind map.');
      return;
    }
    onCreateProject({
      type: 'mindmap',
      title: mmTitle.trim(),
      centralTopic: mmTopic.trim(),
      mindMapLayout: mmLayout,
      description: mmDescription.trim() || undefined,
    });
  };

  const handleOrgChartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ocTitle.trim()) {
      setFormError('Please enter an org chart title.');
      return;
    }
    if (!ocOrgName.trim()) {
      setFormError('Please enter an organization or team name.');
      return;
    }
    if (!ocRootRole.trim()) {
      setFormError('Please enter a top-level role.');
      return;
    }
    onCreateProject({
      type: 'orgchart',
      title: ocTitle.trim(),
      organizationName: ocOrgName.trim(),
      rootRole: ocRootRole.trim(),
      orgOrientation: ocOrientation,
    });
  };

  const handleListSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listTitle.trim()) {
      setFormError('Please enter a list title.');
      return;
    }
    const parsedItems = listRawItems
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    onCreateProject({
      type: 'list',
      title: listTitle.trim(),
      listFormat,
      listItems: parsedItems,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Mobile Drag Handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeOption && (
              <button
                type="button"
                onClick={() => onSelectMode(null)}
                aria-label="Back to creation options"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h3 id="create-modal-title" className="font-display text-base font-semibold text-white truncate">
              {activeOption ? activeOption.title : 'Create New'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1">
          {!activeOption ? (
            <div className="p-5 sm:p-6 space-y-2.5">
              {MENU_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onSelectMode(option.id)}
                    className="w-full flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#191B24] hover:bg-[#191B24]/80 border border-white/[0.07] hover:border-[#2196F3]/40 transition-all text-left min-h-[68px]"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${option.accentBg} ${option.accentText}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-white">{option.title}</p>
                        <p className="mt-0.5 text-xs text-[#9CA3AF] truncate">{option.subtitle}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7B8196] shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : selectedMode === 'mindmap' ? (
            <form onSubmit={handleMindMapSubmit} className="p-5 sm:p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="mm-title" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Mind Map Title <span className="text-[#2196F3]">*</span>
                </label>
                <input
                  id="mm-title"
                  type="text"
                  autoFocus
                  value={mmTitle}
                  onChange={(e) => {
                    setMmTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Product Launch Strategy"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                />
              </div>

              <div>
                <label htmlFor="mm-topic" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Central Topic <span className="text-[#2196F3]">*</span>
                </label>
                <input
                  id="mm-topic"
                  type="text"
                  value={mmTopic}
                  onChange={(e) => {
                    setMmTopic(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Q3 Launch Goals"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Layout Structure
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'radial', label: 'Radial' },
                      { id: 'tree', label: 'Tree' },
                      { id: 'logic', label: 'Logic Flow' },
                    ] as { id: MindMapLayout; label: string }[]
                  ).map((layout) => {
                    const active = mmLayout === layout.id;
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        onClick={() => setMmLayout(layout.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#2196F3]/18 border-[#2196F3] text-white'
                            : 'bg-[#191B24] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {layout.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="mm-desc" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Notes (Optional)
                </label>
                <textarea
                  id="mm-desc"
                  rows={2}
                  value={mmDescription}
                  onChange={(e) => setMmDescription(e.target.value)}
                  placeholder="Brief context or objectives..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3] resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  Create Mind Map
                </button>
              </div>
            </form>
          ) : selectedMode === 'orgchart' ? (
            <form onSubmit={handleOrgChartSubmit} className="p-5 sm:p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="oc-title" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Org Chart Title <span className="text-[#8B5CF6]">*</span>
                </label>
                <input
                  id="oc-title"
                  type="text"
                  autoFocus
                  value={ocTitle}
                  onChange={(e) => {
                    setOcTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Engineering Department Structure"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label htmlFor="oc-org" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Organization / Team Name <span className="text-[#8B5CF6]">*</span>
                </label>
                <input
                  id="oc-org"
                  type="text"
                  value={ocOrgName}
                  onChange={(e) => {
                    setOcOrgName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Core Platform Division"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <label htmlFor="oc-role" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Top-Level Role <span className="text-[#8B5CF6]">*</span>
                </label>
                <input
                  id="oc-role"
                  type="text"
                  value={ocRootRole}
                  onChange={(e) => {
                    setOcRootRole(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. VP of Engineering"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Chart Orientation
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'top-down', label: 'Top-Down Tree' },
                      { id: 'left-right', label: 'Left-to-Right' },
                    ] as { id: OrgChartOrientation; label: string }[]
                  ).map((dir) => {
                    const active = ocOrientation === dir.id;
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        onClick={() => setOcOrientation(dir.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#8B5CF6]/18 border-[#8B5CF6] text-white'
                            : 'bg-[#191B24] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {dir.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-sm font-medium text-white transition-colors shadow-lg shadow-[#8B5CF6]/20"
                >
                  Create Org Chart
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleListSubmit} className="p-5 sm:p-6 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="list-title" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  List Title <span className="text-[#38BDF8]">*</span>
                </label>
                <input
                  id="list-title"
                  type="text"
                  autoFocus
                  value={listTitle}
                  onChange={(e) => {
                    setListTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Sprint Release Checklist"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  List Format
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'checklist', label: 'Checklist' },
                      { id: 'outline', label: 'Outline' },
                      { id: 'priority', label: 'Priority' },
                    ] as { id: ListFormat; label: string }[]
                  ).map((fmt) => {
                    const active = listFormat === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setListFormat(fmt.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#38BDF8]/18 border-[#38BDF8] text-white'
                            : 'bg-[#191B24] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="list-items" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Initial Items (Optional, one per line)
                </label>
                <textarea
                  id="list-items"
                  rows={4}
                  value={listRawItems}
                  onChange={(e) => setListRawItems(e.target.value)}
                  placeholder={'Define project scope\nReview milestones\nAssign action owners'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#38BDF8] resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  Create List
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

interface InfoModalProps {
  mode: 'shortcuts' | null;
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ mode, onClose }) => {
  useEffect(() => {
    if (!mode) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, onClose]);

  if (!mode) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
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
            <Keyboard className="w-4 h-4 text-[#2196F3]" />
            <h3 className="font-display text-base font-semibold text-white">
              Keyboard Shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {[
            { keys: ['⌘', 'K'], label: 'Focus workspace search' },
            { keys: ['C'], label: 'Open Create New dialog' },
            { keys: ['['], label: 'Toggle collapsible sidebar' },
            { keys: ['Esc'], label: 'Dismiss active modal or menu' },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-2 border-b border-white/[0.06] last:border-0"
            >
              <span className="text-sm text-[#D1D5DB]">{row.label}</span>
              <div className="flex items-center gap-1">
                {row.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-2 py-1 text-xs font-mono text-white bg-[#191B24] border border-white/[0.1] rounded-lg"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
