import { GoogleGenAI, Type } from '@google/genai';

const VALID_LANGUAGES = new Set(['English', 'Hindi', 'Hinglish']);
const VALID_DIFFICULTIES = new Set(['Beginner', 'Intermediate', 'Advanced']);

function sanitizeGeneratedPayload(raw: any) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI response was not a valid JSON object.');
  }
  const mainTopic = typeof raw.mainTopic === 'string' ? raw.mainTopic.trim() : '';
  const introduction = typeof raw.introduction === 'string' ? raw.introduction.trim() : '';

  if (!mainTopic) throw new Error('AI response omitted the main topic.');
  if (!Array.isArray(raw.branches) || raw.branches.length === 0) {
    throw new Error('AI response did not include any branches.');
  }

  const seenBranches = new Set<string>();
  const branches: any[] = [];

  for (const b of raw.branches) {
    if (!b || typeof b !== 'object') continue;
    const title = typeof b.title === 'string' ? b.title.trim() : '';
    const normTitle = title.toLowerCase();
    if (!title || seenBranches.has(normTitle)) continue;
    seenBranches.add(normTitle);

    const summary = typeof b.summary === 'string' ? b.summary.trim() : '';
    const seenSubs = new Set<string>();
    const subtopics: any[] = [];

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
      branches.push({ title, summary, subtopics: subtopics.slice(0, 5) });
    }
  }

  if (branches.length === 0) {
    throw new Error('AI response did not produce valid branches.');
  }

  const rawNotes = raw.notes && typeof raw.notes === 'object' ? raw.notes : {};
  const notesIntro =
    typeof rawNotes.introduction === 'string' && rawNotes.introduction.trim()
      ? rawNotes.introduction.trim()
      : introduction;
  const summary =
    typeof rawNotes.summary === 'string' && rawNotes.summary.trim()
      ? rawNotes.summary.trim()
      : `Overview of ${mainTopic}.`;
  const conclusion =
    typeof rawNotes.conclusion === 'string' && rawNotes.conclusion.trim()
      ? rawNotes.conclusion.trim()
      : `Key takeaways on ${mainTopic}.`;

  return {
    mainTopic,
    introduction: introduction || notesIntro,
    branches: branches.slice(0, 6),
    notes: {
      introduction: notesIntro,
      definitions: Array.isArray(rawNotes.definitions) ? rawNotes.definitions : [],
      importantConcepts: Array.isArray(rawNotes.importantConcepts) ? rawNotes.importantConcepts : [],
      stepByStepExplanations: Array.isArray(rawNotes.stepByStepExplanations)
        ? rawNotes.stepByStepExplanations
        : [],
      practicalExamples: Array.isArray(rawNotes.practicalExamples) ? rawNotes.practicalExamples : [],
      applications: Array.isArray(rawNotes.applications) ? rawNotes.applications : [],
      importantPoints: Array.isArray(rawNotes.importantPoints) ? rawNotes.importantPoints : [],
      summary,
      conclusion,
    },
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body ?? {};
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
    return res.status(400).json({ error: 'Please enter a topic before generating.' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({
      error: 'GEMINI_API_KEY missing in Vercel Environment Variables.',
    });
  }

  const ai = new GoogleGenAI({ apiKey });

  const languageDirective =
    language === 'Hindi'
      ? 'Write ALL titles, labels, explanations, examples, notes, summary, and conclusion strictly in natural Hindi (Devanagari script).'
      : language === 'Hinglish'
        ? 'Write ALL explanations, notes, examples, summary, and conclusion in clear, natural Hinglish.'
        : 'Write ALL content in clear, professional English.';

  const systemInstruction = [
    'You are an expert curriculum designer and visual knowledge architect for MindFlow Studio.',
    'Generate a well-structured mind map hierarchy AND comprehensive study notes.',
    '- Produce 4 to 6 distinct first-level branches with 2 to 4 subtopics each.',
    '- Keep branch and subtopic titles concise (2 to 6 words).',
    `- ${languageDirective}`,
    '- Output valid JSON strictly matching the schema.',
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
        mainTopic: { type: Type.STRING },
        introduction: { type: Type.STRING },
        branches: {
          type: Type.ARRAY,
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
                properties: { term: { type: Type.STRING }, definition: { type: Type.STRING } },
                required: ['term', 'definition'],
              },
            },
            importantConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: { title: { type: Type.STRING }, explanation: { type: Type.STRING } },
                required: ['title', 'explanation'],
              },
            },
            stepByStepExplanations: { type: Type.ARRAY, items: { type: Type.STRING } },
            practicalExamples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: { title: { type: Type.STRING }, detail: { type: Type.STRING } },
                required: ['title', 'detail'],
              },
            },
            applications: { type: Type.ARRAY, items: { type: Type.STRING } },
            importantPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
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

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: requestConfig,
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) continue;

      const parsedJson = JSON.parse(rawText);
      const validated = sanitizeGeneratedPayload(parsedJson);
      return res.status(200).json({ result: validated });
    } catch (err: any) {
      lastError = err;
    }
  }

  const statusCode =
    typeof lastError?.status === 'number' && lastError.status >= 400 && lastError.status < 600
      ? lastError.status
      : 500;
  return res.status(statusCode).json({
    error: lastError?.message || 'Failed to generate mind map.',
  });
}
