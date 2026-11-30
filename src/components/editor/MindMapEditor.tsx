import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  ConnectionMode,
  ConnectionLineType,
  SelectionMode,
  useReactFlow,
  addEdge,
  type Connection,
  type OnNodesChange,
  type OnEdgesChange,
  type OnMoveEnd,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Check,
  Loader2,
  Download,
  PlusCircle,
  GitBranchPlus,
  CornerDownRight,
  Link2,
  Trash2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Pencil,
  StickyNote,
  Palette,
  X,
  AlertTriangle,
  Info,
  BookOpen,
  CloudOff,
  AlertCircle,
  Share2,
  BookmarkPlus,
  LayoutTemplate,
  ChevronDown,
  MoreVertical,
} from 'lucide-react';
import {
  MindMapData,
  MindMapNodeColor,
  MindMapNodeRole,
  MindMapTemplate,
  ProjectItem,
  SyncStatus,
  TemplateCategory,
} from '../../types/workspace';
import {
  FIRST_LEVEL_BRANCH_COLORS,
  MindMapFlowEdge,
  MindMapFlowNode,
  NODE_COLOR_PALETTE,
  buildEdgeStyle,
  serializeMindMap,
  toFlowEdges,
  toFlowNodes,
} from './mindMapTheme';
import { MindMapNodeComponent, MindMapNodeContext } from './MindMapNode';
import { createInitialMindMapData } from '../../utils/projectStorage';
import { AiNotesView } from '../ai/AiNotesView';
import { ExportModal } from './ExportModal';
import { ShareModal } from '../share/ShareModal';
import { SaveTemplateModal } from '../templates/SaveTemplateModal';
import { EditorTemplatesModal } from '../templates/EditorTemplatesModal';

interface MindMapEditorProps {
  project: ProjectItem;
  onSaveMindMap: (projectId: string, title: string, data: MindMapData) => void;
  onBack: () => void;
  cloudSyncStatus?: SyncStatus;
  onDirtyChange?: (dirty: boolean) => void;
  isAuthenticated?: boolean;
  isFirebaseConfigured?: boolean;
  isOnline?: boolean;
  onEnableShare?: (project: ProjectItem) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onToggleShare?: (
    project: ProjectItem,
    enabled: boolean
  ) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onRegenerateShare?: (project: ProjectItem) => Promise<{ shareId: string; shareEnabled: boolean }>;
  onSyncShareSnapshot?: (project: ProjectItem) => Promise<void>;
  onOpenAuth?: () => void;
  onPreviewShare?: (shareId: string) => void;
  onSaveAsTemplate?: (payload: {
    sourceProject: ProjectItem;
    title: string;
    description: string;
    category: TemplateCategory;
    accentColor: MindMapNodeColor;
  }) => Promise<void>;
  userTemplates?: MindMapTemplate[];
  userProjects?: ProjectItem[];
  onUseTemplate?: (template: MindMapTemplate) => void;
  onDeleteUserTemplate?: (template: MindMapTemplate) => Promise<void>;
}

interface HistorySnapshot {
  nodes: MindMapFlowNode[];
  edges: MindMapFlowEdge[];
}

const NODE_TYPES = {
  mindMapNode: MindMapNodeComponent,
};

function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneSnapshot(nodes: MindMapFlowNode[], edges: MindMapFlowEdge[]): HistorySnapshot {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      data: { ...n.data },
    })),
    edges: edges.map((e) => ({
      ...e,
      style: e.style ? { ...e.style } : undefined,
    })),
  };
}

const MindMapEditorCanvas: React.FC<MindMapEditorProps> = ({
  project,
  onSaveMindMap,
  onBack,
  cloudSyncStatus,
  onDirtyChange,
  isAuthenticated = false,
  isFirebaseConfigured = false,
  isOnline = true,
  onEnableShare,
  onToggleShare,
  onRegenerateShare,
  onSyncShareSnapshot,
  onOpenAuth,
  onPreviewShare,
  onSaveAsTemplate,
  userTemplates = [],
  userProjects = [],
  onUseTemplate,
  onDeleteUserTemplate,
}) => {
  const reactFlow = useReactFlow<MindMapFlowNode, MindMapFlowEdge>();

  const initialSerialized = useMemo(
    () => project.mindMapData ?? createInitialMindMapData(project.centralTopic),
    // Initialize once per opened project id
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id]
  );

  const initialFlowNodes = useMemo(() => toFlowNodes(initialSerialized.nodes), [initialSerialized]);
  const initialFlowEdges = useMemo(
    () => toFlowEdges(initialSerialized.edges, initialFlowNodes),
    [initialSerialized, initialFlowNodes]
  );

  const [title, setTitle] = useState(project.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.title);

  const [nodes, setNodes] = useState<MindMapFlowNode[]>(initialFlowNodes);
  const [edges, setEdges] = useState<MindMapFlowEdge[]>(initialFlowEdges);

  const [historyPast, setHistoryPast] = useState<HistorySnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<HistorySnapshot[]>([]);

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [pendingConnectSourceId, setPendingConnectSourceId] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [zoomPercent, setZoomPercent] = useState(100);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [showTemplatesBrowserModal, setShowTemplatesBrowserModal] = useState(false);
  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [showAiNotesDrawer, setShowAiNotesDrawer] = useState(false);
  const [notePanelOpen, setNotePanelOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const templatesMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileActionsRef = useRef<HTMLDivElement | null>(null);
  const dragSnapshotRef = useRef<HistorySnapshot | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const messageTimerRef = useRef<number | null>(null);
  const onSaveMindMapRef = useRef(onSaveMindMap);
  const onDirtyChangeRef = useRef(onDirtyChange);
  onSaveMindMapRef.current = onSaveMindMap;
  onDirtyChangeRef.current = onDirtyChange;

  const initialSnapshotKey = useMemo(
    () =>
      JSON.stringify({
        title: project.title.trim() || project.title,
        data: serializeMindMap(initialFlowNodes, initialFlowEdges),
      }),
    // Only recompute when project switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id]
  );
  const lastSavedSnapshotRef = useRef<string>(initialSnapshotKey);

  const latestPayloadRef = useRef<{ title: string; nodes: MindMapFlowNode[]; edges: MindMapFlowEdge[] }>({
    title: project.title,
    nodes: initialFlowNodes,
    edges: initialFlowEdges,
  });

  useEffect(() => {
    latestPayloadRef.current = { title, nodes, edges };
  }, [title, nodes, edges]);

  useEffect(() => {
    if (!templatesMenuOpen && !mobileActionsOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (templatesMenuRef.current && !templatesMenuRef.current.contains(target)) {
        setTemplatesMenuOpen(false);
      }
      if (mobileActionsRef.current && !mobileActionsRef.current.contains(target)) {
        setMobileActionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [templatesMenuOpen, mobileActionsOpen]);

  const showFeedback = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (messageTimerRef.current) {
      window.clearTimeout(messageTimerRef.current);
    }
    messageTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, 3200);
  }, []);

  // Debounced autosave only when serialized mind map content or title actually changes
  useEffect(() => {
    const cleanTitle = title.trim() || project.title;
    const serialized = serializeMindMap(nodes, edges);
    const snapshotKey = JSON.stringify({ title: cleanTitle, data: serialized });

    if (snapshotKey === lastSavedSnapshotRef.current) {
      return;
    }

    setSaveStatus('saving');
    onDirtyChangeRef.current?.(true);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      onSaveMindMapRef.current(project.id, cleanTitle, serialized);
      lastSavedSnapshotRef.current = snapshotKey;
      setSaveStatus('saved');
      onDirtyChangeRef.current?.(false);
      saveTimerRef.current = null;
    }, 450);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [nodes, edges, title, project.id, project.title]);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const latest = latestPayloadRef.current;
    const cleanTitle = latest.title.trim() || project.title;
    const serialized = serializeMindMap(latest.nodes, latest.edges);
    const snapshotKey = JSON.stringify({ title: cleanTitle, data: serialized });
    if (snapshotKey !== lastSavedSnapshotRef.current) {
      onSaveMindMapRef.current(project.id, cleanTitle, serialized);
      lastSavedSnapshotRef.current = snapshotKey;
    }
    setSaveStatus('saved');
    onDirtyChangeRef.current?.(false);
  }, [project.id, project.title]);

  const handleBack = () => {
    flushPendingSave();
    onBack();
  };

  // Record snapshot & apply next graph state
  const commitGraphChange = useCallback(
    (nextNodes: MindMapFlowNode[], nextEdges: MindMapFlowEdge[]) => {
      setHistoryPast((past) => [...past.slice(-49), cloneSnapshot(nodes, edges)]);
      setHistoryFuture([]);
      setNodes(nextNodes);
      setEdges(nextEdges);
    },
    [nodes, edges]
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((past) => past.slice(0, -1));
    setHistoryFuture((future) => [cloneSnapshot(nodes, edges), ...future]);
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setEditingNodeId(null);
  }, [historyPast, nodes, edges]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((future) => future.slice(1));
    setHistoryPast((past) => [...past, cloneSnapshot(nodes, edges)]);
    setNodes(next.nodes);
    setEdges(next.edges);
    setEditingNodeId(null);
  }, [historyFuture, nodes, edges]);

  const selectedNodes = useMemo(() => nodes.filter((n) => n.selected), [nodes]);
  const primarySelectedNode = selectedNodes.length === 1 ? selectedNodes[0] : null;

  // Keep note draft synced with selected node
  useEffect(() => {
    if (primarySelectedNode) {
      setNoteDraft(primarySelectedNode.data.note ?? '');
    } else {
      setNotePanelOpen(false);
      setNoteDraft('');
    }
  }, [primarySelectedNode?.id, primarySelectedNode?.data.note]);

  // React Flow node/edge change handlers
  const onNodesChange: OnNodesChange<MindMapFlowNode> = useCallback((changes) => {
    setNodes((nds) => changes.applyTo(nds));
  }, []);

  const onEdgesChange: OnEdgesChange<MindMapFlowEdge> = useCallback((changes) => {
    setEdges((eds) => changes.applyTo(eds));
  }, []);

  const handleNodeDragStart = useCallback(() => {
    dragSnapshotRef.current = cloneSnapshot(nodes, edges);
  }, [nodes, edges]);

  const handleNodeDragStop: OnNodeDrag<MindMapFlowNode> = useCallback(
    (_event, draggedNode) => {
      const snap = dragSnapshotRef.current;
      dragSnapshotRef.current = null;
      if (!snap) return;

      const prevNode = snap.nodes.find((n) => n.id === draggedNode.id);
      if (
        prevNode &&
        (Math.abs(prevNode.position.x - draggedNode.position.x) > 1 ||
          Math.abs(prevNode.position.y - draggedNode.position.y) > 1)
      ) {
        setHistoryPast((past) => [...past.slice(-49), snap]);
        setHistoryFuture([]);
      }
    },
    []
  );

  // Connect two nodes cleanly (prevents self-connections and duplicates)
  const createConnectionBetween = useCallback(
    (
      sourceId: string,
      targetId: string,
      sourceHandle?: string | null,
      targetHandle?: string | null
    ) => {
      if (sourceId === targetId) {
        showFeedback('Cannot connect a node to itself.');
        return false;
      }

      const alreadyExists = edges.some(
        (e) =>
          (e.source === sourceId && e.target === targetId) ||
          (e.source === targetId && e.target === sourceId)
      );
      if (alreadyExists) {
        showFeedback('Those nodes are already connected.');
        return false;
      }

      const sourceNode = nodes.find((n) => n.id === sourceId);
      const targetNode = nodes.find((n) => n.id === targetId);
      if (!sourceNode || !targetNode) return false;

      const isTargetLeftOfSource = targetNode.position.x < sourceNode.position.x;
      const resolvedSourceHandle = sourceHandle ?? (isTargetLeftOfSource ? 'left' : 'right');
      const resolvedTargetHandle = targetHandle ?? (isTargetLeftOfSource ? 'right' : 'left');
      const edgeColor = targetNode.data.color ?? sourceNode.data.color ?? 'blue';

      const newEdge: MindMapFlowEdge = {
        id: createUniqueId('edge'),
        source: sourceId,
        target: targetId,
        sourceHandle: resolvedSourceHandle,
        targetHandle: resolvedTargetHandle,
        type: 'default',
        style: buildEdgeStyle(edgeColor),
      };

      commitGraphChange(nodes, addEdge(newEdge, edges));
      return true;
    },
    [edges, nodes, commitGraphChange, showFeedback]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      createConnectionBetween(
        connection.source,
        connection.target,
        connection.sourceHandle,
        connection.targetHandle
      );
    },
    [createConnectionBetween]
  );

  // Handle node clicks for Connection Mode
  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, clickedNode: MindMapFlowNode) => {
      if (!connectMode) return;

      if (!pendingConnectSourceId) {
        setPendingConnectSourceId(clickedNode.id);
        showFeedback(`Source "${clickedNode.data.label}" selected. Tap a target node.`);
        return;
      }

      const connected = createConnectionBetween(pendingConnectSourceId, clickedNode.id);
      if (connected) {
        setConnectMode(false);
        setPendingConnectSourceId(null);
        showFeedback('Connection created.');
      }
    },
    [connectMode, pendingConnectSourceId, createConnectionBetween, showFeedback]
  );

  // Helper to compute child placement relative to parent without overlapping siblings
  const computeChildPlacement = useCallback(
    (parent: MindMapFlowNode) => {
      const existingChildrenCount = edges.filter((e) => e.source === parent.id).length;

      // Alternate right and left for central node; continue outward for branches/subtopics
      const centralNode = nodes.find((n) => n.data.role === 'central') ?? parent;
      let goLeft = false;
      if (parent.data.role === 'central') {
        goLeft = existingChildrenCount % 2 === 1;
      } else {
        goLeft = parent.position.x < centralNode.position.x;
      }

      const sameSideIndex =
        parent.data.role === 'central'
          ? Math.floor(existingChildrenCount / 2)
          : existingChildrenCount;

      const offsetSign = sameSideIndex % 2 === 0 ? -1 : 1;
      const offsetMagnitude = Math.ceil(sameSideIndex / 2) * 92;
      const deltaY = sameSideIndex === 0 ? 0 : offsetSign * offsetMagnitude;
      const deltaX = goLeft ? -270 : 270;

      return {
        position: {
          x: parent.position.x + deltaX,
          y: parent.position.y + deltaY,
        },
        sourceHandle: goLeft ? 'left' : 'right',
        targetHandle: goLeft ? 'right' : 'left',
        existingChildrenCount,
      };
    },
    [edges, nodes]
  );

  // Add Main Topic
  const handleAddMainTopic = useCallback(() => {
    const existingMains = nodes.filter((n) => n.data.role === 'central').length;
    const newId = createUniqueId('main');
    const newNode: MindMapFlowNode = {
      id: newId,
      type: 'mindMapNode',
      position: {
        x: existingMains * 340,
        y: existingMains === 0 ? 0 : -180,
      },
      selected: true,
      data: {
        label: existingMains === 0 ? project.centralTopic || 'Central Topic' : `Main Topic ${existingMains + 1}`,
        role: 'central',
        color: 'blue',
      },
    };

    const deselected = nodes.map((n) => ({ ...n, selected: false }));
    commitGraphChange([...deselected, newNode], edges);
    setEditingNodeId(newId);
  }, [nodes, edges, project.centralTopic, commitGraphChange]);

  // Add connected child node (used by Add Branch, Add Subtopic, + Child)
  const addChildToNode = useCallback(
    (parentNode: MindMapFlowNode, forcedRole?: MindMapNodeRole) => {
      const { position, sourceHandle, targetHandle, existingChildrenCount } =
        computeChildPlacement(parentNode);

      const role: MindMapNodeRole =
        forcedRole ?? (parentNode.data.role === 'central' ? 'branch' : 'subtopic');

      const color: MindMapNodeColor =
        role === 'branch'
          ? FIRST_LEVEL_BRANCH_COLORS[existingChildrenCount % FIRST_LEVEL_BRANCH_COLORS.length]
          : parentNode.data.color;

      const label = role === 'branch' ? `Branch ${existingChildrenCount + 1}` : 'Subtopic';
      const newId = createUniqueId(role);

      const newNode: MindMapFlowNode = {
        id: newId,
        type: 'mindMapNode',
        position,
        selected: true,
        data: {
          label,
          role,
          color,
        },
      };

      const newEdge: MindMapFlowEdge = {
        id: createUniqueId('edge'),
        source: parentNode.id,
        target: newId,
        sourceHandle,
        targetHandle,
        type: 'default',
        style: buildEdgeStyle(color),
      };

      const updatedNodes = nodes.map((n) => ({ ...n, selected: false }));
      commitGraphChange([...updatedNodes, newNode], [...edges, newEdge]);
      setEditingNodeId(newId);
    },
    [computeChildPlacement, nodes, edges, commitGraphChange]
  );

  // Left toolbar: Add Branch (attaches to selected node or central node)
  const handleAddBranch = useCallback(() => {
    const targetParent =
      primarySelectedNode ??
      nodes.find((n) => n.data.role === 'central') ??
      nodes[0];

    if (!targetParent) {
      handleAddMainTopic();
      return;
    }

    const role: MindMapNodeRole = targetParent.data.role === 'central' ? 'branch' : 'subtopic';
    addChildToNode(targetParent, role);
  }, [primarySelectedNode, nodes, handleAddMainTopic, addChildToNode]);

  // Left toolbar: Add Subtopic (requires selected node!)
  const handleAddSubtopic = useCallback(() => {
    if (!primarySelectedNode) {
      showFeedback('Select a node first to add a subtopic.');
      return;
    }
    addChildToNode(primarySelectedNode, 'subtopic');
  }, [primarySelectedNode, addChildToNode, showFeedback]);

  // Add Sibling topic
  const handleAddSibling = useCallback(() => {
    if (!primarySelectedNode) {
      showFeedback('Select a node first to add a sibling.');
      return;
    }
    const parentEdge = edges.find((e) => e.target === primarySelectedNode.id);
    if (!parentEdge) {
      // No parent (e.g. central node) -> create a sibling main topic nearby
      const newId = createUniqueId('main');
      const newNode: MindMapFlowNode = {
        id: newId,
        type: 'mindMapNode',
        position: {
          x: primarySelectedNode.position.x,
          y: primarySelectedNode.position.y + 130,
        },
        selected: true,
        data: {
          label: 'Sibling Topic',
          role: 'central',
          color: 'blue',
        },
      };
      const updated = nodes.map((n) => ({ ...n, selected: false }));
      commitGraphChange([...updated, newNode], edges);
      setEditingNodeId(newId);
      return;
    }

    const parentNode = nodes.find((n) => n.id === parentEdge.source);
    if (!parentNode) return;
    addChildToNode(parentNode, primarySelectedNode.data.role);
  }, [primarySelectedNode, edges, nodes, addChildToNode, commitGraphChange, showFeedback]);

  // Node text commit
  const handleCommitNodeText = useCallback(
    (id: string, nextLabel: string) => {
      setEditingNodeId(null);
      const target = nodes.find((n) => n.id === id);
      if (!target || target.data.label === nextLabel) return;

      const nextNodes = nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, label: nextLabel } } : n
      );
      commitGraphChange(nextNodes, edges);
    },
    [nodes, edges, commitGraphChange]
  );

  // Change selected node color
  const handleChangeNodeColor = useCallback(
    (color: MindMapNodeColor) => {
      if (!primarySelectedNode || primarySelectedNode.data.color === color) return;

      const nextNodes = nodes.map((n) =>
        n.id === primarySelectedNode.id ? { ...n, data: { ...n.data, color } } : n
      );
      const nextEdges = edges.map((e) =>
        e.target === primarySelectedNode.id ? { ...e, style: buildEdgeStyle(color) } : e
      );
      commitGraphChange(nextNodes, nextEdges);
    },
    [primarySelectedNode, nodes, edges, commitGraphChange]
  );

  // Save short note on selected node
  const handleCommitNote = useCallback(() => {
    if (!primarySelectedNode) return;
    const trimmed = noteDraft.trim();
    const existing = primarySelectedNode.data.note ?? '';
    if (trimmed === existing) {
      setNotePanelOpen(false);
      return;
    }
    const nextNodes = nodes.map((n) =>
      n.id === primarySelectedNode.id
        ? { ...n, data: { ...n.data, note: trimmed || undefined } }
        : n
    );
    commitGraphChange(nextNodes, edges);
    setNotePanelOpen(false);
  }, [primarySelectedNode, noteDraft, nodes, edges, commitGraphChange]);

  // Request delete selected node(s)
  const handleRequestDelete = useCallback(() => {
    if (selectedNodes.length === 0) {
      showFeedback('Select a node first to delete it.');
      return;
    }
    setShowDeleteConfirm(true);
  }, [selectedNodes.length, showFeedback]);

  const handleConfirmDelete = useCallback(() => {
    const deleteIds = new Set(selectedNodes.map((n) => n.id));
    if (deleteIds.size === 0) {
      setShowDeleteConfirm(false);
      return;
    }

    const remainingNodes = nodes.filter((n) => !deleteIds.has(n.id));
    const remainingEdges = edges.filter(
      (e) => !deleteIds.has(e.source) && !deleteIds.has(e.target)
    );
    commitGraphChange(remainingNodes, remainingEdges);
    setShowDeleteConfirm(false);
    setEditingNodeId(null);
  }, [selectedNodes, nodes, edges, commitGraphChange]);

  // Keyboard shortcuts inside editor
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (isTyping || editingNodeId || editingTitle) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'Escape') {
        if (templatesMenuOpen) {
          setTemplatesMenuOpen(false);
        } else if (mobileActionsOpen) {
          setMobileActionsOpen(false);
        } else if (connectMode) {
          setConnectMode(false);
          setPendingConnectSourceId(null);
        } else if (showDeleteConfirm) {
          setShowDeleteConfirm(false);
        } else if (showExportModal) {
          setShowExportModal(false);
        } else if (showShareModal) {
          setShowShareModal(false);
        } else if (showSaveTemplateModal) {
          setShowSaveTemplateModal(false);
        } else if (showTemplatesBrowserModal) {
          setShowTemplatesBrowserModal(false);
        } else if (showAiNotesDrawer) {
          setShowAiNotesDrawer(false);
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodes.length > 0 && !showDeleteConfirm) {
        e.preventDefault();
        setShowDeleteConfirm(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    editingNodeId,
    editingTitle,
    templatesMenuOpen,
    mobileActionsOpen,
    connectMode,
    showDeleteConfirm,
    showExportModal,
    showShareModal,
    showSaveTemplateModal,
    showTemplatesBrowserModal,
    showAiNotesDrawer,
    selectedNodes.length,
    handleUndo,
    handleRedo,
  ]);

  // Viewport zoom & fit actions
  const handleMoveEnd: OnMoveEnd = useCallback((_event, viewport) => {
    setZoomPercent(Math.round(viewport.zoom * 100));
  }, []);

  const handleZoomIn = () => {
    reactFlow.zoomIn({ duration: 150 });
  };

  const handleZoomOut = () => {
    reactFlow.zoomOut({ duration: 150 });
  };

  const handleFitView = () => {
    reactFlow.fitView({ padding: 0.25, duration: 250 });
  };

  const handleResetView = () => {
    const central = nodes.find((n) => n.data.role === 'central') ?? nodes[0];
    if (central) {
      reactFlow.setCenter(central.position.x + 90, central.position.y + 30, {
        zoom: 1,
        duration: 250,
      });
    } else {
      reactFlow.setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 250 });
    }
    setZoomPercent(100);
  };

  const commitTitleEdit = () => {
    const trimmed = titleDraft.trim();
    if (trimmed) {
      setTitle(trimmed);
    } else {
      setTitleDraft(title);
    }
    setEditingTitle(false);
  };

  const contextValue = useMemo(
    () => ({
      editingNodeId,
      pendingConnectSourceId,
      totalNodesCount: nodes.length,
      onStartEdit: (id: string) => setEditingNodeId(id),
      onCommitEdit: handleCommitNodeText,
      onCancelEdit: () => setEditingNodeId(null),
    }),
    [editingNodeId, pendingConnectSourceId, nodes.length, handleCommitNodeText]
  );

  return (
    <div className="fixed inset-0 z-40 bg-[#101116] text-white flex flex-col overflow-hidden overscroll-none">
      {/* TOP TOOLBAR */}
      <header className="h-14 shrink-0 bg-[#191B24] border-b border-white/[0.08] px-2.5 sm:px-4 flex items-center justify-between gap-2 z-30">
        {/* Left: Back, Editable Title, & Quiet Inline Save Status */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 text-[#9CA3AF]" />
            <span className="hidden sm:inline">Back to My Maps</span>
            <span className="sm:hidden">Back</span>
          </button>

          <div className="min-w-0 flex-1 max-w-xs flex items-center gap-2">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitleEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitleEdit();
                  if (e.key === 'Escape') {
                    setTitleDraft(title);
                    setEditingTitle(false);
                  }
                }}
                aria-label="Mind map title"
                className="w-full h-9 px-2.5 rounded-lg bg-[#101116] border border-[#2196F3] text-sm font-display font-semibold text-white focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(title);
                  setEditingTitle(true);
                }}
                title="Click to rename mind map"
                className="group flex items-center gap-1.5 min-w-0 max-w-full px-2 py-1.5 rounded-lg hover:bg-white/[0.05] transition-colors text-left"
              >
                <span className="font-display text-sm font-semibold text-white truncate">
                  {title}
                </span>
                <Pencil className="w-3 h-3 text-[#7B8196] opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
              </button>
            )}

            {/* Inline Save / Sync Status (unboxed on desktop, icon-only on narrow mobile) */}
            <div
              aria-live="polite"
              title={
                saveStatus === 'saving' || cloudSyncStatus === 'syncing'
                  ? cloudSyncStatus
                    ? 'Syncing...'
                    : 'Saving...'
                  : cloudSyncStatus === 'offline'
                    ? 'Offline'
                    : cloudSyncStatus === 'failed'
                      ? 'Sync Failed'
                      : cloudSyncStatus === 'synced'
                        ? 'Synced to Cloud'
                        : 'Saved locally'
              }
              className="inline-flex items-center gap-1.5 text-xs text-[#8E94A8] whitespace-nowrap shrink-0"
            >
              {saveStatus === 'saving' || cloudSyncStatus === 'syncing' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-[#2196F3] animate-spin" />
                  <span className="hidden md:inline">
                    {cloudSyncStatus ? 'Syncing...' : 'Saving...'}
                  </span>
                </>
              ) : cloudSyncStatus === 'offline' ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline text-amber-200">Offline</span>
                </>
              ) : cloudSyncStatus === 'failed' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                  <span className="hidden md:inline text-red-200">Sync Failed</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden md:inline">
                    {cloudSyncStatus === 'synced' ? 'Synced' : 'Saved'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Undo/Redo + Desktop Actions + Mobile Compact Overflow */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* History Controls (always accessible on mobile & desktop) */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="min-w-[38px] min-h-[38px] px-2 lg:px-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] disabled:opacity-35 disabled:pointer-events-none border border-white/[0.08] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Undo2 className="w-4 h-4" />
            <span className="hidden xl:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="min-w-[38px] min-h-[38px] px-2 lg:px-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] disabled:opacity-35 disabled:pointer-events-none border border-white/[0.08] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Redo2 className="w-4 h-4" />
            <span className="hidden xl:inline">Redo</span>
          </button>

          {/* Desktop / Tablet Action Group */}
          <div className="hidden md:flex items-center gap-1.5 pl-1 ml-0.5 border-l border-white/[0.08]">
            {project.aiNotes && (
              <button
                type="button"
                onClick={() => setShowAiNotesDrawer(true)}
                className="min-h-[38px] px-2.5 lg:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-[#8B5CF6]/30 inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>AI Notes</span>
              </button>
            )}

            {(onSaveAsTemplate || onUseTemplate) && (
              <div className="relative" ref={templatesMenuRef}>
                <button
                  type="button"
                  onClick={() => setTemplatesMenuOpen((prev) => !prev)}
                  aria-label="Template actions"
                  aria-expanded={templatesMenuOpen}
                  className={`min-h-[38px] px-2.5 lg:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 ${
                    templatesMenuOpen ? 'border-[#2196F3]/60' : 'border-white/[0.08]'
                  }`}
                >
                  <LayoutTemplate className="w-3.5 h-3.5 text-[#2196F3]" />
                  <span>Templates</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#8E94A8] transition-transform ${
                      templatesMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {templatesMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Templates menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#191B24] border border-white/[0.12] shadow-2xl shadow-black/60 p-1.5 z-50 space-y-0.5"
                  >
                    {onSaveAsTemplate && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTemplatesMenuOpen(false);
                          flushPendingSave();
                          setShowSaveTemplateModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#E5E7EB] hover:text-white hover:bg-white/[0.06] transition-colors text-left"
                      >
                        <BookmarkPlus className="w-4 h-4 text-[#2196F3] shrink-0" />
                        <div>
                          <div className="text-white">Save as Template</div>
                          <div className="text-[11px] text-[#8E94A8]">Reuse this map layout</div>
                        </div>
                      </button>
                    )}

                    {onUseTemplate && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTemplatesMenuOpen(false);
                          flushPendingSave();
                          setShowTemplatesBrowserModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#E5E7EB] hover:text-white hover:bg-white/[0.06] transition-colors text-left"
                      >
                        <LayoutTemplate className="w-4 h-4 text-[#38BDF8] shrink-0" />
                        <div>
                          <div className="text-white">Browse Templates</div>
                          <div className="text-[11px] text-[#8E94A8]">Start from 10+ frameworks</div>
                        </div>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                flushPendingSave();
                setShowShareModal(true);
              }}
              aria-label="Share mind map"
              className={`min-h-[38px] px-2.5 lg:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 ${
                project.shareId && project.shareEnabled
                  ? 'border-emerald-500/40'
                  : 'border-white/[0.08]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              aria-label="Export mind map"
              className="min-h-[38px] px-2.5 lg:px-3 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>Export</span>
            </button>
          </div>

          {/* Mobile Compact Actions Menu (Export, Share, Templates, AI Notes) */}
          <div className="md:hidden relative" ref={mobileActionsRef}>
            <button
              type="button"
              onClick={() => setMobileActionsOpen((prev) => !prev)}
              aria-label="Export, share, and template actions"
              aria-expanded={mobileActionsOpen}
              className={`min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border inline-flex items-center justify-center gap-1 text-xs font-medium text-white transition-colors ${
                mobileActionsOpen
                  ? 'border-[#2196F3]/60'
                  : project.shareId && project.shareEnabled
                    ? 'border-emerald-500/40'
                    : 'border-white/[0.08]'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {mobileActionsOpen && (
              <div
                role="menu"
                aria-label="Editor actions"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#191B24] border border-white/[0.12] shadow-2xl shadow-black/70 overflow-hidden z-50"
              >
                <div className="px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>
                    {saveStatus === 'saving' || cloudSyncStatus === 'syncing'
                      ? cloudSyncStatus
                        ? 'Syncing...'
                        : 'Saving...'
                      : cloudSyncStatus === 'offline'
                        ? 'Offline'
                        : cloudSyncStatus === 'failed'
                          ? 'Sync Failed'
                          : cloudSyncStatus === 'synced'
                            ? 'Synced'
                            : 'Saved'}
                  </span>
                  <span className="font-mono tabular-nums">{nodes.length} nodes</span>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileActionsOpen(false);
                      setShowExportModal(true);
                    }}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-white hover:bg-white/[0.06] transition-colors text-left"
                  >
                    <Download className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                    <div>
                      <div>Export Map</div>
                      <div className="text-[11px] text-[#8E94A8]">PNG, PDF, SVG, or JSON</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileActionsOpen(false);
                      flushPendingSave();
                      setShowShareModal(true);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-between gap-3 px-3 rounded-xl text-xs font-medium text-white hover:bg-white/[0.06] transition-colors text-left"
                  >
                    <span className="flex items-center gap-3">
                      <Share2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <span>Share Project</span>
                    </span>
                    {project.shareId && project.shareEnabled && (
                      <span className="text-[11px] text-emerald-400 font-medium">Live</span>
                    )}
                  </button>

                  {(onSaveAsTemplate || onUseTemplate) && (
                    <div className="my-1 border-t border-white/[0.07]" />
                  )}

                  {onSaveAsTemplate && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileActionsOpen(false);
                        flushPendingSave();
                        setShowSaveTemplateModal(true);
                      }}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-white hover:bg-white/[0.06] transition-colors text-left"
                    >
                      <BookmarkPlus className="w-4 h-4 text-[#2196F3] shrink-0" />
                      <span>Save as Template</span>
                    </button>
                  )}

                  {onUseTemplate && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileActionsOpen(false);
                        flushPendingSave();
                        setShowTemplatesBrowserModal(true);
                      }}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-white hover:bg-white/[0.06] transition-colors text-left"
                    >
                      <LayoutTemplate className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <span>Browse Templates</span>
                    </button>
                  )}

                  {project.aiNotes && (
                    <>
                      <div className="my-1 border-t border-white/[0.07]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMobileActionsOpen(false);
                          setShowAiNotesDrawer(true);
                        }}
                        className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-xs font-medium text-white hover:bg-white/[0.06] transition-colors text-left"
                      >
                        <BookOpen className="w-4 h-4 text-[#A78BFA] shrink-0" />
                        <span>AI Study Notes</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CANVAS AREA */}
      <div className="relative flex-1 min-h-0 w-full">
        <MindMapNodeContext.Provider value={contextValue}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={handleNodeClick}
            onNodeDragStart={handleNodeDragStart}
            onNodeDragStop={handleNodeDragStop}
            onMoveEnd={handleMoveEnd}
            connectionMode={ConnectionMode.Loose}
            connectionLineType={ConnectionLineType.Bezier}
            selectionMode={SelectionMode.Partial}
            deleteKeyCode={null}
            fitView
            fitViewOptions={{ padding: 0.35, maxZoom: 1 }}
            minZoom={0.25}
            maxZoom={2.2}
            proOptions={{ hideAttribution: true }}
            className="bg-[#101116]"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color="#2A2F42"
            />
          </ReactFlow>
        </MindMapNodeContext.Provider>

        {/* Status / Helpful Toast Banner */}
        {(statusMessage || connectMode) && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100vw-2rem)]">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#20232E]/95 backdrop-blur-md border border-[#2196F3]/40 shadow-xl text-xs text-white">
              <Info className="w-3.5 h-3.5 text-[#2196F3] shrink-0" />
              <span>
                {statusMessage ??
                  (pendingConnectSourceId
                    ? 'Tap the target node to finish connecting.'
                    : 'Connection mode: tap source node, then target node.')}
              </span>
              {connectMode && (
                <button
                  type="button"
                  onClick={() => {
                    setConnectMode(false);
                    setPendingConnectSourceId(null);
                    setStatusMessage(null);
                  }}
                  className="ml-1 text-[#9CA3AF] hover:text-white"
                  aria-label="Cancel connection mode"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Empty Canvas Fallback Prompt (only if user deletes every single node) */}
        {nodes.length === 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none p-4">
            <div className="pointer-events-auto rounded-2xl bg-[#20232E] border border-white/[0.1] p-6 text-center max-w-xs shadow-2xl">
              <p className="font-display text-sm font-semibold text-white">Canvas is empty</p>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                Add a main topic to start mapping your ideas.
              </p>
              <button
                type="button"
                onClick={handleAddMainTopic}
                className="mt-4 min-h-[42px] px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-xs font-medium text-white transition-colors"
              >
                Add Main Topic
              </button>
            </div>
          </div>
        )}

        {/* DESKTOP LEFT TOOLBAR */}
        <aside
          aria-label="Mind map tools"
          className="hidden md:flex flex-col gap-1.5 absolute left-4 top-4 z-20 p-2 rounded-2xl bg-[#191B24]/95 backdrop-blur-md border border-white/[0.08] shadow-2xl w-48"
        >
          <button
            type="button"
            onClick={handleAddMainTopic}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-white hover:bg-white/[0.07] transition-colors text-left"
          >
            <PlusCircle className="w-4 h-4 text-[#2196F3] shrink-0" />
            <span>Add Main Topic</span>
          </button>

          <button
            type="button"
            onClick={handleAddBranch}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-white hover:bg-white/[0.07] transition-colors text-left"
          >
            <GitBranchPlus className="w-4 h-4 text-[#8B5CF6] shrink-0" />
            <span>Add Branch</span>
          </button>

          <button
            type="button"
            onClick={handleAddSubtopic}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-white hover:bg-white/[0.07] transition-colors text-left"
          >
            <CornerDownRight className="w-4 h-4 text-[#06B6D4] shrink-0" />
            <span>Add Subtopic</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConnectMode((prev) => !prev);
              setPendingConnectSourceId(null);
            }}
            aria-pressed={connectMode}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors text-left ${
              connectMode
                ? 'bg-[#2196F3]/20 text-white border border-[#2196F3]/50'
                : 'text-white hover:bg-white/[0.07] border border-transparent'
            }`}
          >
            <Link2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <span>{connectMode ? 'Cancel Connect' : 'Add Connection'}</span>
          </button>

          <div className="my-1 border-t border-white/[0.07]" />

          <button
            type="button"
            onClick={handleRequestDelete}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-red-300 hover:bg-red-500/12 transition-colors text-left"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Delete Selected</span>
          </button>
        </aside>

        {/* SELECTED NODE INSPECTOR BAR (Color, Note, Child, Sibling, Edit, Delete) */}
        {primarySelectedNode && (
          <div className="absolute right-4 top-4 z-20 w-[calc(100vw-2rem)] sm:w-72 rounded-2xl bg-[#191B24]/95 backdrop-blur-md border border-white/[0.1] shadow-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-semibold text-white truncate">
                {primarySelectedNode.data.label}
              </span>
              <button
                type="button"
                onClick={() => setEditingNodeId(primarySelectedNode.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#20232E] hover:bg-white/[0.08] text-[11px] font-medium text-[#D1D5DB] hover:text-white shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>

            {/* Quick Child / Sibling / Note / Delete Actions */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => addChildToNode(primarySelectedNode)}
                className="min-h-[38px] px-2 py-1.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.07] text-[11px] font-medium text-white flex flex-col items-center justify-center gap-0.5"
              >
                <CornerDownRight className="w-3.5 h-3.5 text-[#2196F3]" />
                <span>Child</span>
              </button>
              <button
                type="button"
                onClick={handleAddSibling}
                className="min-h-[38px] px-2 py-1.5 rounded-xl bg-[#20232E] hover:bg-[#2A2E3D] border border-white/[0.07] text-[11px] font-medium text-white flex flex-col items-center justify-center gap-0.5"
              >
                <GitBranchPlus className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Sibling</span>
              </button>
              <button
                type="button"
                onClick={() => setNotePanelOpen((prev) => !prev)}
                aria-expanded={notePanelOpen}
                className={`min-h-[38px] px-2 py-1.5 rounded-xl border text-[11px] font-medium flex flex-col items-center justify-center gap-0.5 ${
                  notePanelOpen || primarySelectedNode.data.note
                    ? 'bg-[#2196F3]/15 border-[#2196F3]/40 text-white'
                    : 'bg-[#20232E] hover:bg-[#2A2E3D] border-white/[0.07] text-white'
                }`}
              >
                <StickyNote className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Note</span>
              </button>
              <button
                type="button"
                onClick={handleRequestDelete}
                className="min-h-[38px] px-2 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[11px] font-medium text-red-300 flex flex-col items-center justify-center gap-0.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>

            {/* Color Swatches */}
            <div className="pt-1 border-t border-white/[0.07]">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                  <Palette className="w-3 h-3" />
                  <span>Node Color</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {Object.values(NODE_COLOR_PALETTE).map((swatch) => {
                  const isCurrent = primarySelectedNode.data.color === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => handleChangeNodeColor(swatch.id)}
                      aria-label={`Color ${swatch.label}`}
                      title={swatch.label}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        isCurrent ? 'ring-2 ring-white ring-offset-2 ring-offset-[#191B24] scale-110' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Inline Note Editor */}
            {notePanelOpen && (
              <div className="pt-2 border-t border-white/[0.07] space-y-2">
                <label htmlFor="node-note-input" className="block text-[11px] text-[#9CA3AF]">
                  Short Note
                </label>
                <textarea
                  id="node-note-input"
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add supporting details or ideas..."
                  className="w-full px-2.5 py-2 rounded-xl bg-[#101116] border border-white/[0.12] text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3] resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(primarySelectedNode.data.note ?? '');
                      setNotePanelOpen(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#20232E] text-[11px] text-[#9CA3AF] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCommitNote}
                    className="px-3 py-1 rounded-lg bg-[#2196F3] hover:bg-[#1E88E5] text-[11px] font-medium text-white"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* BOTTOM / RIGHT ZOOM & VIEW CONTROLS */}
        <div className="absolute right-3 sm:right-4 bottom-[76px] md:bottom-4 z-20 flex items-center gap-1 p-1.5 rounded-2xl bg-[#191B24]/95 backdrop-blur-md border border-white/[0.08] shadow-xl">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            title="Zoom Out"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <span className="px-1.5 text-xs font-mono tabular-nums text-[#9CA3AF] min-w-[44px] text-center">
            {zoomPercent}%
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            title="Zoom In"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            onClick={handleFitView}
            aria-label="Fit to screen"
            title="Fit to Screen"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset View"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/[0.07] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* MOBILE COMPACT BOTTOM TOOLBAR */}
        <div className="md:hidden absolute bottom-3 left-3 right-3 z-20">
          <div className="grid grid-cols-5 gap-1 p-1.5 rounded-2xl bg-[#191B24]/95 backdrop-blur-md border border-white/[0.08] shadow-2xl">
            <button
              type="button"
              onClick={handleAddMainTopic}
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-white hover:bg-white/[0.06]"
            >
              <PlusCircle className="w-4 h-4 text-[#2196F3]" />
              <span>Main</span>
            </button>
            <button
              type="button"
              onClick={handleAddBranch}
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-white hover:bg-white/[0.06]"
            >
              <GitBranchPlus className="w-4 h-4 text-[#8B5CF6]" />
              <span>Branch</span>
            </button>
            <button
              type="button"
              onClick={handleAddSubtopic}
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-white hover:bg-white/[0.06]"
            >
              <CornerDownRight className="w-4 h-4 text-[#06B6D4]" />
              <span>Subtopic</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((prev) => !prev);
                setPendingConnectSourceId(null);
              }}
              className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                connectMode ? 'bg-[#2196F3]/25 text-white' : 'text-white hover:bg-white/[0.06]'
              }`}
            >
              <Link2 className="w-4 h-4 text-[#38BDF8]" />
              <span>Connect</span>
            </button>
            <button
              type="button"
              onClick={handleRequestDelete}
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-red-300 hover:bg-red-500/12"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* DELETE NODE CONFIRMATION MODAL */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm md:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-sm rounded-t-3xl md:rounded-2xl bg-[#20232E] border-t md:border border-white/[0.1] shadow-2xl p-6 space-y-4 pb-safe"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <h3 className="font-display text-base font-semibold text-white">
                {selectedNodes.length > 1
                  ? `Delete ${selectedNodes.length} Nodes?`
                  : 'Delete Node?'}
              </h3>
            </div>
            <p className="text-sm text-[#D1D5DB] leading-relaxed">
              {selectedNodes.length > 1
                ? `Remove ${selectedNodes.length} selected nodes and their connections? You can undo this anytime with Undo.`
                : `Remove "${selectedNodes[0]?.data.label ?? 'this node'}" and its connected edges? You can undo this anytime with Undo.`}
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-sm font-medium text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL (PNG, PDF, SVG, JSON) */}
      <ExportModal
        isOpen={showExportModal}
        project={project}
        title={title}
        getNodes={() => reactFlow.getNodes()}
        getEdges={() => reactFlow.getEdges()}
        onClose={() => setShowExportModal(false)}
      />

      {/* SHARE MODAL (READ-ONLY CLOUD SHARING) */}
      <ShareModal
        isOpen={showShareModal}
        project={{
          ...project,
          title: title.trim() || project.title,
          mindMapData: serializeMindMap(nodes, edges),
          nodeCount: nodes.length,
        }}
        isAuthenticated={isAuthenticated}
        isFirebaseConfigured={isFirebaseConfigured}
        isOnline={isOnline}
        onClose={() => setShowShareModal(false)}
        onEnableShare={
          onEnableShare ??
          (async () => {
            throw new Error('Sharing is unavailable.');
          })
        }
        onToggleShare={
          onToggleShare ??
          (async () => {
            throw new Error('Sharing is unavailable.');
          })
        }
        onRegenerateShare={
          onRegenerateShare ??
          (async () => {
            throw new Error('Sharing is unavailable.');
          })
        }
        onSyncSnapshot={onSyncShareSnapshot ?? (async () => {})}
        onOpenAuth={onOpenAuth ?? (() => {})}
        onPreviewShare={onPreviewShare ?? (() => {})}
      />

      {/* SAVE AS TEMPLATE MODAL */}
      {onSaveAsTemplate && (
        <SaveTemplateModal
          isOpen={showSaveTemplateModal}
          sourceProject={{
            ...project,
            title: title.trim() || project.title,
            mindMapData: serializeMindMap(nodes, edges),
            nodeCount: nodes.length,
          }}
          onSaveTemplate={onSaveAsTemplate}
          onClose={() => setShowSaveTemplateModal(false)}
        />
      )}

      {/* IN-EDITOR TEMPLATE LIBRARY BROWSER */}
      {onUseTemplate && (
        <EditorTemplatesModal
          isOpen={showTemplatesBrowserModal}
          userTemplates={userTemplates}
          userProjects={userProjects}
          onUseTemplate={(tpl) => {
            flushPendingSave();
            onUseTemplate(tpl);
          }}
          onOpenSaveTemplate={() => {
            flushPendingSave();
            setShowSaveTemplateModal(true);
          }}
          onDeleteUserTemplate={onDeleteUserTemplate ?? (async () => {})}
          onClose={() => setShowTemplatesBrowserModal(false)}
        />
      )}

      {/* AI NOTES SLIDE-OVER DRAWER */}
      {showAiNotesDrawer && project.aiNotes && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="AI Generated Study Notes"
          onClick={() => setShowAiNotesDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-[#101116] border-l border-white/[0.1] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#191B24] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 text-[#A78BFA] shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                  {title} — Detailed Notes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAiNotesDrawer(false)}
                aria-label="Close AI notes drawer"
                className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <AiNotesView
                notes={project.aiNotes}
                language={project.aiMetadata?.language}
                difficulty={project.aiMetadata?.difficulty}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const MindMapEditor: React.FC<MindMapEditorProps> = (props) => {
  return (
    <ReactFlowProvider>
      <MindMapEditorCanvas {...props} />
    </ReactFlowProvider>
  );
};
