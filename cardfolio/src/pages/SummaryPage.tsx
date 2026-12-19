import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { exportDeckSummaryMarkdown } from '../lib/storage';
import { formatSegmentTime, safeExternalHref } from '../lib/youtube';
import type { AnswerVerdict, StudyDeck, StudySummary } from '../types';

const EMPTY_SUMMARY_IMAGE = '/src/assets/images/empty_summary_notes_1797662202879.jpg';

interface SummaryPageProps {
  decks: StudyDeck[];
  activeDeckId: string | null;
  onSelectDeck: (deckId: string) => void;
  onSaveSummary: (deckId: string, summary: StudySummary) => void;
}

function getVerdictTextClass(verdict: AnswerVerdict): string {
  switch (verdict) {
    case 'Accurate':
      return 'text-emerald-700';
    case 'Partial':
      return 'text-amber-700';
    case 'Needs Review':
      return 'text-rose-700';
    default:
      return 'text-slate-500';
  }
}

export function SummaryPage({
  decks,
  activeDeckId,
  onSelectDeck,
  onSaveSummary,
}: SummaryPageProps) {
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

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  useEffect(() => {
    if (deck && deck.id !== activeDeckId) {
      onSelectDeck(deck.id);
    }
    setError(null);
  }, [deck?.id]);

  if (!deck) {
    return (
      <div className="max-w-[960px] mx-auto px-5 sm:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-2 items-stretch">
          <div className="min-h-[220px] md:min-h-[300px]">
            <SafeImage
              src={EMPTY_SUMMARY_IMAGE}
              alt="Open white study journal beside a cobalt blue pen on a pale stone desk"
              fallbackLabel="Personalized study summary"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-8 sm:p-10 flex flex-col justify-center">
            <h1 className="font-display text-3xl font-semibold text-slate-900 mb-3">
              No summary yet
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Create a flashcard deck from a YouTube video, answer the questions in
              your own words, and generate a personalized summary here.
            </p>
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                Create Your First Deck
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
  const answeredCount = deck.cards.filter(
    (c) => c.userAnswer.trim().length > 0,
  ).length;
  const videoHref = safeExternalHref(deck.videoUrl);

  const handleGenerateOrRefresh = async () => {
    setError(null);
    setIsGenerating(true);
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
        setError(data.error || 'Could not generate the summary right now.');
        return;
      }

      onSaveSummary(deck.id, data.summary);
    } catch {
      setError('Network error while contacting the server. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadMarkdown = () => {
    const markdown = exportDeckSummaryMarkdown(deck, deck.summary);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeSlug = deck.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50);
    link.download = `${safeSlug || 'cardfolio-study-summary'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(deck.transcriptText);
      setCopiedTranscript(true);
      setTimeout(() => setCopiedTranscript(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <div className="max-w-[1060px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
            <span>{deck.topic}</span>
            <span aria-hidden="true">·</span>
            <span>{deck.channel}</span>
            {deck.summary && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Updated {new Date(deck.summary.generatedAt).toLocaleDateString()}
                </span>
              </>
            )}
            {videoHref && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={videoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline no-print"
                >
                  Open video
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-900 leading-tight">
            {deck.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          {decks.length > 1 && (
            <select
              aria-label="Switch deck"
              value={deck.id}
              onChange={(e) => navigate(`/summary/${e.target.value}`)}
              className="h-9 px-3 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:border-blue-700 focus:outline-none max-w-[200px]"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => navigate(`/study/${deck.id}`)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Study
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Notes
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      <section className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 print-surface">
          <p className="text-xs text-slate-500 mb-1">Written Answers</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {answeredCount}/{deck.cards.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 print-surface">
          <p className="text-xs text-slate-500 mb-1">Mastered</p>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {masteredCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 print-surface">
          <p className="text-xs text-slate-500 mb-1">Partial Recall</p>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums">
            {partialCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 print-surface">
          <p className="text-xs text-slate-500 mb-1">Needs Review</p>
          <p className="text-2xl font-semibold text-rose-700 font-mono tabular-nums">
            {reviewCount}
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 p-3.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-sm text-rose-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
          <p>{error}</p>
        </div>
      )}

      {!deck.summary ? (
        <section className="mt-8 bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center print-surface">
          <h2 className="font-display text-2xl font-semibold text-slate-900 mb-2">
            Generate your personalized summary
          </h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed mb-6">
            Gemini will compare your written answers and self-ratings across all{' '}
            {deck.cards.length} flashcards against the English YouTube transcript to
            identify what you know well and what to review next.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleGenerateOrRefresh}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Summary…
                </>
              ) : (
                <>
                  Generate Summary from Answers
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/study/${deck.id}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Answer More Cards First
            </button>
          </div>
        </section>
      ) : (
        <div className="mt-8 space-y-10">
          <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-surface">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Personalized Summary
              </h2>
              <button
                type="button"
                onClick={handleGenerateOrRefresh}
                disabled={isGenerating}
                className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Regenerate Summary
              </button>
            </div>

            <p className="text-base text-slate-800 leading-relaxed max-w-3xl mb-5">
              {deck.summary.executiveSummary}
            </p>

            {deck.summary.overallTakeaway && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs font-medium text-slate-500 mb-1">
                  Core takeaway to keep
                </p>
                <p className="text-sm font-medium text-slate-900 leading-relaxed">
                  {deck.summary.overallTakeaway}
                </p>
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white border border-slate-200 rounded-xl p-6 print-surface">
              <h3 className="font-display text-xl font-semibold text-slate-900 mb-4">
                Strong Concepts
              </h3>
              {deck.summary.strengths.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Write answers to a few flashcards and regenerate to highlight your strongest concepts.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {deck.summary.strengths.map((item, idx) => (
                    <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-emerald-800 mb-1">
                        {item.concept}
                      </p>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {item.observation}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 print-surface">
              <h3 className="font-display text-xl font-semibold text-slate-900 mb-4">
                Gaps & Misconceptions
              </h3>
              {deck.summary.gapsAndMisconceptions.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No major gaps identified across your answered flashcards.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {deck.summary.gapsAndMisconceptions.map((item, idx) => (
                    <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-sm font-semibold text-rose-800 mb-1">
                        {item.concept}
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed mb-1">
                        {item.issue}
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        <span className="font-medium text-slate-700">
                          From transcript:{' '}
                        </span>
                        {item.correction}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {deck.summary.nextSteps.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print-surface">
              <h3 className="font-display text-xl font-semibold text-slate-900 mb-4">
                Recommended Next Steps
              </h3>
              <ol className="space-y-3">
                {deck.summary.nextSteps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                  >
                    <span className="font-mono tabular-nums text-xs font-medium text-blue-700 mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-surface">
            <div className="px-6 py-5 border-b border-slate-200">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Answer-by-Answer Review
              </h3>
            </div>
            <div className="divide-y divide-slate-200">
              {deck.cards.map((card, idx) => {
                const feedback = deck.summary?.cardFeedback.find(
                  (f) => f.id === card.id,
                );
                const verdict = feedback?.verdict ?? 'Skipped';
                return (
                  <article key={card.id} className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                      <span className="font-mono tabular-nums text-slate-500">
                        {String(idx + 1).padStart(2, '0')} · {card.concept} ·{' '}
                        {card.timestamp}
                      </span>
                      <span
                        className={`font-semibold ${getVerdictTextClass(verdict)}`}
                      >
                        {verdict}
                      </span>
                    </div>

                    <h4 className="text-base font-semibold text-slate-900 mb-4">
                      {card.question}
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                        <p className="text-xs font-medium text-slate-500 mb-1">
                          Your answer
                        </p>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {card.userAnswer.trim() || '(Skipped — no answer entered)'}
                        </p>
                      </div>
                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                        <p className="text-xs font-medium text-slate-500 mb-1">
                          Reference answer
                        </p>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {card.answer}
                        </p>
                      </div>
                    </div>

                    {feedback && (
                      <p className="text-sm text-slate-700 leading-relaxed">
                        <span className="font-medium text-slate-900">
                          Feedback:{' '}
                        </span>
                        {feedback.feedback}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <section className="mt-10 bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="px-6 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer"
          >
            {showTranscript ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
            Source English Transcript
          </button>
          <button
            type="button"
            onClick={handleCopyTranscript}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            {copiedTranscript ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Text
              </>
            )}
          </button>
        </div>
        {showTranscript && (
          <div className="px-6 pb-6 pt-3 border-t border-slate-100 max-h-[380px] overflow-y-auto space-y-3">
            {deck.transcriptSegments.length > 0 ? (
              deck.transcriptSegments.map((seg, idx) => (
                <p key={`${seg.start}-${idx}`} className="text-xs leading-relaxed">
                  <span className="font-mono tabular-nums text-slate-400 mr-2.5">
                    {formatSegmentTime(seg.start)}
                  </span>
                  <span className="text-slate-700">{seg.text}</span>
                </p>
              ))
            ) : (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {deck.transcriptText}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
