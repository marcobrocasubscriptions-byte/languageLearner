import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ReviewQuality } from '../types';
import type { SrsSession, Language } from '../types';
import { GiPartyPopper } from "react-icons/gi";
import { RiVoiceprintFill } from "react-icons/ri";
import Confetti from './Confetti';
import { BsCheckCircle } from "react-icons/bs";
import { AUDIO_BASE_URL } from '../services/supabase';

// --- SVG Icons ---
const MenuIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>;
const CloseIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>;

interface SRSViewProps {
    session: SrsSession;
    l1Language: Language;
    onExit: () => void;
    onRate: (quality: ReviewQuality) => void;
    onRestart: () => void;
    onToggleMenu: () => void;
}

const COUNTDOWN_SECONDS = 8;

const SRSView: React.FC<SRSViewProps> = ({ session, l1Language, onExit, onRate, onRestart, onToggleMenu }) => {
    const [isRevealed, setIsRevealed] = useState(false);
    const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
    const [settings, setSettings] = useState({ autoPlay: true });
    const [isL1AudioPlaying, setIsL1AudioPlaying] = useState(false);

    // --- Unified Audio Handling ---
    const audioRef = useRef<HTMLAudioElement>(new Audio());
    const audioAbortControllerRef = useRef<AbortController | null>(null);
    const applausePlayedRef = useRef(false);

    // Construct reliable, internal audio URLs
    const howDoYouSayUrl = `${AUDIO_BASE_URL}/${l1Language.code.toLowerCase()}/how-do-you-say.mp3`;
    const applauseUrl = `${AUDIO_BASE_URL}/applause-cheer.mp3`;

    const currentCard = session.cards[session.currentIndex];
    const isSessionInitiallyEmpty = session.initialCardCount === 0;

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
        setCountdown(COUNTDOWN_SECONDS);
        if (audioAbortControllerRef.current) {
            audioAbortControllerRef.current.abort();
        }
    }, []);

    const playL1Sequence = useCallback(async () => {
        if (!settings.autoPlay || !currentCard) return;

        setIsL1AudioPlaying(true);
        try {
            await playAudio(howDoYouSayUrl);
            if (currentCard.sentence.l1_translation.audio_url) {
                await playAudio(currentCard.sentence.l1_translation.audio_url);
            }
        } catch (error: any) {
            if (error.name !== 'AbortError') console.error("Error during L1 audio sequence:", error);
        } finally {
            if (!audioAbortControllerRef.current?.signal.aborted) {
                setIsL1AudioPlaying(false);
            }
        }
    }, [currentCard, settings.autoPlay, howDoYouSayUrl, playAudio]);
    
    useEffect(() => {
        resetCard();
        if (!session.isComplete && currentCard) {
            playL1Sequence();
        }
    }, [session.currentIndex, session.cards, session.isComplete, resetCard, playL1Sequence, currentCard]);

    useEffect(() => {
        if (session.isComplete && !isSessionInitiallyEmpty && !applausePlayedRef.current) {
            applausePlayedRef.current = true;
            playAudio(applauseUrl).catch(e => {
                if (e.name !== 'AbortError') console.error("Error playing applause sound:", e)
            });
        } else if (!session.isComplete) {
            applausePlayedRef.current = false;
        }
    }, [session.isComplete, isSessionInitiallyEmpty, applauseUrl, playAudio]);

    const revealAnswer = useCallback(() => {
        if (isRevealed || !currentCard) return;

        if (audioAbortControllerRef.current) audioAbortControllerRef.current.abort();
        setIsL1AudioPlaying(false);
        
        setIsRevealed(true);

        if (settings.autoPlay && currentCard.sentence.l2_translation.audio_url) {
            playAudio(currentCard.sentence.l2_translation.audio_url).catch(e => {
                if (e.name !== 'AbortError') console.error("Error playing L2 audio:", e)
            });
        }
    }, [isRevealed, currentCard, settings.autoPlay, playAudio]);


    useEffect(() => {
        if (!isRevealed && !session.isComplete && !isL1AudioPlaying) {
            if (countdown > 0) {
                const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
                return () => clearTimeout(timer);
            } else {
                revealAnswer();
            }
        }
    }, [countdown, isRevealed, session.isComplete, revealAnswer, isL1AudioPlaying]);

    const handleReplayL2 = useCallback(() => {
        if (!currentCard || !currentCard.sentence.l2_translation.audio_url) return;
        playAudio(currentCard.sentence.l2_translation.audio_url).catch(e => {
            if (e.name !== 'AbortError') console.error("Error replaying L2 audio:", e)
        });
    }, [currentCard, playAudio]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (session.isComplete || !currentCard) return;

            if (isRevealed) {
                if (e.key.toLowerCase() === 'r') { e.preventDefault(); handleReplayL2(); }
                if (e.key === '1') { e.preventDefault(); onRate(ReviewQuality.Again); }
                if (e.key === '2') { e.preventDefault(); onRate(ReviewQuality.Hard); }
                if (e.key === '3') { e.preventDefault(); onRate(ReviewQuality.Good); }
                if (e.key === '4') { e.preventDefault(); onRate(ReviewQuality.Easy); }
            } else {
                if (e.code === 'Space') { e.preventDefault(); revealAnswer(); }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isRevealed, revealAnswer, handleReplayL2, onRate, session.isComplete, currentCard]);

    if (session.isComplete) {
        if (isSessionInitiallyEmpty) {
            return (
                <div className="bg-white text-black min-h-screen flex flex-col items-center justify-center p-4 text-center">
                    <div className="flex flex-col items-center">
                        <BsCheckCircle className="h-20 w-20 text-green-500 mb-4" />
                        <h1 className="text-4xl font-bold mt-4">All Caught Up!</h1>
                        <p className="text-lg mt-2 text-slate-600">You have no cards due for review today. Great work!</p>
                        <div className="flex flex-col sm:flex-row gap-4 mt-8">
                            <button onClick={onExit} className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-lg transition-colors">
                                Back to Lessons
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        
        return (
            <div className="bg-white text-black min-h-screen flex flex-col items-center justify-center p-4 text-center overflow-hidden">
                <Confetti />
                <div className="relative z-20 flex flex-col items-center">
                    <GiPartyPopper className="h-20 w-20 text-green-500" />
                    <h1 className="text-4xl font-bold mt-4">Review Complete!</h1>
                    <p className="text-lg mt-2 text-slate-600">Great job! You've finished your review session.</p>
                    <div className="flex flex-col sm:flex-row gap-4 mt-8">
                        <button onClick={onExit} className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-lg transition-colors">
                            Back to Lessons
                        </button>
                    </div>
                </div>
            </div>
        );
    }
    
    if (!currentCard) {
         return (
            <div className="bg-slate-100 min-h-screen flex flex-col items-center justify-center p-4">
                <p className="text-slate-500">Loading SRS session...</p>
            </div>
        );
    }

    const cardsInQueue = session.cards.length;
    
    return (
        <div className="bg-slate-100 min-h-screen flex flex-col">
            <header className="p-4 bg-white border-b border-slate-200 flex justify-between items-center">
                <div className="flex items-center gap-4">
                     <button onClick={onToggleMenu} className="p-2 rounded-full text-slate-500 hover:bg-slate-200" title="Open Menu"><MenuIcon /></button>
                    <div>
                        <h1 className="text-xl font-bold text-slate-800">SRS Review</h1>
                        <p className="text-sm text-slate-500">{session.title}</p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600"><input type="checkbox" checked={settings.autoPlay} onChange={e => setSettings(s => ({...s, autoPlay: e.target.checked}))} /> Auto-Play</label>
                    <button onClick={onExit} className="p-2 rounded-full text-slate-500 hover:bg-slate-200" title="Exit SRS Mode"><CloseIcon /></button>
                </div>
            </header>

            <main className="flex-grow flex items-center justify-center p-8">
                <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl p-8 text-center relative transition-all duration-300">
                    {!isRevealed && (
                         <div className="absolute top-5 right-5">
                            <svg viewBox="0 0 48 48" className="w-14 h-12">
                                <circle className="text-slate-200" strokeWidth="5" stroke="currentColor" fill="transparent" r="20" cx="24" cy="24" />
                                <circle 
                                    className="text-sky-500"
                                    strokeWidth="5"
                                    strokeDasharray={2 * Math.PI * 20}
                                    strokeDashoffset={(2 * Math.PI * 20) - (countdown / COUNTDOWN_SECONDS) * (2 * Math.PI * 20)}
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
                   
                    <p className="text-slate-500">¿Cómo se dice?</p>
                    <h2 className="text-3xl font-bold text-slate-800 my-4 h-20 flex items-center justify-center">{currentCard.sentence.l1_translation.text}</h2>
                    
                    <div className={`transition-all duration-300 ease-in-out min-h-[160px] flex flex-col justify-center`}>
                        {isRevealed ? (
                             <div className="pt-8 border-t border-slate-200">
                                <h3 
                                    onClick={handleReplayL2}
                                    className="text-3xl font-semibold text-sky-700 leading-relaxed cursor-pointer group inline-flex items-center gap-2 p-2 rounded-md hover:bg-sky-50"
                                >
                                    {currentCard.sentence.l2_translation.text}
                                    <span className="text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity"><RiVoiceprintFill className="h-5 w-5" /></span>
                                </h3>
                                <p className="text-xs text-slate-400 mt-2">
                                    Press <kbd className="font-sans font-semibold border border-slate-300 rounded-sm px-1.5 py-0.5">R</kbd> to replay
                                </p>
                                
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
                                    <button onClick={() => onRate(ReviewQuality.Again)} className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-lg transition duration-200">Again <kbd className="opacity-70">1</kbd></button>
                                    <button onClick={() => onRate(ReviewQuality.Hard)} className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg transition duration-200">Hard <kbd className="opacity-70">2</kbd></button>
                                    <button onClick={() => onRate(ReviewQuality.Good)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-lg transition duration-200">Good <kbd className="opacity-70">3</kbd></button>
                                    <button onClick={() => onRate(ReviewQuality.Easy)} className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-4 rounded-lg transition duration-200">Easy <kbd className="opacity-70">4</kbd></button>
                                </div>
                            </div>
                        ) : (
                             <div className="pt-8 border-t border-slate-200">
                                 <button onClick={revealAnswer} className="w-full bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-4 px-4 rounded-lg transition-colors text-lg">
                                     Show Answer (Spacebar)
                                 </button>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <footer className="p-4 bg-white border-t border-slate-200">
                 <div className="w-full max-w-3xl mx-auto">
                    <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-slate-600">{cardsInQueue} cards remaining</span>
                    </div>
                 </div>
            </footer>
        </div>
    );
};

export default SRSView;