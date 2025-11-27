
import React, { useEffect, useRef } from 'react';
import type { Explanation } from '../types';
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

interface ExplanationViewProps {
  explanation: Explanation;
  onNavigate: (direction: 'previous' | 'next') => void;
  isPreviousAvailable: boolean;
  isNextAvailable: boolean;
}

const ExplanationView: React.FC<ExplanationViewProps> = ({ explanation, onNavigate, isPreviousAvailable, isNextAvailable }) => {
  const mainRef = useRef<HTMLElement>(null);

  // Scroll to top when the explanation changes
  useEffect(() => {
    if (mainRef.current) {
        mainRef.current.scrollTop = 0;
    }
  }, [explanation.id]);

  return (
    <div className="flex-grow flex flex-col h-full relative bg-slate-50">
      {/* --- Scrollable Content Area --- */}
      <main ref={mainRef} className="flex-grow p-8 md:p-12 overflow-y-auto pb-28">
        <div className="max-w-3xl mx-auto w-full">
            <h1 className="text-3xl font-bold text-slate-800 mb-6">{explanation.title}</h1>
            
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 prose prose-slate max-w-none">
                <div className="whitespace-pre-wrap text-lg text-slate-700 leading-relaxed">
                    {explanation.content}
                </div>
            </div>
        </div>
      </main>
      
      {/* --- Fixed Footer Navigation --- */}
      <footer className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-sm z-10 border-t border-slate-200 shadow-[0_-2px_5px_rgba(0,0,0,0.05)]">
          <div className="max-w-7xl mx-auto p-4 flex justify-between items-center gap-4">
              <button
                  onClick={() => onNavigate('previous')}
                  disabled={!isPreviousAvailable}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                  <FiChevronLeft className="w-5 h-5" />
                  Previous
              </button>

              <div className="flex-shrink-0 hidden sm:block text-slate-400 text-sm font-medium uppercase tracking-wider">
                  Info
              </div>
              
              <button
                  onClick={() => onNavigate('next')}
                  disabled={!isNextAvailable}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                  Next
                  <FiChevronRight className="w-5 h-5" />
              </button>
          </div>
      </footer>
    </div>
  );
};

export default ExplanationView;
