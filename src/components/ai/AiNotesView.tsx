import React, { useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { AiNotesContent } from '../../types/workspace';

interface AiNotesViewProps {
  notes: AiNotesContent;
  language?: string;
  difficulty?: string;
}

type SectionKey =
  | 'introduction'
  | 'definitions'
  | 'concepts'
  | 'steps'
  | 'examples'
  | 'applications'
  | 'points'
  | 'summary';

const ALL_SECTIONS: SectionKey[] = [
  'introduction',
  'definitions',
  'concepts',
  'steps',
  'examples',
  'applications',
  'points',
  'summary',
];

export const AiNotesView: React.FC<AiNotesViewProps> = ({
  notes,
  language,
  difficulty,
}) => {
  const [expanded, setExpanded] = useState<Record<SectionKey, boolean>>({
    introduction: true,
    definitions: true,
    concepts: true,
    steps: true,
    examples: true,
    applications: true,
    points: true,
    summary: true,
  });

  const toggleSection = (key: SectionKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allOpen = ALL_SECTIONS.every((k) => expanded[k]);
  const toggleAll = () => {
    const nextState = !allOpen;
    setExpanded({
      introduction: nextState,
      definitions: nextState,
      concepts: nextState,
      steps: nextState,
      examples: nextState,
      applications: nextState,
      points: nextState,
      summary: nextState,
    });
  };

  const SectionHeader: React.FC<{ sectionKey: SectionKey; title: string; count?: number }> = ({
    sectionKey,
    title,
    count,
  }) => {
    const isOpen = expanded[sectionKey];
    return (
      <button
        type="button"
        onClick={() => toggleSection(sectionKey)}
        aria-expanded={isOpen}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-[#2196F3] shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#8E94A8] shrink-0" />
          )}
          <h3 className="font-display text-sm sm:text-[15px] font-semibold text-white truncate">
            {title}
          </h3>
        </div>
        {typeof count === 'number' && (
          <span className="font-mono text-xs tabular-nums text-[#8E94A8] shrink-0">
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
          <BookOpen className="w-4 h-4 text-[#8B5CF6]" />
          <span>Structured Study Notes</span>
          {language && (
            <>
              <span aria-hidden="true">·</span>
              <span>{language}</span>
            </>
          )}
          {difficulty && (
            <>
              <span aria-hidden="true">·</span>
              <span>{difficulty}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="text-xs font-medium text-[#2196F3] hover:text-[#64B5F6] transition-colors"
        >
          {allOpen ? 'Collapse All' : 'Expand All'}
        </button>
      </div>

      <div className="rounded-2xl bg-[#20232E] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
        {/* 1. Topic Introduction */}
        <div>
          <SectionHeader sectionKey="introduction" title="Topic Introduction" />
          {expanded.introduction && (
            <div className="px-5 pb-5 text-sm text-[#D1D5DB] leading-relaxed">
              {notes.introduction}
            </div>
          )}
        </div>

        {/* 2. Definitions */}
        {notes.definitions.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="definitions"
              title="Key Definitions"
              count={notes.definitions.length}
            />
            {expanded.definitions && (
              <div className="px-5 pb-5 space-y-3">
                {notes.definitions.map((item, idx) => (
                  <div
                    key={`def-${idx}`}
                    className="rounded-xl bg-[#191B24] border border-white/[0.06] p-3.5"
                  >
                    <p className="font-display text-xs font-semibold text-[#64B5F6]">
                      {item.term}
                    </p>
                    <p className="mt-1 text-sm text-[#D1D5DB] leading-relaxed">
                      {item.definition}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. Important Concepts */}
        {notes.importantConcepts.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="concepts"
              title="Important Concepts"
              count={notes.importantConcepts.length}
            />
            {expanded.concepts && (
              <div className="px-5 pb-5 space-y-3">
                {notes.importantConcepts.map((concept, idx) => (
                  <div
                    key={`concept-${idx}`}
                    className="rounded-xl bg-[#191B24] border border-white/[0.06] p-3.5"
                  >
                    <p className="font-display text-sm font-semibold text-white">
                      {concept.title}
                    </p>
                    <p className="mt-1.5 text-sm text-[#B4BACB] leading-relaxed">
                      {concept.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. Step-by-Step Explanations */}
        {notes.stepByStepExplanations.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="steps"
              title="Step-by-Step Explanation"
              count={notes.stepByStepExplanations.length}
            />
            {expanded.steps && (
              <ol className="px-5 pb-5 space-y-2.5">
                {notes.stepByStepExplanations.map((step, idx) => (
                  <li key={`step-${idx}`} className="flex items-start gap-3 text-sm text-[#D1D5DB] leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-[#2196F3] bg-[#2196F3]/12 border border-[#2196F3]/25 rounded-lg w-6 h-6 flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {/* 5. Practical Examples */}
        {notes.practicalExamples.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="examples"
              title="Practical Examples"
              count={notes.practicalExamples.length}
            />
            {expanded.examples && (
              <div className="px-5 pb-5 space-y-3">
                {notes.practicalExamples.map((ex, idx) => (
                  <div
                    key={`ex-${idx}`}
                    className="rounded-xl bg-[#191B24] border border-white/[0.06] p-3.5"
                  >
                    <p className="font-display text-xs font-semibold text-[#A78BFA]">
                      {ex.title}
                    </p>
                    <p className="mt-1 text-sm text-[#D1D5DB] leading-relaxed">
                      {ex.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. Practical Applications */}
        {notes.applications.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="applications"
              title="Practical Applications"
              count={notes.applications.length}
            />
            {expanded.applications && (
              <ul className="px-5 pb-5 space-y-2 text-sm text-[#D1D5DB]">
                {notes.applications.map((appItem, idx) => (
                  <li key={`app-${idx}`} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" />
                    <span>{appItem}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 7. Important Facts & Points */}
        {notes.importantPoints.length > 0 && (
          <div>
            <SectionHeader
              sectionKey="points"
              title="Important Facts & Key Points"
              count={notes.importantPoints.length}
            />
            {expanded.points && (
              <ul className="px-5 pb-5 space-y-2 text-sm text-[#D1D5DB]">
                {notes.importantPoints.map((pt, idx) => (
                  <li key={`pt-${idx}`} className="flex items-start gap-2.5 leading-relaxed">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#2196F3] shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 8. Summary & Conclusion */}
        <div>
          <SectionHeader sectionKey="summary" title="Summary & Conclusion" />
          {expanded.summary && (
            <div className="px-5 pb-5 space-y-3 text-sm text-[#D1D5DB] leading-relaxed">
              <div>
                <p className="text-xs font-semibold text-[#9CA3AF] mb-1">Summary</p>
                <p>{notes.summary}</p>
              </div>
              {notes.conclusion && (
                <div className="pt-2 border-t border-white/[0.06]">
                  <p className="text-xs font-semibold text-[#9CA3AF] mb-1">Conclusion</p>
                  <p>{notes.conclusion}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
