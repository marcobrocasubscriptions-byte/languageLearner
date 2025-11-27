
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import SideMenu from './components/SideMenu';
import SentenceView from './components/SentenceView';
import ExplanationView from './components/ExplanationView';
import DojoView from './components/DojoView';
import SRSView from './components/SRSView';
import Auth from './components/Auth';
import ProfileSetup from './components/ProfileSetup';
import NextUnitPrompt from './components/NextUnitPrompt';
import CourseSelection from './components/CourseSelection';
// import Settings from './components/Settings';
import { 
    supabase,
    getHierarchy, 
    getWordsForSentence, 
    getAllLanguages,
    getDueSrsCardCount,
    ensureSrsCardExists,
    getDueSrsCards,
    updateSrsData,
    getSrsDataForSentence,
    setSrsCardActive
} from './services/supabase';
import { calculateSm2 } from './services/srsService';
import { ReviewQuality } from './types';
import type { AppSentence, AppWord, Level, Topic, Subtopic, Lesson, Language, DojoSession, SrsSession, SrsData, DojoScope, NextUnitPrompt as NextUnitPromptType, LessonItem, Explanation } from './types';

// --- Type Definitions ---
type AppView = 'sentence' | 'dojo' | 'srs'; // Removed 'settings'

// --- Helper Functions ---
const findItemInHierarchy = (hierarchy: Level[], itemId: string): LessonItem | null => {
  for (const level of hierarchy) {
    for (const topic of level.topics) {
      for (const subtopic of topic.subtopics) {
          for (const lesson of subtopic.lessons) {
            const found = lesson.items.find(s => s.id === itemId);
            if (found) return found;
          }
      }
    }
  }
  return null;
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

const MenuIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
);


const App: React.FC = () => {
  // --- Auth State ---
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // --- Data State ---
  const [availableLanguages, setAvailableLanguages] = useState<Language[]>([]);
  const [languages, setLanguages] = useState<{ l1: Language | null; l2: Language | null }>({ l1: null, l2: null });
  const [hierarchy, setHierarchy] = useState<Level[]>([]);
  const [words, setWords] = useState<AppWord[]>([]);
  
  // --- UI State ---
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isHierarchyLoading, setIsHierarchyLoading] = useState<boolean>(true);
  const [isWordsLoading, setIsWordsLoading] = useState<boolean>(false);
  const [hierarchyError, setHierarchyError] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showCourseSelection, setShowCourseSelection] = useState(false);
  
  // --- App View State ---
  const [currentView, setCurrentView] = useState<AppView>('sentence');

  // --- Dojo State ---
  const [dojoSession, setDojoSession] = useState<DojoSession | null>(null);

  // --- SRS State ---
  const [srsSession, setSrsSession] = useState<SrsSession | null>(null);
  const [dueCardCount, setDueCardCount] = useState<number>(0);
  const [srsDataForSentence, setSrsDataForSentence] = useState<SrsData | null>(null);

  // --- Navigation State ---
  const [navigation, setNavigation] = useState<{ prevId: string | null; nextId: string | null; nextUnitInfo: NextUnitPromptType | null }>({ prevId: null, nextId: null, nextUnitInfo: null });
  const [nextUnitPrompt, setNextUnitPrompt] = useState<NextUnitPromptType | null>(null);

  // --- Refs ---
  const lastInitUserId = useRef<string | null>(null);


  // --- Auth Listener ---
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- Initial Data Loading: Languages ---
  useEffect(() => {
    if (!user) {
        lastInitUserId.current = null;
        return;
    }

    if (lastInitUserId.current === user.id) return;

    const fetchLanguages = async () => {
      const { data, error } = await getAllLanguages();
      if (error || !data) {
        setHierarchyError("Could not load available languages.");
        setIsHierarchyLoading(false);
        return;
      }
      setAvailableLanguages(data);
      
      // Default selection (preserve previous behavior if possible)
      // We default to Spanish (Mexico) -> English (US)
      const l1 = data.find(l => l.code === 'es-MX');
      const l2 = data.find(l => l.code === 'en-US');
      
      if (l1 && l2) {
          setLanguages({ l1, l2 });
      } else {
          // If defaults aren't found, trigger selection
          setShowCourseSelection(true);
      }
      
      lastInitUserId.current = user.id;
    };
    fetchLanguages();
  }, [user]);

  // --- Fetch Hierarchy & User Data when Languages Change ---
  useEffect(() => {
    if (!user || !languages.l1 || !languages.l2) return;

    const loadCourseContent = async () => {
        setIsHierarchyLoading(true);
        setHierarchyError(null);
        setSelectedItemId(null);
        setWords([]);
        
        // Fetch Hierarchy
        const { data: hierarchyData, error: hierarchyError } = await getHierarchy(languages.l1!.id, languages.l2!.id);
        
        if (hierarchyError) {
            setHierarchyError(hierarchyError.message || 'An unknown error occurred loading the course content.');
            setHierarchy([]);
        } else {
            setHierarchy(hierarchyData);
        }

        // Fetch Due Card Count for this course (L2)
        const { count } = await getDueSrsCardCount(user.id, languages.l2!.id);
        setDueCardCount(count);

        setIsHierarchyLoading(false);
    };

    loadCourseContent();

  }, [user, languages]);


  const handleCourseChange = (l1: Language, l2: Language) => {
      setLanguages({ l1, l2 });
      setShowCourseSelection(false);
      // Reset view states
      setCurrentView('sentence');
      setDojoSession(null);
      setSrsSession(null);
      setIsMenuOpen(false);
  };


  // --- Navigation Playlist Logic ---
  // Create a flat playlist of all items in the course to ensure bulletproof navigation
  const flatPlaylist = useMemo(() => {
      const list: { item: LessonItem, level: Level, topic: Topic, subtopic: Subtopic, lesson: Lesson }[] = [];
      if (!hierarchy) return list;
      
      hierarchy.forEach(level => {
          level.topics.forEach(topic => {
              topic.subtopics.forEach(subtopic => {
                  subtopic.lessons.forEach(lesson => {
                      // Important: lesson.items is already mixed and sorted in the service layer
                      lesson.items.forEach(item => {
                          list.push({ item, level, topic, subtopic, lesson });
                      });
                  });
              });
          });
      });
      return list;
  }, [hierarchy]);

  // Update navigation state based on current selection in the playlist
  useEffect(() => {
    if (!selectedItemId || flatPlaylist.length === 0) {
      setNavigation({ prevId: null, nextId: null, nextUnitInfo: null });
      return;
    }

    const currentIndex = flatPlaylist.findIndex(entry => entry.item.id === selectedItemId);
    
    if (currentIndex === -1) {
       setNavigation({ prevId: null, nextId: null, nextUnitInfo: null });
       return;
    }

    const currentEntry = flatPlaylist[currentIndex];
    let prevId: string | null = null;
    let nextId: string | null = null;
    let nextUnitInfo: NextUnitPromptType | null = null;

    // Previous
    if (currentIndex > 0) {
      prevId = flatPlaylist[currentIndex - 1].item.id;
    }

    // Next
    if (currentIndex < flatPlaylist.length - 1) {
      const nextEntry = flatPlaylist[currentIndex + 1];
      nextId = nextEntry.item.id;

      // Check for Unit Boundaries to trigger prompts
      // We check boundaries from largest unit to smallest
      if (nextEntry.level.id !== currentEntry.level.id) {
          nextUnitInfo = { unitType: 'level', unitName: nextEntry.level.name, nextItemId: nextId };
      } else if (nextEntry.topic.id !== currentEntry.topic.id) {
          nextUnitInfo = { unitType: 'topic', unitName: nextEntry.topic.name, nextItemId: nextId };
      } else if (nextEntry.subtopic.id !== currentEntry.subtopic.id) {
          nextUnitInfo = { unitType: 'subtopic', unitName: nextEntry.subtopic.name, nextItemId: nextId };
      } else if (nextEntry.lesson.id !== currentEntry.lesson.id) {
          nextUnitInfo = { unitType: 'lesson', unitName: nextEntry.lesson.name, nextItemId: nextId };
      }
    }

    setNavigation({ prevId, nextId, nextUnitInfo });
  }, [selectedItemId, flatPlaylist]);


  const handleSelectItem = useCallback(async (id: string) => {
    if (!languages.l1 || !languages.l2 || !user) return;

    setCurrentView('sentence');
    if (id === selectedItemId) {
        setIsMenuOpen(false);
        return;
    };

    const item = findItemInHierarchy(hierarchy, id);
    setSelectedItemId(id);
    setIsMenuOpen(false);

    if (item?.type === 'sentence') {
        setIsWordsLoading(true);
        setWords([]);
        setSrsDataForSentence(null);

        const wordsPromise = getWordsForSentence(id, languages.l1.id, languages.l2.id);
        const srsPromise = getSrsDataForSentence(user.id, id);

        const [wordsResult, srsResult] = await Promise.all([wordsPromise, srsPromise]);

        if (wordsResult.error) console.error(`Failed to fetch words for sentence ${id}:`, wordsResult.error);
        else setWords(wordsResult.data);
        
        if (srsResult.error) console.error(`Failed to fetch SRS data for sentence ${id}:`, srsResult.error);
        else setSrsDataForSentence(srsResult.data);

        setIsWordsLoading(false);
    } else {
        // If it's an explanation, we don't need to fetch words or SRS data
        setWords([]);
        setSrsDataForSentence(null);
        setIsWordsLoading(false); 
    }

  }, [selectedItemId, languages, user, hierarchy]);
  
  const selectedItem = findItemInHierarchy(hierarchy, selectedItemId || '');

  // --- Dojo Logic ---
  const hierarchyRef = useRef(hierarchy);
  useEffect(() => { hierarchyRef.current = hierarchy; }, [hierarchy]);
  
  const handleStartDojo = useCallback((scope: DojoScope) => {
    const currentHierarchy = hierarchyRef.current;
    let sentences: AppSentence[] = [];
    let title = "";

    // Dojo mostly cares about Sentences, not Explanations.
    if (scope.type === 'lesson') {
         let foundLesson: Lesson | undefined;
        for (const level of currentHierarchy) {
            for (const topic of level.topics) {
                for (const subtopic of topic.subtopics) {
                    foundLesson = subtopic.lessons.find(l => l.id === scope.id);
                    if (foundLesson) {
                        title = foundLesson.name;
                        sentences = foundLesson.sentences; // Use the direct sentences array
                        break;
                    }
                }
                if (foundLesson) break;
            }
            if (foundLesson) break;
        }
    } else if (scope.type === 'subtopic') {
        let foundSubtopic: Subtopic | undefined;
        for (const level of currentHierarchy) {
            for (const topic of level.topics) {
                foundSubtopic = topic.subtopics.find(st => st.id === scope.id);
                if (foundSubtopic) {
                    title = foundSubtopic.name;
                    sentences = foundSubtopic.lessons.flatMap(l => l.sentences);
                    break;
                }
            }
            if(foundSubtopic) break;
        }
    } else if (scope.type === 'topic') {
        let foundTopic: Topic | undefined;
        for (const level of currentHierarchy) {
            foundTopic = level.topics.find(t => t.id === scope.id);
            if (foundTopic) {
                title = foundTopic.name;
                sentences = foundTopic.subtopics.flatMap(st => st.lessons.flatMap(l => l.sentences));
                break;
            }
        }
    } else if (scope.type === 'level') {
        const foundLevel = currentHierarchy.find(l => l.id === scope.id);
        if (foundLevel) {
            title = foundLevel.name;
            sentences = foundLevel.topics.flatMap(t => t.subtopics.flatMap(st => st.lessons.flatMap(l => l.sentences)));
        }
    }
    
    if (sentences.length === 0) {
        alert("There are no sentences in this section to practice.");
        return;
    }

    setCurrentView('dojo');
    setDojoSession({
        title,
        sentences: shuffleArray(sentences).map(s => ({ sentence: s, isEasyLocked: false })),
        currentIndex: 0,
        scope,
        isComplete: false,
        initialCount: sentences.length,
    });
    setIsMenuOpen(false);
  }, []);

  const handleDojoExit = () => {
      setCurrentView('sentence');
      setDojoSession(null);
  }
  
  const handleDojoNav = (direction: 1 | -1, isInfinite: boolean) => {
    setDojoSession(prev => {
        if (!prev) return null;
        let newIndex = prev.currentIndex + direction;
        const deckSize = prev.sentences.length;

        if (isInfinite) {
            if (newIndex < 0) {
                newIndex = deckSize - 1;
            } else if (newIndex >= deckSize) {
                return { 
                    ...prev, 
                    sentences: shuffleArray(prev.sentences), 
                    currentIndex: 0, 
                    isComplete: false
                };
            }
        } else {
            if (newIndex < 0) {
                newIndex = 0;
            } else if (newIndex >= deckSize) {
                return { ...prev, isComplete: true };
            }
        }
        
        return { ...prev, currentIndex: newIndex, isComplete: false };
    });
  };

  const handleDojoRate = (rating: 'hard' | 'unsure' | 'easy', isInfinite: boolean) => {
    if (!user || !dojoSession || dojoSession.isComplete || !languages.l2) return;

    const ratedCard = dojoSession.sentences[dojoSession.currentIndex];
    
    // Asynchronously ensure the card exists in SRS and then update the due count.
    ensureSrsCardExists(user.id, ratedCard.sentence.id).then(({ error }) => {
        if (error) {
            console.error("Failed to ensure SRS card exists after Dojo rating:", error.message || error);
        } else {
            // On success, refresh the due count to update the UI.
            getDueSrsCardCount(user.id, languages.l2!.id).then(({ count, error: countError }) => {
                if (countError) {
                    console.error("Failed to refresh due card count:", countError.message || countError);
                } else {
                    setDueCardCount(count);
                }
            });
        }
    });

    // Proceed with the local Dojo session state update.
    setDojoSession(prev => {
      if (!prev || prev.isComplete) return prev;
      
      let { sentences, currentIndex } = prev;

      // --- Infinite Mode Logic ---
      if (isInfinite) {
         // In infinite mode, we DO NOT remove cards from the deck.
         // We simply advance the index, treating 'easy' as 'next'.
         // If we reach the end, we shuffle and loop.
         let nextIndex = currentIndex + 1;
         let nextSentences = [...sentences];

         if (nextIndex >= sentences.length) {
            nextIndex = 0;
            nextSentences = shuffleArray(sentences); // Shuffle for the next pass
         }

         return { ...prev, sentences: nextSentences, currentIndex: nextIndex };
      }

      // --- Standard Mode Logic ---
      // Remove or re-queue logic for clearing the deck
      let tempDeck = sentences.slice(0, currentIndex).concat(sentences.slice(currentIndex + 1));

      if (rating === 'easy') {
        if (ratedCard.isEasyLocked) return prev;
      } else {
        const cardToReinsert = { ...ratedCard };
        let insertDelay = 0;
        
        if (rating === 'unsure') {
          cardToReinsert.isEasyLocked = false;
          insertDelay = Math.floor(Math.random() * 3) + 5;
        } else { // 'hard'
          cardToReinsert.isEasyLocked = true;
          insertDelay = Math.floor(Math.random() * 2) + 2;
        }

        const insertAt = Math.min(currentIndex + insertDelay, tempDeck.length);
        tempDeck.splice(insertAt, 0, cardToReinsert);
      }

      if (tempDeck.length === 0) {
        return { ...prev, sentences: [], isComplete: true };
      }
      
      if (currentIndex >= tempDeck.length) {
        currentIndex = 0;
      }
      
      return { ...prev, sentences: tempDeck, currentIndex };
    });
  };

  const handleDojoRestart = () => {
      if (dojoSession) handleStartDojo(dojoSession.scope);
  }

  const handleDojoNextTopic = () => { /* ... (same as original, omitted) ... */ };

  // --- SRS Logic ---
  const handleStartSrs = async () => {
    if (!languages.l1 || !languages.l2 || !user) return;
    setIsMenuOpen(false);
    setCurrentView('srs');
    setSrsSession({ title: "Loading...", cards: [], currentIndex: 0, isComplete: false, initialCardCount: 0 });
    
    const { data, error } = await getDueSrsCards(user.id, languages.l1.id, languages.l2.id);
    if (error) {
        alert("Failed to load SRS cards. Please try again.");
        console.error(error);
        setCurrentView('sentence');
        return;
    }
    
    setSrsSession({
        title: "Reviewing Due Cards",
        cards: shuffleArray(data),
        currentIndex: 0,
        isComplete: data.length === 0,
        initialCardCount: data.length,
    });
  };
  
  const handleSrsExit = async () => {
      setCurrentView('sentence');
      setSrsSession(null);
      // Refresh due count
      if (user && languages.l2) {
        const {count} = await getDueSrsCardCount(user.id, languages.l2.id);
        setDueCardCount(count);
      }
  };
  
  const handleSrsRate = async (quality: ReviewQuality) => {
    if (!srsSession || srsSession.isComplete) return;

    const currentCard = srsSession.cards[srsSession.currentIndex];
    
    const updatedSrsFields = calculateSm2(currentCard.srsData, quality);
    
    await updateSrsData({ id: currentCard.srsData.id, ...updatedSrsFields });

    setSrsSession(prev => {
        if (!prev) return null;
        
        let newQueue = prev.cards.filter((_, i) => i !== prev.currentIndex);
        
        if (quality < ReviewQuality.Good) {
            newQueue.push({
                ...currentCard,
                srsData: { 
                    ...currentCard.srsData, 
                    ...updatedSrsFields 
                }
            });
        }

        if (newQueue.length === 0) {
            return { ...prev, cards: [], isComplete: true };
        }

        const newIndex = prev.currentIndex >= newQueue.length ? 0 : prev.currentIndex;
        return { ...prev, cards: newQueue, currentIndex: newIndex, isComplete: false };
    });
  };
  
  const handleSrsRestart = () => {
      handleStartSrs();
  };

  const handleToggleSrsActive = async (sentenceId: string, currentIsActive: boolean) => {
      if (!user || !languages.l2) return;
      const { data, error } = await setSrsCardActive(user.id, sentenceId, !currentIsActive);
      if (error) {
          alert("Could not update SRS status.");
      } else {
          setSrsDataForSentence(data);
          const { count } = await getDueSrsCardCount(user.id, languages.l2.id);
          setDueCardCount(count);
      }
  };

  // --- Sentence Navigation Logic ---
  const handleNavigate = (direction: 'previous' | 'next') => {
    if (direction === 'previous' && navigation.prevId) {
      handleSelectItem(navigation.prevId);
    }
    if (direction === 'next' && navigation.nextId) {
      if (navigation.nextUnitInfo) {
        // At the end of a unit, show the prompt
        setNextUnitPrompt(navigation.nextUnitInfo);
      } else {
        // Still within the same subtopic, just navigate
        handleSelectItem(navigation.nextId);
      }
    }
  };

  const handleConfirmNextUnit = () => {
    if (nextUnitPrompt) {
      handleSelectItem(nextUnitPrompt.nextItemId);
      setNextUnitPrompt(null);
    }
  };

  const handleCancelNextUnit = () => {
    setNextUnitPrompt(null);
  };


  // --- Render Logic ---
  if (isAuthLoading) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="flex items-center space-x-2 text-slate-500">
                <svg className="animate-spin h-8 w-8 text-sky-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-xl">Loading Session...</span>
            </div>
        </div>
    );
  }

  if (!session || !user) {
    return <Auth />;
  }

  if (!user.user_metadata?.username) {
    return <ProfileSetup user={user} onSetupComplete={async () => {
        // Force a session refresh to get the new user_metadata
        const { data, error } = await supabase.auth.refreshSession();
        if (error) {
            console.error("Error refreshing session:", error.message);
        } else if (data.session) {
            setSession(data.session);
            setUser(data.session.user);
        }
    }} />;
  }

  return (
    <div className="min-h-screen flex bg-slate-100">
      <SideMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        hierarchy={hierarchy}
        selectedSentenceId={selectedItemId}
        onSelectSentence={handleSelectItem}
        isLoading={isHierarchyLoading}
        error={hierarchyError}
        onStartDojo={handleStartDojo}
        onStartSrs={handleStartSrs}
        dueCardCount={dueCardCount}
        username={user.user_metadata.username}
        l1={languages.l1}
        l2={languages.l2}
        onOpenCourseSelection={() => setShowCourseSelection(true)}
      />
      <div className="flex-1 flex flex-col h-screen relative">
          {currentView === 'dojo' && dojoSession && languages.l1 && (
              <DojoView 
                  session={dojoSession}
                  l1Language={languages.l1}
                  onExit={handleDojoExit}
                  onNav={handleDojoNav}
                  onRate={handleDojoRate}
                  onRestart={handleDojoRestart}
                  onNextTopic={() => {}} /* handleDojoNextTopic */
                  onToggleMenu={() => setIsMenuOpen(true)}
              />
          )}
          {currentView === 'srs' && srsSession && languages.l1 && (
              <SRSView 
                session={srsSession}
                l1Language={languages.l1}
                onExit={handleSrsExit}
                onRate={handleSrsRate}
                onRestart={handleSrsRestart}
                onToggleMenu={() => setIsMenuOpen(true)}
              />
          )}
          {currentView === 'sentence' && (
            <>
              {!isMenuOpen && (
                  <button 
                      onClick={() => setIsMenuOpen(true)}
                      className="absolute top-4 left-4 z-20 p-2 rounded-md text-slate-600 bg-white/50 backdrop-blur-sm hover:bg-slate-200 transition-colors"
                      aria-label="Open menu"
                  >
                      <MenuIcon />
                  </button>
              )}
              
              {selectedItem?.type === 'explanation' ? (
                  <ExplanationView 
                    key={selectedItem.id}
                    explanation={selectedItem}
                    onNavigate={handleNavigate}
                    isPreviousAvailable={!!navigation.prevId}
                    isNextAvailable={!!navigation.nextId}
                  />
              ) : (
                  <SentenceView 
                    key={selectedItem ? selectedItem.id : 'welcome'}
                    sentence={selectedItem as AppSentence | null}
                    words={words}
                    isLoading={isWordsLoading || (!!languages.l1 && isHierarchyLoading)}
                    srsData={srsDataForSentence}
                    onToggleSrsActive={handleToggleSrsActive}
                    onNavigate={handleNavigate}
                    isPreviousAvailable={!!navigation.prevId}
                    isNextAvailable={!!navigation.nextId}
                    l1Language={languages.l1}
                    l2Language={languages.l2}
                  />
              )}
            </>
          )}
      </div>

       {nextUnitPrompt && (
        <NextUnitPrompt
          unitType={nextUnitPrompt.unitType}
          unitName={nextUnitPrompt.unitName}
          onConfirm={handleConfirmNextUnit}
          onCancel={handleCancelNextUnit}
        />
      )}

      {showCourseSelection && (
          <CourseSelection 
              languages={availableLanguages}
              currentL1={languages.l1}
              currentL2={languages.l2}
              onSelect={handleCourseChange}
              onCancel={() => setShowCourseSelection(false)}
          />
      )}
    </div>
  );
};

export default App;
