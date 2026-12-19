import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface LayoutProps {
  children: ReactNode;
  activeDeckId: string | null;
}

export function Layout({ children, activeDeckId }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const isGenerate = location.pathname === '/';
  const isStudy = location.pathname.startsWith('/study');
  const isSummary = location.pathname.startsWith('/summary');

  const studyPath = activeDeckId ? `/study/${activeDeckId}` : '/study';
  const summaryPath = activeDeckId ? `/summary/${activeDeckId}` : '/summary';

  const handleNewDeck = () => {
    navigate('/', { state: { focusInput: Date.now() } });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
        <div className="max-w-[1180px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Cardfolio
          </Link>

          <nav
            aria-label="Primary"
            className="flex items-center gap-6 sm:gap-8 text-sm font-medium"
          >
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                isGenerate
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Generate
            </Link>
            <Link
              to={studyPath}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                isStudy
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Study
            </Link>
            <Link
              to={summaryPath}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                isSummary
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Summary
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewDeck}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Deck
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white mt-16 no-print">
        <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-slate-700 text-sm">
              Cardfolio
            </span>
            <span aria-hidden="true">·</span>
            <span>English YouTube transcripts to active-recall flashcards</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-slate-900 transition-colors">
              Generate
            </Link>
            <Link to={studyPath} className="hover:text-slate-900 transition-colors">
              Study
            </Link>
            <Link to={summaryPath} className="hover:text-slate-900 transition-colors">
              Summary
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
