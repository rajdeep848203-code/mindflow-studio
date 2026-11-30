import React, { useMemo } from 'react';
import {
  BookOpen,
  Bookmark,
  Briefcase,
  CalendarCheck2,
  Cpu,
  GitFork,
  Grid2x2,
  KanbanSquare,
  Lightbulb,
  Map as MapIcon,
  Users,
} from 'lucide-react';
import { MindMapData, MindMapNodeColor, TemplateIconName } from '../../types/workspace';
import { NODE_COLOR_PALETTE } from '../editor/mindMapTheme';

export const TemplateIcon: React.FC<{
  icon: TemplateIconName;
  className?: string;
}> = ({ icon, className = 'w-5 h-5' }) => {
  switch (icon) {
    case 'book-open':
      return <BookOpen className={className} />;
    case 'kanban':
      return <KanbanSquare className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'lightbulb':
      return <Lightbulb className={className} />;
    case 'calendar':
      return <CalendarCheck2 className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'grid':
      return <Grid2x2 className={className} />;
    case 'git-fork':
      return <GitFork className={className} />;
    case 'map':
      return <MapIcon className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'bookmark':
    default:
      return <Bookmark className={className} />;
  }
};

interface TemplateGraphPreviewProps {
  mindMapData: MindMapData;
  accentColor: MindMapNodeColor;
  centralTopic: string;
}

export const TemplateGraphPreview: React.FC<TemplateGraphPreviewProps> = ({
  mindMapData,
  accentColor,
  centralTopic,
}) => {
  const layout = useMemo(() => {
    const nodes = mindMapData.nodes ?? [];
    const edges = mindMapData.edges ?? [];
    if (nodes.length === 0) {
      return { scaledNodes: [], scaledEdges: [] };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      if (n.position.x < minX) minX = n.position.x;
      if (n.position.x > maxX) maxX = n.position.x;
      if (n.position.y < minY) minY = n.position.y;
      if (n.position.y > maxY) maxY = n.position.y;
    }

    const spanX = Math.max(maxX - minX, 240);
    const spanY = Math.max(maxY - minY, 120);

    const viewW = 260;
    const viewH = 126;
    const padX = 36;
    const padY = 22;

    const scale = Math.min((viewW - padX * 2) / spanX, (viewH - padY * 2) / spanY);
    const offsetX = (viewW - spanX * scale) / 2 - minX * scale;
    const offsetY = (viewH - spanY * scale) / 2 - minY * scale;

    const posMap = new Map<string, { x: number; y: number }>();
    const scaledNodes = nodes.slice(0, 48).map((n) => {
      const x = n.position.x * scale + offsetX;
      const y = n.position.y * scale + offsetY;
      posMap.set(n.id, { x, y });
      return {
        id: n.id,
        x,
        y,
        role: n.data.role,
        color: n.data.color,
      };
    });

    const scaledEdges = edges
      .slice(0, 64)
      .filter((e) => posMap.has(e.source) && posMap.has(e.target))
      .map((e) => {
        const s = posMap.get(e.source)!;
        const t = posMap.get(e.target)!;
        const midX = (s.x + t.x) / 2;
        const path = `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} C ${midX.toFixed(1)} ${s.y.toFixed(1)}, ${midX.toFixed(1)} ${t.y.toFixed(1)}, ${t.x.toFixed(1)} ${t.y.toFixed(1)}`;
        const hex = NODE_COLOR_PALETTE[e.color ?? accentColor]?.hex ?? '#2196F3';
        return { id: e.id, path, hex };
      });

    return { scaledNodes, scaledEdges };
  }, [mindMapData, accentColor]);

  const accentHex = NODE_COLOR_PALETTE[accentColor]?.hex ?? '#2196F3';

  return (
    <div className="relative h-32 bg-[#191B24] border-b border-white/[0.06] flex items-center justify-center overflow-hidden px-3">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 45%, ${accentHex}33, transparent 70%)`,
        }}
      />

      <svg
        viewBox="0 0 260 126"
        className="relative w-full h-28 max-w-[260px]"
        aria-hidden="true"
      >
        {layout.scaledEdges.map((edge) => (
          <path
            key={edge.id}
            d={edge.path}
            fill="none"
            stroke={edge.hex}
            strokeOpacity={0.55}
            strokeWidth={1.5}
          />
        ))}

        {layout.scaledNodes.map((node) => {
          const hex = NODE_COLOR_PALETTE[node.color]?.hex ?? accentHex;
          if (node.role === 'central') {
            return (
              <g key={node.id}>
                <rect
                  x={node.x - 22}
                  y={node.y - 9}
                  width={44}
                  height={18}
                  rx={5}
                  fill={hex}
                  fillOpacity={0.28}
                  stroke={hex}
                  strokeWidth={1.4}
                />
                <line
                  x1={node.x - 12}
                  y1={node.y}
                  x2={node.x + 12}
                  y2={node.y}
                  stroke="#FFFFFF"
                  strokeOpacity={0.85}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </g>
            );
          }

          if (node.role === 'branch') {
            return (
              <rect
                key={node.id}
                x={node.x - 16}
                y={node.y - 6.5}
                width={32}
                height={13}
                rx={4}
                fill="#20232E"
                stroke={hex}
                strokeOpacity={0.85}
                strokeWidth={1.2}
              />
            );
          }

          return (
            <rect
              key={node.id}
              x={node.x - 12}
              y={node.y - 4.5}
              width={24}
              height={9}
              rx={3}
              fill="#191B24"
              stroke={hex}
              strokeOpacity={0.5}
              strokeWidth={1}
            />
          );
        })}
      </svg>

      <span className="absolute bottom-2 left-3 right-3 text-center text-[11px] font-medium text-[#9CA3AF] truncate">
        {centralTopic}
      </span>
    </div>
  );
};
