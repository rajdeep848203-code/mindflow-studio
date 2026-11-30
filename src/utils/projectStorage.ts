import {
  AiGenerationMetadata,
  AiNotesContent,
  CreateProjectInput,
  CreationMode,
  MindMapData,
  MindMapNodeColor,
  ProjectItem,
  SerializedMindMapEdge,
  SerializedMindMapNode,
} from '../types/workspace';

export const PROJECTS_STORAGE_KEY = 'mindflow_studio_projects_v1';

const VALID_MODES: CreationMode[] = ['mindmap', 'orgchart', 'list'];
const VALID_COLORS: MindMapNodeColor[] = [
  'blue',
  'violet',
  'cyan',
  'green',
  'amber',
  'rose',
  'slate',
];

function sanitizeColor(value: unknown, fallback: MindMapNodeColor = 'blue'): MindMapNodeColor {
  if (typeof value === 'string' && VALID_COLORS.includes(value as MindMapNodeColor)) {
    return value as MindMapNodeColor;
  }
  return fallback;
}

export function createInitialMindMapData(centralTopic?: string): MindMapData {
  const label = centralTopic?.trim() || 'Central Topic';
  return {
    nodes: [
      {
        id: 'node-central-1',
        type: 'mindMapNode',
        position: { x: 0, y: 0 },
        data: {
          label,
          role: 'central',
          color: 'blue',
          hint: 'Start adding your ideas here.',
        },
      },
    ],
    edges: [],
  };
}

function sanitizeMindMapData(raw: unknown, fallbackTopic?: string): MindMapData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Partial<MindMapData>;
  if (!Array.isArray(candidate.nodes)) return undefined;

  const nodes: SerializedMindMapNode[] = candidate.nodes
    .filter((n): n is SerializedMindMapNode => {
      if (!n || typeof n !== 'object') return false;
      const node = n as Partial<SerializedMindMapNode>;
      return (
        typeof node.id === 'string' &&
        node.id.length > 0 &&
        Boolean(node.position) &&
        typeof node.position?.x === 'number' &&
        typeof node.position?.y === 'number' &&
        Boolean(node.data) &&
        typeof node.data?.label === 'string'
      );
    })
    .map((n) => ({
      id: n.id,
      type: 'mindMapNode',
      position: {
        x: Number.isFinite(n.position.x) ? n.position.x : 0,
        y: Number.isFinite(n.position.y) ? n.position.y : 0,
      },
      data: {
        label: n.data.label,
        role:
          n.data.role === 'central' || n.data.role === 'branch' || n.data.role === 'subtopic'
            ? n.data.role
            : 'branch',
        color: sanitizeColor(n.data.color, 'blue'),
        note: typeof n.data.note === 'string' && n.data.note.length > 0 ? n.data.note : undefined,
        hint: typeof n.data.hint === 'string' && n.data.hint.length > 0 ? n.data.hint : undefined,
      },
    }));

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: SerializedMindMapEdge[] = Array.isArray(candidate.edges)
    ? candidate.edges
        .filter((e): e is SerializedMindMapEdge => {
          if (!e || typeof e !== 'object') return false;
          const edge = e as Partial<SerializedMindMapEdge>;
          return (
            typeof edge.id === 'string' &&
            typeof edge.source === 'string' &&
            typeof edge.target === 'string' &&
            edge.source !== edge.target &&
            nodeIds.has(edge.source) &&
            nodeIds.has(edge.target)
          );
        })
        .map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: e.sourceHandle ?? null,
          targetHandle: e.targetHandle ?? null,
          color: e.color ? sanitizeColor(e.color, 'blue') : undefined,
        }))
    : [];

  if (nodes.length === 0 && fallbackTopic) {
    return createInitialMindMapData(fallbackTopic);
  }

  return { nodes, edges };
}

function sanitizeAiNotes(raw: unknown): AiNotesContent | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<AiNotesContent>;
  if (typeof r.introduction !== 'string' || typeof r.summary !== 'string') return undefined;
  return {
    introduction: r.introduction,
    definitions: Array.isArray(r.definitions) ? r.definitions : [],
    importantConcepts: Array.isArray(r.importantConcepts) ? r.importantConcepts : [],
    stepByStepExplanations: Array.isArray(r.stepByStepExplanations)
      ? r.stepByStepExplanations
      : [],
    practicalExamples: Array.isArray(r.practicalExamples) ? r.practicalExamples : [],
    applications: Array.isArray(r.applications) ? r.applications : [],
    importantPoints: Array.isArray(r.importantPoints) ? r.importantPoints : [],
    summary: r.summary,
    conclusion: typeof r.conclusion === 'string' ? r.conclusion : '',
  };
}

function sanitizeAiMetadata(raw: unknown): AiGenerationMetadata | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const m = raw as Partial<AiGenerationMetadata>;
  if (typeof m.topic !== 'string' || typeof m.language !== 'string') return undefined;
  return {
    topic: m.topic,
    category: typeof m.category === 'string' ? m.category : 'General Knowledge',
    language:
      m.language === 'Hindi' || m.language === 'Hinglish' || m.language === 'English'
        ? m.language
        : 'English',
    difficulty:
      m.difficulty === 'Beginner' || m.difficulty === 'Intermediate' || m.difficulty === 'Advanced'
        ? m.difficulty
        : 'Intermediate',
    instructions: typeof m.instructions === 'string' ? m.instructions : undefined,
    generatedAt: typeof m.generatedAt === 'string' ? m.generatedAt : new Date().toISOString(),
  };
}

function isValidProject(item: unknown): item is ProjectItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Partial<ProjectItem>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.title === 'string' &&
    candidate.title.trim().length > 0 &&
    typeof candidate.type === 'string' &&
    VALID_MODES.includes(candidate.type as CreationMode) &&
    typeof candidate.updatedAt === 'string'
  );
}

export function loadProjects(): ProjectItem[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidProject)
      .map((item) => {
        const sanitizedMindMap =
          item.type === 'mindmap'
            ? sanitizeMindMapData(item.mindMapData, item.centralTopic)
            : undefined;
        return {
          ...item,
          mindMapData: sanitizedMindMap,
          aiNotes: sanitizeAiNotes(item.aiNotes),
          aiMetadata: sanitizeAiMetadata(item.aiMetadata),
          nodeCount:
            item.type === 'mindmap' && sanitizedMindMap
              ? sanitizedMindMap.nodes.length
              : typeof item.nodeCount === 'number' && Number.isFinite(item.nodeCount)
                ? item.nodeCount
                : 1,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : item.updatedAt,
          isFavorite: Boolean(item.isFavorite),
        };
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

export function saveProjects(projects: ProjectItem[]): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    return false;
  }
}

export function createProjectRecord(input: CreateProjectInput): ProjectItem {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanedListItems = (input.listItems ?? [])
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  let nodeCount = 1;
  let mindMapData: MindMapData | undefined;

  if (input.type === 'mindmap') {
    mindMapData = input.mindMapData ?? createInitialMindMapData(input.centralTopic);
    nodeCount = mindMapData.nodes.length;
  } else if (input.type === 'orgchart') {
    nodeCount = 1;
  } else if (input.type === 'list') {
    nodeCount = Math.max(cleanedListItems.length, 0);
  }

  return {
    id,
    title: input.title.trim(),
    type: input.type,
    description: input.description?.trim() || undefined,
    nodeCount,
    createdAt: now,
    updatedAt: now,
    isFavorite: false,
    centralTopic: input.centralTopic?.trim() || undefined,
    mindMapLayout: input.mindMapLayout,
    mindMapData,
    aiNotes: input.aiNotes,
    aiMetadata: input.aiMetadata,
    organizationName: input.organizationName?.trim() || undefined,
    rootRole: input.rootRole?.trim() || undefined,
    orgOrientation: input.orgOrientation,
    listFormat: input.listFormat,
    listItems: cleanedListItems.length > 0 ? cleanedListItems : undefined,
  };
}

export function formatLastModified(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recently';

  const diffMs = Date.now() - parsed.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
