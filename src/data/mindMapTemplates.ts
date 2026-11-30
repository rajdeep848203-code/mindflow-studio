import {
  CreateProjectInput,
  MindMapData,
  MindMapLayout,
  MindMapNodeColor,
  MindMapTemplate,
  SerializedMindMapEdge,
  SerializedMindMapNode,
  TemplateCategory,
} from '../types/workspace';

interface BranchSeed {
  label: string;
  color: MindMapNodeColor;
  note?: string;
  subtopics: Array<{
    label: string;
    note?: string;
  }>;
}

function buildTemplateMindMapData(
  slug: string,
  centralTopic: string,
  centralColor: MindMapNodeColor,
  branches: BranchSeed[]
): MindMapData {
  const nodes: SerializedMindMapNode[] = [
    {
      id: `${slug}-central`,
      type: 'mindMapNode',
      position: { x: 0, y: 0 },
      data: {
        label: centralTopic,
        role: 'central',
        color: centralColor,
      },
    },
  ];
  const edges: SerializedMindMapEdge[] = [];

  const rightBranches: Array<{ branch: BranchSeed; index: number }> = [];
  const leftBranches: Array<{ branch: BranchSeed; index: number }> = [];

  branches.forEach((branch, index) => {
    if (index % 2 === 0) {
      rightBranches.push({ branch, index });
    } else {
      leftBranches.push({ branch, index });
    }
  });

  const placeSide = (
    items: Array<{ branch: BranchSeed; index: number }>,
    direction: 1 | -1
  ) => {
    const subtopicSpacing = 88;
    const branchGap = 44;

    const heights = items.map(({ branch }) =>
      Math.max(1, branch.subtopics.length) * subtopicSpacing
    );
    const totalHeight =
      heights.reduce((sum, h) => sum + h, 0) + Math.max(0, items.length - 1) * branchGap;

    let cursorY = -totalHeight / 2;

    items.forEach(({ branch, index }, sideIdx) => {
      const blockHeight = heights[sideIdx];
      const branchY = cursorY + blockHeight / 2 - 30;
      const branchX = direction === 1 ? 300 : -320;
      const branchId = `${slug}-b-${index + 1}`;

      nodes.push({
        id: branchId,
        type: 'mindMapNode',
        position: { x: branchX, y: Math.round(branchY) },
        data: {
          label: branch.label,
          role: 'branch',
          color: branch.color,
          note: branch.note,
        },
      });

      edges.push({
        id: `${slug}-e-c-${index + 1}`,
        source: `${slug}-central`,
        target: branchId,
        sourceHandle: direction === 1 ? 'right' : 'left',
        targetHandle: direction === 1 ? 'left' : 'right',
        color: branch.color,
      });

      const subCount = branch.subtopics.length;
      const subStartY = branchY - ((subCount - 1) * subtopicSpacing) / 2;

      branch.subtopics.forEach((sub, subIdx) => {
        const subId = `${slug}-s-${index + 1}-${subIdx + 1}`;
        const subX = direction === 1 ? 600 : -620;
        const subY = subStartY + subIdx * subtopicSpacing;

        nodes.push({
          id: subId,
          type: 'mindMapNode',
          position: { x: subX, y: Math.round(subY) },
          data: {
            label: sub.label,
            role: 'subtopic',
            color: branch.color,
            note: sub.note,
          },
        });

        edges.push({
          id: `${slug}-e-b-${index + 1}-${subIdx + 1}`,
          source: branchId,
          target: subId,
          sourceHandle: direction === 1 ? 'right' : 'left',
          targetHandle: direction === 1 ? 'left' : 'right',
          color: branch.color,
        });
      });

      cursorY += blockHeight + branchGap;
    });
  };

  placeSide(rightBranches, 1);
  placeSide(leftBranches, -1);

  return { nodes, edges };
}

function makeBuiltInTemplate(config: {
  id: string;
  title: string;
  description: string;
  category: TemplateCategory;
  icon: MindMapTemplate['icon'];
  accentColor: MindMapNodeColor;
  mindMapLayout: MindMapLayout;
  centralTopic: string;
  branches: BranchSeed[];
}): MindMapTemplate {
  const mindMapData = buildTemplateMindMapData(
    config.id,
    config.centralTopic,
    config.accentColor,
    config.branches
  );
  return {
    id: config.id,
    title: config.title,
    description: config.description,
    category: config.category,
    icon: config.icon,
    accentColor: config.accentColor,
    mindMapLayout: config.mindMapLayout,
    centralTopic: config.centralTopic,
    mindMapData,
    nodeCount: mindMapData.nodes.length,
    isCustom: false,
  };
}

export const TEMPLATE_CATEGORIES: Array<'All' | TemplateCategory> = [
  'All',
  'Education & Learning',
  'Productivity & Planning',
  'Business & Strategy',
  'Engineering & Analysis',
  'My Templates',
];

export const BUILT_IN_TEMPLATES: MindMapTemplate[] = [
  makeBuiltInTemplate({
    id: 'tpl-study-notes',
    title: 'Study Notes',
    description:
      'Capture lecture concepts, definitions, real-world examples, and exam revision checkpoints in one visual map.',
    category: 'Education & Learning',
    icon: 'book-open',
    accentColor: 'blue',
    mindMapLayout: 'radial',
    centralTopic: 'Study Notes',
    branches: [
      {
        label: 'Core Concepts',
        color: 'blue',
        note: 'Primary principles and mental models',
        subtopics: [
          { label: 'Main Theorem / Idea', note: 'Summarize in one clear sentence' },
          { label: 'Supporting Principles' },
          { label: 'Visual / Formula Link' },
        ],
      },
      {
        label: 'Key Vocabulary',
        color: 'violet',
        note: 'Essential terms to memorize',
        subtopics: [
          { label: 'Term & Definition' },
          { label: 'Contrast vs Similar Terms' },
        ],
      },
      {
        label: 'Examples & Cases',
        color: 'cyan',
        subtopics: [
          { label: 'Worked Example 1' },
          { label: 'Real-World Application' },
          { label: 'Common Edge Cases' },
        ],
      },
      {
        label: 'Exam Review',
        color: 'green',
        subtopics: [
          { label: 'Practice Questions' },
          { label: 'Weak Areas to Revisit' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-project-planning',
    title: 'Project Planning',
    description:
      'Align project scope, delivery milestones, team ownership, and risk mitigation before execution starts.',
    category: 'Productivity & Planning',
    icon: 'kanban',
    accentColor: 'violet',
    mindMapLayout: 'radial',
    centralTopic: 'Project Plan',
    branches: [
      {
        label: 'Goals & Scope',
        color: 'blue',
        subtopics: [
          { label: 'Success Criteria & KPIs' },
          { label: 'In-Scope Deliverables' },
          { label: 'Explicit Non-Goals' },
        ],
      },
      {
        label: 'Milestones & Timeline',
        color: 'violet',
        subtopics: [
          { label: 'Phase 1: Discovery' },
          { label: 'Phase 2: Build & QA' },
          { label: 'Launch Readiness Date' },
        ],
      },
      {
        label: 'Team & Resources',
        color: 'cyan',
        subtopics: [
          { label: 'Project Owner & Leads' },
          { label: 'Dependencies & Tools' },
        ],
      },
      {
        label: 'Risks & Mitigation',
        color: 'amber',
        subtopics: [
          { label: 'Technical Blockers' },
          { label: 'Contingency Plan' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-business-strategy',
    title: 'Business Strategy',
    description:
      'Map out your target market, unique value proposition, revenue model, and sustainable growth channels.',
    category: 'Business & Strategy',
    icon: 'briefcase',
    accentColor: 'cyan',
    mindMapLayout: 'radial',
    centralTopic: 'Business Strategy',
    branches: [
      {
        label: 'Value Proposition',
        color: 'blue',
        subtopics: [
          { label: 'Customer Pain Point' },
          { label: 'Core Differentiation' },
          { label: 'Measurable Outcome' },
        ],
      },
      {
        label: 'Target Market',
        color: 'violet',
        subtopics: [
          { label: 'Ideal Customer Profile' },
          { label: 'Market Segment Size' },
          { label: 'Competitive Landscape' },
        ],
      },
      {
        label: 'Revenue & Pricing',
        color: 'green',
        subtopics: [
          { label: 'Pricing Tiers' },
          { label: 'Unit Economics & LTV' },
        ],
      },
      {
        label: 'Growth Channels',
        color: 'amber',
        subtopics: [
          { label: 'Acquisition Funnel' },
          { label: 'Partnerships & Retention' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-problem-solving',
    title: 'Problem Solving',
    description:
      'Break complex challenges into clear problem framing, underlying drivers, candidate solutions, and next experiments.',
    category: 'Engineering & Analysis',
    icon: 'lightbulb',
    accentColor: 'amber',
    mindMapLayout: 'logic',
    centralTopic: 'Problem Solving',
    branches: [
      {
        label: '1. Frame Problem',
        color: 'blue',
        subtopics: [
          { label: 'Current vs Desired State' },
          { label: 'Constraints & Boundaries' },
        ],
      },
      {
        label: '2. Key Drivers',
        color: 'violet',
        subtopics: [
          { label: 'Observed Bottlenecks' },
          { label: 'Evidence & Metrics' },
        ],
      },
      {
        label: '3. Solution Options',
        color: 'cyan',
        subtopics: [
          { label: 'Quick Win Option' },
          { label: 'Long-Term Fix' },
          { label: 'Trade-off Comparison' },
        ],
      },
      {
        label: '4. Action & Validate',
        color: 'green',
        subtopics: [
          { label: 'Selected Experiment' },
          { label: 'Success Verification' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-daily-planning',
    title: 'Daily Planning',
    description:
      'Organize high-leverage daily priorities, focused deep-work blocks, commitments, and end-of-day reflection.',
    category: 'Productivity & Planning',
    icon: 'calendar',
    accentColor: 'green',
    mindMapLayout: 'radial',
    centralTopic: "Today's Focus",
    branches: [
      {
        label: 'Top 3 Priorities',
        color: 'green',
        note: 'Must-complete outcomes for today',
        subtopics: [
          { label: 'Priority #1 (Deep Work)' },
          { label: 'Priority #2 (Key Deliverable)' },
          { label: 'Priority #3 (Follow-up)' },
        ],
      },
      {
        label: 'Time Blocks',
        color: 'blue',
        subtopics: [
          { label: 'Morning Focus Session' },
          { label: 'Afternoon Execution' },
        ],
      },
      {
        label: 'Meetings & Syncs',
        color: 'violet',
        subtopics: [
          { label: 'Prep Needed Before Calls' },
          { label: 'Quick Replies & Admin' },
        ],
      },
      {
        label: 'Evening Review',
        color: 'cyan',
        subtopics: [
          { label: 'Wins & Completed Tasks' },
          { label: 'Carryover for Tomorrow' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-meeting-notes',
    title: 'Meeting Notes',
    description:
      'Document meeting context, discussion points, final decisions, and assigned action items with owners.',
    category: 'Productivity & Planning',
    icon: 'users',
    accentColor: 'blue',
    mindMapLayout: 'tree',
    centralTopic: 'Meeting Notes',
    branches: [
      {
        label: 'Context & Attendees',
        color: 'slate',
        subtopics: [
          { label: 'Meeting Objective' },
          { label: 'Participants & Roles' },
        ],
      },
      {
        label: 'Key Discussions',
        color: 'blue',
        subtopics: [
          { label: 'Topic 1 Updates' },
          { label: 'Open Questions & Risks' },
        ],
      },
      {
        label: 'Decisions Made',
        color: 'green',
        subtopics: [
          { label: 'Approved Direction' },
          { label: 'Deferred Items' },
        ],
      },
      {
        label: 'Action Items',
        color: 'violet',
        subtopics: [
          { label: 'Owner + Task + Due Date' },
          { label: 'Next Check-in Date' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-swot-analysis',
    title: 'SWOT Analysis',
    description:
      'Evaluate internal Strengths and Weaknesses alongside external Opportunities and Threats for strategic clarity.',
    category: 'Business & Strategy',
    icon: 'grid',
    accentColor: 'violet',
    mindMapLayout: 'radial',
    centralTopic: 'SWOT Analysis',
    branches: [
      {
        label: 'Strengths (Internal)',
        color: 'green',
        note: 'What gives us an advantage today?',
        subtopics: [
          { label: 'Core Capabilities' },
          { label: 'Unique Assets & Brand' },
          { label: 'Team Expertise' },
        ],
      },
      {
        label: 'Weaknesses (Internal)',
        color: 'amber',
        note: 'Where do we have gaps or friction?',
        subtopics: [
          { label: 'Resource Constraints' },
          { label: 'Process Bottlenecks' },
          { label: 'Skill or Product Gaps' },
        ],
      },
      {
        label: 'Opportunities (External)',
        color: 'blue',
        note: 'External trends we can capture',
        subtopics: [
          { label: 'Emerging Market Needs' },
          { label: 'Strategic Partnerships' },
          { label: 'Technology Shifts' },
        ],
      },
      {
        label: 'Threats (External)',
        color: 'rose',
        note: 'External risks to defend against',
        subtopics: [
          { label: 'Competitor Moves' },
          { label: 'Regulatory / Cost Risks' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-root-cause-analysis',
    title: 'Root Cause Analysis',
    description:
      'Trace incidents and recurring defects from observable impact down through the 5 Whys to permanent fixes.',
    category: 'Engineering & Analysis',
    icon: 'git-fork',
    accentColor: 'rose',
    mindMapLayout: 'logic',
    centralTopic: 'Root Cause Analysis',
    branches: [
      {
        label: 'Incident & Impact',
        color: 'rose',
        subtopics: [
          { label: 'What Happened & When' },
          { label: 'Affected Users / Systems' },
        ],
      },
      {
        label: '5 Whys Investigation',
        color: 'amber',
        subtopics: [
          { label: 'Why 1: Direct Trigger' },
          { label: 'Why 2: Underlying Condition' },
          { label: 'Why 3+: Systemic Root Cause' },
        ],
      },
      {
        label: 'Contributing Factors',
        color: 'violet',
        subtopics: [
          { label: 'Code / Config Factor' },
          { label: 'Monitoring / Alert Gap' },
        ],
      },
      {
        label: 'Corrective Actions',
        color: 'green',
        subtopics: [
          { label: 'Immediate Hotfix' },
          { label: 'Long-Term Prevention' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-learning-roadmap',
    title: 'Learning Roadmap',
    description:
      'Sequence any skill or curriculum from fundamentals through hands-on practice, portfolio builds, and mastery.',
    category: 'Education & Learning',
    icon: 'map',
    accentColor: 'cyan',
    mindMapLayout: 'tree',
    centralTopic: 'Learning Roadmap',
    branches: [
      {
        label: 'Stage 1: Foundations',
        color: 'blue',
        subtopics: [
          { label: 'Core Terminology & Setup' },
          { label: 'Essential Mental Models' },
          { label: 'Recommended Books / Docs' },
        ],
      },
      {
        label: 'Stage 2: Guided Practice',
        color: 'cyan',
        subtopics: [
          { label: 'Daily Drills & Exercises' },
          { label: 'Small Starter Mini-Projects' },
        ],
      },
      {
        label: 'Stage 3: Real Projects',
        color: 'violet',
        subtopics: [
          { label: 'Capstone Project Build' },
          { label: 'Feedback & Code/Peer Review' },
        ],
      },
      {
        label: 'Stage 4: Mastery',
        color: 'green',
        subtopics: [
          { label: 'Deep Dive Specializations' },
          { label: 'Teach or Publish Notes' },
        ],
      },
    ],
  }),
  makeBuiltInTemplate({
    id: 'tpl-engineering-workflow',
    title: 'Engineering Workflow',
    description:
      'Standardize software delivery across architecture design, implementation, automated QA, and production rollout.',
    category: 'Engineering & Analysis',
    icon: 'cpu',
    accentColor: 'blue',
    mindMapLayout: 'logic',
    centralTopic: 'Engineering Workflow',
    branches: [
      {
        label: '1. Design & RFC',
        color: 'blue',
        subtopics: [
          { label: 'Requirements & Constraints' },
          { label: 'Data Model & API Contract' },
          { label: 'Security & Edge Cases' },
        ],
      },
      {
        label: '2. Build & Review',
        color: 'violet',
        subtopics: [
          { label: 'Modular Implementation' },
          { label: 'Pull Request & Peer Review' },
        ],
      },
      {
        label: '3. Testing & CI/CD',
        color: 'cyan',
        subtopics: [
          { label: 'Unit & Integration Tests' },
          { label: 'Lint, Typecheck & Build' },
        ],
      },
      {
        label: '4. Release & Monitor',
        color: 'green',
        subtopics: [
          { label: 'Staged Rollout & Feature Flag' },
          { label: 'Telemetry, Logs & Alerts' },
        ],
      },
    ],
  }),
];

export function cloneTemplateToCreateInput(template: MindMapTemplate): CreateProjectInput {
  const suffix = Math.random().toString(36).slice(2, 7);
  const idMap = new Map<string, string>();

  const nodes: SerializedMindMapNode[] = template.mindMapData.nodes.map((node, idx) => {
    const newId = `tplnode-${suffix}-${idx + 1}`;
    idMap.set(node.id, newId);
    return {
      id: newId,
      type: 'mindMapNode',
      position: { x: node.position.x, y: node.position.y },
      data: {
        label: node.data.label,
        role: node.data.role,
        color: node.data.color,
        note: node.data.note,
        hint: node.data.hint,
      },
    };
  });

  const edges: SerializedMindMapEdge[] = template.mindMapData.edges
    .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
    .map((edge, idx) => ({
      id: `tpledge-${suffix}-${idx + 1}`,
      source: idMap.get(edge.source)!,
      target: idMap.get(edge.target)!,
      sourceHandle: edge.sourceHandle ?? null,
      targetHandle: edge.targetHandle ?? null,
      color: edge.color,
    }));

  return {
    type: 'mindmap',
    title: template.title,
    description: template.description,
    themeColor: template.accentColor,
    centralTopic: template.centralTopic,
    mindMapLayout: template.mindMapLayout,
    mindMapData: { nodes, edges },
  };
}
