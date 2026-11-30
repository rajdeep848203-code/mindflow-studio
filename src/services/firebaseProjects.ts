import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  isNetworkOfflineError,
  isPermissionDeniedError,
  OperationType,
} from '../firebase';
import {
  AiGenerationMetadata,
  AiLanguage,
  AiNotesContent,
  CreationMode,
  MindMapData,
  MindMapNodeColor,
  PendingCloudOp,
  ProjectItem,
  SharedProjectDoc,
  UserProfileDoc,
} from '../types/workspace';

const CLOUD_CACHE_PREFIX = 'mindflow_studio_cloud_cache_v1_';
const PENDING_OPS_PREFIX = 'mindflow_studio_pending_ops_v1_';

const docWriteQueues = new Map<string, Promise<unknown>>();

function enqueueDocWrite<T>(docPath: string, task: () => Promise<T>): Promise<T> {
  const prev = docWriteQueues.get(docPath) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  const tracked = next.finally(() => {
    if (docWriteQueues.get(docPath) === tracked) {
      docWriteQueues.delete(docPath);
    }
  });
  docWriteQueues.set(docPath, tracked);
  return next;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    // Preserve Firestore FieldValue sentinels (like serverTimestamp())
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

function clampString(value: string | undefined, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

const SHARE_ID_REGEX = /^[a-zA-Z0-9_-]{16,128}$/;

export function isValidShareId(shareId: string | undefined | null): shareId is string {
  return typeof shareId === 'string' && SHARE_ID_REGEX.test(shareId);
}

export function generateShareId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `sh_${hex}`;
  }
  const partA = Math.random().toString(36).slice(2, 12);
  const partB = Math.random().toString(36).slice(2, 12);
  return `sh_${Date.now().toString(36)}_${partA}${partB}`.slice(0, 64);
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

export function loadCloudCache(uid: string): ProjectItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectItem[]) : [];
  } catch {
    return [];
  }
}

export function saveCloudCache(uid: string, projects: ProjectItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(projects));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadPendingOps(uid: string): PendingCloudOp[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`${PENDING_OPS_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingCloudOp[]) : [];
  } catch {
    return [];
  }
}

export function savePendingOps(uid: string, ops: PendingCloudOp[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (ops.length === 0) {
      window.localStorage.removeItem(`${PENDING_OPS_PREFIX}${uid}`);
    } else {
      window.localStorage.setItem(`${PENDING_OPS_PREFIX}${uid}`, JSON.stringify(ops));
    }
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function projectToFirestoreFields(
  uid: string,
  project: ProjectItem,
  isCreate: boolean
): Record<string, unknown> {
  const safeTitle = clampString(project.title, 200) || 'Untitled Project';
  const mainTopic = clampString(project.centralTopic, 200);
  const safeNodes =
    project.type === 'mindmap' && project.mindMapData?.nodes
      ? project.mindMapData.nodes.slice(0, 400)
      : undefined;
  const safeEdges =
    project.type === 'mindmap' && project.mindMapData?.edges
      ? project.mindMapData.edges.slice(0, 800)
      : undefined;

  const computedNodeCount =
    project.type === 'mindmap' && safeNodes
      ? safeNodes.length
      : project.type === 'list' && project.listItems
        ? Math.min(project.listItems.length, 300)
        : Math.max(0, Math.min(1000, Math.round(project.nodeCount || 0)));

  const safeType: CreationMode =
    project.type === 'orgchart' || project.type === 'list' || project.type === 'mindmap'
      ? project.type
      : 'mindmap';

  const safeMindMapLayout =
    project.mindMapLayout === 'radial' ||
    project.mindMapLayout === 'tree' ||
    project.mindMapLayout === 'logic'
      ? project.mindMapLayout
      : undefined;

  const rawLanguage = project.language ?? project.aiMetadata?.language;
  const safeLanguage: AiLanguage | undefined =
    rawLanguage === 'English' || rawLanguage === 'Hindi' || rawLanguage === 'Hinglish'
      ? rawLanguage
      : undefined;

  const safeOrgOrientation =
    project.orgOrientation === 'top-down' || project.orgOrientation === 'left-right'
      ? project.orgOrientation
      : undefined;

  const safeListFormat =
    project.listFormat === 'checklist' ||
    project.listFormat === 'outline' ||
    project.listFormat === 'priority'
      ? project.listFormat
      : undefined;

  const safeListItems = Array.isArray(project.listItems)
    ? project.listItems
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.slice(0, 500))
        .slice(0, 300)
    : undefined;

  const base: Record<string, unknown> = {
    title: safeTitle,
    description: clampString(project.description, 2000),
    mainTopic,
    centralTopic: mainTopic,
    mindMapLayout: safeMindMapLayout,
    nodes: safeNodes,
    edges: safeEdges,
    notes: project.aiNotes,
    aiMetadata: project.aiMetadata,
    themeColor: clampString(project.themeColor, 32) ?? (safeType === 'mindmap' ? 'blue' : undefined),
    language: safeLanguage,
    nodeCount: computedNodeCount,
    isFavorite: Boolean(project.isFavorite),
    organizationName: clampString(project.organizationName, 200),
    rootRole: clampString(project.rootRole, 200),
    orgOrientation: safeOrgOrientation,
    listFormat: safeListFormat,
    listItems: safeListItems,
    shareId: isValidShareId(project.shareId) ? project.shareId : undefined,
    shareEnabled: typeof project.shareEnabled === 'boolean' ? project.shareEnabled : undefined,
  };

  if (isCreate) {
    return stripUndefinedDeep({
      id: project.id,
      ownerId: uid,
      type: safeType,
      ...base,
      clientCreatedAt: clampString(project.createdAt, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return stripUndefinedDeep({
    ...base,
    updatedAt: serverTimestamp(),
  });
}

export function firestoreDocToProject(docId: string, data: DocumentData): ProjectItem {
  const type: CreationMode =
    data.type === 'orgchart' || data.type === 'list' || data.type === 'mindmap'
      ? data.type
      : 'mindmap';

  const centralTopic =
    typeof data.mainTopic === 'string' && data.mainTopic.trim()
      ? data.mainTopic.trim()
      : typeof data.centralTopic === 'string' && data.centralTopic.trim()
        ? data.centralTopic.trim()
        : undefined;

  const nodes = Array.isArray(data.nodes) ? data.nodes : undefined;
  const edges = Array.isArray(data.edges) ? data.edges : undefined;
  const mindMapData: MindMapData | undefined =
    type === 'mindmap' && nodes ? { nodes, edges: edges ?? [] } : undefined;

  const createdAt = timestampToIso(
    data.createdAt,
    typeof data.clientCreatedAt === 'string' ? data.clientCreatedAt : undefined
  );
  const updatedAt = timestampToIso(data.updatedAt, createdAt);

  const aiMetadata =
    data.aiMetadata && typeof data.aiMetadata === 'object'
      ? (data.aiMetadata as AiGenerationMetadata)
      : undefined;

  const aiNotes =
    data.notes && typeof data.notes === 'object'
      ? (data.notes as AiNotesContent)
      : undefined;

  const language: AiLanguage | undefined =
    data.language === 'English' || data.language === 'Hindi' || data.language === 'Hinglish'
      ? data.language
      : aiMetadata?.language;

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Untitled',
    type,
    description: typeof data.description === 'string' ? data.description : undefined,
    nodeCount:
      type === 'mindmap' && mindMapData
        ? mindMapData.nodes.length
        : typeof data.nodeCount === 'number'
          ? data.nodeCount
          : 1,
    createdAt,
    updatedAt,
    isFavorite: Boolean(data.isFavorite),
    themeColor:
      typeof data.themeColor === 'string' ? (data.themeColor as MindMapNodeColor) : undefined,
    language,
    centralTopic,
    mindMapLayout: data.mindMapLayout,
    mindMapData,
    aiNotes,
    aiMetadata,
    organizationName: typeof data.organizationName === 'string' ? data.organizationName : undefined,
    rootRole: typeof data.rootRole === 'string' ? data.rootRole : undefined,
    orgOrientation: data.orgOrientation,
    listFormat: data.listFormat,
    listItems: Array.isArray(data.listItems) ? data.listItems : undefined,
    shareId: isValidShareId(data.shareId) ? data.shareId : undefined,
    shareEnabled: typeof data.shareEnabled === 'boolean' ? data.shareEnabled : undefined,
  };
}

export async function ensureUserProfileDoc(
  user: User,
  displayNameOverride?: string
): Promise<UserProfileDoc> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const fallbackName =
    clampString(displayNameOverride, 120) ||
    clampString(user.displayName ?? undefined, 120) ||
    clampString(user.email?.split('@')[0], 120) ||
    'MindFlow User';
  const email = clampString(user.email ?? undefined, 200) || 'user@mindflow.local';

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const payload = stripUndefinedDeep({
        uid: user.uid,
        displayName: fallbackName,
        email,
        photoURL: clampString(user.photoURL ?? undefined, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(userRef, payload);
      return {
        uid: user.uid,
        displayName: fallbackName,
        email,
        photoURL: user.photoURL ?? undefined,
        createdAt: user.metadata.creationTime || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const existingData = snap.data();
    const resolvedName =
      clampString(displayNameOverride, 120) ||
      clampString(existingData.displayName, 120) ||
      fallbackName;

    if (displayNameOverride && resolvedName !== existingData.displayName) {
      await updateDoc(userRef, {
        displayName: resolvedName,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      uid: user.uid,
      displayName: resolvedName,
      email: typeof existingData.email === 'string' ? existingData.email : email,
      photoURL: typeof existingData.photoURL === 'string' ? existingData.photoURL : undefined,
      createdAt: timestampToIso(existingData.createdAt, user.metadata.creationTime),
      updatedAt: timestampToIso(existingData.updatedAt),
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    if (!isNetworkOfflineError(error)) {
      console.error('Failed ensuring user profile:', error);
    }
    return {
      uid: user.uid,
      displayName: fallbackName,
      email,
      photoURL: user.photoURL ?? undefined,
      createdAt: user.metadata.creationTime || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function updateUserProfileDisplayName(
  user: User,
  newDisplayName: string
): Promise<string> {
  const cleanName = clampString(newDisplayName, 120);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  await updateProfile(user, { displayName: cleanName });

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        stripUndefinedDeep({
          uid: user.uid,
          displayName: cleanName,
          email: clampString(user.email ?? undefined, 200) || 'user@mindflow.local',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
    throw error;
  }

  return cleanName;
}

export function subscribeUserProjects(
  uid: string,
  onData: (projects: ProjectItem[], meta: { fromCache: boolean; hasPendingWrites: boolean }) => void,
  onSyncError: (error: unknown) => void
): Unsubscribe {
  const colPath = `users/${uid}/projects`;
  const q = query(collection(db, 'users', uid, 'projects'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => firestoreDocToProject(docSnap.id, docSnap.data()))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      onData(items, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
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

export async function fetchUserProjectsOnce(uid: string): Promise<ProjectItem[]> {
  const colPath = `users/${uid}/projects`;
  const q = query(collection(db, 'users', uid, 'projects'), where('ownerId', '==', uid));
  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => firestoreDocToProject(d.id, d.data()))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
    throw error;
  }
}

export async function upsertCloudProject(uid: string, project: ProjectItem): Promise<void> {
  const docPath = `users/${uid}/projects/${project.id}`;
  const projectRef = doc(db, 'users', uid, 'projects', project.id);

  return enqueueDocWrite(docPath, async () => {
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(projectRef);
        if (snap.exists()) {
          const updatePayload = projectToFirestoreFields(uid, project, false);
          tx.update(projectRef, updatePayload);
        } else {
          const createPayload = projectToFirestoreFields(uid, project, true);
          tx.set(projectRef, createPayload);
        }
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
      }
      throw error;
    }
  });
}

export async function toggleCloudProjectFavorite(
  uid: string,
  projectId: string,
  isFavorite: boolean
): Promise<void> {
  const docPath = `users/${uid}/projects/${projectId}`;
  const projectRef = doc(db, 'users', uid, 'projects', projectId);

  return enqueueDocWrite(docPath, async () => {
    try {
      await updateDoc(projectRef, {
        isFavorite: Boolean(isFavorite),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
      throw error;
    }
  });
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  const docPath = `users/${uid}/projects/${projectId}`;
  const projectRef = doc(db, 'users', uid, 'projects', projectId);

  return enqueueDocWrite(docPath, async () => {
    try {
      await deleteDoc(projectRef);
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
      throw error;
    }
  });
}

function buildSharedProjectFields(
  uid: string,
  project: ProjectItem,
  shareId: string,
  isEnabled: boolean,
  isCreate: boolean
): Record<string, unknown> {
  const safeTitle = clampString(project.title, 200) || 'Untitled Project';
  const mainTopic = clampString(project.centralTopic, 200);
  const safeNodes =
    project.type === 'mindmap' && project.mindMapData?.nodes
      ? project.mindMapData.nodes.slice(0, 400)
      : undefined;
  const safeEdges =
    project.type === 'mindmap' && project.mindMapData?.edges
      ? project.mindMapData.edges.slice(0, 800)
      : undefined;

  const computedNodeCount =
    project.type === 'mindmap' && safeNodes
      ? safeNodes.length
      : project.type === 'list' && project.listItems
        ? Math.min(project.listItems.length, 300)
        : Math.max(0, Math.min(1000, Math.round(project.nodeCount || 0)));

  const safeType: CreationMode =
    project.type === 'orgchart' || project.type === 'list' || project.type === 'mindmap'
      ? project.type
      : 'mindmap';

  const safeMindMapLayout =
    project.mindMapLayout === 'radial' ||
    project.mindMapLayout === 'tree' ||
    project.mindMapLayout === 'logic'
      ? project.mindMapLayout
      : undefined;

  const rawLanguage = project.language ?? project.aiMetadata?.language;
  const safeLanguage: AiLanguage | undefined =
    rawLanguage === 'English' || rawLanguage === 'Hindi' || rawLanguage === 'Hinglish'
      ? rawLanguage
      : undefined;

  const safeOrgOrientation =
    project.orgOrientation === 'top-down' || project.orgOrientation === 'left-right'
      ? project.orgOrientation
      : undefined;

  const safeListFormat =
    project.listFormat === 'checklist' ||
    project.listFormat === 'outline' ||
    project.listFormat === 'priority'
      ? project.listFormat
      : undefined;

  const safeListItems = Array.isArray(project.listItems)
    ? project.listItems
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.slice(0, 500))
        .slice(0, 300)
    : undefined;

  const sharedContent: Record<string, unknown> = {
    isEnabled: Boolean(isEnabled),
    title: safeTitle,
    description: clampString(project.description, 2000),
    mainTopic,
    centralTopic: mainTopic,
    mindMapLayout: safeMindMapLayout,
    nodes: safeNodes,
    edges: safeEdges,
    notes: project.aiNotes,
    aiMetadata: project.aiMetadata,
    themeColor: clampString(project.themeColor, 32) ?? (safeType === 'mindmap' ? 'blue' : undefined),
    language: safeLanguage,
    nodeCount: computedNodeCount,
    organizationName: clampString(project.organizationName, 200),
    rootRole: clampString(project.rootRole, 200),
    orgOrientation: safeOrgOrientation,
    listFormat: safeListFormat,
    listItems: safeListItems,
  };

  if (isCreate) {
    return stripUndefinedDeep({
      shareId,
      projectId: project.id,
      ownerId: uid,
      type: safeType,
      ...sharedContent,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return stripUndefinedDeep({
    ...sharedContent,
    updatedAt: serverTimestamp(),
  });
}

function firestoreDocToSharedProject(docId: string, data: DocumentData): SharedProjectDoc {
  const type: CreationMode =
    data.type === 'orgchart' || data.type === 'list' || data.type === 'mindmap'
      ? data.type
      : 'mindmap';

  const centralTopic =
    typeof data.mainTopic === 'string' && data.mainTopic.trim()
      ? data.mainTopic.trim()
      : typeof data.centralTopic === 'string' && data.centralTopic.trim()
        ? data.centralTopic.trim()
        : undefined;

  const nodes = Array.isArray(data.nodes) ? data.nodes : undefined;
  const edges = Array.isArray(data.edges) ? data.edges : undefined;
  const mindMapData: MindMapData | undefined =
    type === 'mindmap' && nodes ? { nodes, edges: edges ?? [] } : undefined;

  const createdAt = timestampToIso(data.createdAt);
  const updatedAt = timestampToIso(data.updatedAt, createdAt);

  const aiMetadata =
    data.aiMetadata && typeof data.aiMetadata === 'object'
      ? (data.aiMetadata as AiGenerationMetadata)
      : undefined;

  const aiNotes =
    data.notes && typeof data.notes === 'object'
      ? (data.notes as AiNotesContent)
      : undefined;

  const language: AiLanguage | undefined =
    data.language === 'English' || data.language === 'Hindi' || data.language === 'Hinglish'
      ? data.language
      : aiMetadata?.language;

  return {
    shareId: typeof data.shareId === 'string' && data.shareId ? data.shareId : docId,
    projectId: typeof data.projectId === 'string' ? data.projectId : '',
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    isEnabled: Boolean(data.isEnabled),
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Shared Project',
    type,
    description: typeof data.description === 'string' ? data.description : undefined,
    nodeCount:
      type === 'mindmap' && mindMapData
        ? mindMapData.nodes.length
        : typeof data.nodeCount === 'number'
          ? data.nodeCount
          : 1,
    createdAt,
    updatedAt,
    themeColor:
      typeof data.themeColor === 'string' ? (data.themeColor as MindMapNodeColor) : undefined,
    language,
    centralTopic,
    mindMapLayout: data.mindMapLayout,
    mindMapData,
    aiNotes,
    aiMetadata,
    organizationName: typeof data.organizationName === 'string' ? data.organizationName : undefined,
    rootRole: typeof data.rootRole === 'string' ? data.rootRole : undefined,
    orgOrientation: data.orgOrientation,
    listFormat: data.listFormat,
    listItems: Array.isArray(data.listItems) ? data.listItems : undefined,
  };
}

export async function enableOrCreateProjectShare(
  uid: string,
  project: ProjectItem
): Promise<{ shareId: string; shareEnabled: true }> {
  const hasExistingShareId = isValidShareId(project.shareId);
  const shareId = hasExistingShareId ? project.shareId! : generateShareId();
  const projectPath = `users/${uid}/projects/${project.id}`;
  const sharePath = `sharedProjects/${shareId}`;

  // Ensure parent project document exists in Firestore before rules evaluate exists() on share creation
  await upsertCloudProject(uid, project);

  const shareRef = doc(db, 'sharedProjects', shareId);
  await enqueueDocWrite(sharePath, async () => {
    try {
      if (!hasExistingShareId) {
        await setDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, true));
      } else {
        try {
          await updateDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, false));
        } catch (err) {
          const code = (err as { code?: unknown })?.code;
          if (code === 'not-found') {
            await setDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, true));
          } else {
            throw err;
          }
        }
      }
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.WRITE, sharePath);
      }
      throw error;
    }
  });

  const projectRef = doc(db, 'users', uid, 'projects', project.id);
  await enqueueDocWrite(projectPath, async () => {
    try {
      await updateDoc(projectRef, {
        shareId,
        shareEnabled: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, projectPath);
      }
      throw error;
    }
  });

  return { shareId, shareEnabled: true };
}

export async function setProjectShareEnabled(
  uid: string,
  project: ProjectItem,
  enabled: boolean
): Promise<{ shareId: string; shareEnabled: boolean }> {
  if (enabled && !isValidShareId(project.shareId)) {
    return enableOrCreateProjectShare(uid, project);
  }

  const shareId = project.shareId;
  if (!isValidShareId(shareId)) {
    throw new Error('No share link exists for this project yet.');
  }

  const sharePath = `sharedProjects/${shareId}`;
  const shareRef = doc(db, 'sharedProjects', shareId);
  const projectPath = `users/${uid}/projects/${project.id}`;
  const projectRef = doc(db, 'users', uid, 'projects', project.id);

  if (enabled) {
    await upsertCloudProject(uid, { ...project, shareId, shareEnabled: true });
  }

  await enqueueDocWrite(sharePath, async () => {
    try {
      if (enabled) {
        try {
          await updateDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, false));
        } catch (err) {
          const code = (err as { code?: unknown })?.code;
          if (code === 'not-found') {
            await setDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, true));
          } else {
            throw err;
          }
        }
      } else {
        await updateDoc(shareRef, {
          isEnabled: false,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, sharePath);
      }
      throw error;
    }
  });

  await enqueueDocWrite(projectPath, async () => {
    try {
      await updateDoc(projectRef, {
        shareId,
        shareEnabled: enabled,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, projectPath);
      }
      throw error;
    }
  });

  return { shareId, shareEnabled: enabled };
}

export async function regenerateProjectShare(
  uid: string,
  project: ProjectItem
): Promise<{ shareId: string; shareEnabled: true }> {
  const oldShareId = isValidShareId(project.shareId) ? project.shareId : null;
  const newShareId = generateShareId();

  await upsertCloudProject(uid, project);

  const newSharePath = `sharedProjects/${newShareId}`;
  const newShareRef = doc(db, 'sharedProjects', newShareId);

  await enqueueDocWrite(newSharePath, async () => {
    try {
      await setDoc(newShareRef, buildSharedProjectFields(uid, project, newShareId, true, true));
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.CREATE, newSharePath);
      }
      throw error;
    }
  });

  const projectPath = `users/${uid}/projects/${project.id}`;
  const projectRef = doc(db, 'users', uid, 'projects', project.id);
  await enqueueDocWrite(projectPath, async () => {
    try {
      await updateDoc(projectRef, {
        shareId: newShareId,
        shareEnabled: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, projectPath);
      }
      throw error;
    }
  });

  if (oldShareId && oldShareId !== newShareId) {
    await deleteProjectShareDoc(oldShareId);
  }

  return { shareId: newShareId, shareEnabled: true };
}

export async function syncActiveShareSnapshot(uid: string, project: ProjectItem): Promise<void> {
  if (!isValidShareId(project.shareId) || !project.shareEnabled) return;

  const shareId = project.shareId;
  const sharePath = `sharedProjects/${shareId}`;
  const shareRef = doc(db, 'sharedProjects', shareId);

  return enqueueDocWrite(sharePath, async () => {
    try {
      try {
        await updateDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, false));
      } catch (err) {
        const code = (err as { code?: unknown })?.code;
        if (code === 'not-found') {
          await setDoc(shareRef, buildSharedProjectFields(uid, project, shareId, true, true));
        } else {
          throw err;
        }
      }
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        handleFirestoreError(error, OperationType.UPDATE, sharePath);
      }
      throw error;
    }
  });
}

export async function deleteProjectShareDoc(shareId: string | undefined): Promise<void> {
  if (!isValidShareId(shareId)) return;
  const sharePath = `sharedProjects/${shareId}`;
  const shareRef = doc(db, 'sharedProjects', shareId);

  return enqueueDocWrite(sharePath, async () => {
    try {
      await deleteDoc(shareRef);
    } catch (error) {
      // Ignore permission-denied/not-found when cleaning up a share doc that was never created or already removed
      if (!isPermissionDeniedError(error)) {
        console.warn('Failed to delete shared snapshot:', error);
      }
    }
  });
}

export type FetchSharedProjectResult =
  | { status: 'ok'; project: SharedProjectDoc }
  | { status: 'unavailable' }
  | { status: 'offline' }
  | { status: 'error'; message: string };

export async function fetchSharedProject(shareId: string): Promise<FetchSharedProjectResult> {
  if (!isValidShareId(shareId)) {
    return { status: 'unavailable' };
  }

  const shareRef = doc(db, 'sharedProjects', shareId);
  try {
    const snap = await getDoc(shareRef);
    if (!snap.exists()) {
      return { status: 'unavailable' };
    }
    const mapped = firestoreDocToSharedProject(snap.id, snap.data());
    if (!mapped.isEnabled) {
      return { status: 'unavailable' };
    }
    return { status: 'ok', project: mapped };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { status: 'unavailable' };
    }
    if (isNetworkOfflineError(error)) {
      return { status: 'offline' };
    }
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Unable to load shared project.',
    };
  }
}
