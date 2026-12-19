import { GoogleGenAI } from '@google/genai';

export interface GeneratedCardPayload {
  id: string;
  question: string;
  answer: string;
  hint: string;
  timestamp: string;
  sourceQuote: string;
  concept: string;
}

export interface GeneratedDeckPayload {
  title: string;
  topic: string;
  overview: string;
  flashcards: GeneratedCardPayload[];
}

export interface CardAnswerInput {
  id: string;
  question: string;
  referenceAnswer: string;
  concept: string;
  userAnswer: string;
  rating: 'unanswered' | 'review' | 'partial' | 'mastered';
}

export interface GeneratedSummaryPayload {
  executiveSummary: string;
  overallTakeaway: string;
  strengths: Array<{ concept: string; observation: string }>;
  gapsAndMisconceptions: Array<{
    concept: string;
    issue: string;
    correction: string;
  }>;
  nextSteps: string[];
  cardFeedback: Array<{
    id: string;
    verdict: 'Accurate' | 'Partial' | 'Needs Review' | 'Skipped';
    feedback: string;
  }>;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function buildTranscriptWithTimestamps(
  text: string,
  segments: Array<{ start: number; text: string }>,
  maxChars = 48000,
): string {
  if (segments.length === 0) {
    return text.slice(0, maxChars);
  }
  const lines: string[] = [];
  let length = 0;
  for (const seg of segments) {
    const line = `[${formatTimestamp(seg.start)}] ${seg.text}`;
    if (length + line.length + 1 > maxChars) break;
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join('\n');
}

async function runWithRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const isRetryable =
        message.includes('429') ||
        message.includes('503') ||
        message.includes('500') ||
        message.includes('ECONNRESET') ||
        message.includes('fetch failed');
      if (!isRetryable || attempt === retries) {
        throw error;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function generateFlashcardsFromTranscript(params: {
  title: string;
  transcriptText: string;
  transcriptSegments: Array<{ start: number; text: string }>;
  cardCount: number;
  difficulty: 'foundational' | 'standard' | 'deep';
}): Promise<GeneratedDeckPayload> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.',
    );
  }

  const formattedTranscript = buildTranscriptWithTimestamps(
    params.transcriptText,
    params.transcriptSegments,
  );

  const difficultyGuidance =
    params.difficulty === 'foundational'
      ? 'Focus on core definitions, primary takeaways, and clear recall prompts accessible to a beginner.'
      : params.difficulty === 'deep'
        ? 'Focus on nuanced reasoning, trade-offs, causal mechanisms, edge cases, and synthesis questions.'
        : 'Balance clear conceptual recall with applied understanding and cause-and-effect questions.';

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'You are an expert educator who transforms English YouTube transcripts into precise, high-retention study flashcards. Ground every question, answer, and quote strictly in the provided transcript. Write concise, unambiguous prose. Keep each answer to 2-4 crisp sentences. For timestamps, reuse exact [MM:SS] markers from the transcript when available, otherwise return "0:00". Never invent facts not present in the transcript.',
      input: `Source Title: ${params.title}
Target Difficulty: ${params.difficulty} (${difficultyGuidance})
Number of Flashcards Required: ${params.cardCount}

English Transcript:
${formattedTranscript}

Produce exactly ${params.cardCount} distinct flashcards covering the full arc of the transcript.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Clean concise study deck title derived from the video.',
            },
            topic: {
              type: 'string',
              description: '2-3 word subject label, e.g. Cognitive Science or Systems Design.',
            },
            overview: {
              type: 'string',
              description: 'Two concise sentences summarizing the core argument of the video.',
            },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: {
                    type: 'string',
                    description: 'Clear active-recall question grounded in the transcript.',
                  },
                  answer: {
                    type: 'string',
                    description: 'Accurate, concise reference answer (2-4 sentences).',
                  },
                  hint: {
                    type: 'string',
                    description: 'One brief clue that nudges recall without giving away the answer.',
                  },
                  timestamp: {
                    type: 'string',
                    description: 'MM:SS timestamp from the transcript where this idea appears.',
                  },
                  sourceQuote: {
                    type: 'string',
                    description: 'Short verbatim or near-verbatim phrase from the transcript supporting the answer.',
                  },
                  concept: {
                    type: 'string',
                    description: 'Short 2-4 word concept label.',
                  },
                },
                required: [
                  'question',
                  'answer',
                  'hint',
                  'timestamp',
                  'sourceQuote',
                  'concept',
                ],
              },
            },
          },
          required: ['title', 'topic', 'overview', 'flashcards'],
        },
      },
    }),
  );

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response while creating flashcards.');
  }

  const parsed = JSON.parse(rawText) as {
    title: string;
    topic: string;
    overview: string;
    flashcards: Array<Omit<GeneratedCardPayload, 'id'>>;
  };

  if (!Array.isArray(parsed.flashcards) || parsed.flashcards.length === 0) {
    throw new Error('No flashcards could be generated from this transcript.');
  }

  return {
    title: parsed.title || params.title,
    topic: parsed.topic || 'Study Notes',
    overview: parsed.overview || '',
    flashcards: parsed.flashcards.slice(0, params.cardCount).map((card, index) => ({
      id: `card-${index + 1}`,
      question: String(card.question ?? '').trim(),
      answer: String(card.answer ?? '').trim(),
      hint: String(card.hint ?? '').trim(),
      timestamp: String(card.timestamp ?? '0:00').trim(),
      sourceQuote: String(card.sourceQuote ?? '').trim(),
      concept: String(card.concept ?? `Concept ${index + 1}`).trim(),
    })),
  };
}

export async function generateSummaryFromAnswers(params: {
  title: string;
  overview: string;
  transcriptText: string;
  cards: CardAnswerInput[];
}): Promise<GeneratedSummaryPayload> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.',
    );
  }

  const formattedAttempts = params.cards
    .map((card, index) => {
      const typed = card.userAnswer.trim() || '(No written answer provided)';
      return `Card ${index + 1} [id: ${card.id}] — Concept: ${card.concept}
Question: ${card.question}
Reference Answer: ${card.referenceAnswer}
Learner's Written Answer: ${typed}
Learner Self-Rating: ${card.rating}`;
    })
    .join('\n\n');

  const excerpt = params.transcriptText.slice(0, 26000);

  const interaction = await runWithRetry(() =>
    ai.interactions.create({
      model: MODEL_NAME,
      store: false,
      system_instruction:
        'You are a thoughtful tutor generating a personalized study summary strictly based on a learner’s flashcard answers and self-ratings compared against the source YouTube English transcript. Be direct, encouraging, and exact. Distinguish between what the learner accurately recalled, what they partially recalled or skipped, and where their answer differed from the transcript. Return valid JSON matching the schema.',
      input: `Video Title: ${params.title}
Video Overview: ${params.overview}

Source English Transcript Excerpt:
${excerpt}

Learner's Flashcard Attempts:
${formattedAttempts}

Generate an answer-based study summary addressing this learner's exact responses, highlighting strengths, correcting any gaps or misconceptions against the transcript, proposing 3-4 concrete next steps, and providing concise verdict + feedback for every card id.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: {
              type: 'string',
              description: 'Clear 2-3 sentence summary tailored directly to the learner’s answers and ratings.',
            },
            overallTakeaway: {
              type: 'string',
              description: 'Single crisp takeaway sentence distilling what the learner should retain most.',
            },
            strengths: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  concept: { type: 'string' },
                  observation: { type: 'string' },
                },
                required: ['concept', 'observation'],
              },
            },
            gapsAndMisconceptions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  concept: { type: 'string' },
                  issue: { type: 'string' },
                  correction: { type: 'string' },
                },
                required: ['concept', 'issue', 'correction'],
              },
            },
            nextSteps: {
              type: 'array',
              items: { type: 'string' },
            },
            cardFeedback: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  verdict: {
                    type: 'string',
                    enum: ['Accurate', 'Partial', 'Needs Review', 'Skipped'],
                  },
                  feedback: { type: 'string' },
                },
                required: ['id', 'verdict', 'feedback'],
              },
            },
          },
          required: [
            'executiveSummary',
            'overallTakeaway',
            'strengths',
            'gapsAndMisconceptions',
            'nextSteps',
            'cardFeedback',
          ],
        },
      },
    }),
  );

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response while generating the summary.');
  }

  const parsed = JSON.parse(rawText) as GeneratedSummaryPayload;
  return {
    executiveSummary: String(parsed.executiveSummary ?? '').trim(),
    overallTakeaway: String(parsed.overallTakeaway ?? '').trim(),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    gapsAndMisconceptions: Array.isArray(parsed.gapsAndMisconceptions)
      ? parsed.gapsAndMisconceptions
      : [],
    nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps : [],
    cardFeedback: Array.isArray(parsed.cardFeedback) ? parsed.cardFeedback : [],
  };
}
