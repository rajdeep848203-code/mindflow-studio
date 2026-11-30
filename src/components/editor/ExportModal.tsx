import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Download,
  FileImage,
  FileText,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import { ProjectItem } from '../../types/workspace';
import { MindMapFlowEdge, MindMapFlowNode } from './mindMapTheme';
import {
  estimateExportDimensions,
  exportMindMap,
  ExportBackground,
  ExportFormat,
  ExportOptions,
  ExportOrientation,
  ExportPageSize,
  ExportResolution,
  ExportResultInfo,
} from './mindMapExporter';

interface ExportModalProps {
  isOpen: boolean;
  project: ProjectItem;
  title: string;
  getNodes: () => MindMapFlowNode[];
  getEdges: () => MindMapFlowEdge[];
  onClose: () => void;
}

const FORMAT_ITEMS: Array<{
  id: ExportFormat;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'png',
    label: 'PNG Image',
    subtitle: 'High-res raster',
    icon: FileImage,
  },
  {
    id: 'pdf',
    label: 'PDF Document',
    subtitle: 'Print-ready layout',
    icon: FileText,
  },
  {
    id: 'svg',
    label: 'SVG Vector',
    subtitle: 'Infinite scaling',
    icon: Layers,
  },
  {
    id: 'json',
    label: 'JSON Project',
    subtitle: 'Re-importable data',
    icon: Code2,
  },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  project,
  title,
  getNodes,
  getEdges,
  onClose,
}) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [orientation, setOrientation] = useState<ExportOrientation>('landscape');
  const [background, setBackground] = useState<ExportBackground>('dark');
  const [fitToPage, setFitToPage] = useState<boolean>(true);
  const [includeNotes, setIncludeNotes] = useState<boolean>(true);
  const [pageSize, setPageSize] = useState<ExportPageSize>('a4');
  const [resolution, setResolution] = useState<ExportResolution>(2);

  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<ExportResultInfo | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSuccessInfo(null);
    }
  }, [isOpen]);

  // Switch PDF default background away from transparent automatically if user switches to PDF
  useEffect(() => {
    if (format === 'pdf' && background === 'transparent') {
      setBackground('light');
    }
  }, [format, background]);

  const liveNodes = isOpen ? getNodes() : [];
  const liveEdges = isOpen ? getEdges() : [];

  const options: ExportOptions = useMemo(
    () => ({
      format,
      orientation,
      background,
      fitToPage,
      includeNotes,
      pageSize,
      resolution,
    }),
    [format, orientation, background, fitToPage, includeNotes, pageSize, resolution]
  );

  const estimatedDims = useMemo(() => {
    if (!isOpen || liveNodes.length === 0) return { width: 0, height: 0 };
    return estimateExportDimensions(liveNodes, liveEdges, options);
  }, [isOpen, liveNodes, liveEdges, options]);

  if (!isOpen) return null;

  const isVisualFormat = format === 'png' || format === 'pdf' || format === 'svg';

  const handleExport = async () => {
    const currentNodes = getNodes();
    const currentEdges = getEdges();
    if (currentNodes.length === 0 && format !== 'json') {
      setErrorMsg('Add at least one node before exporting an image or PDF.');
      return;
    }

    setExporting(true);
    setErrorMsg(null);
    setSuccessInfo(null);

    try {
      const result = await exportMindMap(project, title, currentNodes, currentEdges, options);
      setSuccessInfo(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Download className="w-4 h-4 text-[#2196F3] shrink-0" />
            <h3
              id="export-modal-title"
              className="font-display text-base font-semibold text-white truncate"
            >
              Export Mind Map
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Format Grid */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#D1D5DB]">Export Format</span>
            <div className="grid grid-cols-2 gap-2.5">
              {FORMAT_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = format === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFormat(item.id);
                      setErrorMsg(null);
                      setSuccessInfo(null);
                    }}
                    className={`min-h-[58px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center gap-3 ${
                      active
                        ? 'bg-[#2196F3]/15 border-[#2196F3] text-white'
                        : 'bg-[#191B24] border-white/[0.07] text-[#D1D5DB] hover:border-white/[0.18] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#2196F3]' : 'text-[#8E94A8]'}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.label}</p>
                      <p className="text-[11px] text-[#8E94A8] truncate">{item.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope Summary */}
          <div className="rounded-xl bg-[#191B24] border border-white/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CA3AF]">
            <span>
              Full mind map ·{' '}
              <span className="text-white font-medium tabular-nums">
                {liveNodes.length} {liveNodes.length === 1 ? 'node' : 'nodes'}
              </span>{' '}
              ·{' '}
              <span className="tabular-nums">
                {liveEdges.length} {liveEdges.length === 1 ? 'connection' : 'connections'}
              </span>
            </span>
            {format === 'png' || format === 'svg' ? (
              <span className="font-mono text-[11px] text-[#D1D5DB] tabular-nums">
                {estimatedDims.width} × {estimatedDims.height} px
              </span>
            ) : format === 'pdf' ? (
              <span className="font-mono text-[11px] text-[#D1D5DB]">
                {pageSize.toUpperCase()} · {orientation}
              </span>
            ) : (
              <span className="font-mono text-[11px] text-[#D1D5DB]">mindflow-studio/v1</span>
            )}
          </div>

          {/* Visual Export Options (PNG, PDF, SVG) */}
          {isVisualFormat && (
            <div className="space-y-4">
              {/* Background */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#D1D5DB]">Background</span>
                <div
                  className={`grid gap-2 ${format === 'pdf' ? 'grid-cols-2' : 'grid-cols-3'}`}
                >
                  {(
                    [
                      { id: 'dark', label: 'Dark Studio' },
                      { id: 'light', label: 'Light Print' },
                      ...(format !== 'pdf'
                        ? [{ id: 'transparent', label: 'Transparent' }]
                        : []),
                    ] as Array<{ id: ExportBackground; label: string }>
                  ).map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setBackground(bg.id)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                        background === bg.id
                          ? 'bg-[#2196F3] border-[#2196F3] text-white'
                          : 'bg-[#191B24] border-white/[0.08] text-[#D1D5DB] hover:text-white'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Orientation + Page Size / Resolution */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#D1D5DB]">Orientation</span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.07]">
                    {(['landscape', 'portrait'] as ExportOrientation[]).map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setOrientation(dir)}
                        className={`min-h-[36px] rounded-lg text-xs font-medium capitalize transition-colors ${
                          orientation === dir
                            ? 'bg-[#20232E] text-white border border-white/[0.12]'
                            : 'text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        {dir}
                      </button>
                    ))}
                  </div>
                </div>

                {format === 'pdf' && (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#D1D5DB]">Page Size</span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.07]">
                      {(['a4', 'letter'] as ExportPageSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setPageSize(sz)}
                          className={`min-h-[36px] rounded-lg text-xs font-medium uppercase transition-colors ${
                            pageSize === sz
                              ? 'bg-[#20232E] text-white border border-white/[0.12]'
                              : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {format === 'png' && (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-[#D1D5DB]">Resolution</span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.07]">
                      {([2, 3] as ExportResolution[]).map((res) => (
                        <button
                          key={res}
                          type="button"
                          onClick={() => setResolution(res)}
                          className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                            resolution === res
                              ? 'bg-[#20232E] text-white border border-white/[0.12]'
                              : 'text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          {res === 2 ? '2× High-Res' : '3× Ultra'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Toggles */}
              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#191B24] border border-white/[0.07]">
                <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-white">Fit to Page</p>
                    <p className="text-[11px] text-[#8E94A8]">
                      {format === 'pdf'
                        ? 'Scale the entire mind map onto a single readable page'
                        : 'Frame the entire mind map in the selected orientation ratio'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={fitToPage}
                    onChange={(e) => setFitToPage(e.target.checked)}
                    className="w-4 h-4 rounded border-white/20 bg-[#101116] text-[#2196F3] focus:ring-[#2196F3] shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer">
                  <div>
                    <p className="text-xs font-medium text-white">Include Node Notes</p>
                    <p className="text-[11px] text-[#8E94A8]">
                      Render attached supporting notes inside exported topic boxes
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={includeNotes}
                    onChange={(e) => setIncludeNotes(e.target.checked)}
                    className="w-4 h-4 rounded border-white/20 bg-[#101116] text-[#2196F3] focus:ring-[#2196F3] shrink-0"
                  />
                </label>
              </div>
            </div>
          )}

          {/* JSON Export Details */}
          {format === 'json' && (
            <div className="rounded-xl bg-[#191B24] border border-white/[0.07] p-4 space-y-2 text-xs text-[#B4BACB] leading-relaxed">
              <p className="font-medium text-white">Complete Project Backup</p>
              <p>
                Exports all nodes, coordinates, connections, branch colors, node notes, and{' '}
                {project.aiNotes ? 'AI-generated study notes' : 'project metadata'} as structured
                JSON for archiving or future import.
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successInfo && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-emerald-100">Downloaded {successInfo.filename}</p>
                <p className="text-emerald-200/80 mt-0.5">{successInfo.details}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-white/[0.08] bg-[#191B24]/60 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.07] border border-white/[0.08] text-xs font-medium text-white transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] disabled:opacity-60 text-xs font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20 whitespace-nowrap"
          >
            {exporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Export {format.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
