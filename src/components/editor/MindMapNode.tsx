import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { StickyNote } from 'lucide-react';
import { MindMapFlowNode, NODE_COLOR_PALETTE } from './mindMapTheme';

export interface MindMapEditorNodeContextValue {
  editingNodeId: string | null;
  pendingConnectSourceId: string | null;
  totalNodesCount: number;
  readOnly?: boolean;
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, nextLabel: string) => void;
  onCancelEdit: () => void;
}

export const MindMapNodeContext = createContext<MindMapEditorNodeContextValue>({
  editingNodeId: null,
  pendingConnectSourceId: null,
  totalNodesCount: 1,
  readOnly: false,
  onStartEdit: () => {},
  onCommitEdit: () => {},
  onCancelEdit: () => {},
});

export const MindMapNodeComponent: React.FC<NodeProps<MindMapFlowNode>> = ({
  id,
  data,
  selected,
}) => {
  const {
    editingNodeId,
    pendingConnectSourceId,
    totalNodesCount,
    readOnly = false,
    onStartEdit,
    onCommitEdit,
    onCancelEdit,
  } = useContext(MindMapNodeContext);

  const isEditing = !readOnly && editingNodeId === id;
  const isConnectSource = !readOnly && pendingConnectSourceId === id;
  const [draft, setDraft] = useState(data.label);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isEditing) {
      setDraft(data.label);
      window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 10);
    }
  }, [isEditing, data.label]);

  const palette = NODE_COLOR_PALETTE[data.color] ?? NODE_COLOR_PALETTE.blue;

  const commit = () => {
    const trimmed = draft.trim();
    onCommitEdit(id, trimmed || data.label);
  };

  let containerStyle = '';
  if (data.role === 'central') {
    containerStyle =
      'bg-gradient-to-br from-[#1D4ED8] via-[#2196F3] to-[#2563EB] border-white/25 text-white shadow-xl shadow-[#2196F3]/25';
  } else if (data.role === 'branch') {
    containerStyle = `${palette.branchBg} ${palette.branchBorder} text-white backdrop-blur-sm shadow-lg shadow-black/30`;
  } else {
    containerStyle = `bg-[#191B24] ${palette.subtopicBorder} text-[#F3F4F6] shadow-md shadow-black/30`;
  }

  const selectionRing = selected
    ? `ring-2 ring-white/90 ring-offset-2 ring-offset-[#101116]`
    : isConnectSource
      ? `ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#101116]`
      : '';

  const showHint = !readOnly && data.role === 'central' && Boolean(data.hint) && totalNodesCount === 1;

  const handleClass = readOnly
    ? '!w-2 !h-2 !opacity-0 !pointer-events-none'
    : '!w-3 !h-3 !bg-[#20232E] !border-2 !border-[#2196F3] opacity-70 group-hover:opacity-100 transition-opacity';

  return (
    <div className="relative group">
      {/* 4-direction handles with ConnectionMode.Loose for flexible mind map branching */}
      <Handle id="left" type="source" position={Position.Left} isConnectable={!readOnly} className={handleClass} />
      <Handle id="right" type="source" position={Position.Right} isConnectable={!readOnly} className={handleClass} />
      <Handle id="top" type="source" position={Position.Top} isConnectable={!readOnly} className={handleClass} />
      <Handle id="bottom" type="source" position={Position.Bottom} isConnectable={!readOnly} className={handleClass} />

      <div
        onDoubleClick={(e) => {
          if (readOnly) return;
          e.stopPropagation();
          onStartEdit(id);
        }}
        className={`min-w-[156px] max-w-[240px] rounded-2xl border-[1.5px] px-4 py-3 transition-shadow duration-150 select-none ${containerStyle} ${selectionRing}`}
      >
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                commit();
              } else if (e.key === 'Escape') {
                setDraft(data.label);
                onCancelEdit();
              }
            }}
            className="nodrag nopan w-full bg-black/30 border border-white/30 rounded-lg px-2 py-1 text-sm font-display font-medium text-white focus:outline-none focus:border-white"
          />
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <span
                className={`font-display leading-snug break-words ${
                  data.role === 'central'
                    ? 'text-[15px] font-semibold'
                    : data.role === 'branch'
                      ? 'text-sm font-semibold'
                      : 'text-[13px] font-medium'
                }`}
              >
                {data.label}
              </span>
              {data.note && (
                <StickyNote
                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                    data.role === 'central' ? 'text-white/85' : 'text-[#9CA3AF]'
                  }`}
                  aria-label="Has note"
                />
              )}
            </div>

            {data.note && (
              <p
                className={`text-[11px] leading-snug line-clamp-2 ${
                  data.role === 'central' ? 'text-white/80' : 'text-[#9CA3AF]'
                }`}
              >
                {data.note}
              </p>
            )}
          </div>
        )}
      </div>

      {showHint && (
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-full mt-2.5 whitespace-nowrap text-xs text-[#8E94A8]">
          {data.hint}
        </div>
      )}
    </div>
  );
};
