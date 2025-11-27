
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { DojoSession, Language } from '../types';
import { GiPartyPopper } from "react-icons/gi";
import { RiVoiceprintFill } from "react-icons/ri";
import Confetti from './Confetti';
import { AUDIO_BASE_URL } from '../services/supabase';

// --- SVG Icons ---
const MenuIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>;
const NextIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>;
const PrevIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h17" /></svg>;
const SettingsIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
);
const CloseIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>;


interface DojoViewProps {
    session: DojoSession;
    l1Language: Language;
    onExit: () => void;
    onNav: (direction: 1 | -1, isInfinite: boolean) => void;
    onRate: (rating: 'hard' | 'unsure' | 'easy', isInfinite: boolean) => void;
    onRestart: () => void;
    onNextTopic: () => void;
    onToggleMenu: () => void;
}

interface DojoSettings {
    autoPlay: boolean;
    infiniteMode: boolean;
    drivingMode: boolean;
    autoReveal: boolean;
    countdownDuration: number;
}

const DojoView: React.FC<DojoViewProps> = ({ session, l1Language, onExit, onNav, onRate, onRestart, onNextTopic, onToggleMenu }) => {
    // Default settings: 15s countdown, auto reveal enabled
    const [settings, setSettings] = useState<DojoSettings>({ 
        autoPlay: true, 
        infiniteMode: false, 
        drivingMode: false,
        autoReveal: true,
        countdownDuration: 15 
    });
    
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isRevealed, setIsRevealed] = useState(false);
    const [countdown, setCountdown] = useState(settings.countdownDuration);
    const [isL1AudioPlaying, setIsL1AudioPlaying] = useState(false);
    
    // --- Unified Audio Handling ---
    const audioRef = useRef<HTMLAudioElement>(new Audio());
    const audioAbortControllerRef = useRef<AbortController | null>(null);

    // Construct reliable, internal audio URLs
    const howDoYouSayUrl = `${AUDIO_BASE_URL}/${l1Language.code.toLowerCase()}/how-do-you-say.mp3`;
    const applauseUrl = `${AUDIO_BASE_URL}/applause-cheer.mp3`;

    const currentCard = session.sentences[session.currentIndex];
    const currentSentence = currentCard?.sentence;

    // --- Component Lifecycle Cleanup ---
    useEffect(() => {
        const audio = audioRef.current;
        return () => {
            audio.pause();
            audio.removeAttribute('src');
        };
    }, []);

    // --- Centralized, Abortable Audio Player ---
    const playAudio = useCallback((url: string): Promise<void> => {
        return new Promise((resolve, reject) => {
            const audio = audioRef.current;
            
            if (audioAbortControllerRef.current) {
                audioAbortControllerRef.current.abort();
            }
            const controller = new AbortController();
            audioAbortControllerRef.current = controller;

            const cleanup = () => {
                audio.onended = null;
                audio.onerror = null;
            };

            controller.signal.addEventListener('abort', () => {
                cleanup();
                audio.pause();
                reject({ name: 'AbortError' });
            });

            audio.onended = () => { cleanup(); resolve(); };
            audio.onerror = (e) => { cleanup(); reject(e); };
            
            audio.src = url;
            audio.play().catch(err => {
                if (err.name !== 'AbortError') {
                    console.error("Audio playback failed:", err);
                    reject(err);
                }
            });
        });
    }, []);

    const resetCard = useCallback(() => {
        setIsRevealed(false);
        setCountdown(settings.countdownDuration);
        if (audioAbortControllerRef.current) {
            audioAbortControllerRef.current.abort();
        }
    }, [settings.countdownDuration]);
    
    const playL1Sequence = useCallback(async () => {
        if (!settings.autoPlay || !currentSentence) return;

        setIsL1AudioPlaying(true);
        try {
            await playAudio(howDoYouSayUrl);
            if (currentSentence.l1_translation.audio_url) {
                await playAudio(currentSentence.l1_translation.audio_url);
            }
        } catch (error: any) {
            if (error.name !== 'AbortError') console.error("Error in L1 audio sequence:", error);
        } finally {
            if (!audioAbortControllerRef.current?.signal.aborted) {
                setIsL1AudioPlaying(false);
            }
        }
    }, [currentSentence, settings.autoPlay, howDoYouSayUrl, playAudio]);

    useEffect(() => {
        resetCard();
        if (!session.isComplete && currentSentence) {
            playL1Sequence();
        }
    }, [session.currentIndex, session.sentences, session.isComplete, resetCard, playL1Sequence, currentSentence]);
    
    const applausePlayedRef = useRef(false);
    useEffect(() => {
        if (session.isComplete && !applausePlayedRef.current) {
            applausePlayedRef.current = true;
            playAudio(applauseUrl).catch(e => {
                if (e.name !== 'AbortError') console.error("Error playing applause:", e)
            });
        } else if (!session.isComplete) {
            applausePlayedRef.current = false;
        }
    }, [session.isComplete, applauseUrl, playAudio]);


    const revealAnswer = useCallback(() => {
        if (isRevealed || !currentSentence) return;

        if (audioAbortControllerRef.current) audioAbortControllerRef.current.abort();
        setIsL1AudioPlaying(false);

        setIsRevealed(true);

        if (settings.autoPlay && currentSentence.l2_translation.audio_url) {
            playAudio(currentSentence.l2_translation.audio_url).catch(e => {
                if (e.name !== 'AbortError') console.error("Error playing L2 audio:", e)
            });
        }
    }, [isRevealed, currentSentence, settings.autoPlay, playAudio]);

    useEffect(() => {
        // Only count down if not revealed, session active, L1 audio finished, autoReveal is ON, and settings modal is closed
        if (!isRevealed && !session.isComplete && !isL1AudioPlaying && settings.autoReveal && !isSettingsOpen) {
            if (countdown > 0) {
                const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
                return () => clearTimeout(timer);
            } else {
                revealAnswer();
            }
        }
    }, [countdown, isRevealed, session.isComplete, revealAnswer, isL1AudioPlaying, settings.autoReveal, isSettingsOpen]);
    
    useEffect(() => {
        if (isRevealed && settings.drivingMode && !session.isComplete && !isSettingsOpen) {
            const timer = setTimeout(() => onNav(1, settings.infiniteMode), 4000);
            return () => clearTimeout(timer);
        }
    }, [isRevealed, settings.drivingMode, onNav, settings.infiniteMode, session.isComplete, isSettingsOpen]);

    const handleReplayL2 = useCallback(() => {
        if (!currentSentence || !currentSentence.l2_translation.audio_url) return;
        playAudio(currentSentence.l2_translation.audio_url).catch(e => {
            if (e.name !== 'AbortError') console.error("Error replaying L2 audio:", e)
        });
    }, [currentSentence, playAudio]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (session.isComplete || !currentCard || isSettingsOpen) return;

            if (e.key === 'Escape') {
                onExit();
                return;
            }

            // Allow navigation via arrows even when revealed
            if (e.code === 'ArrowRight') { e.preventDefault(); onNav(1, settings.infiniteMode); }
            if (e.code === 'ArrowLeft') { e.preventDefault(); onNav(-1, settings.infiniteMode); }

            if (isRevealed) {
                if (e.key.toLowerCase() === 'r') { e.preventDefault(); handleReplayL2(); }
                if (e.key.toLowerCase() === 'q') { e.preventDefault(); onRate('hard', settings.infiniteMode); }
                if (e.key.toLowerCase() === 'w') { e.preventDefault(); onRate('unsure', settings.infiniteMode); }
                if (e.key.toLowerCase() === 'e' && !currentCard.isEasyLocked) { e.preventDefault(); onRate('easy', settings.infiniteMode); }
            } else {
                if (e.code === 'Space') { e.preventDefault(); revealAnswer(); }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isRevealed, revealAnswer, handleReplayL2, onNav, onRate, settings.infiniteMode, session.isComplete, currentCard, onExit, isSettingsOpen]);


    if (session.isComplete) {
        return (
            <div className="bg-white text-black min-h-screen flex flex-col items-center justify-center p-4 text-center overflow-hidden">
                <Confetti />
                <div className="relative z-20 flex flex-col items-center">
                    <GiPartyPopper className="h-20 w-20 text-green-500" />
                    <h1 className="text-4xl font-bold mt-4">Congratulations!</h1>
                    <p className="text-lg mt-2 text-slate-600">You've completed all the cards in this deck.</p>
                    <div className="flex flex-col sm:flex-row gap-4 mt-8">
                        <button onClick={onRestart} className="bg-sky-500 hover:bg-sky-400 text-white font-bold py-3 px-6 rounded-lg transition-colors">Study Again</button>
                        <button onClick={onNextTopic} className="bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 px-6 rounded-lg transition-colors">Next Topic</button>
                        <button onClick={onExit} className="bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-6 rounded-lg transition-colors">Exit</button>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!currentSentence) {
         return (
            <div className="bg-slate-100 min-h-screen flex flex-col items-center justify-center p-4">
                <p className="text-slate-500">Loading session...</p>
            </div>
        );
    }

    // Calculate progress based on original card count
    const initialCount = session.initialCount || session.sentences.length;
    // In infinite mode, the card count doesn't drop, so progress behaves as a simple index counter.
    // In standard mode, the deck shrinks, so we calculate completed items.
    const completedCount = initialCount - session.sentences.length;
    const progressRaw = ((completedCount + session.currentIndex) / initialCount) * 100;
    const progress = Math.min(100, Math.max(0, progressRaw));

    return (
        <div className="bg-slate-100 min-h-screen flex flex-col relative">
            {/* Settings Modal */}
            {isSettingsOpen && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 relative">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Dojo Settings</h2>
                            <button onClick={() => setIsSettingsOpen(false)} className="p-1 rounded-full text-slate-400 hover:bg-slate-100"><CloseIcon /></button>
                        </div>
                        
                        <div className="space-y-6">
                            <div className="flex flex-col gap-4">
                                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Modes</h3>
                                <label className="flex items-center justify-between cursor-pointer group">
                                    <span className="text-slate-700 font-medium group-hover:text-sky-600 transition-colors">Infinite Mode</span>
                                    <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                                        <input type="checkbox" checked={settings.infiniteMode} onChange={e => setSettings(s => ({...s, infiniteMode: e.target.checked}))} className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer peer checked:right-0 right-6 checked:border-sky-500 border-slate-300"/>
                                        <div className="toggle-label block overflow-hidden h-6 rounded-full bg-slate-300 peer-checked:bg-sky-500 cursor-pointer"></div>
                                    </div>
                                </label>
                                <label className="flex items-center justify-between cursor-pointer group">
                                    <div className="flex flex-col">
                                        <span className="text-slate-700 font-medium group-hover:text-sky-600 transition-colors">Driving Mode</span>
                                        <span className="text-xs text-slate-400">Auto-advance after reveal</span>
                                    </div>
                                    <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                                        <input type="checkbox" checked={settings.drivingMode} onChange={e => setSettings(s => ({...s, drivingMode: e.target.checked}))} className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer peer checked:right-0 right-6 checked:border-sky-500 border-slate-300"/>
                                        <div className="toggle-label block overflow-hidden h-6 rounded-full bg-slate-300 peer-checked:bg-sky-500 cursor-pointer"></div>
                                    </div>
                                </label>
                            </div>

                            <hr className="border-slate-100" />

                            <div className="flex flex-col gap-4">
                                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Behavior</h3>
                                <label className="flex items-center justify-between cursor-pointer group">
                                    <span className="text-slate-700 font-medium group-hover:text-sky-600 transition-colors">Auto-Play Audio</span>
                                    <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                                        <input type="checkbox" checked={settings.autoPlay} onChange={e => setSettings(s => ({...s, autoPlay: e.target.checked}))} className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer peer checked:right-0 right-6 checked:border-sky-500 border-slate-300"/>
                                        <div className="toggle-label block overflow-hidden h-6 rounded-full bg-slate-300 peer-checked:bg-sky-500 cursor-pointer"></div>
                                    </div>
                                </label>
                                <label className="flex items-center justify-between cursor-pointer group">
                                    <div className="flex flex-col">
                                        <span className="text-slate-700 font-medium group-hover:text-sky-600 transition-colors">Auto Reveal Answer</span>
                                        <span className="text-xs text-slate-400">Show answer after timer</span>
                                    </div>
                                    <div className="relative inline-block w-12 mr-2 align-middle select-none transition duration-200 ease-in">
                                        <input type="checkbox" checked={settings.autoReveal} onChange={e => setSettings(s => ({...s, autoReveal: e.target.checked}))} className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer peer checked:right-0 right-6 checked:border-sky-500 border-slate-300"/>
                                        <div className="toggle-label block overflow-hidden h-6 rounded-full bg-slate-300 peer-checked:bg-sky-500 cursor-pointer"></div>
                                    </div>
                                </label>
                                
                                {settings.autoReveal && (
                                    <label className="flex items-center justify-between">
                                        <span className="text-slate-700 font-medium">Reveal Delay (seconds)</span>
                                        <input 
                                            type="number" 
                                            min="3" 
                                            max="60"
                                            value={settings.countdownDuration} 
                                            onChange={e => setSettings(s => ({...s, countdownDuration: parseInt(e.target.value) || 15}))} 
                                            className="border border-slate-300 rounded-lg p-2 w-20 text-center font-semibold text-sky-600 focus:ring-2 focus:ring-sky-500 focus:outline-none" 
                                        />
                                    </label>
                                )}
                            </div>
                        </div>

                        <button onClick={() => setIsSettingsOpen(false)} className="w-full mt-8 bg-sky-600 text-white font-bold py-3 rounded-xl hover:bg-sky-700 transition-colors">
                            Done
                        </button>
                    </div>
                </div>
            )}

            <header className="p-4 bg-white border-b border-slate-200 flex justify-between items-center">
                <div className="flex items-center gap-4">
                     <button onClick={onToggleMenu} className="p-2 rounded-full text-slate-500 hover:bg-slate-200" title="Open Menu"><MenuIcon /></button>
                    <div>
                        <h1 className="text-xl font-bold text-slate-800">Dojo Mode</h1>
                        <p className="text-sm text-slate-500">{session.title}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors text-sm font-medium"
                    >
                        <SettingsIcon />
                        <span className="hidden sm:inline">Settings</span>
                    </button>
                </div>
            </header>

            <main className="flex-grow flex items-center justify-center p-8">
                <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl p-8 text-center relative transition-all duration-300">
                    {!isRevealed && settings.autoReveal && (
                         <div className="absolute top-5 right-5">
                            <svg viewBox="0 0 48 48" className="w-14 h-12">
                                <circle className="text-slate-200" strokeWidth="5" stroke="currentColor" fill="transparent" r="20" cx="24" cy="24" />
                                <circle 
                                    className="text-sky-500"
                                    strokeWidth="5"
                                    strokeDasharray={2 * Math.PI * 20}
                                    strokeDashoffset={(2 * Math.PI * 20) - (countdown / settings.countdownDuration) * (2 * Math.PI * 20)}
                                    strokeLinecap="round"
                                    stroke="currentColor"
                                    fill="transparent"
                                    r="20" cx="24" cy="24"
                                    style={{transition: 'stroke-dashoffset 1s linear'}}
                                />
                                 <text x="24" y="28" textAnchor="middle" className="font-bold text-sky-600 text-lg">{countdown}</text>
                            </svg>
                         </div>
                    )}
                    {!isRevealed && !settings.autoReveal && (
                        <div className="absolute top-5 right-5 text-slate-300 font-medium text-xs uppercase tracking-widest border border-slate-200 px-2 py-1 rounded">
                            Waiting...
                        </div>
                    )}
                   
                    <p className="text-slate-500">¿Cómo se dice?</p>
                    <h2 className="text-3xl font-bold text-slate-800 my-4 h-20 flex items-center justify-center">{currentSentence.l1_translation.text}</h2>
                    
                    <div className={`transition-all duration-300 ease-in-out min-h-[140px] flex flex-col justify-center`}>
                        {isRevealed && (
                             <div className="pt-8 border-t border-slate-200">
                                <h3 
                                    onClick={handleReplayL2}
                                    className="text-3xl font-semibold text-sky-700 leading-relaxed cursor-pointer group inline-flex items-center gap-2 p-2 rounded-md hover:bg-sky-50"
                                >
                                    {currentSentence.l2_translation.text}
                                    <span className="text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"><RiVoiceprintFill className="h-5 w-5" /></span>
                                </h3>
                                <p className="text-xs text-slate-400 mt-2">
                                    Press <kbd className="font-sans font-semibold border border-slate-300 rounded-sm px-1.5 py-0.5">R</kbd> to replay
                                </p>
                                
                                <div className="flex justify-center gap-4 mt-8">
                                    <button onClick={() => onRate('hard', settings.infiniteMode)} className="flex-1 border border-red-300 text-red-600 font-bold py-2 px-4 rounded-lg transition-colors hover:bg-red-50">Hard <kbd className="font-sans font-semibold text-red-400">Q</kbd></button>
                                    <button onClick={() => onRate('unsure', settings.infiniteMode)} className="flex-1 border border-yellow-400 text-yellow-700 font-bold py-2 px-4 rounded-lg transition-colors hover:bg-yellow-100">Unsure <kbd className="font-sans font-semibold text-yellow-500">W</kbd></button>
                                    <button onClick={() => onRate('easy', settings.infiniteMode)} disabled={currentCard.isEasyLocked} className="flex-1 border border-green-300 text-green-600 font-bold py-2 px-4 rounded-lg transition-colors hover:bg-green-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent">Easy <kbd className="font-sans font-semibold text-green-400">E</kbd></button>
                                </div>
                            </div>
                        )}
                        {!isRevealed && (
                             <div className="pt-8 border-t border-slate-200">
                                <button onClick={revealAnswer} className="text-slate-400 hover:text-sky-600 transition-colors text-sm font-medium flex items-center justify-center gap-2 mx-auto">
                                    Reveal Answer <kbd className="font-sans border border-slate-300 rounded px-1 text-xs">Space</kbd>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <footer className="p-4 bg-white border-t border-slate-200">
                 <div className="w-full max-w-3xl mx-auto">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-slate-600">
                            {settings.infiniteMode 
                                ? `Card ${session.currentIndex + 1} of ${session.sentences.length}`
                                : `${session.sentences.length} cards remaining`
                            }
                        </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2.5">
                        <div className="bg-sky-500 h-2.5 rounded-full" style={{ width: `${progress}%`, transition: 'width 0.5s ease-in-out' }}></div>
                    </div>
                    <div className="flex justify-between mt-4">
                        <button onClick={() => onNav(-1, settings.infiniteMode)} className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2 px-4 rounded-lg transition-colors disabled:opacity-50" disabled={session.currentIndex === 0 && !settings.infiniteMode}><PrevIcon /> Previous</button>
                        <button onClick={() => onNav(1, settings.infiniteMode)} className="flex items-center gap-2 bg-sky-500 hover:bg-sky-600 text-white font-bold py-2 px-4 rounded-lg transition-colors">Next <NextIcon /></button>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default DojoView;
