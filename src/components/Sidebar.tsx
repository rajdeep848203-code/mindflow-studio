import React from 'react';
import {
  Home,
  FolderKanban,
  Star,
  User,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Wand2,
  LayoutTemplate,
} from 'lucide-react';
import { NavTab } from '../types/workspace';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCreate: () => void;
  projectCount: number;
  favoriteCount: number;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'ai', label: 'AI Assistant', icon: Wand2 },
  { id: 'maps', label: 'My Maps', icon: FolderKanban },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'profile', label: 'Profile', icon: User },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  onOpenCreate,
  projectCount,
  favoriteCount,
}) => {
  return (
    <aside
      aria-label="Workspace navigation"
      className={`hidden md:flex flex-col shrink-0 bg-[#191B24] border-r border-white/[0.07] transition-[width] duration-200 ease-out h-screen sticky top-0 z-30 ${
        collapsed ? 'w-[76px]' : 'w-[252px]'
      }`}
    >
      {/* Brand Row */}
      <div
        className={`h-16 flex items-center border-b border-white/[0.07] px-4 ${
          collapsed ? 'justify-center' : 'justify-between gap-3'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 min-w-0 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
          title="MindFlow Studio"
        >
          <BrandLogo size={34} className="shrink-0" />
          {!collapsed && (
            <span className="font-display font-semibold text-[15px] tracking-tight text-white whitespace-nowrap truncate">
              MindFlow Studio
            </span>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Create Action */}
      <div className={`px-3 pt-4 pb-2 ${collapsed ? 'flex justify-center' : ''}`}>
        <button
          type="button"
          onClick={onOpenCreate}
          title="Create new project"
          className={`flex items-center justify-center gap-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] active:scale-[0.98] text-white font-medium text-sm transition-all duration-150 shadow-lg shadow-[#2196F3]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#191B24] ${
            collapsed ? 'w-11 h-11 p-0' : 'w-full h-11 px-4'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="whitespace-nowrap">Create New</span>}
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const count =
            item.id === 'maps' ? projectCount : item.id === 'favorites' ? favoriteCount : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center rounded-xl text-sm font-medium transition-colors duration-150 min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3] ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3.5'
              } ${
                isActive
                  ? 'bg-[#2196F3]/14 text-white border border-[#2196F3]/25'
                  : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#2196F3]' : 'text-[#8E94A8]'
                  }`}
                />
                {!collapsed && <span className="whitespace-nowrap truncate">{item.label}</span>}
              </span>

              {!collapsed && count !== null && (
                <span className="font-mono text-xs tabular-nums text-[#7B8196]">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Sidebar Toggle & Workspace Footer */}
      <div className="p-3 border-t border-white/[0.07]">
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-full h-10 px-3 rounded-xl flex items-center justify-between text-xs font-medium text-[#8E94A8] hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
          >
            <span>Collapse menu</span>
            <PanelLeftClose className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-full h-10 rounded-xl flex items-center justify-center text-[#8E94A8] hover:text-white hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2196F3]"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
