import type { StudyDeck, StudySummary } from '../types';

const STORAGE_KEY = 'cardfolio_decks_v1';

export function loadDecks(): StudyDeck[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudyDeck[]) : [];
  } catch {
    return [];
  }
}

export function saveDecks(decks: StudyDeck[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportDeckSummaryMarkdown(
  deck: StudyDeck,
  summary: StudySummary | null,
): string {
  const lines: string[] = [];
  lines.push(`# ${deck.title}`);
  lines.push('');
  lines.push(`- **Topic:** ${deck.topic}`);
  lines.push(`- **Source:** ${deck.channel}${deck.videoUrl ? ` (${deck.videoUrl})` : ''}`);
  lines.push(`- **Transcript:** ${deck.transcriptLanguage}${deck.transcriptIsAuto ? ' (auto-generated)' : ''}`);
  lines.push(`- **Cards:** ${deck.cards.length}`);
  lines.push('');

  if (summary) {
    lines.push('## Personalized Study Summary');
    lines.push('');
    lines.push(summary.executiveSummary);
    lines.push('');
    lines.push(`**Key takeaway:** ${summary.overallTakeaway}`);
    lines.push('');

    if (summary.strengths.length > 0) {
      lines.push('### Strong Concepts');
      lines.push('');
      for (const item of summary.strengths) {
        lines.push(`- **${item.concept}:** ${item.observation}`);
      }
      lines.push('');
    }

    if (summary.gapsAndMisconceptions.length > 0) {
      lines.push('### Gaps & Misconceptions');
      lines.push('');
      for (const item of summary.gapsAndMisconceptions) {
        lines.push(`- **${item.concept}:** ${item.issue} *Correction:* ${item.correction}`);
      }
      lines.push('');
    }

    if (summary.nextSteps.length > 0) {
      lines.push('### Next Steps');
      lines.push('');
      summary.nextSteps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
      lines.push('');
    }
  }

  lines.push('## Flashcards & Answers');
  lines.push('');
  deck.cards.forEach((card, idx) => {
    const fb = summary?.cardFeedback.find((item) => item.id === card.id);
    lines.push(`### ${idx + 1}. ${card.question}`);
    lines.push('');
    lines.push(`- **Concept:** ${card.concept} (${card.timestamp})`);
    lines.push(`- **Your answer:** ${card.userAnswer.trim() || '(No answer entered)'}`);
    lines.push(`- **Reference answer:** ${card.answer}`);
    lines.push(`- **Self-rating:** ${card.rating}`);
    if (fb) {
      lines.push(`- **Feedback (${fb.verdict}):** ${fb.feedback}`);
    }
    lines.push('');
  });

  return lines.join('\n');
}
