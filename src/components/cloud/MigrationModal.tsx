import React, { useState } from 'react';
import {
  CloudUpload,
  AlertTriangle,
  Check,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import { ProjectItem } from '../../types/workspace';
import { formatLastModified } from '../../utils/projectStorage';

export type ConflictStrategy = 'skip' | 'copy' | 'overwrite';

interface MigrationModalProps {
  isOpen: boolean;
  localProjects: ProjectItem[];
  cloudProjects: ProjectItem[];
  onMigrate: (
    selectedIds: string[],
    conflictStrategy: ConflictStrategy
  ) => Promise<{ uploadedIds: string[]; failedCount: number; errorMessage?: string }>;
  onSkip: () => void;
}

export const MigrationModal: React.FC<MigrationModalProps> = ({
  isOpen,
  localProjects,
  cloudProjects,
  onMigrate,
  onSkip,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    localProjects.map((p) => p.id)
  );
  const [conflictStrategy, setConflictStrategy] = useState<ConflictStrategy>('skip');
  const [migrating, setMigrating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || localProjects.length === 0) return null;

  const cloudById = new Map(cloudProjects.map((p) => [p.id, p]));
  const conflicts = localProjects.filter((p) => cloudById.has(p.id));

  const toggleProject = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = async () => {
    if (selectedIds.length === 0) {
      onSkip();
      return;
    }
    setMigrating(true);
    setErrorMsg(null);
    try {
      const res = await onMigrate(selectedIds, conflictStrategy);
      if (res.failedCount > 0) {
        setErrorMsg(
          res.errorMessage ||
            `${res.failedCount} project(s) could not be uploaded. Unuploaded local projects remain safely preserved in your browser.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Migration failed. Your local projects were not deleted.'
      );
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-modal-title"
    >
      <div className="w-full md:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe">
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <CloudUpload className="w-5 h-5 text-[#2196F3]" />
            <h3 id="migration-modal-title" className="font-display text-base font-semibold text-white">
              Migrate Local Projects to Cloud
            </h3>
          </div>
          <button
            type="button"
            disabled={migrating}
            onClick={onSkip}
            aria-label="Close migration modal"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <p className="text-sm text-[#B4BACB] leading-relaxed">
            We found {localProjects.length} {localProjects.length === 1 ? 'project' : 'projects'} saved locally in this browser. Select which ones to upload to your cloud account. Local data is never removed until cloud saving succeeds.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {localProjects.map((proj) => {
              const checked = selectedIds.includes(proj.id);
              const cloudMatch = cloudById.get(proj.id);
              return (
                <label
                  key={proj.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#191B24] border-[#2196F3]/40'
                      : 'bg-[#191B24]/60 border-white/[0.06]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={migrating}
                    onChange={() => toggleProject(proj.id)}
                    className="mt-1 w-4 h-4 rounded border-white/20 bg-[#101116] text-[#2196F3]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-white truncate">{proj.title}</p>
                      <span className="text-[11px] font-mono text-[#8E94A8] shrink-0">
                        {formatLastModified(proj.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9CA3AF]">
                      {proj.type === 'mindmap'
                        ? `Mind Map · ${proj.mindMapData?.nodes.length ?? proj.nodeCount} nodes`
                        : proj.type === 'orgchart'
                          ? 'Org Chart'
                          : `List · ${proj.listItems?.length ?? proj.nodeCount} items`}
                    </p>
                    {cloudMatch && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Already exists in cloud (updated {formatLastModified(cloudMatch.updatedAt)})
                        </span>
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          {conflicts.length > 0 && (
            <div className="rounded-xl bg-[#191B24] border border-amber-500/25 p-3.5 space-y-2">
              <p className="text-xs font-medium text-amber-200">
                {conflicts.length} {conflicts.length === 1 ? 'project matches' : 'projects match'} an existing cloud ID. How should conflicts be handled?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'skip', label: 'Keep Cloud (Skip)' },
                    { id: 'copy', label: 'Upload as Copy' },
                    { id: 'overwrite', label: 'Overwrite Cloud' },
                  ] as { id: ConflictStrategy; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={migrating}
                    onClick={() => setConflictStrategy(opt.id)}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      conflictStrategy === opt.id
                        ? 'bg-[#2196F3]/20 border-[#2196F3] text-white'
                        : 'bg-[#101116] border-white/[0.08] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/[0.07] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            disabled={migrating}
            onClick={onSkip}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white disabled:opacity-50"
          >
            Skip for Now
          </button>
          <button
            type="button"
            disabled={migrating || selectedIds.length === 0}
            onClick={handleConfirm}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-50 text-sm font-medium text-white shadow-lg shadow-[#2196F3]/20"
          >
            {migrating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Migrate ({selectedIds.length})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
