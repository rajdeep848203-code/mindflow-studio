import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  useReactFlow,
  type OnMoveEnd,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  GitBranch,
  List,
  Loader2,
  Lock,
  Maximize2,
  Network,
  RefreshCw,
  RotateCcw,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SharedProjectDoc } from '../../types/workspace';
import { fetchSharedProject, FetchSharedProjectResult } from '../../services/firebaseProjects';
import { MindMapNodeComponent, MindMapNodeContext } from '../editor/MindMapNode';
import { MindMapFlowEdge, MindMapFlowNode, toFlowEdges, toFlowNodes } from '../editor/mindMapTheme';
import { AiNotesView } from '../ai/AiNotesView';
import { formatLastModified } from '../../utils/projectStorage';

interface SharedProjectViewProps {
  shareId: string;
  onExitToApp: () => void;
}

const NODE_TYPES = {
  mindMapNode: MindMapNodeComponent,
};

interface SharedMindMapCanvasProps {
  project: SharedProjectDoc;
  onExitToApp: () => void;
}

const SharedMindMapCanvas: React.FC<SharedMindMapCanvasProps> = ({ project, onExitToApp }) => {
  const reactFlow = useReactFlow<MindMapFlowNode, MindMapFlowEdge>();
  const [zoomPercent, setZoomPercent] = useState(100);
  const [showAiNotesDrawer, setShowAiNotesDrawer] = useState(false);

  const flowNodes = useMemo(
    () => toFlowNodes(project.mindMapData?.nodes ?? []),
    [project.mindMapData?.nodes]
  );
  const flowEdges = useMemo(
    () => toFlowEdges(project.mindMapData?.edges ?? [], flowNodes),
    [project.mindMapData?.edges, flowNodes]
  );

  const readOnlyContext = useMemo(
    () => ({
      editingNodeId: null,
      pendingConnectSourceId: null,
      totalNodesCount: flowNodes.length,
      readOnly: true,
      onStartEdit: () => {},
      onCommitEdit: () => {},
      onCancelEdit: () => {},
    }),
    [flowNodes.length]
  );

  const handleMoveEnd: OnMoveEnd = useCallback((_event, viewport) => {
    setZoomPercent(Math.round(viewport.zoom * 100));
  }, []);

  const handleResetView = () => {
    const central = flowNodes.find((n) => n.data.role === 'central') ?? flowNodes[0];
    if (central) {
      reactFlow.setCenter(central.position.x + 90, central.position.y + 30, {
        zoom: 1,
        duration: 250,
      });
    } else {
      reactFlow.setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 250 });
    }
    setZoomPercent(100);
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#101116] text-white flex flex-col overflow-hidden overscroll-none">
      {/* Top Bar */}
      <header className="h-14 shrink-0 bg-[#191B24] border-b border-white/[0.08] px-3 sm:px-5 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitToApp}
            className="min-h-[38px] px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#9CA3AF]" />
            <span className="hidden sm:inline">MindFlow Studio</span>
            <span className="sm:hidden">App</span>
          </button>

          <div className="min-w-0 flex items-center gap-2">
            <Network className="w-4 h-4 text-[#2196F3] shrink-0 hidden sm:block" />
            <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate">
              {project.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#2196F3]/15 border border-[#2196F3]/30 text-[11px] font-medium text-[#93C5FD] whitespace-nowrap">
            <Eye className="w-3.5 h-3.5" />
            <span>Read-Only</span>
          </span>

          {project.aiNotes && (
            <button
              type="button"
              onClick={() => setShowAiNotesDrawer(true)}
              className="min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-[#8B5CF6]/30 inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span className="hidden sm:inline">AI Notes</span>
            </button>
          )}
        </div>
      </header>

      {/* Read-Only Mind Map Canvas */}
      <div className="relative flex-1 min-h-0 w-full">
        <MindMapNodeContext.Provider value={readOnlyContext}>
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            deleteKeyCode={null}
            onMoveEnd={handleMoveEnd}
            fitView
            fitViewOptions={{ padding: 0.35, maxZoom: 1 }}
            minZoom={0.25}
            maxZoom={2.2}
            proOptions={{ hideAttribution: true }}
            className="bg-[#101116]"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color="#2A2F42"
            />
          </ReactFlow>
        </MindMapNodeContext.Provider>

        {/* Bottom-Right Zoom & View Controls */}
        <div className="absolute right-3 sm:right-4 bottom-4 z-20 flex items-center gap-1 p-1.5 rounded-2xl bg-[#191B24]/95 backdrop-blur-md border border-white/[0.08] shadow-xl">
          <button
            type="button"
            onClick={() => reactFlow.zoomOut({ duration: 150 })}
            aria-label="Zoom out"
            title="Zoom Out"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="px-1.5 text-xs font-mono tabular-nums text-[#9CA3AF] min-w-[44px] text-center">
            {zoomPercent}%
          </span>

          <button
            type="button"
            onClick={() => reactFlow.zoomIn({ duration: 150 })}
            aria-label="Zoom in"
            title="Zoom In"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            onClick={() => reactFlow.fitView({ padding: 0.25, duration: 250 })}
            aria-label="Fit to screen"
            title="Fit to Screen"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset View"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Read-Only AI Notes Slide-Over Drawer */}
      {showAiNotesDrawer && project.aiNotes && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Shared Study Notes"
          onClick={() => setShowAiNotesDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-[#101116] border-l border-white/[0.1] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#191B24] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 text-[#A78BFA] shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                  {project.title} — Study Notes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAiNotesDrawer(false)}
                aria-label="Close study notes"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <AiNotesView
                notes={project.aiNotes}
                language={project.aiMetadata?.language}
                difficulty={project.aiMetadata?.difficulty}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const SharedProjectView: React.FC<SharedProjectViewProps> = ({
  shareId,
  onExitToApp,
}) => {
  const [result, setResult] = useState<FetchSharedProjectResult | null>(null);
  const [loading, setLoading] = useState(true);

  const loadShare = useCallback(async () => {
    setLoading(true);
    const res = await fetchSharedProject(shareId);
    setResult(res);
    setLoading(false);
  }, [shareId]);

  useEffect(() => {
    void loadShare();
  }, [loadShare]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#101116] text-white flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-7 h-7 text-[#2196F3] animate-spin" />
        <p className="text-sm text-[#9CA3AF]">Loading shared MindFlow project...</p>
      </div>
    );
  }

  if (!result || result.status !== 'ok') {
    const isOffline = result?.status === 'offline';
    return (
      <div className="min-h-screen bg-[#101116] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#191B24] border border-white/[0.1] p-6 sm:p-7 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-[#20232E] border border-white/[0.08] flex items-center justify-center mx-auto">
            {isOffline ? (
              <WifiOff className="w-6 h-6 text-amber-400" />
            ) : (
              <Lock className="w-6 h-6 text-[#9CA3AF]" />
            )}
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-semibold text-white">
              {isOffline ? 'Unable to Reach Cloud' : 'Shared Project Unavailable'}
            </h1>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              {isOffline
                ? 'Please check your internet connection and try again.'
                : result?.status === 'error'
                  ? result.message
                  : 'This share link does not exist or sharing has been disabled by the owner.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {isOffline && (
              <button
                type="button"
                onClick={() => void loadShare()}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.1] text-sm font-medium text-white transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExitToApp}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Open MindFlow Studio</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const shared = result.project;

  if (shared.type === 'mindmap') {
    return (
      <ReactFlowProvider>
        <SharedMindMapCanvas project={shared} onExitToApp={onExitToApp} />
      </ReactFlowProvider>
    );
  }

  // Read-only view for Org Chart and List projects
  return (
    <div className="min-h-screen bg-[#101116] text-white flex flex-col">
      <header className="h-14 shrink-0 bg-[#191B24] border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExitToApp}
          className="min-h-[38px] px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#9CA3AF]" />
          <span>MindFlow Studio</span>
        </button>

        <span className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#2196F3]/15 border border-[#2196F3]/30 text-[11px] font-medium text-[#93C5FD]">
          <Eye className="w-3.5 h-3.5" />
          <span>Read-Only</span>
        </span>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="rounded-2xl bg-[#191B24] border border-white/[0.08] p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#20232E] border border-white/[0.08] flex items-center justify-center shrink-0">
              {shared.type === 'orgchart' ? (
                <GitBranch className="w-5 h-5 text-[#8B5CF6]" />
              ) : (
                <List className="w-5 h-5 text-[#38BDF8]" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-white break-words">
                {shared.title}
              </h1>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                {shared.type === 'orgchart' ? 'Org Chart' : 'Structured List'} · Updated{' '}
                {formatLastModified(shared.updatedAt)}
              </p>
            </div>
          </div>

          {shared.description && (
            <p className="text-sm text-[#D1D5DB] leading-relaxed">{shared.description}</p>
          )}

          {shared.type === 'orgchart' && (
            <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] p-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#9CA3AF]">Organization</span>
                <span className="text-white font-medium text-right">
                  {shared.organizationName || 'Team'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#9CA3AF]">Top-Level Role</span>
                <span className="text-white text-right">{shared.rootRole || 'Lead'}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#9CA3AF]">Orientation</span>
                <span className="text-white">
                  {shared.orgOrientation === 'left-right' ? 'Left-to-Right' : 'Top-Down'}
                </span>
              </div>
            </div>
          )}

          {shared.type === 'list' && (
            <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span className="capitalize">{shared.listFormat || 'checklist'} format</span>
                <span>{shared.listItems?.length ?? 0} items</span>
              </div>
              {shared.listItems && shared.listItems.length > 0 ? (
                <ul className="space-y-2 pt-2 border-t border-white/[0.06] text-sm text-[#E5E7EB]">
                  {shared.listItems.map((item, idx) => (
                    <li key={`${shared.shareId}-item-${idx}`} className="flex items-start gap-2.5">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#38BDF8] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#7B8196]">No list items added yet.</p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
