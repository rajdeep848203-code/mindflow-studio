import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isPermissionDeniedError,
  OperationType,
} from '../firebase';
import {
  MindMapData,
  MindMapLayout,
  MindMapNodeColor,
  MindMapTemplate,
  TemplateCategory,
} from '../types/workspace';

const LOCAL_USER_TEMPLATES_KEY = 'mindflow_studio_user_templates_v1';

const ALLOWED_CATEGORIES: TemplateCategory[] = [
  'Education & Learning',
  'Productivity & Planning',
  'Business & Strategy',
  'Engineering & Analysis',
  'My Templates',
];

const ALLOWED_COLORS: MindMapNodeColor[] = [
  'blue',
  'violet',
  'cyan',
  'green',
  'amber',
  'rose',
  'slate',
];

const ALLOWED_LAYOUTS: MindMapLayout[] = ['radial', 'tree', 'logic'];

function clampString(value: string | undefined, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeId(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `tpl_${Date.now()}`;
}

function timestampToIso(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // fall through
    }
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback ?? new Date().toISOString();
}

function sanitizeCategory(value: unknown): TemplateCategory {
  if (typeof value === 'string' && ALLOWED_CATEGORIES.includes(value as TemplateCategory)) {
    return value as TemplateCategory;
  }
  return 'My Templates';
}

function sanitizeColor(value: unknown): MindMapNodeColor {
  if (typeof value === 'string' && ALLOWED_COLORS.includes(value as MindMapNodeColor)) {
    return value as MindMapNodeColor;
  }
  return 'blue';
}

function sanitizeLayout(value: unknown): MindMapLayout {
  if (typeof value === 'string' && ALLOWED_LAYOUTS.includes(value as MindMapLayout)) {
    return value as MindMapLayout;
  }
  return 'radial';
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    if ('_methodName' in (value as Record<string, unknown>)) {
      return value;
    }
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefinedDeep(val);
      }
    }
    return result as T;
  }
  return value;
}

export function loadLocalUserTemplates(): MindMapTemplate[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_USER_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is MindMapTemplate => Boolean(t && typeof t === 'object' && t.id && t.title))
      .map((t) => ({
        ...t,
        category: sanitizeCategory(t.category),
        accentColor: sanitizeColor(t.accentColor),
        mindMapLayout: sanitizeLayout(t.mindMapLayout),
        icon: 'bookmark' as const,
        isCustom: true,
      }));
  } catch {
    return [];
  }
}

export function saveLocalUserTemplates(templates: MindMapTemplate[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_USER_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function generateUserTemplateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `utpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `utpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function firestoreDocToUserTemplate(docId: string, data: DocumentData): MindMapTemplate {
  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const edges = Array.isArray(data.edges) ? data.edges : [];
  const mindMapData: MindMapData = { nodes, edges };
  const createdAt = timestampToIso(data.createdAt);
  const updatedAt = timestampToIso(data.updatedAt, createdAt);

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Custom Template',
    description:
      typeof data.description === 'string' && data.description.trim()
        ? data.description.trim()
        : 'Custom reusable mind map template.',
    category: sanitizeCategory(data.category),
    icon: 'bookmark',
    accentColor: sanitizeColor(data.accentColor),
    mindMapLayout: sanitizeLayout(data.mindMapLayout),
    centralTopic:
      typeof data.centralTopic === 'string' && data.centralTopic.trim()
        ? data.centralTopic.trim()
        : 'Central Topic',
    mindMapData,
    nodeCount:
      typeof data.nodeCount === 'number' && Number.isFinite(data.nodeCount)
        ? data.nodeCount
        : nodes.length,
    sourceProjectId: typeof data.sourceProjectId === 'string' ? data.sourceProjectId : undefined,
    createdAt,
    updatedAt,
    isCustom: true,
  };
}

export function subscribeUserTemplates(
  uid: string,
  onData: (templates: MindMapTemplate[]) => void,
  onSyncError: (error: unknown) => void
): Unsubscribe {
  const colPath = `users/${uid}/templates`;
  const q = query(collection(db, 'users', uid, 'templates'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => firestoreDocToUserTemplate(docSnap.id, docSnap.data()))
        .sort(
          (a, b) =>
            new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime()
        );
      onData(items);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onSyncError(wrapped);
          return;
        }
      }
      onSyncError(error);
    }
  );
}

export async function saveCloudUserTemplate(
  uid: string,
  template: MindMapTemplate
): Promise<void> {
  const safeId = sanitizeId(template.id);
  const docPath = `users/${uid}/templates/${safeId}`;
  const templateRef = doc(db, 'users', uid, 'templates', safeId);

  const safeNodes = (template.mindMapData?.nodes ?? []).slice(0, 400);
  const safeEdges = (template.mindMapData?.edges ?? []).slice(0, 800);
  const safeTitle = clampString(template.title, 120) || 'Custom Template';
  const safeDescription =
    clampString(template.description, 500) || 'Custom reusable mind map template.';
  const safeCentralTopic = clampString(template.centralTopic, 200) || safeTitle;
  const safeSourceProjectId = template.sourceProjectId
    ? sanitizeId(template.sourceProjectId)
    : undefined;

  const commonFields = {
    title: safeTitle,
    description: safeDescription,
    category: sanitizeCategory(template.category),
    accentColor: sanitizeColor(template.accentColor),
    mindMapLayout: sanitizeLayout(template.mindMapLayout),
    centralTopic: safeCentralTopic,
    nodes: safeNodes,
    edges: safeEdges,
    nodeCount: Math.max(0, Math.min(1000, safeNodes.length)),
  };

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(templateRef);
      if (snap.exists()) {
        tx.update(
          templateRef,
          stripUndefinedDeep({
            ...commonFields,
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        tx.set(
          templateRef,
          stripUndefinedDeep({
            id: safeId,
            ownerId: uid,
            ...commonFields,
            sourceProjectId: safeSourceProjectId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
    }
    throw error;
  }
}

export async function deleteCloudUserTemplate(uid: string, templateId: string): Promise<void> {
  const safeId = sanitizeId(templateId);
  const docPath = `users/${uid}/templates/${safeId}`;
  const templateRef = doc(db, 'users', uid, 'templates', safeId);

  try {
    await deleteDoc(templateRef);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
    throw error;
  }
}
