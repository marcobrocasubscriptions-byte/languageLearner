import { createClient } from '@supabase/supabase-js';
import type { Level, AppWord, AppSentence, Language, SrsData, SrsCard, Lesson, Explanation, LessonItem, Subtopic } from '../types';
import { getLocalDate } from './dateHelper';

// Supabase configuration from user request
const supabaseUrl = 'https://qizuvkfsajohhgvfoulo.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFpenV2a2ZzYWpvaGhndmZvdWxvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwNzEzNDMsImV4cCI6MjA3ODY0NzM0M30.hDOEvAdrpvlPblSXKgpXMpn1E_Mz1psmpTrg6Br5XlA';
export const AUDIO_BASE_URL = 'https://qizuvkfsajohhgvfoulo.supabase.co/storage/v1/object/public/audio';

// Initialize Supabase client
export const supabase = createClient(supabaseUrl, supabaseKey);

// --- Language & Hierarchy Functions ---

export const getAllLanguages = async (): Promise<{ data: Language[], error: any }> => {
    const { data, error } = await supabase
        .from('languages')
        .select('id, code, name')
        .order('name');
    return { data: data || [], error };
};

export const getLanguagesByCode = async (codes: string[]): Promise<{ data: Language[], error: any }> => {
    console.log(`Fetching languages for codes: ${codes.join(', ')}`);
    const { data, error } = await supabase
        .from('languages')
        .select('id, code, name')
        .in('code', codes);
    return { data: data || [], error };
};

export const getHierarchy = async (l1_id: string, l2_id: string): Promise<{ data: Level[], error: any }> => {
  console.log('Fetching multilingual hierarchy from Supabase...');
  
  // 1. Fetch the basic structure including Explanations
  const { data: levelsData, error: levelsError } = await supabase
    .from('levels')
    .select(`
      id,
      name,
      topics (
        id,
        name,
        subtopics (
          id,
          name,
          lessons (
            id,
            name,
            explanations (
                id,
                title,
                content,
                ordering
            ),
            lesson_sentences (
              ordering,
              sentences (
                id
              )
            )
          )
        )
      )
    `)
    .eq('l2_language_id', l2_id) // Filter levels for the target language
    .order('ordering')
    .order('ordering', { foreignTable: 'topics', ascending: true })
    .order('ordering', { foreignTable: 'topics.subtopics', ascending: true })
    .order('ordering', { foreignTable: 'topics.subtopics.lessons', ascending: true })
    .order('ordering', { foreignTable: 'topics.subtopics.lessons.explanations', ascending: true })
    .order('ordering', { foreignTable: 'topics.subtopics.lessons.lesson_sentences', ascending: true }); // Ensure DB returns sentences in order

  if (levelsError) {
    return { data: [], error: levelsError };
  }
  if (!levelsData) {
    return { data: [], error: null };
  }

  // 2. Collect all unique sentence IDs from the hierarchy
  const allSentenceIds = new Set<string>();
  levelsData.forEach((level: any) => {
    level.topics.forEach((topic: any) => {
      topic.subtopics.forEach((subtopic: any) => {
        subtopic.lessons.forEach((lesson: any) => {
            lesson.lesson_sentences.forEach((ls: any) => {
                if (ls.sentences) {
                    allSentenceIds.add(ls.sentences.id);
                }
            });
        });
      });
    });
  });

  // Note: Even if there are no sentences, we might have explanations, so we continue.

  // 3. Filter these sentences by the base_language_id to get only those for the current course
  let validSentenceIds = new Set<string>();
  if (allSentenceIds.size > 0) {
      const { data: validSentences, error: filterError } = await supabase
        .from('sentences')
        .select('id')
        .in('id', Array.from(allSentenceIds))
        .eq('base_language_id', l2_id);
        
      if (filterError) return { data: [], error: filterError };
      validSentenceIds = new Set(validSentences.map(s => s.id));
  }

  // 4. Fetch all required translations for the valid sentences
  let translationsMap = new Map<string, any[]>();
  
  if (validSentenceIds.size > 0) {
      const { data: translations, error: translationsError } = await supabase
        .from('sentence_translations')
        .select('sentence_id, language_id, text, audio_url, languages (code)')
        .in('sentence_id', Array.from(validSentenceIds))
        .in('language_id', [l1_id, l2_id]);

      if (translationsError) {
        return { data: [], error: translationsError };
      }

      translations?.forEach(t => {
        if (!translationsMap.has(t.sentence_id)) {
          translationsMap.set(t.sentence_id, []);
        }
        translationsMap.get(t.sentence_id)!.push(t);
      });
  }

  // 6. Build the final, stitched-together and filtered hierarchy
  const finalHierarchy: Level[] = levelsData.map((level: any) => ({
    ...level,
    topics: level.topics.map((topic: any) => ({
      ...topic,
      subtopics: topic.subtopics.map((subtopic: any) => ({
          id: subtopic.id,
          name: subtopic.name,
          lessons: subtopic.lessons.map((lesson: any) => {
            
            // A. Process Sentences
            const appSentences: AppSentence[] = lesson.lesson_sentences
                .map((ls: any) => {
                    if (!ls.sentences || !validSentenceIds.has(ls.sentences.id)) return null;
                    
                    const sentenceId = ls.sentences.id;
                    const sentenceTranslations = translationsMap.get(sentenceId) || [];
                    
                    const l1 = sentenceTranslations.find(t => t.language_id === l1_id);
                    const l2 = sentenceTranslations.find(t => t.language_id === l2_id);

                    if (!l1 || !l2) return null;

                    return {
                        type: 'sentence',
                        id: sentenceId,
                        ordering: ls.ordering || 0,
                        l1_translation: { text: l1.text, audio_url: l1.audio_url ? `${AUDIO_BASE_URL}/${l1.languages.code.toLowerCase()}/${l1.audio_url}` : null },
                        l2_translation: { text: l2.text, audio_url: l2.audio_url ? `${AUDIO_BASE_URL}/${l2.languages.code.toLowerCase()}/${l2.audio_url}` : null },
                    };
                })
                .filter((s: AppSentence | null): s is AppSentence => s !== null);
            
            // B. Process Explanations
            const explanations: Explanation[] = (lesson.explanations || []).map((ex: any) => ({
                type: 'explanation',
                id: ex.id,
                title: ex.title,
                content: ex.content,
                ordering: ex.ordering || 0
            }));

            // C. Combine and Sort
            // We use a safe sort that defaults null ordering to 0
            const allItems: LessonItem[] = [...appSentences, ...explanations].sort((a, b) => {
                const orderA = a.ordering ?? 0;
                const orderB = b.ordering ?? 0;
                return orderA - orderB;
            });

            return {
                id: lesson.id,
                name: lesson.name,
                items: allItems,
                sentences: appSentences // Keep a direct reference to sentences for SRS/Dojo
            };
          }).filter((l: Lesson) => l.items.length > 0) // Keep lessons that have EITHER sentences OR explanations
      })).filter((s: Subtopic) => s.lessons.length > 0)
    })).filter((t: any) => t.subtopics.length > 0),
  }));

  return { data: finalHierarchy, error: null };
};

export const getWordsForSentence = async (sentenceId: string, l1_id: string, l2_id: string): Promise<{ data: AppWord[], error: any }> => {
  console.log(`Fetching words for sentence ID: ${sentenceId}`);

  const { data: wordsData, error: wordsError } = await supabase
    .from('words')
    .select('id, ordering')
    .eq('sentence_id', sentenceId)
    .order('ordering', { ascending: true });

  if (wordsError) return { data: [], error: wordsError };
  if (!wordsData || wordsData.length === 0) return { data: [], error: null };

  const wordIds = wordsData.map(w => w.id);

  const { data: translations, error: translationsError } = await supabase
    .from('word_translations')
    .select('word_id, language_id, text, ipa, audio_url, languages (code)')
    .in('word_id', wordIds)
    .in('language_id', [l1_id, l2_id]);
    
  if (translationsError) return { data: [], error: translationsError };

  const translationsMap = new Map<string, any[]>();
  translations?.forEach(t => {
    if (!translationsMap.has(t.word_id)) {
      translationsMap.set(t.word_id, []);
    }
    translationsMap.get(t.word_id)!.push(t);
  });

  const appWords: AppWord[] = wordsData.map(word => {
    const wordTranslations = translationsMap.get(word.id) || [];
    const l1 = wordTranslations.find(t => t.language_id === l1_id);
    const l2 = wordTranslations.find(t => t.language_id === l2_id);
    
    return {
      id: word.id,
      ordering: word.ordering,
      l1_translation: { text: l1?.text || '?' },
      l2_translation: {
        text: l2?.text || '?',
        ipa: l2?.ipa || null,
        audio_url: l2?.audio_url ? `${AUDIO_BASE_URL}/${l2.languages.code.toLowerCase()}/${l2.audio_url}` : null,
      }
    };
  }).sort((a, b) => a.ordering - b.ordering);

  return { data: appWords, error: null };
};


// --- SRS Functions ---

const DEFAULT_SRS_EASE_FACTOR = 2.5;
const DEFAULT_SRS_REPETITION = 0;
const DEFAULT_SRS_INTERVAL = 0;

/**
 * Gets the count of cards due for review for the user, for a specific language course.
 */
export const getDueSrsCardCount = async (userId: string, l2_id: string): Promise<{ count: number, error: any }> => {
    const today = getLocalDate();
    
    // We join user_srs_data with sentences to filter by the course's base language.
    const { count, error } = await supabase
        .from('user_srs_data')
        .select('*, sentences!inner(base_language_id)', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_active', true)
        .eq('sentences.base_language_id', l2_id) // Filter for the current course
        .lte('next_review_date', today);
        
    return { count: count || 0, error };
}

/**
 * Fetches all SRS cards that are due for review for a specific language course.
 */
export const getDueSrsCards = async (userId: string, l1_id: string, l2_id: string): Promise<{ data: SrsCard[], error: any }> => {
    const today = getLocalDate();

    // 1. Get due SRS data joined with sentences to filter by course
    const { data: srsDataList, error: srsError } = await supabase
        .from('user_srs_data')
        .select('*, sentences!inner(id, base_language_id)')
        .eq('user_id', userId)
        .eq('is_active', true)
        .eq('sentences.base_language_id', l2_id) // Filter for the current course
        .lte('next_review_date', today);

    if (srsError) return { data: [], error: srsError };
    if (!srsDataList || srsDataList.length === 0) return { data: [], error: null };
    
    const sentenceIds = srsDataList.map((srs: any) => srs.sentence_id);

    // 2. Get sentence translations for the due cards
    const { data: translations, error: translationsError } = await supabase
        .from('sentence_translations')
        .select('sentence_id, language_id, text, audio_url, languages (code)')
        .in('sentence_id', sentenceIds)
        .in('language_id', [l1_id, l2_id]);

    if (translationsError) return { data: [], error: translationsError };

    // 3. Combine the data into SrsCard objects
    const srsDataMap = new Map<string, SrsData>(srsDataList.map((srs: any) => [srs.sentence_id, srs]));
    const translationsMap = new Map<string, { l1?: any, l2?: any }>();

    translations?.forEach(t => {
        if (!translationsMap.has(t.sentence_id)) translationsMap.set(t.sentence_id, {});
        const entry = translationsMap.get(t.sentence_id)!;
        if (t.language_id === l1_id) entry.l1 = t;
        if (t.language_id === l2_id) entry.l2 = t;
    });

    const dueCards: SrsCard[] = sentenceIds
        .map(id => {
            const srsData = srsDataMap.get(id);
            const trans = translationsMap.get(id);
            if (!srsData || !trans || !trans.l1 || !trans.l2) return null;
            return {
                srsData,
                sentence: {
                    type: 'sentence',
                    id: id,
                    ordering: 0, // Not relevant for SRS
                    l1_translation: { text: trans.l1.text, audio_url: trans.l1.audio_url ? `${AUDIO_BASE_URL}/${trans.l1.languages.code.toLowerCase()}/${trans.l1.audio_url}` : null },
                    l2_translation: { text: trans.l2.text, audio_url: trans.l2.audio_url ? `${AUDIO_BASE_URL}/${trans.l2.languages.code.toLowerCase()}/${trans.l2.audio_url}` : null },
                }
            };
        })
        .filter((c): c is SrsCard => c !== null);

    return { data: dueCards, error: null };
}

/**
 * Ensures an SRS card exists for a given user and sentence.
 * If it doesn't, it creates a new one with default values.
 * This is called after practicing a card in Dojo mode for the first time.
 */
export const ensureSrsCardExists = async (userId: string, sentenceId: string): Promise<{ error: any }> => {
    const { error } = await supabase
        .from('user_srs_data')
        .upsert({
            user_id: userId,
            sentence_id: sentenceId,
            next_review_date: getLocalDate(), // Make it due immediately for the first review
        }, { onConflict: 'user_id, sentence_id', ignoreDuplicates: true }); // Important: do nothing if it already exists

    return { error };
};

/**
 * Updates the SRS data for a card after a review.
 */
export const updateSrsData = async (srsDataToUpdate: Partial<SrsData> & { id: string }): Promise<{ error: any }> => {
    const { error } = await supabase
        .from('user_srs_data')
        .update({ ...srsDataToUpdate, updated_at: new Date().toISOString() })
        .eq('id', srsDataToUpdate.id);
    return { error };
}

/**
 * Fetches the SRS data for a single sentence.
 */
export const getSrsDataForSentence = async (userId: string, sentenceId: string): Promise<{ data: SrsData | null, error: any }> => {
    const { data, error } = await supabase
        .from('user_srs_data')
        .select('*')
        .eq('user_id', userId)
        .eq('sentence_id', sentenceId)
        .maybeSingle();
    return { data, error };
}


/**
 * Toggles the `is_active` status of a card in the user's SRS deck.
 * When a card's status changes, its SRS progress is reset to ensure a fresh start
 * if it's re-activated later.
 */
export const setSrsCardActive = async (userId: string, sentenceId: string, isActive: boolean): Promise<{ data: SrsData | null, error: any }> => {
    // When activating or deactivating, we always reset the SRS progress.
    const srsDataToUpsert = { 
        user_id: userId, 
        sentence_id: sentenceId, 
        is_active: isActive, 
        next_review_date: getLocalDate(),
        // Reset progress fields to their default state
        ease_factor: DEFAULT_SRS_EASE_FACTOR,
        repetition: DEFAULT_SRS_REPETITION,
        interval: DEFAULT_SRS_INTERVAL,
    };

    const { data, error } = await supabase
        .from('user_srs_data')
        .upsert(srsDataToUpsert, { onConflict: 'user_id, sentence_id' })
        .select()
        .single();
        
    return { data: data as SrsData | null, error };
}

/**
 * Checks if a username is already taken.
 * This requires a Supabase RPC function called `is_username_taken`.
 */
export const isUsernameTaken = async (username: string): Promise<{ data: boolean | null, error: any }> => {
    const { data, error } = await supabase.rpc('is_username_taken', { p_username: username });
    return { data, error };
};