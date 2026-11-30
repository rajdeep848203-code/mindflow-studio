import type { Edge, Node } from '@xyflow/react';
import {
  MindMapData,
  MindMapNodeColor,
  MindMapNodeData,
  SerializedMindMapEdge,
  SerializedMindMapNode,
} from '../../types/workspace';

export type MindMapFlowNode = Node<MindMapNodeData, 'mindMapNode'>;
export type MindMapFlowEdge = Edge;

export interface ColorPaletteEntry {
  id: MindMapNodeColor;
  label: string;
  hex: string;
  branchBg: string;
  branchBorder: string;
  subtopicBorder: string;
  ring: string;
}

export const NODE_COLOR_PALETTE: Record<MindMapNodeColor, ColorPaletteEntry> = {
  blue: {
    id: 'blue',
    label: 'Electric Blue',
    hex: '#2196F3',
    branchBg: 'bg-[#2196F3]/20',
    branchBorder: 'border-[#2196F3]/75',
    subtopicBorder: 'border-[#2196F3]/65',
    ring: 'ring-[#2196F3]/50',
  },
  violet: {
    id: 'violet',
    label: 'Violet',
    hex: '#8B5CF6',
    branchBg: 'bg-[#8B5CF6]/22',
    branchBorder: 'border-[#8B5CF6]/75',
    subtopicBorder: 'border-[#8B5CF6]/65',
    ring: 'ring-[#8B5CF6]/50',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyan',
    hex: '#06B6D4',
    branchBg: 'bg-[#06B6D4]/20',
    branchBorder: 'border-[#06B6D4]/75',
    subtopicBorder: 'border-[#06B6D4]/65',
    ring: 'ring-[#06B6D4]/50',
  },
  green: {
    id: 'green',
    label: 'Green',
    hex: '#10B981',
    branchBg: 'bg-[#10B981]/20',
    branchBorder: 'border-[#10B981]/75',
    subtopicBorder: 'border-[#10B981]/65',
    ring: 'ring-[#10B981]/50',
  },
  amber: {
    id: 'amber',
    label: 'Amber',
    hex: '#F59E0B',
    branchBg: 'bg-[#F59E0B]/20',
    branchBorder: 'border-[#F59E0B]/75',
    subtopicBorder: 'border-[#F59E0B]/65',
    ring: 'ring-[#F59E0B]/50',
  },
  rose: {
    id: 'rose',
    label: 'Rose',
    hex: '#F43F5E',
    branchBg: 'bg-[#F43F5E]/20',
    branchBorder: 'border-[#F43F5E]/75',
    subtopicBorder: 'border-[#F43F5E]/65',
    ring: 'ring-[#F43F5E]/50',
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    hex: '#64748B',
    branchBg: 'bg-[#334155]/45',
    branchBorder: 'border-[#64748B]/75',
    subtopicBorder: 'border-[#64748B]/65',
    ring: 'ring-[#64748B]/50',
  },
};

export const FIRST_LEVEL_BRANCH_COLORS: MindMapNodeColor[] = [
  'violet',
  'blue',
  'cyan',
  'green',
];

export function buildEdgeStyle(color: MindMapNodeColor = 'blue') {
  const hex = NODE_COLOR_PALETTE[color]?.hex ?? '#2196F3';
  return {
    stroke: hex,
    strokeWidth: 2,
    strokeOpacity: 0.78,
  };
}

export function toFlowNodes(serialized: SerializedMindMapNode[]): MindMapFlowNode[] {
  return serialized.map((node) => ({
    id: node.id,
    type: 'mindMapNode',
    position: { x: node.position.x, y: node.position.y },
    data: { ...node.data },
  }));
}

export function toFlowEdges(
  serialized: SerializedMindMapEdge[],
  nodes: MindMapFlowNode[]
): MindMapFlowEdge[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return serialized.map((edge) => {
    const targetNode = nodeMap.get(edge.target);
    const color = edge.color ?? targetNode?.data.color ?? 'blue';
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle ?? undefined,
      targetHandle: edge.targetHandle ?? undefined,
      type: 'default',
      style: buildEdgeStyle(color),
    };
  });
}

export function serializeMindMap(
  nodes: MindMapFlowNode[],
  edges: MindMapFlowEdge[]
): MindMapData {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: 'mindMapNode',
      position: {
        x: Math.round(n.position.x * 100) / 100,
        y: Math.round(n.position.y * 100) / 100,
      },
      data: {
        label: n.data.label,
        role: n.data.role,
        color: n.data.color,
        note: n.data.note,
        hint: n.data.hint,
      },
    })),
    edges: edges.map((e) => {
      const targetColor = nodeMap.get(e.target)?.data.color;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
        targetHandle: e.targetHandle ?? null,
        color: targetColor,
      };
    }),
  };
}
