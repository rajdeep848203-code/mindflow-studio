import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_LANGUAGES = new Set(['English', 'Hindi', 'Hinglish']);
const VALID_DIFFICULTIES = new Set(['Beginner', 'Intermediate', 'Advanced']);

interface GenerateRequestBody {
  topic?: unknown;
  category?: unknown;
  language?: unknown;
  difficulty?: unknown;
  instructions?: unknown;
}

interface SubtopicNode {
  title: string;
  explanation: string;
  keyPoint: string;
}

interface BranchNode {
  title: string;
  summary: string;
  subtopics: SubtopicNode[];
}

interface GeneratedPayload {
  mainTopic: string;
  introduction: string;
  branches: BranchNode[];
  notes: {
    introduction: string;
    definitions: Array<{ term: string; definition: string }>;
    importantConcepts: Array<{ title: string; explanation: string }>;
    stepByStepExplanations: string[];
    practicalExamples: Array<{ title: string; detail: string }>;
    applications: string[];
    importantPoints: string[];
    summary: string;
    conclusion: string;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeGeneratedPayload(raw: unknown): GeneratedPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI response was not a valid JSON object.');
  }
  const obj = raw as Partial<GeneratedPayload>;
  const mainTopic = typeof obj.mainTopic === 'string' ? obj.mainTopic.trim() : '';
  const introduction = typeof obj.introduction === 'string' ? obj.introduction.trim() : '';

  if (!mainTopic) {
    throw new Error('AI response omitted the main topic.');
  }

  if (!Array.isArray(obj.branches) || obj.branches.length === 0) {
    throw new Error('AI response did not include any branches.');
  }

  // Deduplicate branches and subtopics by normalized title
  const seenBranches = new Set<string>();
  const branches: BranchNode[] = [];

  for (const b of obj.branches) {
    if (!b || typeof b !== 'object') continue;
    const title = typeof b.title === 'string' ? b.title.trim() : '';
    const normTitle = title.toLowerCase();
    if (!title || seenBranches.has(normTitle)) continue;
    seenBranches.add(normTitle);

    const summary = typeof b.summary === 'string' ? b.summary.trim() : '';
    const seenSubs = new Set<string>();
    const subtopics: SubtopicNode[] = [];

    if (Array.isArray(b.subtopics)) {
      for (const s of b.subtopics) {
        if (!s || typeof s !== 'object') continue;
        const sTitle = typeof s.title === 'string' ? s.title.trim() : '';
        const normSub = sTitle.toLowerCase();
        if (!sTitle || seenSubs.has(normSub)) continue;
        seenSubs.add(normSub);

        subtopics.push({
          title: sTitle,
          explanation: typeof s.explanation === 'string' ? s.explanation.trim() : '',
          keyPoint: typeof s.keyPoint === 'string' ? s.keyPoint.trim() : '',
        });
      }
    }

    if (subtopics.length > 0) {
      branches.push({
        title,
        summary,
        subtopics: subtopics.slice(0, 5),
      });
    }
  }

  if (branches.length === 0) {
    throw new Error('AI response did not produce valid branches with subtopics.');
  }

  const rawNotes = obj.notes && typeof obj.notes === 'object' ? obj.notes : ({} as GeneratedPayload['notes']);

  const definitions = Array.isArray(rawNotes.definitions)
    ? rawNotes.definitions
        .filter((d) => d && typeof d.term === 'string' && typeof d.definition === 'string')
        .map((d) => ({ term: d.term.trim(), definition: d.definition.trim() }))
        .filter((d) => d.term && d.definition)
    : [];

  const importantConcepts = Array.isArray(rawNotes.importantConcepts)
    ? rawNotes.importantConcepts
        .filter((c) => c && typeof c.title === 'string' && typeof c.explanation === 'string')
        .map((c) => ({ title: c.title.trim(), explanation: c.explanation.trim() }))
        .filter((c) => c.title && c.explanation)
    : [];

  const stepByStepExplanations = Array.isArray(rawNotes.stepByStepExplanations)
    ? rawNotes.stepByStepExplanations
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const practicalExamples = Array.isArray(rawNotes.practicalExamples)
    ? rawNotes.practicalExamples
        .filter((e) => e && typeof e.title === 'string' && typeof e.detail === 'string')
        .map((e) => ({ title: e.title.trim(), detail: e.detail.trim() }))
        .filter((e) => e.title && e.detail)
    : [];

  const applications = Array.isArray(rawNotes.applications)
    ? rawNotes.applications
        .filter((a): a is string => typeof a === 'string')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const importantPoints = Array.isArray(rawNotes.importantPoints)
    ? rawNotes.importantPoints
        .filter((p): p is string => typeof p === 'string')
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const notesIntro =
    typeof rawNotes.introduction === 'string' && rawNotes.introduction.trim()
      ? rawNotes.introduction.trim()
      : introduction;

  const summary =
    typeof rawNotes.summary === 'string' && rawNotes.summary.trim()
      ? rawNotes.summary.trim()
      : '';

  const conclusion =
    typeof rawNotes.conclusion === 'string' && rawNotes.conclusion.trim()
      ? rawNotes.conclusion.trim()
      : '';

  if (!notesIntro || !summary || !conclusion) {
    throw new Error('AI response was incomplete (missing introduction, summary, or conclusion).');
  }

  return {
    mainTopic,
    introduction: introduction || notesIntro,
    branches: branches.slice(0, 6),
    notes: {
      introduction: notesIntro,
      definitions,
      importantConcepts,
      stepByStepExplanations,
      practicalExamples,
      applications,
      importantPoints,
      summary,
      conclusion,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/ai/generate-mindmap', async (req, res) => {
    const body = (req.body ?? {}) as GenerateRequestBody;

    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 80)
        : 'General Knowledge';
    const language =
      typeof body.language === 'string' && VALID_LANGUAGES.has(body.language)
        ? body.language
        : 'English';
    const difficulty =
      typeof body.difficulty === 'string' && VALID_DIFFICULTIES.has(body.difficulty)
        ? body.difficulty
        : 'Intermediate';
    const instructions =
      typeof body.instructions === 'string' ? body.instructions.trim().slice(0, 1000) : '';

    if (!topic) {
      res.status(400).json({ error: 'Please enter a topic before generating.' });
      return;
    }

    if (topic.length > 200) {
      res.status(400).json({ error: 'Topic must be 200 characters or fewer.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const languageDirective =
      language === 'Hindi'
        ? 'Write ALL titles, labels, explanations, examples, notes, summary, and conclusion strictly in natural Hindi (Devanagari script).'
        : language === 'Hinglish'
          ? 'Write ALL explanations, notes, examples, summary, and conclusion in clear, natural Hinglish (conversational Hindi written in Roman script mixed with standard English technical terms).'
          : 'Write ALL content in clear, professional English.';

    const difficultyDirective =
      difficulty === 'Beginner'
        ? 'Target Beginner learners: use intuitive analogies, clear everyday definitions, and foundational concepts without overwhelming jargon.'
        : difficulty === 'Advanced'
          ? 'Target Advanced learners: include technical depth, architectural/theoretical rigor, edge cases, and nuanced domain terminology.'
          : 'Target Intermediate learners: balance solid foundational clarity with practical depth and real-world mechanics.';

    const systemInstruction = [
      'You are an expert curriculum designer and visual knowledge architect for MindFlow Studio.',
      'Generate a well-structured, non-redundant mind map hierarchy AND comprehensive study notes for the requested topic.',
      'Rules:',
      '- Produce 4 to 6 distinct first-level branches with zero duplicate or overlapping branch titles.',
      '- Each branch must have 2 to 4 concise, meaningful subtopics.',
      '- Keep mind map branch and subtopic titles concise (2 to 6 words) so they fit cleanly on canvas nodes, while placing rich detail in explanations and notes.',
      `- ${languageDirective}`,
      `- ${difficultyDirective}`,
      '- Output valid JSON strictly matching the response schema.',
    ].join('\n');

    const userPrompt = [
      `Topic: ${topic}`,
      `Subject / Category: ${category}`,
      `Language: ${language}`,
      `Difficulty Level: ${difficulty}`,
      instructions ? `Additional User Instructions: ${instructions}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const requestConfig = {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mainTopic: {
            type: Type.STRING,
            description: 'Concise central node title for the mind map.',
          },
          introduction: {
            type: Type.STRING,
            description: 'Brief 1-2 sentence overview for the central node.',
          },
          branches: {
            type: Type.ARRAY,
            description: '4 to 6 distinct first-level mind map branches.',
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                subtopics: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                      keyPoint: { type: Type.STRING },
                    },
                    required: ['title', 'explanation', 'keyPoint'],
                  },
                },
              },
              required: ['title', 'summary', 'subtopics'],
            },
          },
          notes: {
            type: Type.OBJECT,
            properties: {
              introduction: { type: Type.STRING },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
              },
              importantConcepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['title', 'explanation'],
                },
              },
              stepByStepExplanations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              practicalExamples: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['title', 'detail'],
                },
              },
              applications: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              importantPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              summary: { type: Type.STRING },
              conclusion: { type: Type.STRING },
            },
            required: [
              'introduction',
              'definitions',
              'importantConcepts',
              'stepByStepExplanations',
              'practicalExamples',
              'applications',
              'importantPoints',
              'summary',
              'conclusion',
            ],
          },
        },
        required: ['mainTopic', 'introduction', 'branches', 'notes'],
      },
    };

    const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    let lastError: unknown = null;

    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      try {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: requestConfig,
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'Gemini returned an empty response. Please retry.' });
          return;
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawText);
        } catch {
          res.status(502).json({
            error: 'Received malformed JSON from Gemini. Please retry.',
          });
          return;
        }

        const validated = sanitizeGeneratedPayload(parsedJson);
        res.json({ result: validated });
        return;
      } catch (err: unknown) {
        lastError = err;
        const errorObj = err as { status?: number };
        const isTransient = errorObj?.status === 503 || errorObj?.status === 429;
        if (isTransient && i < modelsToTry.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        break;
      }
    }

    const errorObj = lastError as { status?: number; message?: string } | null;
    const statusCode =
      typeof errorObj?.status === 'number' && errorObj.status >= 400 && errorObj.status < 600
        ? errorObj.status
        : 500;

    let readableMessage =
      errorObj?.message || 'Failed to generate content with Gemini API. Please try again.';
    try {
      const parsedErr = JSON.parse(readableMessage) as {
        error?: { message?: string };
      };
      if (parsedErr?.error?.message) {
        readableMessage = parsedErr.error.message;
      }
    } catch {
      // Keep original string if not JSON
    }

    console.error('[Gemini API Error]', statusCode, readableMessage);
    res.status(statusCode).json({ error: readableMessage });
  });

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MindFlow Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
