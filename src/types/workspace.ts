export type NavTab = 'home' | 'maps' | 'templates' | 'favorites' | 'profile' | 'ai';

export type CreationMode = 'mindmap' | 'orgchart' | 'list';

export type ProjectFilter = 'all' | CreationMode;

export type MindMapLayout = 'radial' | 'tree' | 'logic';
export type OrgChartOrientation = 'top-down' | 'left-right';
export type ListFormat = 'checklist' | 'outline' | 'priority';

export type MindMapNodeColor =
  | 'blue'
  | 'violet'
  | 'cyan'
  | 'green'
  | 'amber'
  | 'rose'
  | 'slate';

export type MindMapNodeRole = 'central' | 'branch' | 'subtopic';

export interface MindMapNodeData extends Record<string, unknown> {
  label: string;
  role: MindMapNodeRole;
  color: MindMapNodeColor;
  note?: string;
  hint?: string;
}

export interface SerializedMindMapNode {
  id: string;
  type: 'mindMapNode';
  position: { x: number; y: number };
  data: MindMapNodeData;
}

export interface SerializedMindMapEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  color?: MindMapNodeColor;
}

export interface MindMapData {
  nodes: SerializedMindMapNode[];
  edges: SerializedMindMapEdge[];
}

export type AiLanguage = 'English' | 'Hindi' | 'Hinglish';
export type AiDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface AiSubtopicItem {
  title: string;
  explanation: string;
  keyPoint: string;
}

export interface AiBranchItem {
  title: string;
  summary: string;
  subtopics: AiSubtopicItem[];
}

export interface AiNotesContent {
  introduction: string;
  definitions: Array<{ term: string; definition: string }>;
  importantConcepts: Array<{ title: string; explanation: string }>;
  stepByStepExplanations: string[];
  practicalExamples: Array<{ title: string; detail: string }>;
  applications: string[];
  importantPoints: string[];
  summary: string;
  conclusion: string;
}

export interface AiGeneratedMindMapResult {
  mainTopic: string;
  introduction: string;
  branches: AiBranchItem[];
  notes: AiNotesContent;
}

export interface AiGenerationMetadata {
  topic: string;
  category: string;
  language: AiLanguage;
  difficulty: AiDifficulty;
  instructions?: string;
  generatedAt: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'failed' | 'offline' | 'local';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  ownerId?: string;
  title: string;
  type: CreationMode;
  description?: string;
  nodeCount: number;
  createdAt: string;
  updatedAt: string;
  isFavorite: boolean;
  themeColor?: MindMapNodeColor;
  language?: AiLanguage;
  // Mind Map fields
  centralTopic?: string;
  mindMapLayout?: MindMapLayout;
  mindMapData?: MindMapData;
  // AI Generated fields (optional)
  aiNotes?: AiNotesContent;
  aiMetadata?: AiGenerationMetadata;
  // Org Chart fields
  organizationName?: string;
  rootRole?: string;
  orgOrientation?: OrgChartOrientation;
  // List fields
  listFormat?: ListFormat;
  listItems?: string[];
  // Cloud Share fields
  shareId?: string;
  shareEnabled?: boolean;
}

export interface SharedProjectDoc {
  shareId: string;
  projectId: string;
  ownerId: string;
  isEnabled: boolean;
  title: string;
  type: CreationMode;
  description?: string;
  nodeCount: number;
  createdAt: string;
  updatedAt: string;
  themeColor?: MindMapNodeColor;
  language?: AiLanguage;
  centralTopic?: string;
  mindMapLayout?: MindMapLayout;
  mindMapData?: MindMapData;
  aiNotes?: AiNotesContent;
  aiMetadata?: AiGenerationMetadata;
  organizationName?: string;
  rootRole?: string;
  orgOrientation?: OrgChartOrientation;
  listFormat?: ListFormat;
  listItems?: string[];
}

export interface CreateProjectInput {
  type: CreationMode;
  title: string;
  description?: string;
  themeColor?: MindMapNodeColor;
  language?: AiLanguage;
  centralTopic?: string;
  mindMapLayout?: MindMapLayout;
  mindMapData?: MindMapData;
  aiNotes?: AiNotesContent;
  aiMetadata?: AiGenerationMetadata;
  organizationName?: string;
  rootRole?: string;
  orgOrientation?: OrgChartOrientation;
  listFormat?: ListFormat;
  listItems?: string[];
}

export interface PendingCloudOp {
  id: string;
  kind: 'upsert' | 'delete';
  project?: ProjectItem;
  queuedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export type TemplateCategory =
  | 'Education & Learning'
  | 'Productivity & Planning'
  | 'Business & Strategy'
  | 'Engineering & Analysis'
  | 'My Templates';

export type TemplateIconName =
  | 'book-open'
  | 'kanban'
  | 'briefcase'
  | 'lightbulb'
  | 'calendar'
  | 'users'
  | 'grid'
  | 'git-fork'
  | 'map'
  | 'cpu'
  | 'bookmark';

export interface MindMapTemplate {
  id: string;
  title: string;
  description: string;
  category: TemplateCategory;
  icon: TemplateIconName;
  accentColor: MindMapNodeColor;
  mindMapLayout: MindMapLayout;
  centralTopic: string;
  mindMapData: MindMapData;
  nodeCount: number;
  isCustom?: boolean;
  ownerId?: string;
  sourceProjectId?: string;
  createdAt?: string;
  updatedAt?: string;
}
