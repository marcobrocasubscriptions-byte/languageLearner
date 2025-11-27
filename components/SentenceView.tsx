import React, { useState, useRef, useEffect } from 'react';
import type { AppSentence, AppWord, SrsData, Language } from '../types';
import { LuSnail } from "react-icons/lu";
import { PiRabbitBold } from "react-icons/pi";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";


interface SentenceViewProps {
  sentence: AppSentence | null;
  words: AppWord[];
  isLoading: boolean;
  srsData: SrsData | null;
  onToggleSrsActive: (sentenceId: string, currentIsActive: boolean) => void;
  onNavigate: (direction: 'previous' | 'next') => void;
  isPreviousAvailable: boolean;
  isNextAvailable: boolean;
  l1Language: Language | null;
  l2Language: Language | null;
}

type PlaybackSpeed = 'slow' | 'normal' | 'fast';

const PlayIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
    </svg>
);

const WordCard: React.FC<{ word: AppWord; isPlaying: boolean; onPlayAudio: (url: string | null, wordId: string) => void }> = ({ word, isPlaying, onPlayAudio }) => {
    return (
        <div 
            onClick={() => onPlayAudio(word.l2_translation.audio_url, word.id)}
            className={`
                group bg-white rounded-lg shadow-sm p-3 text-center cursor-pointer 
                transition-all duration-300 hover:shadow-md hover:-translate-y-1 flex-shrink-0
                ${isPlaying ? 'opacity-50' : 'opacity-100'}
            `}
        >
            <p className="text-lg font-semibold text-slate-800">{word.l2_translation.text}</p>
            <p className="text-sm text-slate-500 font-mono">
                {word.l2_translation.ipa ? `/${word.l2_translation.ipa}/` : <>&nbsp;</>}
            </p>
            <p className="text-base text-sky-600">{word.l1_translation.text}</p>
        </div>
    );
};

const SrsToggle: React.FC<{ srsData: SrsData | null; onToggle: () => void; sentenceId: string; }> = ({ srsData, onToggle, sentenceId }) => {
    if (!srsData) return null; // Only show if the card is in the SRS deck
    
    const isActive = srsData.is_active;

    return (
        <div className="flex items-center gap-3 bg-white p-2 rounded-lg shadow-sm border border-slate-200">
            <span className="text-sm font-bold text-slate-600">SRS Active</span>
            <button
                onClick={onToggle}
                role="switch"
                aria-checked={isActive}
                aria-label="Toggle SRS status for this sentence"
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 ${
                    isActive ? 'bg-sky-600' : 'bg-slate-300'
                }`}
            >
                <span
                    aria-hidden="true"
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        isActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                />
            </button>
        </div>
    )
}

// Translation map for "Word Breakdown" based on L1 language code
const getWordBreakdownLabel = (code: string | undefined) => {
    if (!code) return 'Word Breakdown';
    const shortCode = code.split('-')[0].toLowerCase();
    
    const labels: Record<string, string> = {
        'es': 'Desglose de palabras',
        'fr': 'Décomposition des mots',
        'pt': 'Decomposição de palavras',
        'it': 'Scomposizione delle parole',
        'de': 'Wortzerlegung',
        'ja': '単語の内訳',
        'zh': '单词分解',
        'ru': 'Разбор слов',
        // Add more as needed
    };
    
    return labels[shortCode] || 'Word Breakdown';
};


const SentenceView: React.FC<SentenceViewProps> = ({ sentence, words, isLoading, srsData, onToggleSrsActive, onNavigate, isPreviousAvailable, isNextAvailable, l1Language, l2Language }) => {
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>('normal');
  const [playingWordId, setPlayingWordId] = useState<string | null>(null);
  const [isSentencePlaying, setIsSentencePlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(new Audio());

  useEffect(() => {
    const audio = audioRef.current;
    // Cleanup when component unmounts
    return () => {
        audio.pause();
        audio.removeAttribute('src'); // Clean up src
        // Remove all listeners to prevent memory leaks
        audio.onplay = null;
        audio.onpause = null;
        audio.onended = null;
        audio.onerror = null;
        audio.onloadedmetadata = null;
    };
  }, []);

  const playAudio = (url: string | null, wordId: string | null = null) => {
    if (!url) {
        console.error("Audio URL is invalid or not provided.");
        return;
    }

    const audio = audioRef.current;
    const isSentence = wordId === null;

    // Stop any currently playing audio and clear previous listeners
    audio.pause();
    audio.onloadedmetadata = null;
    audio.onerror = null;
    audio.onended = null;
    
    // Set up new state and listeners
    setIsSentencePlaying(isSentence);
    setPlayingWordId(wordId);

    const cleanup = () => {
        setIsSentencePlaying(false);
        setPlayingWordId(null);
    };

    audio.onended = cleanup;
    audio.onerror = (e) => {
        console.error("Error playing audio:", e);
        cleanup();
    };

    // Set up the listener for when the audio is ready
    audio.onloadedmetadata = () => {
        // Set playback rate for the full sentence
        if (isSentence) {
            if (playbackSpeed === 'slow') audio.playbackRate = 0.7;
            else if (playbackSpeed === 'fast') audio.playbackRate = 1.3;
            else audio.playbackRate = 1.0;
        } else {
            audio.playbackRate = 1.0; // Words always play at normal speed
        }
        
        audio.play().catch(e => {
            if (e.name !== 'AbortError') {
              console.error("Audio playback failed:", e.message, "Code:", e.code);
            }
            // Ensure state is cleaned up on play failure
            cleanup();
        });
    };

    // Set source to trigger loading
    audio.src = url;
  };

  const playFullSentence = () => {
      if (!sentence) return;
      playAudio(sentence.l2_translation.audio_url, null);
  }
  
  const handleSpeedToggle = (speed: 'slow' | 'fast') => {
      setPlaybackSpeed(prevSpeed => prevSpeed === speed ? 'normal' : speed);
  }

  if (isLoading) {
    return (
        <div className="flex-grow p-8 md:p-12 flex items-center justify-center">
             <div className="flex items-center space-x-2 text-slate-500">
                <svg className="animate-spin h-8 w-8 text-sky-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-xl">Loading Content...</span>
            </div>
        </div>
    );
  }

  if (!sentence) {
    return (
      <div className="flex-grow p-8 md:p-12 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-slate-600">Welcome!</h2>
          <p className="text-slate-500 mt-2">Select a sentence from the menu to get started.</p>
        </div>
      </div>
    );
  }

  const wordBreakdownLabel = getWordBreakdownLabel(l1Language?.code);

  return (
    <div className="flex-grow flex flex-col h-full relative overflow-hidden">
      {/* --- Scrollable Content Area --- */}
      <main className="flex-grow p-8 md:p-12 overflow-y-auto pb-28">
        <div className="max-w-7xl mx-auto w-full">
          <section className="mb-8">
              <h2 className="text-sm font-bold uppercase text-slate-500 tracking-wider mb-3">
                  {l2Language ? l2Language.name : 'Target Language'}
              </h2>
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-2 p-2 bg-white rounded-lg shadow-sm">
                   <button 
                      onClick={playFullSentence} 
                      className="p-2 rounded-full text-slate-500 hover:bg-sky-100 hover:text-sky-500 transition-colors"
                      aria-label="Play full sentence"
                  >
                      <PlayIcon className="w-8 h-8"/>
                   </button>
                   <button 
                      onClick={() => handleSpeedToggle('slow')}
                      className={`p-2 rounded-full transition-colors ${
                          playbackSpeed === 'slow'
                              ? 'bg-sky-500 text-white' 
                              : 'text-slate-400 hover:bg-slate-200'
                      }`}
                      aria-label="Toggle slow playback"
                  >
                      <LuSnail />
                   </button>

                   <button
                      onClick={() => handleSpeedToggle('fast')}
                        className={`p-2 rounded-full transition-colors ${
                            playbackSpeed === 'fast'
                                ? 'bg-sky-500 text-white' 
                                : 'text-slate-400 hover:bg-slate-200'
                        }`}
                        aria-label="Toggle fast playback"
                   >
                   <PiRabbitBold />
                   </button>
              </div>
              <div className={`flex-grow bg-white p-6 rounded-lg shadow-sm text-2xl md:text-3xl font-semibold text-sky-800 leading-relaxed transition-opacity duration-300 ${isSentencePlaying ? 'opacity-50' : 'opacity-100'}`}>
                  {words.map((word) => (
                  <span
                      key={word.id}
                      onClick={() => playAudio(word.l2_translation.audio_url, word.id)}
                      className={`
                          cursor-pointer rounded-md p-1 transition-all duration-300 hover:bg-sky-100
                          ${playingWordId === word.id ? 'opacity-50' : 'opacity-100'}
                      `}
                  >
                      {word.l2_translation.text}{' '}
                  </span>
                  ))}
              </div>
            </div>
          </section>

          <section className="mb-12">
              <h2 className="text-sm font-bold uppercase text-slate-500 tracking-wider mb-3">
                  {wordBreakdownLabel}
              </h2>
              <div className="flex flex-wrap gap-4">
                  {words.map(word => (
                      <WordCard 
                          key={word.id} 
                          word={word} 
                          onPlayAudio={playAudio}
                          isPlaying={playingWordId === word.id}
                      />
                  ))}
              </div>
          </section>

          <section>
               <h2 className="text-sm font-bold uppercase text-slate-500 tracking-wider mb-3">
                   {l1Language ? l1Language.name : 'Base Language'}
               </h2>
               <div className="bg-gradient-to-br from-amber-50 to-orange-100 border border-orange-100 p-6 rounded-xl shadow-sm">
                  <p className="text-xl md:text-2xl text-amber-900 italic">{sentence.l1_translation.text}</p>
               </div>
          </section>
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

              <div className="flex-shrink-0 hidden sm:block">
                  {srsData && (
                      <SrsToggle
                          srsData={srsData}
                          onToggle={() => onToggleSrsActive(sentence.id, srsData.is_active)}
                          sentenceId={sentence.id}
                      />
                  )}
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

export default SentenceView;