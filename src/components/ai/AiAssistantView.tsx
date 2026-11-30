import React, { useState, useMemo, useEffect } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Wand2,
  ArrowLeft,
  Loader2,
  AlertCircle,
  RefreshCw,
  Pencil,
  Save,
  ExternalLink,
  Network,
  BookOpen,
  Check,
  ChevronRight,
} from 'lucide-react';
import {
  AiDifficulty,
  AiGeneratedMindMapResult,
  AiGenerationMetadata,
  AiLanguage,
  CreateProjectInput,
  MindMapData,
} from '../../types/workspace';
import { convertAiResultToMindMapData } from '../../utils/aiMindMapConverter';
import { toFlowEdges, toFlowNodes } from '../editor/mindMapTheme';
import { MindMapNodeComponent, MindMapNodeContext } from '../editor/MindMapNode';
import { AiNotesView } from './AiNotesView';

interface AiAssistantViewProps {
  onBack: () => void;
  onSaveAiProject: (input: CreateProjectInput) => string;
  onOpenProjectInEditor: (projectId: string) => void;
}

const CATEGORIES = [
  'Science & Technology',
  'Computer Science & AI',
  'Engineering',
  'Business & Strategy',
  'Mathematics',
  'Medicine & Biology',
  'History & Humanities',
  'Product & Design',
  'General Knowledge',
];

const LANGUAGES: AiLanguage[] = ['English', 'Hindi', 'Hinglish'];
const DIFFICULTIES: AiDifficulty[] = ['Beginner', 'Intermediate', 'Advanced'];

const INSTRUCTION_PRESETS = [
  'Explain in simple language',
  'Focus on engineering applications',
  'Include numerical examples',
  'Prepare exam-oriented notes',
  'Explain step by step',
];

const LOADING_STEPS = [
  'Analyzing topic & instructions...',
  'Building hierarchical mind map branches...',
  'Writing detailed notes & examples...',
  'Validating structured output...',
];

const PREVIEW_NODE_TYPES = {
  mindMapNode: MindMapNodeComponent,
};

const MiniMapPreviewCanvas: React.FC<{ mindMapData: MindMapData }> = ({ mindMapData }) => {
  const flowNodes = useMemo(() => toFlowNodes(mindMapData.nodes), [mindMapData]);
  const flowEdges = useMemo(
    () => toFlowEdges(mindMapData.edges, flowNodes),
    [mindMapData, flowNodes]
  );

  const nodeContextValue = useMemo(
    () => ({
      editingNodeId: null,
      pendingConnectSourceId: null,
      totalNodesCount: flowNodes.length,
      onStartEdit: () => {},
      onCommitEdit: () => {},
      onCancelEdit: () => {},
    }),
    [flowNodes.length]
  );

  return (
    <div className="h-[340px] sm:h-[420px] w-full rounded-2xl overflow-hidden bg-[#101116] border border-white/[0.08]">
      <ReactFlowProvider>
        <MindMapNodeContext.Provider value={nodeContextValue}>
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={PREVIEW_NODE_TYPES}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.2}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.1} color="#262B3D" />
          </ReactFlow>
        </MindMapNodeContext.Provider>
      </ReactFlowProvider>
    </div>
  );
};

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  onBack,
  onSaveAiProject,
  onOpenProjectInEditor,
}) => {
  // Input state
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [language, setLanguage] = useState<AiLanguage>('English');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('Intermediate');
  const [instructions, setInstructions] = useState('');

  // Generation & preview state
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [generatedResult, setGeneratedResult] = useState<AiGeneratedMindMapResult | null>(null);
  const [generatedMindMapData, setGeneratedMindMapData] = useState<MindMapData | null>(null);
  const [generatedMeta, setGeneratedMeta] = useState<AiGenerationMetadata | null>(null);

  const [viewMode, setViewMode] = useState<'form' | 'preview'>('form');
  const [previewTab, setPreviewTab] = useState<'map' | 'notes'>('map');
  const [customTitle, setCustomTitle] = useState('');
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);

  useEffect(() => {
    if (!isGenerating) return;
    setLoadingStepIdx(0);
    const id = window.setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 1800);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  const appendInstructionPreset = (preset: string) => {
    setInstructions((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return preset;
      if (trimmed.toLowerCase().includes(preset.toLowerCase())) return prev;
      return `${trimmed}. ${preset}`;
    });
  };

  const runGeneration = async () => {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setErrorMessage('Please enter a topic to generate your mind map and notes.');
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/ai/generate-mindmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: cleanTopic,
          category,
          language,
          difficulty,
          instructions: instructions.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        result?: AiGeneratedMindMapResult;
        error?: string;
      };

      if (!response.ok || !payload.result) {
        throw new Error(
          payload.error || `Generation failed (HTTP ${response.status}). Please retry.`
        );
      }

      const aiResult = payload.result;
      if (!aiResult.mainTopic || !Array.isArray(aiResult.branches) || aiResult.branches.length === 0) {
        throw new Error('The AI response was incomplete. Please try regenerating.');
      }

      const mapData = convertAiResultToMindMapData(aiResult);
      setGeneratedResult(aiResult);
      setGeneratedMindMapData(mapData);
      setGeneratedMeta({
        topic: cleanTopic,
        category,
        language,
        difficulty,
        instructions: instructions.trim() || undefined,
        generatedAt: new Date().toISOString(),
      });
      setCustomTitle(aiResult.mainTopic);
      setSavedProjectId(null);
      setPreviewTab('map');
      setViewMode('preview');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to connect to the AI generator. Please check your connection and retry.';
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    void runGeneration();
  };

  const persistCurrentGeneration = (): string | null => {
    if (!generatedResult || !generatedMindMapData || !generatedMeta) return null;
    if (savedProjectId) return savedProjectId;

    const finalTitle = customTitle.trim() || generatedResult.mainTopic;
    const newId = onSaveAiProject({
      type: 'mindmap',
      title: finalTitle,
      centralTopic: generatedResult.mainTopic,
      description: generatedResult.introduction,
      mindMapLayout: 'radial',
      mindMapData: generatedMindMapData,
      aiNotes: generatedResult.notes,
      aiMetadata: generatedMeta,
    });
    setSavedProjectId(newId);
    return newId;
  };

  const handleSaveToMyMaps = () => {
    persistCurrentGeneration();
  };

  const handleOpenInEditor = () => {
    const id = persistCurrentGeneration();
    if (id) {
      onOpenProjectInEditor(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2196F3]/20 to-[#8B5CF6]/25 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA] shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                AI Mind Map Generator
              </h1>
              <p className="text-sm text-[#9CA3AF]">
                Transform any topic into structured knowledge.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void runGeneration()}
            disabled={isGenerating}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-xs font-medium text-white shrink-0 self-start sm:self-center"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* FORM VIEW */}
      {viewMode === 'form' && (
        <form
          onSubmit={handleSubmitForm}
          className="rounded-2xl bg-[#20232E] border border-white/[0.08] p-5 sm:p-7 space-y-5"
        >
          {/* Topic Input */}
          <div>
            <label htmlFor="ai-topic-input" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              Topic <span className="text-[#2196F3]">*</span>
            </label>
            <input
              id="ai-topic-input"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="e.g. Neural Networks, Thermodynamics, Supply Chain Management"
              disabled={isGenerating}
              className="w-full h-12 px-4 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3] disabled:opacity-60"
            />
          </div>

          {/* Category, Language & Difficulty Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Subject / Category */}
            <div>
              <label htmlFor="ai-category-select" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Subject / Category
              </label>
              <select
                id="ai-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isGenerating}
                className="w-full h-11 px-3.5 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-[#2196F3] disabled:opacity-60"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="bg-[#191B24] text-white">
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Language */}
            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.08]">
                {LANGUAGES.map((lang) => {
                  const active = language === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setLanguage(lang)}
                      className={`min-h-[36px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#2196F3] text-white'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty */}
            <div>
              <span className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Difficulty Level
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.08]">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setDifficulty(diff)}
                      className={`min-h-[36px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#8B5CF6] text-white'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {diff}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Detailed Instructions */}
          <div>
            <label htmlFor="ai-instructions-input" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              Detailed Instructions (Optional)
            </label>
            <textarea
              id="ai-instructions-input"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              disabled={isGenerating}
              placeholder="Customize tone, focus areas, examples, or exam preparation style..."
              className="w-full px-4 py-3 rounded-xl bg-[#191B24] border border-white/[0.1] text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#2196F3] resize-none disabled:opacity-60"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {INSTRUCTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => appendInstructionPreset(preset)}
                  className="px-3 py-1.5 rounded-lg bg-[#191B24] hover:bg-white/[0.06] border border-white/[0.08] text-xs text-[#B4BACB] hover:text-white transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Generate Footer */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.07]">
            <div className="text-xs text-[#8E94A8]">
              {isGenerating ? (
                <span className="inline-flex items-center gap-2 text-[#64B5F6]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{LOADING_STEPS[loadingStepIdx]}</span>
                </span>
              ) : (
                <span>Generates structured Mind Map branches plus expandable study notes.</span>
              )}
            </div>

            <button
              type="submit"
              disabled={isGenerating}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#2196F3] to-[#8B5CF6] hover:brightness-110 active:scale-[0.99] disabled:opacity-60 text-sm font-medium text-white transition-all shadow-lg shadow-[#2196F3]/20 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate Mind Map &amp; Notes</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* PREVIEW VIEW */}
      {viewMode === 'preview' && generatedResult && generatedMindMapData && (
        <div className="space-y-5">
          {/* Preview Action Header */}
          <div className="rounded-2xl bg-[#20232E] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <label htmlFor="ai-preview-title" className="block text-[11px] font-medium text-[#8E94A8] mb-1">
                  Project Title
                </label>
                <input
                  id="ai-preview-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => {
                    setCustomTitle(e.target.value);
                    setSavedProjectId(null);
                  }}
                  className="w-full max-w-md h-10 px-3 rounded-xl bg-[#191B24] border border-white/[0.1] font-display text-sm font-semibold text-white focus:outline-none focus:border-[#2196F3]"
                />
                <div className="mt-1.5 flex items-center gap-2 text-xs text-[#8E94A8] flex-wrap">
                  <span>{generatedMeta?.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{generatedMeta?.language}</span>
                  <span aria-hidden="true">·</span>
                  <span>{generatedMeta?.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{generatedMindMapData.nodes.length} nodes</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setViewMode('form')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-white transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void runGeneration()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191B24] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-white transition-colors disabled:opacity-60"
                >
                  {isGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2196F3]" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-[#8B5CF6]" />
                  )}
                  <span>{isGenerating ? 'Regenerating...' : 'Regenerate'}</span>
                </button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleSaveToMyMaps}
                  className={`min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium transition-colors ${
                    savedProjectId
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-[#191B24] hover:bg-white/[0.08] border-white/[0.1] text-white'
                  }`}
                >
                  {savedProjectId ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Saved to My Maps</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 text-[#2196F3]" />
                      <span>Save to My Maps</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleOpenInEditor}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2196F3] hover:bg-[#1E88E5] text-xs font-medium text-white transition-colors shadow-lg shadow-[#2196F3]/20"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Mind Map Editor</span>
                </button>
              </div>
            </div>

            {/* Preview Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#191B24] border border-white/[0.07] w-fit">
              <button
                type="button"
                onClick={() => setPreviewTab('map')}
                className={`min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  previewTab === 'map'
                    ? 'bg-[#20232E] text-white border border-white/[0.08]'
                    : 'text-[#8E94A8] hover:text-white border border-transparent'
                }`}
              >
                <Network className="w-3.5 h-3.5 text-[#2196F3]" />
                <span>Mind Map Preview</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewTab('notes')}
                className={`min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  previewTab === 'notes'
                    ? 'bg-[#20232E] text-white border border-white/[0.08]'
                    : 'text-[#8E94A8] hover:text-white border border-transparent'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Detailed Notes</span>
              </button>
            </div>
          </div>

          {/* TAB 1: Mind Map Preview */}
          {previewTab === 'map' && (
            <div className="space-y-5">
              <MiniMapPreviewCanvas mindMapData={generatedMindMapData} />

              {/* Structured Branch Hierarchy Summary */}
              <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {generatedResult.mainTopic}
                  </h2>
                  <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed">
                    {generatedResult.introduction}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {generatedResult.branches.map((branch, bIdx) => (
                    <div
                      key={`preview-branch-${bIdx}`}
                      className="rounded-xl bg-[#191B24] border border-white/[0.07] p-4 space-y-2.5"
                    >
                      <h3 className="font-display text-sm font-semibold text-white">
                        {branch.title}
                      </h3>
                      {branch.summary && (
                        <p className="text-xs text-[#9CA3AF] leading-relaxed">{branch.summary}</p>
                      )}
                      <ul className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                        {branch.subtopics.map((sub, sIdx) => (
                          <li key={`preview-sub-${bIdx}-${sIdx}`} className="flex items-start gap-2 text-xs">
                            <ChevronRight className="w-3.5 h-3.5 text-[#2196F3] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-medium text-[#E5E7EB]">{sub.title}</span>
                              {sub.keyPoint && (
                                <span className="text-[#8E94A8]"> — {sub.keyPoint}</span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Detailed Notes */}
          {previewTab === 'notes' && (
            <AiNotesView
              notes={generatedResult.notes}
              language={generatedMeta?.language}
              difficulty={generatedMeta?.difficulty}
            />
          )}
        </div>
      )}
    </div>
  );
};
