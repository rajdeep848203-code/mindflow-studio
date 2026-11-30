import React from 'react';
import { Home, FolderKanban, Star, User, Plus, LayoutTemplate } from 'lucide-react';
import { NavTab } from '../types/workspace';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCreate: () => void;
}

const MOBILE_TABS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'maps', label: 'Maps', icon: FolderKanban },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'profile', label: 'Profile', icon: User },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCreate,
}) => {
  return (
    <>
      {/* Floating Action Button (Mobile) */}
      <button
        type="button"
        onClick={onOpenCreate}
        aria-label="Create new project"
        className="md:hidden fixed bottom-[76px] right-4 z-40 w-13 h-13 rounded-full bg-[#2196F3] hover:bg-[#1E88E5] active:scale-95 text-white shadow-xl shadow-[#2196F3]/35 flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#191B24]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px] items-center">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex flex-col items-center justify-center min-h-[44px] w-full gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2196F3]"
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 w-8 h-0.5 rounded-b-full bg-[#2196F3]"
                  />
                )}
                <Icon
                  className={`w-5 h-5 transition-colors ${
                    isActive ? 'text-[#2196F3]' : 'text-[#8E94A8]'
                  }`}
                />
                <span
                  className={`text-[11px] font-medium leading-none whitespace-nowrap ${
                    isActive ? 'text-white' : 'text-[#8E94A8]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
