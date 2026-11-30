import { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  Cloud,
  CloudOff,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import {
  CreateProjectInput,
  CreationMode,
  MindMapData,
  MindMapNodeColor,
  MindMapTemplate,
  NavTab,
  NotificationItem,
  PendingCloudOp,
  ProjectItem,
  SyncStatus,
  TemplateCategory,
  UserProfileDoc,
} from './types/workspace';
import {
  PROJECTS_STORAGE_KEY,
  createProjectRecord,
  loadProjects,
  saveProjects,
} from './utils/projectStorage';
import {
  auth,
  isFirebaseConfigured,
  isNetworkOfflineError,
  isPermissionDeniedError,
  testFirestoreConnection,
} from './firebase';
import {
  deleteCloudProject,
  deleteProjectShareDoc,
  enableOrCreateProjectShare,
  ensureUserProfileDoc,
  fetchUserProjectsOnce,
  loadCloudCache,
  loadPendingOps,
  regenerateProjectShare,
  saveCloudCache,
  savePendingOps,
  setProjectShareEnabled,
  subscribeUserProjects,
  syncActiveShareSnapshot,
  toggleCloudProjectFavorite,
  updateUserProfileDisplayName,
  upsertCloudProject,
} from './services/firebaseProjects';
import { Sidebar } from './components/Sidebar';
import { TopNavBar } from './components/TopNavBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { QuickActions } from './components/QuickActions';
import { RecentProjects } from './components/RecentProjects';
import { AiAssistantCard } from './components/AiAssistantCard';
import { CreateSheetModal, InfoModal } from './components/CreateSheetModal';
import {
  DeleteProjectModal,
  ProjectDetailModal,
  RenameProjectModal,
} from './components/ProjectModals';
import { MyMapsView, FavoritesView, ProfileView } from './components/SecondaryViews';
import { MindMapEditor } from './components/editor/MindMapEditor';
import { AiAssistantView } from './components/ai/AiAssistantView';
import { AuthScreen } from './components/auth/AuthScreen';
import { ConflictStrategy, MigrationModal } from './components/cloud/MigrationModal';
import { ConflictBannerModal } from './components/cloud/ConflictBannerModal';
import { ShareModal } from './components/share/ShareModal';
import { SharedProjectView } from './components/share/SharedProjectView';
import { TemplateLibraryView } from './components/templates/TemplateLibraryView';
import { SaveTemplateModal } from './components/templates/SaveTemplateModal';
import { cloneTemplateToCreateInput } from './data/mindMapTemplates';
import {
  deleteCloudUserTemplate,
  generateUserTemplateId,
  loadLocalUserTemplates,
  saveCloudUserTemplate,
  saveLocalUserTemplates,
  subscribeUserTemplates,
} from './services/firebaseTemplates';

function readShareParamFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const val = new URLSearchParams(window.location.search).get('share');
  return val && val.trim() ? val.trim() : null;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'welcome-phase-5',
    title: 'Cloud Sync Active',
    message: 'Your mind maps, AI notes, org charts, and lists synchronize across devices via Cloud Firestore.',
    timestamp: 'New',
    read: false,
  },
];

function applyPendingOpsToProjects(
  baseProjects: ProjectItem[],
  pendingOps: PendingCloudOp[]
): ProjectItem[] {
  if (pendingOps.length === 0) return baseProjects;
  const map = new Map<string, ProjectItem>(baseProjects.map((p) => [p.id, p]));
  for (const op of pendingOps) {
    if (op.kind === 'delete') {
      map.delete(op.id);
    } else if (op.kind === 'upsert' && op.project) {
      map.set(op.id, op.project);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localOnlyMode, setLocalOnlyMode] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'signup'>('login');
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const [activeEditorProjectId, setActiveEditorProjectId] = useState<string | null>(null);
  const [editorReloadVersion, setEditorReloadVersion] = useState(0);
  const [conflictRemoteProject, setConflictRemoteProject] = useState<ProjectItem | null>(null);

  const [localUnmigratedProjects, setLocalUnmigratedProjects] = useState<ProjectItem[]>(() =>
    loadProjects()
  );
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState<CreationMode | null>(null);
  const [infoModal, setInfoModal] = useState<'shortcuts' | null>(null);

  const [detailProject, setDetailProject] = useState<ProjectItem | null>(null);
  const [renameTarget, setRenameTarget] = useState<ProjectItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [shareModalProjectId, setShareModalProjectId] = useState<string | null>(null);
  const [sharedViewId, setSharedViewId] = useState<string | null>(() => readShareParamFromUrl());
  const [userTemplates, setUserTemplates] = useState<MindMapTemplate[]>([]);
  const [saveTemplateModalOpen, setSaveTemplateModalOpen] = useState(false);
  const [saveTemplateSourceProject, setSaveTemplateSourceProject] = useState<ProjectItem | null>(
    null
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingOpsRef = useRef<PendingCloudOp[]>([]);
  const activeEditorProjectIdRef = useRef<string | null>(null);
  const editorDirtyRef = useRef(false);
  const lastLocalWriteTsRef = useRef<Record<string, number>>({});
  const projectsRef = useRef<ProjectItem[]>([]);
  const flushingRef = useRef(false);

  useEffect(() => {
    activeEditorProjectIdRef.current = activeEditorProjectId;
  }, [activeEditorProjectId]);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  // Boot connection check & popstate listener for ?share=<id>
  useEffect(() => {
    void testFirestoreConnection();
    const handlePopState = () => {
      setSharedViewId(readShareParamFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Network connectivity listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (authUser && pendingOpsRef.current.length === 0) {
        setSyncStatus('syncing');
        void fetchUserProjectsOnce(authUser.uid)
          .then((items) => {
            setProjects(items);
            saveCloudCache(authUser.uid, items);
            setSyncStatus('synced');
            setSyncErrorMessage(null);
          })
          .catch((err) => {
            if (isNetworkOfflineError(err)) {
              setSyncStatus('offline');
            } else {
              setSyncStatus('failed');
              setSyncErrorMessage(err instanceof Error ? err.message : 'Sync failed.');
            }
          });
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (authUser) {
        setSyncStatus('offline');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [authUser]);

  // Flush offline queued operations when online & authenticated
  const flushPendingOps = useCallback(
    async (uid: string) => {
      if (flushingRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }

      const ops = [...pendingOpsRef.current];
      if (ops.length === 0) return;

      flushingRef.current = true;
      setSyncStatus('syncing');
      setSyncErrorMessage(null);

      const remaining: PendingCloudOp[] = [];
      let encounteredError: unknown = null;

      for (let i = 0; i < ops.length; i++) {
        const op = ops[i];
        try {
          if (op.kind === 'delete') {
            await deleteCloudProject(uid, op.id);
          } else if (op.kind === 'upsert' && op.project) {
            await upsertCloudProject(uid, op.project);
          }
          lastLocalWriteTsRef.current[op.id] = Date.now();
        } catch (err) {
          encounteredError = err;
          remaining.push(...ops.slice(i));
          break;
        }
      }

      pendingOpsRef.current = remaining;
      savePendingOps(uid, remaining);
      flushingRef.current = false;

      if (encounteredError) {
        if (isNetworkOfflineError(encounteredError)) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('failed');
          setSyncErrorMessage(
            encounteredError instanceof Error
              ? encounteredError.message
              : 'Failed to synchronize pending changes.'
          );
        }
      } else {
        setSyncStatus('synced');
      }
    },
    []
  );

  // Listen for Firebase Auth state changes
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      setLocalOnlyMode(true);
      setProjects(loadProjects());
      setSyncStatus('local');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        pendingOpsRef.current = [];
        setUserProfile(null);
        setActiveEditorProjectId(null);
        setDetailProject(null);
        setRenameTarget(null);
        setDeleteTarget(null);
        setShareModalProjectId(null);
        setConflictRemoteProject(null);
        setMigrationModalOpen(false);
        setSaveTemplateModalOpen(false);
        setSaveTemplateSourceProject(null);
        setProjects([]);
        setUserTemplates([]);
        setSyncStatus('local');
        setSyncErrorMessage(null);
      } else {
        setLocalOnlyMode(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Load projects & templates for Local Only mode
  useEffect(() => {
    if (!authReady || authUser || !localOnlyMode) return;
    setProjects(loadProjects());
    setUserTemplates(loadLocalUserTemplates());
    setSyncStatus('local');
    setSyncErrorMessage(null);
  }, [authReady, authUser, localOnlyMode]);

  // Persist changes to localStorage ONLY when in Local Only mode
  useEffect(() => {
    if (!authReady || authUser || !localOnlyMode) return;
    saveProjects(projects);
    setLocalUnmigratedProjects(projects);
  }, [projects, authReady, authUser, localOnlyMode]);

  // Listen for cross-tab localStorage updates in Local Only mode
  useEffect(() => {
    if (!localOnlyMode || authUser) return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === PROJECTS_STORAGE_KEY) {
        setProjects(loadProjects());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [localOnlyMode, authUser]);

  // Subscribe to Firestore projects and ensure user profile when authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;

    const uid = authUser.uid;
    let active = true;

    pendingOpsRef.current = loadPendingOps(uid);
    const cached = loadCloudCache(uid);
    const initialList = applyPendingOpsToProjects(cached, pendingOpsRef.current);
    setProjects(initialList);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
    } else {
      setSyncStatus('syncing');
    }

    setSyncErrorMessage(null);

    void ensureUserProfileDoc(authUser).then((profile) => {
      if (active) {
        setUserProfile((prev) => {
          if (prev && prev.uid === uid && !authUser.displayName) {
            return prev;
          }
          return profile;
        });
      }
    });

    // Detect local projects waiting to be migrated
    const localStored = loadProjects();
    setLocalUnmigratedProjects(localStored);
    const skippedKey = `mindflow_migration_dismissed_${uid}`;
    const alreadyDismissed =
      typeof window !== 'undefined' && window.sessionStorage?.getItem(skippedKey) === '1';
    if (localStored.length > 0 && !alreadyDismissed) {
      setMigrationModalOpen(true);
    }

    const unsubscribe = subscribeUserProjects(
      uid,
      (cloudItems, meta) => {
        if (!active) return;

        // Check active editor for multi-device remote updates
        const openId = activeEditorProjectIdRef.current;
        if (openId && !meta.hasPendingWrites && !meta.fromCache) {
          const remoteItem = cloudItems.find((p) => p.id === openId);
          const localCurrent = projectsRef.current.find((p) => p.id === openId);
          const lastWriteAge = Date.now() - (lastLocalWriteTsRef.current[openId] ?? 0);

          if (
            remoteItem &&
            localCurrent &&
            lastWriteAge > 2500 &&
            new Date(remoteItem.updatedAt).getTime() > new Date(localCurrent.updatedAt).getTime()
          ) {
            if (editorDirtyRef.current) {
              setConflictRemoteProject(remoteItem);
            } else {
              setEditorReloadVersion((v) => v + 1);
            }
          }
        }

        const merged = applyPendingOpsToProjects(cloudItems, pendingOpsRef.current);
        setProjects(merged);
        saveCloudCache(uid, merged);

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSyncStatus('offline');
        } else if (pendingOpsRef.current.length > 0) {
          void flushPendingOps(uid);
        } else if (!meta.fromCache && !meta.hasPendingWrites) {
          setSyncStatus('synced');
          setSyncErrorMessage(null);
        }
      },
      (err) => {
        if (!active) return;
        if (isNetworkOfflineError(err)) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('failed');
          setSyncErrorMessage(
            err instanceof Error ? err.message : 'Cloud synchronization error.'
          );
        }
      }
    );

    if (pendingOpsRef.current.length > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
      void flushPendingOps(uid);
    }

    const unsubscribeTemplates = subscribeUserTemplates(
      uid,
      (cloudTemplates) => {
        if (!active) return;
        setUserTemplates(cloudTemplates);
      },
      () => {
        // Non-fatal: built-in templates remain available even if custom templates fail to load
      }
    );

    return () => {
      active = false;
      unsubscribe();
      unsubscribeTemplates();
    };
  }, [authReady, authUser, flushPendingOps]);

  // Automatically flush pending operations when browser returns online
  useEffect(() => {
    if (isOnline && authUser && pendingOpsRef.current.length > 0) {
      void flushPendingOps(authUser.uid);
    }
  }, [isOnline, authUser, flushPendingOps]);

  // Keep open detail modal synchronized if project is starred/renamed
  useEffect(() => {
    if (!detailProject) return;
    const latest = projects.find((p) => p.id === detailProject.id) ?? null;
    setDetailProject(latest);
  }, [projects, detailProject]);

  // Global keyboard shortcuts on dashboard (disabled while Mind Map Editor or Auth screen is open)
  useEffect(() => {
    if (activeEditorProjectId || (!authUser && !localOnlyMode)) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isTyping) return;

      const hasModalOpen =
        createOpen ||
        Boolean(infoModal) ||
        Boolean(renameTarget) ||
        Boolean(deleteTarget) ||
        Boolean(detailProject) ||
        Boolean(shareModalProjectId) ||
        saveTemplateModalOpen ||
        migrationModalOpen;

      if (e.key === '[') {
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key.toLowerCase() === 'c' && !hasModalOpen) {
        setSelectedMode(null);
        setCreateOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeEditorProjectId,
    authUser,
    localOnlyMode,
    createOpen,
    infoModal,
    renameTarget,
    deleteTarget,
    detailProject,
    shareModalProjectId,
    saveTemplateModalOpen,
    migrationModalOpen,
  ]);

  const queuePendingOp = useCallback((uid: string, op: PendingCloudOp) => {
    const filtered = pendingOpsRef.current.filter((item) => item.id !== op.id);
    const next = [...filtered, op];
    pendingOpsRef.current = next;
    savePendingOps(uid, next);
  }, []);

  const removePendingOp = useCallback((uid: string, projectId: string) => {
    const next = pendingOpsRef.current.filter((item) => item.id !== projectId);
    pendingOpsRef.current = next;
    savePendingOps(uid, next);
  }, []);

  const syncUpsertProject = useCallback(
    async (uid: string, project: ProjectItem) => {
      lastLocalWriteTsRef.current[project.id] = Date.now();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queuePendingOp(uid, {
          id: project.id,
          kind: 'upsert',
          project,
          queuedAt: new Date().toISOString(),
        });
        setSyncStatus('offline');
        return;
      }

      setSyncStatus('syncing');
      setSyncErrorMessage(null);
      try {
        await upsertCloudProject(uid, project);
        if (project.shareId && project.shareEnabled) {
          await syncActiveShareSnapshot(uid, project).catch(() => undefined);
        }
        removePendingOp(uid, project.id);
        if (pendingOpsRef.current.length === 0) {
          setSyncStatus('synced');
        }
      } catch (err) {
        if (!isPermissionDeniedError(err)) {
          queuePendingOp(uid, {
            id: project.id,
            kind: 'upsert',
            project,
            queuedAt: new Date().toISOString(),
          });
        }
        if (isNetworkOfflineError(err)) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('failed');
          setSyncErrorMessage(
            err instanceof Error ? err.message : 'Failed to save project to Firestore.'
          );
        }
      }
    },
    [queuePendingOp, removePendingOp]
  );

  const handleEditorDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty;
  }, []);

  const handleOpenCreate = (mode?: CreationMode) => {
    setSelectedMode(mode ?? null);
    setCreateOpen(true);
  };

  const handleCreateProject = (input: CreateProjectInput) => {
    const created = createProjectRecord(input);
    const stamped: ProjectItem = authUser ? { ...created, ownerId: authUser.uid } : created;

    setProjects((prev) => {
      const next = [stamped, ...prev];
      if (authUser) {
        saveCloudCache(authUser.uid, next);
      } else {
        saveProjects(next);
      }
      return next;
    });

    setCreateOpen(false);
    setSelectedMode(null);

    if (authUser) {
      void syncUpsertProject(authUser.uid, stamped);
    }

    if (stamped.type === 'mindmap') {
      setActiveEditorProjectId(stamped.id);
    }
  };

  const handleSaveAiProject = useCallback(
    (input: CreateProjectInput): string => {
      const created = createProjectRecord(input);
      const stamped: ProjectItem = authUser ? { ...created, ownerId: authUser.uid } : created;

      setProjects((prev) => {
        const next = [stamped, ...prev];
        if (authUser) {
          saveCloudCache(authUser.uid, next);
        } else {
          saveProjects(next);
        }
        return next;
      });

      if (authUser) {
        void syncUpsertProject(authUser.uid, stamped);
      }

      return stamped.id;
    },
    [authUser, syncUpsertProject]
  );

  const handleSelectProject = (project: ProjectItem) => {
    if (project.type === 'mindmap') {
      setDetailProject(null);
      setActiveEditorProjectId(project.id);
      return;
    }
    setDetailProject(project);
  };

  const handleSaveMindMap = useCallback(
    (projectId: string, title: string, mindMapData: MindMapData) => {
      const now = new Date().toISOString();
      let updatedRecord: ProjectItem | null = null;

      setProjects((prev) => {
        const next = prev
          .map((p) => {
            if (p.id === projectId && p.type === 'mindmap') {
              updatedRecord = {
                ...p,
                title,
                mindMapData,
                nodeCount: mindMapData.nodes.length,
                updatedAt: now,
              };
              return updatedRecord;
            }
            return p;
          })
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

        if (authUser) {
          saveCloudCache(authUser.uid, next);
        } else {
          saveProjects(next);
        }
        return next;
      });

      if (authUser && updatedRecord) {
        void syncUpsertProject(authUser.uid, updatedRecord);
      }
    },
    [authUser, syncUpsertProject]
  );

  const handleRenameProject = (id: string, newTitle: string) => {
    const now = new Date().toISOString();
    let updatedRecord: ProjectItem | null = null;

    setProjects((prev) => {
      const next = prev
        .map((p) => {
          if (p.id === id) {
            updatedRecord = { ...p, title: newTitle, updatedAt: now };
            return updatedRecord;
          }
          return p;
        })
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      if (authUser) {
        saveCloudCache(authUser.uid, next);
      } else {
        saveProjects(next);
      }
      return next;
    });

    setRenameTarget(null);

    if (authUser && updatedRecord) {
      void syncUpsertProject(authUser.uid, updatedRecord);
    }
  };

  const handleDeleteProject = async (id: string) => {
    const targetProject = projectsRef.current.find((p) => p.id === id);

    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (authUser) {
        saveCloudCache(authUser.uid, next);
      } else {
        saveProjects(next);
      }
      return next;
    });

    setDeleteTarget(null);
    if (detailProject?.id === id) {
      setDetailProject(null);
    }
    if (shareModalProjectId === id) {
      setShareModalProjectId(null);
    }
    if (activeEditorProjectId === id) {
      setActiveEditorProjectId(null);
    }

    if (authUser) {
      const uid = authUser.uid;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queuePendingOp(uid, { id, kind: 'delete', queuedAt: new Date().toISOString() });
        setSyncStatus('offline');
        return;
      }

      setSyncStatus('syncing');
      setSyncErrorMessage(null);
      try {
        await deleteCloudProject(uid, id);
        if (targetProject?.shareId) {
          await deleteProjectShareDoc(targetProject.shareId);
        }
        removePendingOp(uid, id);
        if (pendingOpsRef.current.length === 0) {
          setSyncStatus('synced');
        }
      } catch (err) {
        queuePendingOp(uid, { id, kind: 'delete', queuedAt: new Date().toISOString() });
        if (isNetworkOfflineError(err)) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('failed');
          setSyncErrorMessage(
            err instanceof Error ? err.message : 'Failed to delete project from cloud.'
          );
        }
      }
    }
  };

  const handleToggleFavorite = async (id: string) => {
    let targetFavorite = false;
    const now = new Date().toISOString();
    let updatedRecord: ProjectItem | null = null;

    setProjects((prev) => {
      const next = prev.map((p) => {
        if (p.id === id) {
          targetFavorite = !p.isFavorite;
          updatedRecord = { ...p, isFavorite: targetFavorite, updatedAt: now };
          return updatedRecord;
        }
        return p;
      });
      if (authUser) {
        saveCloudCache(authUser.uid, next);
      } else {
        saveProjects(next);
      }
      return next;
    });

    if (authUser && updatedRecord) {
      const uid = authUser.uid;
      lastLocalWriteTsRef.current[id] = Date.now();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queuePendingOp(uid, {
          id,
          kind: 'upsert',
          project: updatedRecord,
          queuedAt: new Date().toISOString(),
        });
        setSyncStatus('offline');
        return;
      }

      setSyncStatus('syncing');
      try {
        await toggleCloudProjectFavorite(uid, id, targetFavorite);
        if (pendingOpsRef.current.length === 0) {
          setSyncStatus('synced');
        }
      } catch (err) {
        if (updatedRecord) {
          queuePendingOp(uid, {
            id,
            kind: 'upsert',
            project: updatedRecord,
            queuedAt: new Date().toISOString(),
          });
        }
        if (isNetworkOfflineError(err)) {
          setSyncStatus('offline');
        } else {
          setSyncStatus('failed');
          setSyncErrorMessage(err instanceof Error ? err.message : 'Favorite update failed.');
        }
      }
    }
  };

  const handleUpdateDisplayName = async (newName: string) => {
    if (!authUser) return;
    const savedName = await updateUserProfileDisplayName(authUser, newName);
    setUserProfile((prev) =>
      prev
        ? { ...prev, displayName: savedName, updatedAt: new Date().toISOString() }
        : {
            uid: authUser.uid,
            displayName: savedName,
            email: authUser.email ?? '',
            createdAt: authUser.metadata.creationTime ?? new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
    );
  };

  const handleOpenAuth = useCallback((mode: 'login' | 'signup' = 'login') => {
    setAuthInitialMode(mode);
    setLocalOnlyMode(false);
  }, []);

  const handleLogout = async () => {
    if (authUser && pendingOpsRef.current.length > 0 && navigator.onLine) {
      await flushPendingOps(authUser.uid);
    }
    await signOut(auth);
    setAuthInitialMode('login');
    setLocalOnlyMode(false);
    setActiveTab('home');
  };

  const handleRetrySync = () => {
    if (!authUser) return;
    if (pendingOpsRef.current.length > 0) {
      void flushPendingOps(authUser.uid);
    } else {
      setSyncStatus('syncing');
      void fetchUserProjectsOnce(authUser.uid)
        .then((items) => {
          setProjects(items);
          saveCloudCache(authUser.uid, items);
          setSyncStatus('synced');
          setSyncErrorMessage(null);
        })
        .catch((err) => {
          if (isNetworkOfflineError(err)) {
            setSyncStatus('offline');
          } else {
            setSyncStatus('failed');
            setSyncErrorMessage(err instanceof Error ? err.message : 'Sync failed.');
          }
        });
    }
  };

  const handleMigrateLocalProjects = async (
    selectedIds: string[],
    conflictStrategy: ConflictStrategy
  ): Promise<{ uploadedIds: string[]; failedCount: number; errorMessage?: string }> => {
    if (!authUser) {
      return { uploadedIds: [], failedCount: selectedIds.length, errorMessage: 'Not signed in.' };
    }

    const uid = authUser.uid;
    const cloudIds = new Set(projects.map((p) => p.id));
    const currentLocal = loadProjects();
    const toProcess = currentLocal.filter((p) => selectedIds.includes(p.id));

    const uploadedIds: string[] = [];
    let failedCount = 0;
    let lastError: string | undefined;

    setSyncStatus('syncing');

    for (const localProj of toProcess) {
      const hasConflict = cloudIds.has(localProj.id);
      if (hasConflict && conflictStrategy === 'skip') {
        uploadedIds.push(localProj.id);
        continue;
      }

      let targetProject: ProjectItem = { ...localProj, ownerId: uid };
      if (hasConflict && conflictStrategy === 'copy') {
        const newId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        targetProject = {
          ...localProj,
          id: newId,
          title: `${localProj.title} (Local Copy)`,
          ownerId: uid,
        };
      }

      try {
        await upsertCloudProject(uid, targetProject);
        uploadedIds.push(localProj.id);
      } catch (err) {
        failedCount++;
        lastError = err instanceof Error ? err.message : 'Upload failed.';
      }
    }

    // Remove ONLY confirmed uploaded/skipped projects from localStorage
    const remainingLocal = currentLocal.filter((p) => !uploadedIds.includes(p.id));
    saveProjects(remainingLocal);
    setLocalUnmigratedProjects(remainingLocal);

    if (failedCount === 0) {
      setMigrationModalOpen(false);
      setSyncStatus('synced');
    } else {
      setSyncStatus('failed');
      setSyncErrorMessage(lastError ?? 'Some local projects could not be uploaded.');
    }

    return { uploadedIds, failedCount, errorMessage: lastError };
  };

  const handleSkipMigration = () => {
    if (authUser && typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(`mindflow_migration_dismissed_${authUser.uid}`, '1');
    }
    setMigrationModalOpen(false);
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const updateProjectShareLocalState = useCallback(
    (projectId: string, shareId: string, shareEnabled: boolean) => {
      const now = new Date().toISOString();
      setProjects((prev) => {
        const next = prev.map((p) =>
          p.id === projectId ? { ...p, shareId, shareEnabled, updatedAt: now } : p
        );
        if (authUser) {
          saveCloudCache(authUser.uid, next);
        }
        return next;
      });
    },
    [authUser]
  );

  const handleEnableShare = useCallback(
    async (project: ProjectItem) => {
      if (!authUser) {
        throw new Error('Sign in with Firebase Authentication to create a share link.');
      }
      lastLocalWriteTsRef.current[project.id] = Date.now();
      const result = await enableOrCreateProjectShare(authUser.uid, project);
      updateProjectShareLocalState(project.id, result.shareId, result.shareEnabled);
      return result;
    },
    [authUser, updateProjectShareLocalState]
  );

  const handleToggleShare = useCallback(
    async (project: ProjectItem, enabled: boolean) => {
      if (!authUser) {
        throw new Error('Sign in with Firebase Authentication to manage share permissions.');
      }
      lastLocalWriteTsRef.current[project.id] = Date.now();
      const result = await setProjectShareEnabled(authUser.uid, project, enabled);
      updateProjectShareLocalState(project.id, result.shareId, result.shareEnabled);
      return result;
    },
    [authUser, updateProjectShareLocalState]
  );

  const handleRegenerateShare = useCallback(
    async (project: ProjectItem) => {
      if (!authUser) {
        throw new Error('Sign in with Firebase Authentication to regenerate share links.');
      }
      lastLocalWriteTsRef.current[project.id] = Date.now();
      const result = await regenerateProjectShare(authUser.uid, project);
      updateProjectShareLocalState(project.id, result.shareId, result.shareEnabled);
      return result;
    },
    [authUser, updateProjectShareLocalState]
  );

  const handleSyncShareSnapshot = useCallback(
    async (project: ProjectItem) => {
      if (!authUser) {
        throw new Error('Sign in required to sync shared snapshot.');
      }
      await syncActiveShareSnapshot(authUser.uid, project);
    },
    [authUser]
  );

  const handlePreviewShare = useCallback((shareId: string) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('share', shareId);
      window.history.pushState({}, '', url.toString());
    }
    setSharedViewId(shareId);
  }, []);

  const handleExitSharedView = useCallback(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('share');
      window.history.replaceState({}, '', url.toString());
    }
    setSharedViewId(null);
  }, []);

  const handleUseTemplate = (template: MindMapTemplate) => {
    const input = cloneTemplateToCreateInput(template);
    handleCreateProject(input);
  };

  const handleOpenSaveTemplateModal = (sourceProject?: ProjectItem | null) => {
    setSaveTemplateSourceProject(sourceProject ?? null);
    setSaveTemplateModalOpen(true);
  };

  const handleSaveMapAsTemplate = useCallback(
    async ({
      sourceProject,
      title,
      description,
      category,
      accentColor,
    }: {
      sourceProject: ProjectItem;
      title: string;
      description: string;
      category: TemplateCategory;
      accentColor: MindMapNodeColor;
    }) => {
      const cloned = cloneTemplateToCreateInput({
        id: sourceProject.id,
        title,
        description,
        category,
        icon: 'bookmark',
        accentColor,
        mindMapLayout: sourceProject.mindMapLayout ?? 'radial',
        centralTopic: sourceProject.centralTopic || sourceProject.title,
        mindMapData: sourceProject.mindMapData ?? { nodes: [], edges: [] },
        nodeCount: sourceProject.mindMapData?.nodes.length ?? sourceProject.nodeCount,
      });

      const now = new Date().toISOString();
      const newTemplate: MindMapTemplate = {
        id: generateUserTemplateId(),
        ownerId: authUser?.uid,
        title,
        description,
        category,
        icon: 'bookmark',
        accentColor,
        mindMapLayout: cloned.mindMapLayout ?? 'radial',
        centralTopic: cloned.centralTopic ?? sourceProject.title,
        mindMapData: cloned.mindMapData ?? { nodes: [], edges: [] },
        nodeCount: cloned.mindMapData?.nodes.length ?? 0,
        sourceProjectId: sourceProject.id,
        createdAt: now,
        updatedAt: now,
        isCustom: true,
      };

      if (authUser) {
        await saveCloudUserTemplate(authUser.uid, newTemplate);
      } else {
        setUserTemplates((prev) => {
          const next = [newTemplate, ...prev];
          saveLocalUserTemplates(next);
          return next;
        });
      }
    },
    [authUser]
  );

  const handleDeleteUserTemplate = useCallback(
    async (template: MindMapTemplate) => {
      if (authUser) {
        await deleteCloudUserTemplate(authUser.uid, template.id);
      } else {
        setUserTemplates((prev) => {
          const next = prev.filter((t) => t.id !== template.id);
          saveLocalUserTemplates(next);
          return next;
        });
      }
    },
    [authUser]
  );

  if (sharedViewId) {
    return <SharedProjectView shareId={sharedViewId} onExitToApp={handleExitSharedView} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#101116] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#2196F3] animate-spin" />
        <p className="text-sm text-[#9CA3AF]">Loading MindFlow Studio...</p>
      </div>
    );
  }

  if (!authUser && !localOnlyMode) {
    return (
      <AuthScreen
        initialMode={authInitialMode}
        onAuthenticated={(user, profile) => {
          setAuthUser(user);
          if (profile) {
            setUserProfile(profile);
          }
          setLocalOnlyMode(false);
        }}
        onContinueLocal={() => setLocalOnlyMode(true)}
        localProjectCount={localUnmigratedProjects.length}
      />
    );
  }

  const activeEditorProject = activeEditorProjectId
    ? projects.find((p) => p.id === activeEditorProjectId && p.type === 'mindmap') ?? null
    : null;

  if (activeEditorProject) {
    return (
      <>
        <MindMapEditor
          key={`${activeEditorProject.id}-${editorReloadVersion}`}
          project={activeEditorProject}
          onSaveMindMap={handleSaveMindMap}
          cloudSyncStatus={authUser ? syncStatus : undefined}
          onDirtyChange={handleEditorDirtyChange}
          isAuthenticated={Boolean(authUser)}
          isFirebaseConfigured={isFirebaseConfigured}
          isOnline={isOnline}
          onEnableShare={handleEnableShare}
          onToggleShare={handleToggleShare}
          onRegenerateShare={handleRegenerateShare}
          onSyncShareSnapshot={handleSyncShareSnapshot}
          onOpenAuth={() => {
            setActiveEditorProjectId(null);
            handleOpenAuth('login');
          }}
          onPreviewShare={handlePreviewShare}
          onSaveAsTemplate={handleSaveMapAsTemplate}
          userTemplates={userTemplates}
          userProjects={projects}
          onUseTemplate={handleUseTemplate}
          onDeleteUserTemplate={handleDeleteUserTemplate}
          onBack={() => {
            setActiveEditorProjectId(null);
            setConflictRemoteProject(null);
            setActiveTab('maps');
          }}
        />
        <ConflictBannerModal
          remoteProject={conflictRemoteProject}
          onUseCloudVersion={() => {
            setConflictRemoteProject(null);
            setEditorReloadVersion((v) => v + 1);
          }}
          onKeepLocalChanges={() => {
            setConflictRemoteProject(null);
            if (authUser && activeEditorProject) {
              void syncUpsertProject(authUser.uid, activeEditorProject);
            }
          }}
        />
      </>
    );
  }

  const favoriteCount = projects.filter((p) => p.isFavorite).length;

  return (
    <div className="min-h-screen bg-[#101116] text-white flex overflow-x-hidden">
      {/* Desktop Collapsible Side Navigation */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onOpenCreate={() => handleOpenCreate()}
        projectCount={projects.length}
        favoriteCount={favoriteCount}
      />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopNavBar
          activeTab={activeTab}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
          onSelectTab={setActiveTab}
          onOpenCreate={() => handleOpenCreate()}
          onOpenShortcuts={() => setInfoModal('shortcuts')}
          searchInputRef={searchInputRef}
          userDisplayName={userProfile?.displayName ?? authUser?.displayName ?? undefined}
          userEmail={userProfile?.email ?? authUser?.email ?? null}
          isAuthenticated={Boolean(authUser)}
          syncStatus={authUser ? syncStatus : 'local'}
          onRetrySync={handleRetrySync}
          onLogout={handleLogout}
          onOpenAuth={() => handleOpenAuth('login')}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-36 md:pb-12">
          {activeTab === 'home' && (
            <div className="space-y-7 sm:space-y-8">
              {/* Unauthenticated Cloud Sync Promotional Banner (Hidden completely once authenticated) */}
              {!authUser && (
                <section
                  aria-label="Cloud synchronization benefits"
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#191B24] via-[#191B24] to-[#20232E] border border-[#2196F3]/25 px-5 py-6 sm:px-8 sm:py-7"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#2196F3]/[0.14] blur-3xl"
                  />
                  <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="max-w-2xl space-y-2.5">
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight text-balance">
                        Think clearly. Sync your mind maps across every device.
                      </h2>
                      <p className="text-sm text-[#A1A6B8] leading-relaxed">
                        Sign in to securely store your interactive mind maps, organizational charts, structured lists, and AI-generated study notes in the cloud.
                      </p>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-[#D1D5DB]">
                        <span className="inline-flex items-center gap-1.5">
                          <Cloud className="w-3.5 h-3.5 text-[#2196F3]" />
                          <span>Real-time Cloud Firestore sync</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[#8B5CF6]" />
                          <span>Private per-account cloud backup</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenAuth('login')}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-sm font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20 whitespace-nowrap"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenAuth('signup')}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#20232E] hover:bg-[#282C3B] border border-white/[0.1] text-sm font-medium text-white transition-colors whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4 text-[#A78BFA]" />
                        <span>Create Account</span>
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* 1. Welcome Section */}
              <section
                aria-labelledby="welcome-heading"
                className="relative overflow-hidden rounded-2xl bg-[#191B24] border border-white/[0.07] px-5 py-6 sm:px-8 sm:py-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#2196F3]/[0.12] blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 right-24 w-64 h-64 rounded-full bg-[#8B5CF6]/[0.10] blur-3xl"
                />

                <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="max-w-xl">
                    {authUser && (
                      <div className="mb-2.5 flex items-center gap-2" aria-live="polite">
                        {syncStatus === 'syncing' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
                            <Loader2 className="w-3.5 h-3.5 text-[#2196F3] animate-spin" />
                            <span>Syncing...</span>
                          </span>
                        ) : syncStatus === 'synced' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                            <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Synced</span>
                          </span>
                        ) : syncStatus === 'offline' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
                            <CloudOff className="w-3.5 h-3.5 text-amber-400" />
                            <span>Offline</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-xs font-medium text-red-200">
                            <span className="inline-flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                              <span>Sync Failed</span>
                            </span>
                            <button
                              type="button"
                              onClick={handleRetrySync}
                              className="inline-flex items-center gap-1 text-[#93C5FD] hover:text-white underline underline-offset-2"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          </span>
                        )}
                      </div>
                    )}

                    <h1
                      id="welcome-heading"
                      className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance"
                    >
                      {authUser
                        ? (() => {
                            const displayName = (
                              userProfile?.displayName ||
                              authUser.displayName ||
                              authUser.email?.split('@')[0] ||
                              ''
                            ).trim();
                            return displayName ? `Welcome back, ${displayName}!` : 'Welcome back!';
                          })()
                        : 'Welcome back!'}
                    </h1>
                    <p className="mt-2 text-sm sm:text-base text-[#A1A6B8] leading-relaxed">
                      Organize your thoughts. Visualize your ideas.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenCreate('mindmap')}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] active:scale-[0.98] text-sm font-medium text-white transition-all shadow-lg shadow-[#2196F3]/20 whitespace-nowrap"
                    >
                      Start Mapping
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('maps')}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#20232E] hover:bg-[#282C3B] border border-white/[0.08] text-sm font-medium text-white transition-colors whitespace-nowrap"
                    >
                      Browse Maps
                    </button>
                  </div>
                </div>
              </section>

              {/* 2. Quick Actions */}
              <QuickActions
                onSelectAction={(mode) => handleOpenCreate(mode)}
                onBrowseTemplates={() => setActiveTab('templates')}
                searchQuery={searchQuery}
              />

              {/* 3. Recent Projects */}
              <RecentProjects
                projects={projects}
                searchQuery={searchQuery}
                onClearSearch={() => setSearchQuery('')}
                onOpenCreate={(mode) => handleOpenCreate(mode)}
                onSelectProject={handleSelectProject}
                onRenameProject={setRenameTarget}
                onDeleteProject={setDeleteTarget}
                onToggleFavorite={handleToggleFavorite}
                onSaveAsTemplate={(proj) => handleOpenSaveTemplateModal(proj)}
                maxItems={6}
                onViewAll={() => setActiveTab('maps')}
              />

              {/* 4. Create with AI */}
              <AiAssistantCard onExploreAi={() => setActiveTab('ai')} />
            </div>
          )}

          {activeTab === 'templates' && (
            <TemplateLibraryView
              userTemplates={userTemplates}
              userProjects={projects}
              globalSearchQuery={searchQuery}
              onUseTemplate={handleUseTemplate}
              onOpenSaveTemplate={() => handleOpenSaveTemplateModal(null)}
              onDeleteUserTemplate={handleDeleteUserTemplate}
            />
          )}

          {activeTab === 'maps' && (
            <MyMapsView
              projects={projects}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onOpenCreate={(mode) => handleOpenCreate(mode)}
              onSelectProject={handleSelectProject}
              onRenameProject={setRenameTarget}
              onDeleteProject={setDeleteTarget}
              onToggleFavorite={handleToggleFavorite}
              onSaveAsTemplate={(proj) => handleOpenSaveTemplateModal(proj)}
            />
          )}

          {activeTab === 'favorites' && (
            <FavoritesView
              projects={projects}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onOpenCreate={(mode) => handleOpenCreate(mode)}
              onSelectProject={handleSelectProject}
              onRenameProject={setRenameTarget}
              onDeleteProject={setDeleteTarget}
              onToggleFavorite={handleToggleFavorite}
              onSaveAsTemplate={(proj) => handleOpenSaveTemplateModal(proj)}
            />
          )}

          {activeTab === 'ai' && (
            <AiAssistantView
              onBack={() => setActiveTab('home')}
              onSaveAiProject={handleSaveAiProject}
              onOpenProjectInEditor={(projectId) => setActiveEditorProjectId(projectId)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              onOpenShortcuts={() => setInfoModal('shortcuts')}
              userProfile={userProfile}
              isAuthenticated={Boolean(authUser)}
              syncStatus={authUser ? syncStatus : 'local'}
              syncErrorMessage={syncErrorMessage}
              localPendingMigrationCount={authUser ? localUnmigratedProjects.length : 0}
              onUpdateDisplayName={handleUpdateDisplayName}
              onLogout={handleLogout}
              onOpenAuth={() => handleOpenAuth('login')}
              onOpenMigrationModal={() => setMigrationModalOpen(true)}
              onRetrySync={handleRetrySync}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation + Floating Action Button */}
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCreate={() => handleOpenCreate()}
      />

      {/* Responsive Creation Modal / Mobile Bottom Sheet */}
      <CreateSheetModal
        isOpen={createOpen}
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
        onCreateProject={handleCreateProject}
        onClose={() => setCreateOpen(false)}
      />

      {/* Project Management Modals */}
      <ProjectDetailModal
        project={detailProject}
        onRename={setRenameTarget}
        onDelete={setDeleteTarget}
        onToggleFavorite={handleToggleFavorite}
        onShare={(proj) => setShareModalProjectId(proj.id)}
        onClose={() => setDetailProject(null)}
      />

      <ShareModal
        isOpen={Boolean(shareModalProjectId)}
        project={
          shareModalProjectId
            ? projects.find((p) => p.id === shareModalProjectId) ?? null
            : null
        }
        isAuthenticated={Boolean(authUser)}
        isFirebaseConfigured={isFirebaseConfigured}
        isOnline={isOnline}
        onClose={() => setShareModalProjectId(null)}
        onEnableShare={handleEnableShare}
        onToggleShare={handleToggleShare}
        onRegenerateShare={handleRegenerateShare}
        onSyncSnapshot={handleSyncShareSnapshot}
        onOpenAuth={() => {
          setShareModalProjectId(null);
          handleOpenAuth('login');
        }}
        onPreviewShare={handlePreviewShare}
      />

      <RenameProjectModal
        project={renameTarget}
        onConfirm={handleRenameProject}
        onClose={() => setRenameTarget(null)}
      />

      <DeleteProjectModal
        project={deleteTarget}
        onConfirm={handleDeleteProject}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Local Projects Cloud Migration Modal */}
      <MigrationModal
        isOpen={migrationModalOpen && Boolean(authUser)}
        localProjects={localUnmigratedProjects}
        cloudProjects={projects}
        onMigrate={handleMigrateLocalProjects}
        onSkip={handleSkipMigration}
      />

      {/* Save Map as Template Modal */}
      <SaveTemplateModal
        isOpen={saveTemplateModalOpen}
        sourceProject={saveTemplateSourceProject}
        availableMindMaps={projects.filter((p) => p.type === 'mindmap')}
        onSaveTemplate={handleSaveMapAsTemplate}
        onClose={() => {
          setSaveTemplateModalOpen(false);
          setSaveTemplateSourceProject(null);
        }}
      />

      {/* Keyboard Shortcuts Modal */}
      <InfoModal mode={infoModal} onClose={() => setInfoModal(null)} />
    </div>
  );
}
