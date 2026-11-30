import {
  AiGeneratedMindMapResult,
  MindMapData,
  MindMapNodeColor,
  SerializedMindMapEdge,
  SerializedMindMapNode,
} from '../types/workspace';
import { FIRST_LEVEL_BRANCH_COLORS } from '../components/editor/mindMapTheme';

/**
 * Converts structured Gemini Mind Map JSON into MindFlow Studio's
 * React Flow MindMapData schema with non-overlapping radial left/right node positions.
 */
export function convertAiResultToMindMapData(result: AiGeneratedMindMapResult): MindMapData {
  const nodes: SerializedMindMapNode[] = [];
  const edges: SerializedMindMapEdge[] = [];

  const centralId = 'ai-central-node';
  nodes.push({
    id: centralId,
    type: 'mindMapNode',
    position: { x: 0, y: 0 },
    data: {
      label: result.mainTopic,
      role: 'central',
      color: 'blue',
      note: result.introduction,
    },
  });

  const branches = result.branches;
  const rightBranches: Array<{ branch: (typeof branches)[number]; globalIndex: number }> = [];
  const leftBranches: Array<{ branch: (typeof branches)[number]; globalIndex: number }> = [];

  branches.forEach((branch, index) => {
    if (index % 2 === 0) {
      rightBranches.push({ branch, globalIndex: index });
    } else {
      leftBranches.push({ branch, globalIndex: index });
    }
  });

  const SUBTOPIC_STEP_Y = 96;
  const BRANCH_GAP_Y = 56;
  const BRANCH_X_OFFSET = 320;
  const SUBTOPIC_X_OFFSET = 290;

  const layoutSide = (
    sideBranches: Array<{ branch: (typeof branches)[number]; globalIndex: number }>,
    isLeft: boolean
  ) => {
    if (sideBranches.length === 0) return;

    // Compute vertical footprint for each branch block so subtopics never collide
    const blockHeights = sideBranches.map(({ branch }) =>
      Math.max(1, branch.subtopics.length) * SUBTOPIC_STEP_Y
    );
    const totalSideHeight =
      blockHeights.reduce((sum, h) => sum + h, 0) +
      Math.max(0, sideBranches.length - 1) * BRANCH_GAP_Y;

    let cursorY = -totalSideHeight / 2;

    sideBranches.forEach(({ branch, globalIndex }, sideIdx) => {
      const blockH = blockHeights[sideIdx];
      const branchCenterY = cursorY + blockH / 2 - 24;
      const branchColor: MindMapNodeColor =
        FIRST_LEVEL_BRANCH_COLORS[globalIndex % FIRST_LEVEL_BRANCH_COLORS.length];

      const branchId = `ai-branch-${globalIndex + 1}`;
      const branchX = isLeft ? -BRANCH_X_OFFSET : BRANCH_X_OFFSET;

      nodes.push({
        id: branchId,
        type: 'mindMapNode',
        position: { x: branchX, y: Math.round(branchCenterY) },
        data: {
          label: branch.title,
          role: 'branch',
          color: branchColor,
          note: branch.summary || undefined,
        },
      });

      edges.push({
        id: `ai-edge-${centralId}-${branchId}`,
        source: centralId,
        target: branchId,
        sourceHandle: isLeft ? 'left' : 'right',
        targetHandle: isLeft ? 'right' : 'left',
        color: branchColor,
      });

      const subCount = branch.subtopics.length;
      const subStartY = cursorY + (blockH - subCount * SUBTOPIC_STEP_Y) / 2 + 12;

      branch.subtopics.forEach((sub, subIdx) => {
        const subId = `ai-sub-${globalIndex + 1}-${subIdx + 1}`;
        const subX = isLeft ? branchX - SUBTOPIC_X_OFFSET : branchX + SUBTOPIC_X_OFFSET;
        const subY = Math.round(subStartY + subIdx * SUBTOPIC_STEP_Y);

        const noteParts = [sub.explanation, sub.keyPoint ? `Key: ${sub.keyPoint}` : '']
          .filter(Boolean)
          .join(' — ');

        nodes.push({
          id: subId,
          type: 'mindMapNode',
          position: { x: subX, y: subY },
          data: {
            label: sub.title,
            role: 'subtopic',
            color: branchColor,
            note: noteParts || undefined,
          },
        });

        edges.push({
          id: `ai-edge-${branchId}-${subId}`,
          source: branchId,
          target: subId,
          sourceHandle: isLeft ? 'left' : 'right',
          targetHandle: isLeft ? 'right' : 'left',
          color: branchColor,
        });
      });

      cursorY += blockH + BRANCH_GAP_Y;
    });
  };

  layoutSide(rightBranches, false);
  layoutSide(leftBranches, true);

  return { nodes, edges };
}
