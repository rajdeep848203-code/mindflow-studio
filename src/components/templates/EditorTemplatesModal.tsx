import React, { useEffect } from 'react';
import { LayoutTemplate, X } from 'lucide-react';
import { MindMapTemplate, ProjectItem } from '../../types/workspace';
import { TemplateLibraryView } from './TemplateLibraryView';

interface EditorTemplatesModalProps {
  isOpen: boolean;
  userTemplates: MindMapTemplate[];
  userProjects: ProjectItem[];
  onUseTemplate: (template: MindMapTemplate) => void;
  onOpenSaveTemplate: () => void;
  onDeleteUserTemplate: (template: MindMapTemplate) => Promise<void>;
  onClose: () => void;
}

export const EditorTemplatesModal: React.FC<EditorTemplatesModalProps> = ({
  isOpen,
  userTemplates,
  userProjects,
  onUseTemplate,
  onOpenSaveTemplate,
  onDeleteUserTemplate,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-templates-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-5xl h-[92dvh] md:h-[85dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#101116] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center bg-[#191B24] shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-5 py-3.5 bg-[#191B24] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#2196F3]/15 border border-[#2196F3]/30 flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-4 h-4 text-[#2196F3]" />
            </div>
            <div className="min-w-0">
              <h2
                id="editor-templates-modal-title"
                className="font-display text-sm sm:text-base font-semibold text-white truncate"
              >
                Mind Map Templates
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close templates dialog"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <TemplateLibraryView
            userTemplates={userTemplates}
            userProjects={userProjects}
            globalSearchQuery=""
            onUseTemplate={(tpl) => {
              onClose();
              onUseTemplate(tpl);
            }}
            onOpenSaveTemplate={() => {
              onClose();
              onOpenSaveTemplate();
            }}
            onDeleteUserTemplate={onDeleteUserTemplate}
          />
        </div>
      </div>
    </div>
  );
};
