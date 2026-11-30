import React, { useEffect, useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { X, ArrowRight, Trash2, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { MindMapTemplate } from '../../types/workspace';
import { MindMapNodeComponent, MindMapNodeContext } from '../editor/MindMapNode';
import { NODE_COLOR_PALETTE, toFlowEdges, toFlowNodes } from '../editor/mindMapTheme';
import { TemplateIcon } from './TemplateGraphPreview';

interface TemplatePreviewModalProps {
  template: MindMapTemplate | null;
  onUseTemplate: (template: MindMapTemplate) => void;
  onDeleteTemplate?: (template: MindMapTemplate) => void;
  onClose: () => void;
}

const NODE_TYPES = {
  mindMapNode: MindMapNodeComponent,
};

const PreviewCanvas: React.FC<{ template: MindMapTemplate }> = ({ template }) => {
  const reactFlow = useReactFlow();

  const flowNodes = useMemo(
    () => toFlowNodes(template.mindMapData.nodes),
    [template.mindMapData.nodes]
  );
  const flowEdges = useMemo(
    () => toFlowEdges(template.mindMapData.edges, flowNodes),
    [template.mindMapData.edges, flowNodes]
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

  return (
    <div className="relative h-72 sm:h-80 w-full rounded-xl overflow-hidden border border-white/[0.08] bg-[#101116]">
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
          fitView
          fitViewOptions={{ padding: 0.25, maxZoom: 0.9 }}
          minZoom={0.2}
          maxZoom={1.8}
          proOptions={{ hideAttribution: true }}
          className="bg-[#101116]"
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#2A2F42" />
        </ReactFlow>
      </MindMapNodeContext.Provider>

      <div className="absolute right-2.5 bottom-2.5 z-10 flex items-center gap-1 p-1 rounded-xl bg-[#191B24]/95 border border-white/[0.08]">
        <button
          type="button"
          onClick={() => reactFlow.zoomOut({ duration: 150 })}
          aria-label="Zoom out preview"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07]"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => reactFlow.zoomIn({ duration: 150 })}
          aria-label="Zoom in preview"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07]"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => reactFlow.fitView({ padding: 0.25, duration: 200 })}
          aria-label="Fit preview"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07]"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const TemplatePreviewModal: React.FC<TemplatePreviewModalProps> = ({
  template,
  onUseTemplate,
  onDeleteTemplate,
  onClose,
}) => {
  useEffect(() => {
    if (!template) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [template, onClose]);

  if (!template) return null;

  const accentHex = NODE_COLOR_PALETTE[template.accentColor]?.hex ?? '#2196F3';
  const branchLabels = template.mindMapData.nodes
    .filter((n) => n.data.role === 'branch')
    .map((n) => n.data.label);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 backdrop-blur-sm md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-preview-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl overflow-hidden pb-safe"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${accentHex}1F`,
                borderColor: `${accentHex}4D`,
                color: accentHex,
              }}
            >
              <TemplateIcon icon={template.icon} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="template-preview-title"
                className="font-display text-base font-semibold text-white truncate"
              >
                {template.title}
              </h3>
              <p className="text-xs text-[#9CA3AF] truncate">
                {template.category} · {template.nodeCount} nodes ·{' '}
                <span className="capitalize">{template.mindMapLayout}</span> layout
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close template preview"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          <p className="text-sm text-[#D1D5DB] leading-relaxed">{template.description}</p>

          <ReactFlowProvider>
            <PreviewCanvas key={template.id} template={template} />
          </ReactFlowProvider>

          {branchLabels.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#9CA3AF]">Included Main Branches</p>
              <p className="text-xs text-[#E5E7EB] leading-relaxed">
                {branchLabels.join('  ·  ')}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <div>
              {template.isCustom && onDeleteTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTemplate(template);
                    onClose();
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-200 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Template</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUseTemplate(template);
                }}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
              >
                <span>Use Template</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
