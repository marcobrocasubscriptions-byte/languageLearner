import React from 'react';

interface NextUnitPromptProps {
  unitType: 'lesson' | 'subtopic' | 'topic' | 'level';
  unitName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ArrowRightIcon: React.FC<{className?: string}> = ({className}) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
    </svg>
);

const NextUnitPrompt: React.FC<NextUnitPromptProps> = ({ unitType, unitName, onConfirm, onCancel }) => {
  return (
    <div 
        className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
        aria-labelledby="next-unit-title"
        role="dialog"
        aria-modal="true"
    >
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 text-center transform transition-all" role="document">
            <div className="mx-auto flex-shrink-0 flex items-center justify-center h-16 w-16 rounded-full bg-sky-100 mb-4">
                <ArrowRightIcon className="h-8 w-8 text-sky-600" />
            </div>
            <h2 id="next-unit-title" className="text-2xl font-bold text-slate-800">You've finished this section!</h2>
            <p className="mt-2 text-slate-600">
                Would you like to continue to the next {unitType}?
            </p>
            <p className="font-semibold text-lg text-sky-700 mt-3 mb-6">{unitName}</p>
            <div className="flex flex-col sm:flex-row gap-4">
                <button
                    onClick={onCancel}
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 px-6 rounded-lg transition-colors"
                >
                    Stay Here
                </button>
                <button
                    onClick={onConfirm}
                    autoFocus
                    className="flex-1 bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                >
                    Continue
                </button>
            </div>
        </div>
    </div>
  );
};

export default NextUnitPrompt;