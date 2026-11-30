import { Position, getBezierPath } from '@xyflow/react';
import { jsPDF } from 'jspdf';
import { MindMapNodeColor, ProjectItem } from '../../types/workspace';
import {
  MindMapFlowEdge,
  MindMapFlowNode,
  NODE_COLOR_PALETTE,
  serializeMindMap,
} from './mindMapTheme';

export type ExportFormat = 'png' | 'pdf' | 'svg' | 'json';
export type ExportOrientation = 'landscape' | 'portrait';
export type ExportBackground = 'dark' | 'light' | 'transparent';
export type ExportPageSize = 'a4' | 'letter';
export type ExportResolution = 2 | 3;

export interface ExportOptions {
  format: ExportFormat;
  orientation: ExportOrientation;
  background: ExportBackground;
  fitToPage: boolean;
  includeNotes: boolean;
  pageSize: ExportPageSize;
  resolution: ExportResolution;
}

export interface ExportResultInfo {
  filename: string;
  details: string;
}

interface BoxDimensions {
  x: number;
  y: number;
  width: number;
  height: number;
  titleLines: string[];
  noteLines: string[];
}

interface GraphBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

const FONT_STACK =
  '"Plus Jakarta Sans", "Manrope", "Noto Sans", "Noto Sans Devanagari", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export function sanitizeFilename(title: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\-_\s]+/gi, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'mindflow-mind-map';
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(33, 150, 243, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureContext(font: string): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  const ctx = measureCanvas.getContext('2d');
  if (ctx) {
    ctx.font = font;
  }
  return ctx;
}

function measureTextWidth(text: string, fontSize: number, fontWeight: number): number {
  const ctx = getMeasureContext(`${fontWeight} ${fontSize}px ${FONT_STACK}`);
  if (ctx) {
    return ctx.measureText(text).width;
  }
  return text.length * fontSize * 0.56;
}

function wrapTextLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  fontWeight: number,
  maxLines?: number
): string[] {
  const clean = text.trim();
  if (!clean) return [];

  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let currentLine = '';
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureTextWidth(candidate, fontSize, fontWeight) <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }
        // Break extremely long unbroken tokens if needed
        if (measureTextWidth(word, fontSize, fontWeight) > maxWidth) {
          let chunk = '';
          for (const ch of Array.from(word)) {
            const nextChunk = chunk + ch;
            if (measureTextWidth(nextChunk, fontSize, fontWeight) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk = nextChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }
  }

  if (maxLines && lines.length > maxLines) {
    const sliced = lines.slice(0, maxLines);
    const last = sliced[maxLines - 1];
    sliced[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
    return sliced;
  }

  return lines;
}

function computeNodeBoxes(
  nodes: MindMapFlowNode[],
  includeNotes: boolean
): Map<string, BoxDimensions> {
  const map = new Map<string, BoxDimensions>();

  for (const node of nodes) {
    const role = node.data.role;
    const titleFontSize = role === 'central' ? 15 : role === 'branch' ? 14 : 13;
    const titleWeight = role === 'central' || role === 'branch' ? 600 : 500;
    const noteFontSize = 11;

    const maxInnerWidth = 204; // 240 maxWidth - 32px horizontal padding - tiny breathing room
    const titleLines = wrapTextLines(
      node.data.label || 'Untitled',
      maxInnerWidth,
      titleFontSize,
      titleWeight
    );
    const noteText = includeNotes ? node.data.note?.trim() ?? '' : '';
    const noteLines = noteText
      ? wrapTextLines(noteText, maxInnerWidth, noteFontSize, 400, 4)
      : [];

    const widestTitle = titleLines.reduce(
      (max, line) => Math.max(max, measureTextWidth(line, titleFontSize, titleWeight)),
      0
    );
    const widestNote = noteLines.reduce(
      (max, line) => Math.max(max, measureTextWidth(line, noteFontSize, 400)),
      0
    );

    const contentWidth = Math.max(widestTitle, widestNote);
    const computedWidth = Math.max(156, Math.min(240, Math.ceil(contentWidth + 36)));

    const titleLineHeight = Math.round(titleFontSize * 1.38);
    const noteLineHeight = 15;
    const noteGap = noteLines.length > 0 ? 6 : 0;
    const computedHeight = Math.max(
      48,
      24 + titleLines.length * titleLineHeight + noteGap + noteLines.length * noteLineHeight
    );

    const measuredW =
      typeof node.measured?.width === 'number' && node.measured.width > 0
        ? node.measured.width
        : computedWidth;
    const measuredH =
      typeof node.measured?.height === 'number' && node.measured.height > 0
        ? node.measured.height
        : computedHeight;

    const finalWidth = Math.max(computedWidth, Math.min(248, Math.ceil(measuredW)));
    const finalHeight = includeNotes
      ? Math.max(computedHeight, Math.ceil(measuredH))
      : computedHeight;

    map.set(node.id, {
      x: node.position.x,
      y: node.position.y,
      width: finalWidth,
      height: finalHeight,
      titleLines: titleLines.length > 0 ? titleLines : ['Untitled'],
      noteLines,
    });
  }

  return map;
}

function handleIdToPosition(handleId?: string | null): Position | null {
  switch (handleId) {
    case 'left':
      return Position.Left;
    case 'right':
      return Position.Right;
    case 'top':
      return Position.Top;
    case 'bottom':
      return Position.Bottom;
    default:
      return null;
  }
}

function inferHandlePositions(
  sourceBox: BoxDimensions,
  targetBox: BoxDimensions
): { sourcePos: Position; targetPos: Position } {
  const sx = sourceBox.x + sourceBox.width / 2;
  const sy = sourceBox.y + sourceBox.height / 2;
  const tx = targetBox.x + targetBox.width / 2;
  const ty = targetBox.y + targetBox.height / 2;
  const dx = tx - sx;
  const dy = ty - sy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourcePos: Position.Right, targetPos: Position.Left }
      : { sourcePos: Position.Left, targetPos: Position.Right };
  }
  return dy >= 0
    ? { sourcePos: Position.Bottom, targetPos: Position.Top }
    : { sourcePos: Position.Top, targetPos: Position.Bottom };
}

function getAnchorPoint(box: BoxDimensions, pos: Position): { x: number; y: number } {
  switch (pos) {
    case Position.Left:
      return { x: box.x, y: box.y + box.height / 2 };
    case Position.Right:
      return { x: box.x + box.width, y: box.y + box.height / 2 };
    case Position.Top:
      return { x: box.x + box.width / 2, y: box.y };
    case Position.Bottom:
      return { x: box.x + box.width / 2, y: box.y + box.height };
  }
}

function computeGraphGeometry(
  nodes: MindMapFlowNode[],
  edges: MindMapFlowEdge[],
  includeNotes: boolean
): {
  boxes: Map<string, BoxDimensions>;
  edgePaths: Array<{ id: string; d: string; stroke: string; strokeWidth: number }>;
  bounds: GraphBounds;
} {
  const boxes = computeNodeBoxes(nodes, includeNotes);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of boxes.values()) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }

  const edgePaths: Array<{ id: string; d: string; stroke: string; strokeWidth: number }> = [];

  for (const edge of edges) {
    const sourceBox = boxes.get(edge.source);
    const targetBox = boxes.get(edge.target);
    if (!sourceBox || !targetBox) continue;

    const inferred = inferHandlePositions(sourceBox, targetBox);
    const sourcePos = handleIdToPosition(edge.sourceHandle) ?? inferred.sourcePos;
    const targetPos = handleIdToPosition(edge.targetHandle) ?? inferred.targetPos;

    const start = getAnchorPoint(sourceBox, sourcePos);
    const end = getAnchorPoint(targetBox, targetPos);

    const [d] = getBezierPath({
      sourceX: start.x,
      sourceY: start.y,
      sourcePosition: sourcePos,
      targetX: end.x,
      targetY: end.y,
      targetPosition: targetPos,
    });

    const targetNode = nodeMap.get(edge.target);
    const colorKey: MindMapNodeColor = targetNode?.data.color ?? 'blue';
    const stroke =
      (typeof edge.style?.stroke === 'string' && edge.style.stroke) ||
      NODE_COLOR_PALETTE[colorKey]?.hex ||
      '#2196F3';

    edgePaths.push({
      id: edge.id,
      d,
      stroke,
      strokeWidth: 2.2,
    });

    // Expand bounds gently for curved bezier paths extending past node centers
    minX = Math.min(minX, start.x - 24, end.x - 24);
    minY = Math.min(minY, start.y - 24, end.y - 24);
    maxX = Math.max(maxX, start.x + 24, end.x + 24);
    maxY = Math.max(maxY, start.y + 24, end.y + 24);
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 480;
    maxY = 260;
  }

  const padding = 56;
  const paddedMinX = Math.floor(minX - padding);
  const paddedMinY = Math.floor(minY - padding);
  const paddedMaxX = Math.ceil(maxX + padding);
  const paddedMaxY = Math.ceil(maxY + padding);

  return {
    boxes,
    edgePaths,
    bounds: {
      minX: paddedMinX,
      minY: paddedMinY,
      maxX: paddedMaxX,
      maxY: paddedMaxY,
      width: Math.max(320, paddedMaxX - paddedMinX),
      height: Math.max(200, paddedMaxY - paddedMinY),
    },
  };
}

function getExportFrameDimensions(
  naturalWidth: number,
  naturalHeight: number,
  options: Pick<ExportOptions, 'fitToPage' | 'orientation'>
): { width: number; height: number; offsetX: number; offsetY: number } {
  if (!options.fitToPage) {
    return { width: naturalWidth, height: naturalHeight, offsetX: 0, offsetY: 0 };
  }

  // Match requested orientation aspect ratio cleanly while keeping the full mind map unclipped
  const targetRatio = options.orientation === 'landscape' ? 16 / 10 : 10 / 14;
  const naturalRatio = naturalWidth / naturalHeight;

  let frameWidth = naturalWidth;
  let frameHeight = naturalHeight;

  if (naturalRatio < targetRatio) {
    frameWidth = Math.ceil(naturalHeight * targetRatio);
  } else {
    frameHeight = Math.ceil(naturalWidth / targetRatio);
  }

  return {
    width: frameWidth,
    height: frameHeight,
    offsetX: Math.round((frameWidth - naturalWidth) / 2),
    offsetY: Math.round((frameHeight - naturalHeight) / 2),
  };
}

export function estimateExportDimensions(
  nodes: MindMapFlowNode[],
  edges: MindMapFlowEdge[],
  options: ExportOptions
): { width: number; height: number } {
  const { bounds } = computeGraphGeometry(nodes, edges, options.includeNotes);
  const frame = getExportFrameDimensions(bounds.width, bounds.height, options);

  if (options.format === 'png') {
    const scale = clampPngScale(frame.width, frame.height, options.resolution);
    return {
      width: Math.round(frame.width * scale),
      height: Math.round(frame.height * scale),
    };
  }

  return { width: frame.width, height: frame.height };
}

function clampPngScale(width: number, height: number, requestedScale: number): number {
  const maxDimension = 4096;
  const maxPixels = 16_000_000;
  let scale = requestedScale;
  if (width * scale > maxDimension || height * scale > maxDimension) {
    scale = Math.min(scale, maxDimension / Math.max(width, height));
  }
  if (width * height * scale * scale > maxPixels) {
    scale = Math.min(scale, Math.sqrt(maxPixels / (width * height)));
  }
  return Math.max(1, scale);
}

export function buildMindMapSvgString(
  nodes: MindMapFlowNode[],
  edges: MindMapFlowEdge[],
  title: string,
  options: Pick<ExportOptions, 'background' | 'fitToPage' | 'orientation' | 'includeNotes'>,
  forceNaturalBounds = false
): { svg: string; width: number; height: number } {
  const { boxes, edgePaths, bounds } = computeGraphGeometry(nodes, edges, options.includeNotes);
  const frame = forceNaturalBounds
    ? { width: bounds.width, height: bounds.height, offsetX: 0, offsetY: 0 }
    : getExportFrameDimensions(bounds.width, bounds.height, options);

  const isLight = options.background === 'light';
  const isTransparent = options.background === 'transparent';

  const translateX = -bounds.minX + frame.offsetX;
  const translateY = -bounds.minY + frame.offsetY;

  const gridColor = isLight ? '#E2E8F0' : '#262B3D';
  const bgFill = isLight ? '#FFFFFF' : '#101116';

  const edgeSvg = edgePaths
    .map(
      (edge) =>
        `<path d="${edge.d}" fill="none" stroke="${edge.stroke}" stroke-opacity="${
          isLight ? '0.88' : '0.82'
        }" stroke-width="${edge.strokeWidth}" stroke-linecap="round" />`
    )
    .join('\n      ');

  const nodeSvg = nodes
    .map((node) => {
      const box = boxes.get(node.id);
      if (!box) return '';
      const palette = NODE_COLOR_PALETTE[node.data.color] ?? NODE_COLOR_PALETTE.blue;
      const role = node.data.role;

      let fill = '#191B24';
      let stroke = hexToRgba(palette.hex, 0.72);
      let titleColor = '#F3F4F6';
      let noteColor = '#9CA3AF';
      let fillAttr = '';

      if (role === 'central') {
        fillAttr = 'url(#mindflow-central-grad)';
        stroke = isLight ? '#1D4ED8' : 'rgba(255,255,255,0.28)';
        titleColor = '#FFFFFF';
        noteColor = 'rgba(255,255,255,0.85)';
      } else if (role === 'branch') {
        fill = isLight ? hexToRgba(palette.hex, 0.13) : hexToRgba(palette.hex, 0.22);
        stroke = hexToRgba(palette.hex, isLight ? 0.85 : 0.78);
        titleColor = isLight ? '#0F172A' : '#FFFFFF';
        noteColor = isLight ? '#475569' : '#CBD5E1';
        fillAttr = fill;
      } else {
        fill = isLight ? '#F8FAFC' : '#191B24';
        stroke = hexToRgba(palette.hex, isLight ? 0.68 : 0.65);
        titleColor = isLight ? '#0F172A' : '#F3F4F6';
        noteColor = isLight ? '#475569' : '#9CA3AF';
        fillAttr = fill;
      }

      const titleFontSize = role === 'central' ? 15 : role === 'branch' ? 14 : 13;
      const titleWeight = role === 'central' || role === 'branch' ? 600 : 500;
      const titleLineHeight = Math.round(titleFontSize * 1.38);

      let cursorY = box.y + 13 + titleFontSize;
      const titleTspans = box.titleLines
        .map((line, idx) => {
          const y = cursorY + idx * titleLineHeight;
          return `<tspan x="${box.x + 16}" y="${y}">${escapeXml(line)}</tspan>`;
        })
        .join('');

      cursorY += box.titleLines.length * titleLineHeight;

      let noteElement = '';
      if (box.noteLines.length > 0) {
        const noteStartY = cursorY + 4;
        const noteTspans = box.noteLines
          .map((line, idx) => {
            const y = noteStartY + idx * 15;
            return `<tspan x="${box.x + 16}" y="${y}">${escapeXml(line)}</tspan>`;
          })
          .join('');
        noteElement = `<text font-family="${escapeXml(
          FONT_STACK
        )}" font-size="11" font-weight="400" fill="${noteColor}">${noteTspans}</text>`;
      }

      return `<g>
        <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="16" ry="16" fill="${fillAttr}" stroke="${stroke}" stroke-width="1.6" filter="url(#mindflow-node-shadow)" />
        <text font-family="${escapeXml(
          FONT_STACK
        )}" font-size="${titleFontSize}" font-weight="${titleWeight}" fill="${titleColor}">${titleTspans}</text>
        ${noteElement}
      </g>`;
    })
    .join('\n      ');

  const backgroundElements = isTransparent
    ? ''
    : `
    <rect width="100%" height="100%" fill="${bgFill}" />
    <rect width="100%" height="100%" fill="url(#mindflow-dot-grid)" opacity="${
      isLight ? '0.65' : '0.85'
    }" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">
  <title>${escapeXml(title || 'MindFlow Studio Mind Map')}</title>
  <defs>
    <linearGradient id="mindflow-central-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1D4ED8" />
      <stop offset="52%" stop-color="#2196F3" />
      <stop offset="100%" stop-color="#2563EB" />
    </linearGradient>
    <pattern id="mindflow-dot-grid" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="11" cy="11" r="1.15" fill="${gridColor}" />
    </pattern>
    <filter id="mindflow-node-shadow" x="-10%" y="-12%" width="124%" height="130%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="${
        isLight ? '#0F172A' : '#000000'
      }" flood-opacity="${isLight ? '0.09' : '0.32'}" />
    </filter>
  </defs>
  ${backgroundElements}
  <g transform="translate(${translateX}, ${translateY})">
    <g id="mindflow-edges">
      ${edgeSvg}
    </g>
    <g id="mindflow-nodes">
      ${nodeSvg}
    </g>
  </g>
</svg>`;

  return { svg, width: frame.width, height: frame.height };
}

async function svgToCanvas(
  svg: string,
  width: number,
  height: number,
  scale: number
): Promise<HTMLCanvasElement> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG mind map.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable in this browser.');
    }

    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

function renderPdfHeaderBanner(
  title: string,
  nodeCount: number,
  edgeCount: number,
  widthPt: number,
  isLight: boolean
): { dataUrl: string; heightPt: number } {
  const heightPt = 44;
  const dpiScale = 2.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPt * dpiScale);
  canvas.height = Math.round(heightPt * dpiScale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PDF header.');
  }

  ctx.scale(dpiScale, dpiScale);
  ctx.fillStyle = isLight ? '#FFFFFF' : '#101116';
  ctx.fillRect(0, 0, widthPt, heightPt);

  // Title
  ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
  ctx.font = `600 15px ${FONT_STACK}`;
  ctx.textBaseline = 'middle';

  const metaText = `${nodeCount} ${nodeCount === 1 ? 'node' : 'nodes'} · ${edgeCount} ${
    edgeCount === 1 ? 'connection' : 'connections'
  } · ${new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })}`;

  ctx.font = `400 10px ${FONT_STACK}`;
  const metaWidth = ctx.measureText(metaText).width;

  const maxTitleWidth = Math.max(120, widthPt - metaWidth - 20);
  ctx.font = `600 15px ${FONT_STACK}`;
  let displayTitle = title.trim() || 'Untitled Mind Map';
  while (ctx.measureText(displayTitle).width > maxTitleWidth && displayTitle.length > 4) {
    displayTitle = `${displayTitle.slice(0, -2)}…`;
  }
  ctx.fillText(displayTitle, 0, 17);

  ctx.fillStyle = isLight ? '#64748B' : '#9CA3AF';
  ctx.font = `400 10px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText(metaText, widthPt, 17);

  ctx.strokeStyle = isLight ? '#E2E8F0' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(widthPt, 34);
  ctx.stroke();

  return { dataUrl: canvas.toDataURL('image/png'), heightPt };
}

export async function exportMindMap(
  project: ProjectItem,
  title: string,
  nodes: MindMapFlowNode[],
  edges: MindMapFlowEdge[],
  options: ExportOptions
): Promise<ExportResultInfo> {
  const baseName = sanitizeFilename(title || project.title);

  if (options.format === 'json') {
    const serialized = serializeMindMap(nodes, edges);
    const payload = {
      schema: 'mindflow-studio/v1',
      exportedAt: new Date().toISOString(),
      project: {
        id: project.id,
        title: title.trim() || project.title,
        type: project.type,
        description: project.description,
        centralTopic: project.centralTopic,
        mindMapLayout: project.mindMapLayout,
        themeColor: project.themeColor,
        language: project.language,
        nodeCount: serialized.nodes.length,
        isFavorite: project.isFavorite,
        createdAt: project.createdAt,
        updatedAt: new Date().toISOString(),
        mindMapData: serialized,
        ...(project.aiNotes ? { aiNotes: project.aiNotes } : {}),
        ...(project.aiMetadata ? { aiMetadata: project.aiMetadata } : {}),
      },
    };
    const jsonString = JSON.stringify(payload, null, 2);
    const filename = `${baseName}.json`;
    triggerBlobDownload(new Blob([jsonString], { type: 'application/json;charset=utf-8' }), filename);
    return {
      filename,
      details: `${serialized.nodes.length} nodes & ${serialized.edges.length} connections saved for import.`,
    };
  }

  if (options.format === 'svg') {
    const { svg, width, height } = buildMindMapSvgString(nodes, edges, title, options);
    const filename = `${baseName}.svg`;
    triggerBlobDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), filename);
    return {
      filename,
      details: `Vector SVG (${width} × ${height}) exported.`,
    };
  }

  if (options.format === 'png') {
    const { svg, width, height } = buildMindMapSvgString(nodes, edges, title, options);
    const scale = clampPngScale(width, height, options.resolution);
    const canvas = await svgToCanvas(svg, width, height, scale);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode PNG image.'));
      }, 'image/png');
    });
    const filename = `${baseName}.png`;
    triggerBlobDownload(blob, filename);
    return {
      filename,
      details: `High-resolution PNG (${canvas.width} × ${canvas.height} px) exported.`,
    };
  }

  // PDF Export
  const effectivePdfBg: ExportBackground =
    options.background === 'transparent' ? 'light' : options.background;
  const isLightPdf = effectivePdfBg === 'light';

  const { svg, width, height } = buildMindMapSvgString(
    nodes,
    edges,
    title,
    {
      background: effectivePdfBg,
      fitToPage: false,
      orientation: options.orientation,
      includeNotes: options.includeNotes,
    },
    true
  );

  const pdfScale = clampPngScale(width, height, 2.5);
  const mapCanvas = await svgToCanvas(svg, width, height, pdfScale);

  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'pt',
    format: options.pageSize,
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 28;
  const contentWidth = pageWidth - margin * 2;
  const headerBanner = renderPdfHeaderBanner(
    title,
    nodes.length,
    edges.length,
    contentWidth,
    isLightPdf
  );
  const contentTop = margin + headerBanner.heightPt;
  const availableHeight = pageHeight - contentTop - margin;

  const paintPageBackground = () => {
    doc.setFillColor(isLightPdf ? '#FFFFFF' : '#101116');
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
  };

  paintPageBackground();
  doc.addImage(
    headerBanner.dataUrl,
    'PNG',
    margin,
    margin,
    contentWidth,
    headerBanner.heightPt,
    undefined,
    'FAST'
  );

  if (options.fitToPage) {
    const scale = Math.min(contentWidth / width, availableHeight / height);
    const drawW = width * scale;
    const drawH = height * scale;
    const drawX = margin + (contentWidth - drawW) / 2;
    const drawY = contentTop + (availableHeight - drawH) / 2;

    doc.addImage(
      mapCanvas.toDataURL('image/png'),
      'PNG',
      drawX,
      drawY,
      drawW,
      drawH,
      undefined,
      'FAST'
    );

    const filename = `${baseName}.pdf`;
    doc.save(filename);
    return {
      filename,
      details: `${options.pageSize.toUpperCase()} ${options.orientation} PDF (fit to page) exported.`,
    };
  }

  // Multi-page readable scale (1 CSS px = 0.72 pt) when Fit to Page is disabled
  const ptPerCssPx = 0.72;
  const totalPtW = width * ptPerCssPx;
  const totalPtH = height * ptPerCssPx;

  if (totalPtW <= contentWidth && totalPtH <= availableHeight) {
    const drawX = margin + (contentWidth - totalPtW) / 2;
    const drawY = contentTop + (availableHeight - totalPtH) / 2;
    doc.addImage(
      mapCanvas.toDataURL('image/png'),
      'PNG',
      drawX,
      drawY,
      totalPtW,
      totalPtH,
      undefined,
      'FAST'
    );

    const filename = `${baseName}.pdf`;
    doc.save(filename);
    return {
      filename,
      details: `${options.pageSize.toUpperCase()} ${options.orientation} PDF exported at 100% print scale.`,
    };
  }

  // Tile across pages cleanly so large mind maps never clip
  const sliceCssW = contentWidth / ptPerCssPx;
  const firstPageSliceCssH = availableHeight / ptPerCssPx;
  const fullPageSliceCssH = (pageHeight - margin * 2) / ptPerCssPx;

  const cols = Math.max(1, Math.ceil(width / sliceCssW));
  const rows: Array<{ startY: number; heightCss: number; pageTopPt: number }> = [];
  let yCursor = 0;
  while (yCursor < height) {
    const isFirstRow = rows.length === 0;
    const maxSliceH = isFirstRow ? firstPageSliceCssH : fullPageSliceCssH;
    const h = Math.min(maxSliceH, height - yCursor);
    rows.push({
      startY: yCursor,
      heightCss: h,
      pageTopPt: isFirstRow ? contentTop : margin,
    });
    yCursor += h;
  }

  let pageIndex = 0;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < cols; c++) {
      if (pageIndex > 0) {
        doc.addPage(options.pageSize, options.orientation);
        paintPageBackground();
      }
      pageIndex++;

      const startX = c * sliceCssW;
      const wCss = Math.min(sliceCssW, width - startX);
      const srcX = Math.round(startX * pdfScale);
      const srcY = Math.round(row.startY * pdfScale);
      const srcW = Math.max(1, Math.round(wCss * pdfScale));
      const srcH = Math.max(1, Math.round(row.heightCss * pdfScale));

      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = srcW;
      tileCanvas.height = srcH;
      const tileCtx = tileCanvas.getContext('2d');
      if (tileCtx) {
        tileCtx.drawImage(mapCanvas, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);
        doc.addImage(
          tileCanvas.toDataURL('image/png'),
          'PNG',
          margin,
          row.pageTopPt,
          wCss * ptPerCssPx,
          row.heightCss * ptPerCssPx,
          undefined,
          'FAST'
        );
      }
    }
  }

  const filename = `${baseName}.pdf`;
  doc.save(filename);
  return {
    filename,
    details: `${pageIndex}-page ${options.pageSize.toUpperCase()} ${options.orientation} PDF exported.`,
  };
}
