import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { loadDecks, saveDecks } from './lib/storage';
import { GeneratePage } from './pages/GeneratePage';
import { StudyPage } from './pages/StudyPage';
import { SummaryPage } from './pages/SummaryPage';
import type { CardRating, StudyDeck, StudySummary } from './types';

export default function App() {
  const [decks, setDecks] = useState<StudyDeck[]>(() => loadDecks());
  const [activeDeckId, setActiveDeckId] = useState<string | null>(() => {
    const initial = loadDecks();
    return initial[0]?.id ?? null;
  });

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  const handleCreateDeck = useCallback((deck: StudyDeck) => {
    setDecks((prev) => [deck, ...prev]);
    setActiveDeckId(deck.id);
  }, []);

  const handleDeleteDeck = useCallback((deckId: string) => {
    setDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      setActiveDeckId((current) =>
        current === deckId ? (next[0]?.id ?? null) : current,
      );
      return next;
    });
  }, []);

  const handleUpdateCard = useCallback(
    (
      deckId: string,
      cardId: string,
      patch: { userAnswer?: string; rating?: CardRating },
    ) => {
      setDecks((prev) =>
        prev.map((deck) => {
          if (deck.id !== deckId) return deck;
          return {
            ...deck,
            updatedAt: new Date().toISOString(),
            cards: deck.cards.map((card) =>
              card.id === cardId ? { ...card, ...patch } : card,
            ),
          };
        }),
      );
    },
    [],
  );

  const handleSaveSummary = useCallback((deckId: string, summary: StudySummary) => {
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? { ...deck, summary, updatedAt: new Date().toISOString() }
          : deck,
      ),
    );
  }, []);

  return (
    <BrowserRouter>
      <Layout activeDeckId={activeDeckId}>
        <Routes>
          <Route
            path="/"
            element={
              <GeneratePage
                decks={decks}
                onCreateDeck={handleCreateDeck}
                onDeleteDeck={handleDeleteDeck}
              />
            }
          />
          <Route
            path="/study"
            element={
              <StudyPage
                decks={decks}
                activeDeckId={activeDeckId}
                onSelectDeck={setActiveDeckId}
                onUpdateCard={handleUpdateCard}
                onSaveSummary={handleSaveSummary}
              />
            }
          />
          <Route
            path="/study/:deckId"
            element={
              <StudyPage
                decks={decks}
                activeDeckId={activeDeckId}
                onSelectDeck={setActiveDeckId}
                onUpdateCard={handleUpdateCard}
                onSaveSummary={handleSaveSummary}
              />
            }
          />
          <Route
            path="/summary"
            element={
              <SummaryPage
                decks={decks}
                activeDeckId={activeDeckId}
                onSelectDeck={setActiveDeckId}
                onSaveSummary={handleSaveSummary}
              />
            }
          />
          <Route
            path="/summary/:deckId"
            element={
              <SummaryPage
                decks={decks}
                activeDeckId={activeDeckId}
                onSelectDeck={setActiveDeckId}
                onSaveSummary={handleSaveSummary}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
