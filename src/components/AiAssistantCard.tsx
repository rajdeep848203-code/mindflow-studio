import React, { useState } from 'react';
import { ArrowRight, Wand2 } from 'lucide-react';

interface AiAssistantCardProps {
  onExploreAi: () => void;
}

export const AiAssistantCard: React.FC<AiAssistantCardProps> = ({ onExploreAi }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section aria-labelledby="ai-assistant-heading">
      <div className="relative overflow-hidden rounded-2xl bg-[#20232E] border border-[#8B5CF6]/25">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Copy & CTA Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs font-medium text-[#A78BFA]">
              <Wand2 className="w-4 h-4" />
              <span>Intelligent Mind Mapping · Gemini AI</span>
            </div>

            <h2
              id="ai-assistant-heading"
              className="mt-3 font-display text-xl sm:text-2xl font-semibold text-white tracking-tight"
            >
              Create with AI
            </h2>

            <p className="mt-2.5 text-sm sm:text-[15px] text-[#B4BACB] leading-relaxed max-w-xl">
              Enter any topic and let AI transform your ideas into structured notes and mind maps.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreAi}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2196F3] to-[#8B5CF6] hover:brightness-110 active:scale-[0.98] text-sm font-medium text-white transition-all duration-150 shadow-lg shadow-[#8B5CF6]/20 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
              >
                <span>Explore AI Assistant</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#8E94A8]">
                Topic-to-map generation · Smart branch expansion
              </span>
            </div>
          </div>

          {/* Visual Artwork Column */}
          <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-[220px] bg-[#101116] border-t lg:border-t-0 lg:border-l border-white/[0.07] overflow-hidden">
            {!imgFailed ? (
              <img
                src="/src/assets/images/ai_mindmap_artwork_1796012513883.jpg"
                alt="Neural node network preview for AI-assisted mind mapping"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#2196F3]/20 via-[#191B24] to-[#8B5CF6]/25 flex items-center justify-center">
                <Wand2 className="w-10 h-10 text-[#8B5CF6]/70" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#20232E] via-transparent to-transparent"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
