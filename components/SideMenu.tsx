
import React from 'react';
import type { Level, DojoScope, Language } from '../types';
import { BiDumbbell, BiBrain, BiText, BiMessageRoundedDots, BiGlobe } from "react-icons/bi";

interface SideMenuProps {
  isOpen: boolean;
  onClose: () => void;
  hierarchy: Level[];
  selectedSentenceId: string | null;
  onSelectSentence: (id: string) => void;
  isLoading: boolean;
  error: string | null;
  onStartDojo: (scope: DojoScope) => void;
  onStartSrs: () => void;
  dueCardCount: number;
  username: string | undefined;
  l1: Language | null;
  l2: Language | null;
  onOpenCourseSelection: () => void;
}

const CloseIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const BookIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
);

const ChevronIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-5 w-5"} viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
    </svg>
);

const SideMenu: React.FC<SideMenuProps> = ({ isOpen, onClose, hierarchy, selectedSentenceId, onSelectSentence, isLoading, error, onStartDojo, onStartSrs, dueCardCount, username, l1, l2, onOpenCourseSelection }) => {
  const handleDojoClick = (e: React.MouseEvent, scope: DojoScope) => {
    e.stopPropagation();
    onStartDojo(scope);
  };
    
  return (
    <>
        {/* Backdrop */}
        <div 
            className={`fixed inset-0 bg-black/60 z-40 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            onClick={onClose}
        />

        <aside className={`
            bg-white text-slate-900 
            h-screen flex flex-col flex-shrink-0
            transform transition-all duration-300 ease-in-out
            fixed top-0 z-50
            w-80 lg:w-96
            ${isOpen ? 'translate-x-0' : '-translate-x-full'}
            overflow-hidden border-r border-slate-200
        `}>
            <div className="flex items-center justify-between p-4 border-b border-slate-200 flex-shrink-0 bg-slate-50">
                <div className="flex flex-col">
                    <div className="flex items-center gap-2 mb-1">
                        <BookIcon className="w-5 h-5 text-sky-500" />
                        <h1 className="text-lg font-bold text-slate-800">Lessons</h1>
                    </div>
                    {l1 && l2 && (
                         <button 
                            onClick={onOpenCourseSelection}
                            className="flex items-center gap-1 text-xs font-semibold bg-white border border-slate-200 text-slate-600 px-2 py-1 rounded-full hover:bg-sky-50 hover:text-sky-600 hover:border-sky-200 transition-colors w-fit"
                            title="Change Language Course"
                        >
                            <BiGlobe className="w-3 h-3" />
                            {l1.code.split('-')[0].toUpperCase()} &rarr; {l2.code.split('-')[0].toUpperCase()}
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                     <button 
                        onClick={onStartSrs} 
                        className="relative p-2 rounded-full text-slate-500 hover:bg-sky-100 hover:text-sky-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        title="Start SRS Review"
                        disabled={isLoading}
                    >
                        <BiBrain className="w-6 h-6" />
                        {dueCardCount > 0 && (
                            <span className="absolute top-0 right-0 block h-5 w-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center transform translate-x-1/4 -translate-y-1/4 ring-2 ring-white">
                                {dueCardCount}
                            </span>
                        )}
                    </button>
                    <button onClick={onClose} className="p-2 rounded-full text-slate-500 hover:bg-slate-100">
                        <CloseIcon />
                    </button>
                </div>
            </div>
      
            <nav className="flex-1 overflow-y-auto p-4">
                {isLoading ? (
                    <div className="text-slate-500 p-2">Loading lessons...</div>
                ) : error ? (
                    <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
                        <h3 className="font-bold text-md mb-2">Failed to load lessons</h3>
                        <p className="text-sm mb-3">There was an issue fetching data. Please check your database settings (like RLS) and network connection.</p>
                        <pre className="bg-red-100 text-red-900 p-2 rounded text-xs overflow-x-auto">
                            <code>{error}</code>
                        </pre>
                    </div>
                ) : hierarchy.length === 0 ? (
                    <div className="p-4 text-center text-slate-500">
                         <p className="mb-2">No lessons found for this course.</p>
                         <button onClick={onOpenCourseSelection} className="text-sky-600 font-semibold hover:underline">Select a different course</button>
                    </div>
                ) : (
                    hierarchy.map(level => (
                        <details key={level.id} className="group mb-1">
                            <summary className="font-bold text-lg text-slate-700 list-none cursor-pointer p-2 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between">
                                <span className="flex-grow">{level.name}</span>
                                <button 
                                    onClick={(e) => handleDojoClick(e, { type: 'level', id: level.id })} 
                                    className="p-1.5 rounded-full hover:bg-sky-100 text-slate-400 hover:text-sky-500 transition-colors mr-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent" 
                                    title={`Practice ${level.name}`}
                                    disabled={isLoading}
                                >
                                    <BiDumbbell className="w-5 h-5" />
                                </button>
                                <ChevronIcon className="w-4 h-4 text-slate-500 group-open:rotate-90 transition-transform"/>
                            </summary>
                            <div className="pl-4">
                                {level.topics.map(topic => (
                                <details key={topic.id} className="group mt-1">
                                    <summary className="font-semibold text-md text-slate-600 list-none cursor-pointer p-2 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between">
                                        <span className="flex-grow">{topic.name}</span>
                                        <button 
                                            onClick={(e) => handleDojoClick(e, { type: 'topic', id: topic.id })} 
                                            className="p-1.5 rounded-full hover:bg-sky-100 text-slate-400 hover:text-sky-500 transition-colors mr-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent" 
                                            title={`Practice ${topic.name}`}
                                            disabled={isLoading}
                                        >
                                            <BiDumbbell className="w-5 h-5" />
                                        </button>
                                        <ChevronIcon className="w-4 h-4 text-slate-500 group-open:rotate-90 transition-transform"/>
                                    </summary>
                                    <div className="pl-4">
                                    {topic.subtopics.map(subtopic => (
                                        <details key={subtopic.id} className="group mt-1">
                                            <summary className="font-medium text-slate-500 list-none cursor-pointer p-2 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between">
                                                <span className="flex-grow">{subtopic.name}</span>
                                                <button 
                                                    onClick={(e) => handleDojoClick(e, { type: 'subtopic', id: subtopic.id })} 
                                                    className="p-1.5 rounded-full hover:bg-sky-100 text-slate-400 hover:text-sky-500 transition-colors mr-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent" 
                                                    title={`Practice ${subtopic.name}`}
                                                    disabled={isLoading}
                                                >
                                                    <BiDumbbell className="w-5 h-5" />
                                                </button>
                                                <ChevronIcon className="w-4 h-4 text-slate-500 group-open:rotate-90 transition-transform"/>
                                            </summary>
                                            <div className="pl-3 mt-1 border-l-2 border-slate-100">
                                                {subtopic.lessons.map(lesson => (
                                                     <details key={lesson.id} className="group mt-1">
                                                        <summary className="text-sm font-semibold text-slate-500 list-none cursor-pointer p-2 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between">
                                                            <span className="flex-grow">{lesson.name}</span>
                                                            <button 
                                                                onClick={(e) => handleDojoClick(e, { type: 'lesson', id: lesson.id })} 
                                                                className="p-1.5 rounded-full hover:bg-sky-100 text-slate-400 hover:text-sky-500 transition-colors mr-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent" 
                                                                title={`Practice ${lesson.name}`}
                                                                disabled={isLoading}
                                                            >
                                                                <BiDumbbell className="w-4 h-4" />
                                                            </button>
                                                             <ChevronIcon className="w-3 h-3 text-slate-400 group-open:rotate-90 transition-transform"/>
                                                        </summary>
                                                        <ul className="pl-4 mt-1 space-y-1">
                                                            {lesson.items.map(item => (
                                                            <li key={item.id}>
                                                                <button
                                                                onClick={() => onSelectSentence(item.id)}
                                                                className={`w-full text-left py-2 px-3 rounded-md text-sm transition-colors duration-200 flex items-center gap-2 ${
                                                                    selectedSentenceId === item.id
                                                                    ? 'bg-sky-500 text-white font-medium'
                                                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                                                }`}
                                                                >
                                                                {item.type === 'sentence' ? (
                                                                    <BiMessageRoundedDots className={`flex-shrink-0 w-4 h-4 ${selectedSentenceId === item.id ? 'text-sky-200' : 'text-slate-400'}`} />
                                                                ) : (
                                                                    <BiText className={`flex-shrink-0 w-4 h-4 ${selectedSentenceId === item.id ? 'text-sky-200' : 'text-slate-400'}`} />
                                                                )}
                                                                <span className="truncate">
                                                                    {item.type === 'sentence' ? item.l2_translation.text : item.title}
                                                                </span>
                                                                </button>
                                                            </li>
                                                            ))}
                                                        </ul>
                                                    </details>
                                                ))}
                                            </div>
                                        </details>
                                    ))}
                                    </div>
                                </details>
                                ))}
                            </div>
                        </details>
                    ))
                )}
            </nav>

            <div className="mt-auto p-4 border-t border-slate-200">
                {username && (
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-700 truncate" title={username}>
                        {username}
                    </p>
                </div>
                )}
            </div>

        </aside>
    </>
  );
};

export default SideMenu;
