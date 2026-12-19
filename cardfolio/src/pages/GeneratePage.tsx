import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { formatDuration, parseYouTubeId } from '../lib/youtube';
import type { DifficultyLevel, StudyDeck } from '../types';

const HERO_IMAGE = '/src/assets/images/hero_study_desk_1797662222977.jpg';

const CARD_COUNTS = [5, 8, 12] as const;

const DIFFICULTIES: Array<{ value: DifficultyLevel; label: string }> = [
  { value: 'foundational', label: 'Foundational' },
  { value: 'standard', label: 'Standard' },
  { value: 'deep', label: 'Deep' },
];

interface GeneratePageProps {
  decks: StudyDeck[];
  onCreateDeck: (deck: StudyDeck) => void;
  onDeleteDeck: (deckId: string) => void;
}

export function GeneratePage({
  decks,
  onCreateDeck,
  onDeleteDeck,
}: GeneratePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [cardCount, setCardCount] = useState<number>(8);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('standard');
  const [showManual, setShowManual] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualTranscript, setManualTranscript] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectedVideoId = parseYouTubeId(youtubeUrl);

  useEffect(() => {
    const state = location.state as { focusInput?: number } | null;
    if (state?.focusInput && urlInputRef.current) {
      urlInputRef.current.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = youtubeUrl.trim();
    const trimmedManual = manualTranscript.trim();

    if (!trimmedManual && !trimmedUrl) {
      setError('Enter a YouTube video URL to fetch its English transcript.');
      urlInputRef.current?.focus();
      return;
    }

    if (!trimmedManual && !parseYouTubeId(trimmedUrl)) {
      setError(
        'Please enter a valid YouTube link such as https://www.youtube.com/watch?v=... or https://youtu.be/...',
      );
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeUrl: trimmedUrl,
          manualTranscript: showManual ? trimmedManual : '',
          manualTitle: showManual ? manualTitle.trim() : '',
          cardCount,
          difficulty,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        videoId: string | null;
        videoUrl: string;
        title: string;
        channel: string;
        durationSeconds: number | null;
        transcriptLanguage: string;
        transcriptIsAuto: boolean;
        transcriptSource: 'youtube' | 'manual';
        transcriptText: string;
        transcriptSegments: Array<{ start: number; text: string }>;
        topic: string;
        overview: string;
        difficulty: DifficultyLevel;
        flashcards: Array<{
          id: string;
          question: string;
          answer: string;
          hint: string;
          timestamp: string;
          sourceQuote: string;
          concept: string;
        }>;
      };

      if (!response.ok) {
        setError(data.error || 'Unable to generate flashcards right now.');
        if (response.status === 422) {
          setShowManual(true);
        }
        return;
      }

      const now = new Date().toISOString();
      const newDeck: StudyDeck = {
        id: `deck-${Date.now()}`,
        videoId: data.videoId,
        videoUrl: data.videoUrl,
        title: data.title,
        channel: data.channel,
        durationSeconds: data.durationSeconds,
        transcriptLanguage: data.transcriptLanguage,
        transcriptIsAuto: data.transcriptIsAuto,
        transcriptSource: data.transcriptSource,
        transcriptText: data.transcriptText,
        transcriptSegments: data.transcriptSegments ?? [],
        topic: data.topic,
        overview: data.overview,
        difficulty: data.difficulty,
        createdAt: now,
        updatedAt: now,
        cards: data.flashcards.map((card) => ({
          ...card,
          userAnswer: '',
          rating: 'unanswered',
        })),
        summary: null,
      };

      onCreateDeck(newDeck);
      navigate(`/study/${newDeck.id}`);
    } catch {
      setError('Network error while contacting the server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-sm font-medium text-blue-700 mb-3">
            YouTube Transcript to Active Recall
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] mb-5">
            Turn any YouTube video into flashcards and study summaries.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
            Paste a YouTube link to pull its English transcript, create a focused
            flashcard deck, write your own answers during study, and generate a
            personalized summary built from what you recalled.
          </p>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <label
              htmlFor="youtube-url-input"
              className="block text-sm font-medium text-slate-900 mb-2"
            >
              YouTube video URL
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                ref={urlInputRef}
                id="youtube-url-input"
                type="url"
                value={youtubeUrl}
                onChange={(e) => {
                  setYoutubeUrl(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                disabled={isLoading}
                className="flex-1 min-w-0 h-11 px-3.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-700 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="h-11 px-6 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating…
                  </>
                ) : (
                  <>
                    Generate Flashcards
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {detectedVideoId && !showManual && (
              <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
                Video ID detected: {detectedVideoId} · English transcript will be fetched
              </p>
            )}

            <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="block text-xs font-medium text-slate-500 mb-2">
                  Number of cards
                </span>
                <div
                  className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="Number of cards"
                >
                  {CARD_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setCardCount(count)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md tabular-nums transition-colors duration-150 cursor-pointer ${
                        cardCount === count
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-500 mb-2">
                  Question depth
                </span>
                <div
                  className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="Question depth"
                >
                  {DIFFICULTIES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setDifficulty(item.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        difficulty === item.value
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-sm text-rose-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                <p className="leading-relaxed">{error}</p>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowManual((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {showManual ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                Or paste an English transcript directly
              </button>

              {showManual && (
                <div className="mt-3 space-y-3">
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Deck title (optional)"
                    disabled={isLoading}
                    className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-700 focus:outline-none"
                  />
                  <textarea
                    value={manualTranscript}
                    onChange={(e) => setManualTranscript(e.target.value)}
                    placeholder="Paste English transcript text here (at least 80 characters)..."
                    rows={5}
                    disabled={isLoading}
                    className="w-full p-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-700 focus:outline-none resize-y"
                  />
                  <p className="text-xs text-slate-500">
                    When pasted transcript text is provided, flashcards are built directly from it.
                  </p>
                </div>
              )}
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 flex">
          <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-white min-h-[280px] lg:min-h-0">
            <SafeImage
              src={HERO_IMAGE}
              alt="Neatly stacked index flashcards, slate notebook, and fountain pen on a pale stone desk"
              fallbackLabel="Editorial study flashcards on desk"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="mt-16 pt-12 border-t border-slate-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-2">
              01. Pull English transcript
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Extracts the video’s English captions (manual first, or auto-generated) along with timestamps so every card ties back to the lecture.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-2">
              02. Study with written recall
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Type your own answer before flipping each card, compare against the reference answer, and mark what felt solid or unclear.
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-2">
              03. Summarize from your answers
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Gemini reviews every answer you entered alongside the transcript to produce a tailored summary of strengths, gaps, and next steps.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-16 pt-12 border-t border-slate-200">
        <div className="flex items-baseline justify-between gap-4 mb-6">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Your Study Decks
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {decks.length} {decks.length === 1 ? 'deck' : 'decks'} saved locally
          </span>
        </div>

        {decks.length === 0 ? (
          <div className="py-12 px-6 bg-white border border-slate-200 rounded-xl text-center">
            <p className="text-sm font-medium text-slate-700 mb-1">
              No flashcard decks yet
            </p>
            <p className="text-sm text-slate-500">
              Paste a YouTube URL above to generate your first deck and start studying.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            {decks.map((deck) => {
              const answeredCount = deck.cards.filter(
                (c) => c.userAnswer.trim().length > 0 || c.rating !== 'unanswered',
              ).length;
              const masteredCount = deck.cards.filter(
                (c) => c.rating === 'mastered',
              ).length;
              const duration = formatDuration(deck.durationSeconds);

              return (
                <div
                  key={deck.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors duration-150"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-slate-900 truncate mb-1">
                      {deck.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>{deck.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{deck.channel}</span>
                      {duration && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{duration}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {deck.cards.length} cards
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {answeredCount} studied, {masteredCount} mastered
                      </span>
                      {deck.summary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-medium">
                            Summary ready
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/study/${deck.id}`)}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Study
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/summary/${deck.id}`)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDeck(deck.id)}
                      aria-label={`Delete ${deck.title}`}
                      className="p-2 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
