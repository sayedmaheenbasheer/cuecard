export type DifficultyLevel = 'foundational' | 'standard' | 'deep';

export type CardRating = 'unanswered' | 'review' | 'partial' | 'mastered';

export type AnswerVerdict = 'Accurate' | 'Partial' | 'Needs Review' | 'Skipped';

export interface TranscriptSegment {
  start: number;
  text: string;
}

export interface FlashcardItem {
  id: string;
  question: string;
  answer: string;
  hint: string;
  timestamp: string;
  sourceQuote: string;
  concept: string;
  userAnswer: string;
  rating: CardRating;
}

export interface SummaryStrength {
  concept: string;
  observation: string;
}

export interface SummaryGap {
  concept: string;
  issue: string;
  correction: string;
}

export interface CardFeedback {
  id: string;
  verdict: AnswerVerdict;
  feedback: string;
}

export interface StudySummary {
  executiveSummary: string;
  overallTakeaway: string;
  strengths: SummaryStrength[];
  gapsAndMisconceptions: SummaryGap[];
  nextSteps: string[];
  cardFeedback: CardFeedback[];
  generatedAt: string;
}

export interface StudyDeck {
  id: string;
  videoId: string | null;
  videoUrl: string;
  title: string;
  channel: string;
  durationSeconds: number | null;
  transcriptLanguage: string;
  transcriptIsAuto: boolean;
  transcriptSource: 'youtube' | 'manual';
  transcriptText: string;
  transcriptSegments: TranscriptSegment[];
  topic: string;
  overview: string;
  difficulty: DifficultyLevel;
  createdAt: string;
  updatedAt: string;
  cards: FlashcardItem[];
  summary: StudySummary | null;
}
