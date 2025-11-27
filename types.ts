
// --- Core Database Schema Types ---

export interface Language {
  id: string; // uuid
  code: string; // e.g., 'en-US', 'es-MX', 'ja-JP'
  name: string; // e.g., 'English (US)', 'Spanish (Mexico)'
}

// Abstract sentence (represents the concept)
export interface Sentence {
  id: string; // uuid
}

// Concrete text for a sentence in a specific language
export interface SentenceTranslation {
  id:string; // uuid
  sentence_id: string;
  language_id: string;
  text: string;
  audio_url: string | null; // Audio is primarily for L2
}

// Abstract word
export interface Word {
  id:string;
  sentence_id: string;
  ordering: number;
}

// Concrete text for a word in a specific language
export interface WordTranslation {
    id: string;
    word_id: string;
    language_id: string;
    text: string;
    ipa: string | null;
    audio_url: string | null;
}

// --- Application-Specific Composite Types ---
// These are combined objects used by the React components.

// A sentence object ready for the UI, containing both L1 and L2 versions.
export interface AppSentence {
    type: 'sentence'; // Discriminator
    id: string; // The abstract sentence ID
    ordering: number; // For sorting within a lesson
    l1_translation: {
        text: string;
        audio_url: string | null;
    };
    l2_translation: {
        text: string;
        audio_url: string | null;
    };
}

// A text explanation slide (e.g., grammar rule, intro)
export interface Explanation {
    type: 'explanation'; // Discriminator
    id: string;
    title: string;
    content: string;
    ordering: number;
}

// Union type for items that can appear in a lesson's linear flow
export type LessonItem = AppSentence | Explanation;


// A word object for the UI.
export interface AppWord {
    id: string; // The abstract word ID
    ordering: number;
    l1_translation: {
        text: string;
    };
    l2_translation: {
        text: string;
        ipa: string | null;
        audio_url: string | null;
    };
}

// --- Dojo (Practice) Types ---

export type DojoScope = { type: 'level' | 'topic' | 'subtopic' | 'lesson'; id: string };

// A card used within a Dojo practice session.
export interface SessionCard {
    sentence: AppSentence;
    isEasyLocked: boolean;
}

// Represents an active Dojo practice session.
export interface DojoSession {
    title: string;
    sentences: SessionCard[];
    currentIndex: number;
    scope: DojoScope;
    isComplete: boolean;
    initialCount: number;
}


// --- Hierarchy Types ---

export interface Lesson {
  id: string;
  name: string;
  items: LessonItem[]; // Both sentences and explanations, sorted by order
  sentences: AppSentence[]; // Helper array containing only the sentences (for SRS/Dojo)
}

export interface Subtopic {
  id: string;
  name: string;
  lessons: Lesson[];
}

export interface Topic {
  id:string;
  name: string;
  subtopics: Subtopic[];
}

export interface Level {
  id: string;
  name: string;
  topics: Topic[];
}

// --- SRS (Spaced Repetition System) Types ---

export enum ReviewQuality {
    Again = 0, // Complete failure to recall
    Hard = 1,  // Recalled with significant difficulty
    Good = 2,  // Recalled correctly, but with some hesitation
    Easy = 3,  // Recalled easily
}

// Represents the SM-2 data stored in the database for a user and a sentence.
export interface SrsData {
    id: string;
    user_id: string;
    sentence_id: string;
    ease_factor: number;
    interval: number; // in days
    repetition: number;
    next_review_date: string; // YYYY-MM-DD
    is_active: boolean;
}

// A composite object representing a card in an SRS session.
export interface SrsCard {
    sentence: AppSentence;
    srsData: SrsData;
}

// Represents an active SRS review session.
export interface SrsSession {
    title: string;
    cards: SrsCard[];
    currentIndex: number;
    isComplete: boolean;
    initialCardCount: number;
}

// --- Navigation Types ---
export interface NextUnitPrompt {
  unitType: 'lesson' | 'subtopic' | 'topic' | 'level';
  unitName: string;
  nextItemId: string;
}
