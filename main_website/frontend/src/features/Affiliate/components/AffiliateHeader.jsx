import React from 'react';
import { ArrowLeft } from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';

export function navigateSpa(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export default function AffiliateHeader({ theme, toggleTheme, rightActions = null }) {
  return (
    <header className="relative z-20 flex justify-between items-center w-full px-4 sm:px-8 h-20 sticky top-0 bg-surface-container-lowest/90 border-b border-outline-variant shadow-xs backdrop-blur-md">
      <div className="flex items-center gap-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigateSpa('/');
          }}
          className="flex items-center gap-2 group"
        >
          <img
            alt="AlignGrad Logo"
            className="h-10 sm:h-12 w-auto object-contain transition-transform group-hover:scale-102"
            src={theme === 'dark' ? '/a_g_logo_dark.webp' : '/a_g_logo.webp'}
          />
        </a>
        <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
          Affiliate Program
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {rightActions}
        <button
          type="button"
          onClick={() => navigateSpa('/')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-on-surface bg-surface-container/90 border border-outline-variant hover:bg-surface-container-high transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-primary" />
          <span>Home</span>
        </button>
        <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
      </div>
    </header>
  );
}
