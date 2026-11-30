import React from 'react';
import { AlertTriangle, CloudDownload, Save } from 'lucide-react';
import { ProjectItem } from '../../types/workspace';
import { formatLastModified } from '../../utils/projectStorage';

interface ConflictBannerModalProps {
  remoteProject: ProjectItem | null;
  onUseCloudVersion: () => void;
  onKeepLocalChanges: () => void;
}

export const ConflictBannerModal: React.FC<ConflictBannerModalProps> = ({
  remoteProject,
  onUseCloudVersion,
  onKeepLocalChanges,
}) => {
  if (!remoteProject) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
    >
      <div className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl p-6 space-y-4 pb-safe">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 id="conflict-modal-title" className="font-display text-base font-semibold text-white">
              Updated on Another Device
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              &ldquo;{remoteProject.title}&rdquo; changed {formatLastModified(remoteProject.updatedAt)}
            </p>
          </div>
        </div>

        <p className="text-sm text-[#D1D5DB] leading-relaxed">
          Another active session saved newer cloud changes while you were editing. Choose whether to load the latest cloud version or keep your current edits.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onKeepLocalChanges}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.1] text-sm font-medium text-white"
          >
            <Save className="w-4 h-4 text-[#8B5CF6]" />
            <span>Keep My Edits</span>
          </button>
          <button
            type="button"
            onClick={onUseCloudVersion}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white"
          >
            <CloudDownload className="w-4 h-4" />
            <span>Load Cloud Version</span>
          </button>
        </div>
      </div>
    </div>
  );
};
