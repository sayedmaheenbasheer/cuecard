import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ExternalLink,
  Loader2,
  RotateCw,
  TriangleAlert,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { formatSegmentTime, safeExternalHref } from '../lib/youtube';
import type { CardRating, StudyDeck, StudySummary } from '../types';

const EMPTY_STUDY_IMAGE = '/src/assets/images/empty_study_cards_1797662201427.jpg';

interface StudyPageProps {
  decks: StudyDeck[];
  activeDeckId: string | null;
  onSelectDeck: (deckId: string) => void;
  onUpdateCard: (
    deckId: string,
    cardId: string,
    patch: { userAnswer?: string; rating?: CardRating },
  ) => void;
  onSaveSummary: (deckId: string, summary: StudySummary) => void;
}

function getRatingMeta(rating: CardRating): {
  label: string;
  textClass: string;
} {
  switch (rating) {
    case 'mastered':
      return { label: 'Mastered', textClass: 'text-emerald-700' };
    case 'partial':
      return { label: 'Partial', textClass: 'text-amber-700' };
    case 'review':
      return { label: 'Review again', textClass: 'text-rose-700' };
    default:
      return { label: 'Not rated', textClass: 'text-slate-400' };
  }
}

export function StudyPage({
  decks,
  activeDeckId,
  onSelectDeck,
  onUpdateCard,
  onSaveSummary,
}: StudyPageProps) {
  const { deckId } = useParams();
  const navigate = useNavigate();

  const deck = useMemo(() => {
    if (deckId) {
      return decks.find((d) => d.id === deckId) ?? null;
    }
    if (activeDeckId) {
      return decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null;
    }
    return decks[0] ?? null;
  }, [deckId, activeDeckId, decks]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    if (deck && deck.id !== activeDeckId) {
      onSelectDeck(deck.id);
    }
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setSummaryError(null);
  }, [deck?.id]);

  const currentCard = deck ? deck.cards[currentIndex] ?? deck.cards[0] : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditing || !deck) return;

      if (event.key === 'ArrowRight' && currentIndex < deck.cards.length - 1) {
        event.preventDefault();
        setCurrentIndex((i) => i + 1);
        setIsFlipped(false);
        setShowHint(false);
      } else if (event.key === 'ArrowLeft' && currentIndex > 0) {
        event.preventDefault();
        setCurrentIndex((i) => i - 1);
        setIsFlipped(false);
        setShowHint(false);
      } else if (event.key === ' ') {
        event.preventDefault();
        setIsFlipped((f) => !f);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deck, currentIndex]);

  if (!deck || !currentCard) {
    return (
      <div className="max-w-[960px] mx-auto px-5 sm:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 items-stretch">
          <div className="min-h-[220px] md:min-h-[300px]">
            <SafeImage
              src={EMPTY_STUDY_IMAGE}
              alt="Blank stack of ivory study cards on cool gray linen"
              fallbackLabel="Ready for your first deck"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8 sm:p-10 flex flex-col justify-center">
            <h1 className="font-display text-3xl font-semibold text-slate-900 mb-3">
              No deck selected
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Generate flashcards from a YouTube video’s English transcript first,
              then return here to practice written recall and build your summary.
            </p>
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Go to Generate
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const masteredCount = deck.cards.filter((c) => c.rating === 'mastered').length;
  const partialCount = deck.cards.filter((c) => c.rating === 'partial').length;
  const reviewCount = deck.cards.filter((c) => c.rating === 'review').length;
  const ratedCount = masteredCount + partialCount + reviewCount;
  const typedCount = deck.cards.filter((c) => c.userAnswer.trim().length > 0).length;
  const progressPct = Math.round((ratedCount / deck.cards.length) * 100);
  const videoHref = safeExternalHref(deck.videoUrl);

  const selectCardAt = (index: number) => {
    setCurrentIndex(index);
    setIsFlipped(false);
    setShowHint(false);
  };

  const handleRate = (rating: CardRating) => {
    onUpdateCard(deck.id, currentCard.id, { rating });
    if (currentIndex < deck.cards.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setIsFlipped(false);
      setShowHint(false);
    }
  };

  const handleGenerateSummary = async () => {
    setSummaryError(null);
    setIsSummarizing(true);
    try {
      const response = await fetch('/api/summarize-answers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: deck.title,
          overview: deck.overview,
          transcriptText: deck.transcriptText,
          cards: deck.cards.map((card) => ({
            id: card.id,
            question: card.question,
            referenceAnswer: card.answer,
            concept: card.concept,
            userAnswer: card.userAnswer,
            rating: card.rating,
          })),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        summary?: StudySummary;
      };

      if (!response.ok || !data.summary) {
        setSummaryError(
          data.error || 'Could not generate your summary right now.',
        );
        return;
      }

      onSaveSummary(deck.id, data.summary);
      navigate(`/summary/${deck.id}`);
    } catch {
      setSummaryError(
        'Network error while generating your study summary. Please try again.',
      );
    } finally {
      setIsSummarizing(false);
    }
  };

  return (
    <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
            <span>{deck.topic}</span>
            <span aria-hidden="true">·</span>
            <span>{deck.channel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {deck.transcriptLanguage}
              {deck.transcriptIsAuto ? ' (auto-generated)' : ''}
            </span>
            {videoHref && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={videoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                >
                  Open video
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 truncate">
            {deck.title}
          </h1>
        </div>

        {decks.length > 1 && (
          <div className="shrink-0">
            <label htmlFor="deck-switcher" className="sr-only">
              Switch deck
            </label>
            <select
              id="deck-switcher"
              value={deck.id}
              onChange={(e) => navigate(`/study/${e.target.value}`)}
              className="h-10 px-3 text-sm text-slate-800 bg-white border border-slate-200 rounded-lg focus:border-blue-700 focus:outline-none max-w-[260px]"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-3">
            <span className="font-mono tabular-nums">
              Card {currentIndex + 1} of {deck.cards.length}
            </span>
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span>{masteredCount} mastered</span>
              <span aria-hidden="true">·</span>
              <span>{partialCount} partial</span>
              <span aria-hidden="true">·</span>
              <span>{reviewCount} to review</span>
              <span aria-hidden="true">·</span>
              <span>{typedCount} answered</span>
            </div>
          </div>

          <div
            className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-6"
            aria-label={`Study progress: ${progressPct}% rated`}
          >
            <div
              className="h-full bg-blue-700 transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>

          <div className="card-perspective">
            <div
              className={`card-inner relative grid ${isFlipped ? 'is-flipped' : ''}`}
            >
              <section
                aria-label="Flashcard question"
                className="card-face [grid-area:1/1] bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between min-h-[380px] shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-500 mb-6">
                    <span className="font-medium text-slate-700">
                      {currentCard.concept}
                    </span>
                    <span className="font-mono tabular-nums">
                      Prompt · {currentCard.timestamp}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-[26px] font-medium text-slate-900 leading-snug mb-6">
                    {currentCard.question}
                  </h2>

                  <div>
                    <label
                      htmlFor={`answer-${currentCard.id}`}
                      className="block text-xs font-medium text-slate-600 mb-2"
                    >
                      Your answer (used by Gemini to tailor your study summary)
                    </label>
                    <textarea
                      id={`answer-${currentCard.id}`}
                      value={currentCard.userAnswer}
                      onChange={(e) =>
                        onUpdateCard(deck.id, currentCard.id, {
                          userAnswer: e.target.value,
                        })
                      }
                      placeholder="Write what you remember from the video before flipping…"
                      rows={4}
                      className="w-full p-3.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-700 focus:outline-none resize-y leading-relaxed"
                    />
                  </div>

                  {showHint && currentCard.hint && (
                    <p className="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                      <span className="font-semibold text-slate-800">Hint: </span>
                      {currentCard.hint}
                    </p>
                  )}
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <CircleHelp className="w-3.5 h-3.5" />
                    {showHint ? 'Hide hint' : 'Show hint'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFlipped(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                    Reveal Answer
                  </button>
                </div>
              </section>

              <section
                aria-label="Flashcard reference answer"
                className="card-face card-face-back [grid-area:1/1] bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between min-h-[380px] shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {currentCard.concept}
                    </span>
                    <span className="font-mono tabular-nums">
                      Reference · {currentCard.timestamp}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Reference answer
                    </p>
                    <p className="text-base text-slate-900 leading-relaxed">
                      {currentCard.answer}
                    </p>
                  </div>

                  {currentCard.sourceQuote && (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs font-medium text-slate-500 mb-1">
                        From English transcript ({currentCard.timestamp})
                      </p>
                      <p className="text-xs text-slate-700 italic leading-relaxed">
                        “{currentCard.sourceQuote}”
                      </p>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100">
                    <p className="text-xs font-medium text-slate-500 mb-1">
                      Your written answer
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {currentCard.userAnswer.trim() ||
                        'No answer entered for this card. You can flip back to write one.'}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      How well did your answer match?
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsFlipped(false)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                    >
                      Back to question
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleRate('review')}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        currentCard.rating === 'review'
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
                      }`}
                    >
                      <TriangleAlert className="w-3.5 h-3.5" />
                      Needs Review
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate('partial')}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        currentCard.rating === 'partial'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                      }`}
                    >
                      <CircleHelp className="w-3.5 h-3.5" />
                      Partial
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate('mastered')}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        currentCard.rating === 'mastered'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mastered
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectCardAt(Math.max(0, currentIndex - 1))}
                disabled={currentIndex === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                onClick={() =>
                  selectCardAt(Math.min(deck.cards.length - 1, currentIndex + 1))
                }
                disabled={currentIndex === deck.cards.length - 1}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-xs text-slate-500 hidden sm:inline">
              Shortcuts: Space flips · Left / Right navigate
            </span>
          </div>

          <div className="mt-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                Ready for your answer-based summary?
              </h3>
              <p className="text-xs text-slate-600">
                Gemini will evaluate all {deck.cards.length} cards ({typedCount} written, {ratedCount} rated) against the transcript.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateSummary}
              disabled={isSummarizing}
              className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSummarizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Summarizing…
                </>
              ) : (
                <>
                  Generate Summary
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {summaryError && (
            <div
              role="alert"
              className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
              <p>{summaryError}</p>
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Card Queue</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {ratedCount}/{deck.cards.length}
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {deck.cards.map((card, idx) => {
                const isActive = idx === currentIndex;
                const ratingMeta = getRatingMeta(card.rating);
                const hasAnswer = card.userAnswer.trim().length > 0;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => selectCardAt(idx)}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                      isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-mono tabular-nums text-slate-500">
                        {String(idx + 1).padStart(2, '0')} · {card.timestamp}
                      </span>
                      <span className={`font-medium ${ratingMeta.textClass}`}>
                        {ratingMeta.label}
                      </span>
                    </div>
                    <p
                      className={`text-sm truncate ${
                        isActive
                          ? 'font-semibold text-slate-900'
                          : 'font-medium text-slate-700'
                      }`}
                    >
                      {card.concept}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {hasAnswer ? 'Answer written' : card.question}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTranscript((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>English Transcript</span>
              {showTranscript ? (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              )}
            </button>
            {showTranscript && (
              <div className="px-5 pb-5 pt-2 border-t border-slate-100 max-h-[320px] overflow-y-auto space-y-3">
                {deck.transcriptSegments.length > 0 ? (
                  deck.transcriptSegments.slice(0, 80).map((seg, idx) => (
                    <div key={`${seg.start}-${idx}`} className="text-xs leading-relaxed">
                      <span className="font-mono tabular-nums text-slate-400 mr-2">
                        {formatSegmentTime(seg.start)}
                      </span>
                      <span className="text-slate-700">{seg.text}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {deck.transcriptText}
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
