
import React, { useState } from 'react';
import type { Language } from '../types';
import { BiWorld } from "react-icons/bi";

interface CourseSelectionProps {
    languages: Language[];
    currentL1: Language | null;
    currentL2: Language | null;
    onSelect: (l1: Language, l2: Language) => void;
    onCancel: () => void;
}

const CourseSelection: React.FC<CourseSelectionProps> = ({ languages, currentL1, currentL2, onSelect, onCancel }) => {
    const [selectedL1Id, setSelectedL1Id] = useState<string>(currentL1?.id || '');
    const [selectedL2Id, setSelectedL2Id] = useState<string>(currentL2?.id || '');
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!selectedL1Id || !selectedL2Id) {
            setError("Please select both languages.");
            return;
        }

        if (selectedL1Id === selectedL2Id) {
            setError("Base language and target language cannot be the same.");
            return;
        }

        const l1 = languages.find(l => l.id === selectedL1Id);
        const l2 = languages.find(l => l.id === selectedL2Id);

        if (l1 && l2) {
            onSelect(l1, l2);
        } else {
            setError("Invalid language selection.");
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 relative">
                 <button 
                    onClick={onCancel}
                    className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                <div className="flex flex-col items-center mb-6">
                    <div className="bg-sky-100 p-3 rounded-full mb-3 text-sky-600">
                        <BiWorld className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800">Select Course</h2>
                    <p className="text-slate-500 text-center text-sm mt-1">
                        Choose the language you speak and the one you want to learn.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label htmlFor="l1-select" className="block text-sm font-medium text-slate-700 mb-1">
                            I speak (Base Language)
                        </label>
                        <select
                            id="l1-select"
                            value={selectedL1Id}
                            onChange={(e) => setSelectedL1Id(e.target.value)}
                            className="w-full border-slate-300 rounded-lg shadow-sm focus:border-sky-500 focus:ring-sky-500 py-3 text-base"
                        >
                            <option value="" disabled>Select a language</option>
                            {languages.map(lang => (
                                <option key={lang.id} value={lang.id}>
                                    {lang.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label htmlFor="l2-select" className="block text-sm font-medium text-slate-700 mb-1">
                            I want to learn (Target Language)
                        </label>
                        <select
                            id="l2-select"
                            value={selectedL2Id}
                            onChange={(e) => setSelectedL2Id(e.target.value)}
                            className="w-full border-slate-300 rounded-lg shadow-sm focus:border-sky-500 focus:ring-sky-500 py-3 text-base"
                        >
                            <option value="" disabled>Select a language</option>
                            {languages.map(lang => (
                                <option key={lang.id} value={lang.id}>
                                    {lang.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {error && (
                        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-md text-center border border-red-100">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-lg transition-colors shadow-sm text-lg"
                    >
                        Start Learning
                    </button>
                </form>
            </div>
        </div>
    );
};

export default CourseSelection;
