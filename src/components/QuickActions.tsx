import React from 'react';
import { Network, GitBranch, List, ArrowUpRight, LayoutTemplate } from 'lucide-react';
import { CreationMode } from '../types/workspace';

interface QuickActionsProps {
  onSelectAction: (mode: CreationMode) => void;
  onBrowseTemplates?: () => void;
  searchQuery?: string;
}

interface ActionConfig {
  id: CreationMode;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  iconBgClass: string;
  hoverBorderClass: string;
}

const QUICK_ACTIONS: ActionConfig[] = [
  {
    id: 'mindmap',
    title: 'New Mind Map',
    description: 'Turn your ideas into visual mind maps.',
    icon: Network,
    accentClass: 'text-[#2196F3]',
    iconBgClass: 'bg-[#2196F3]/14 border-[#2196F3]/25',
    hoverBorderClass: 'hover:border-[#2196F3]/45',
  },
  {
    id: 'orgchart',
    title: 'Create Org Chart',
    description: 'Build structured organizational charts.',
    icon: GitBranch,
    accentClass: 'text-[#8B5CF6]',
    iconBgClass: 'bg-[#8B5CF6]/14 border-[#8B5CF6]/25',
    hoverBorderClass: 'hover:border-[#8B5CF6]/45',
  },
  {
    id: 'list',
    title: 'Create List',
    description: 'Organize tasks and information.',
    icon: List,
    accentClass: 'text-[#38BDF8]',
    iconBgClass: 'bg-[#38BDF8]/14 border-[#38BDF8]/25',
    hoverBorderClass: 'hover:border-[#38BDF8]/45',
  },
];

export const QuickActions: React.FC<QuickActionsProps> = ({
  onSelectAction,
  onBrowseTemplates,
  searchQuery = '',
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <section aria-labelledby="quick-actions-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id="quick-actions-heading" className="font-display text-base sm:text-lg font-semibold text-white">
          Quick Actions
        </h2>
        {onBrowseTemplates ? (
          <button
            type="button"
            onClick={onBrowseTemplates}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Browse Templates</span>
          </button>
        ) : (
          <span className="text-xs text-[#8E94A8]">Select a canvas format</span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          const matchesSearch =
            normalizedQuery.length > 0 &&
            (action.title.toLowerCase().includes(normalizedQuery) ||
              action.description.toLowerCase().includes(normalizedQuery));

          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onSelectAction(action.id)}
              className={`group relative text-left rounded-2xl bg-[#20232E] border p-5 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3] ${
                matchesSearch
                  ? 'border-[#2196F3] ring-1 ring-[#2196F3]/40'
                  : `border-white/[0.07] ${action.hoverBorderClass}`
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${action.iconBgClass} ${action.accentClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <span className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7B8196] group-hover:text-white group-hover:bg-white/[0.06] transition-colors">
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-[15px] font-semibold text-white group-hover:text-white">
                  {action.title}
                </h3>
                <p className="mt-1.5 text-sm text-[#9CA3AF] leading-relaxed">
                  {action.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
