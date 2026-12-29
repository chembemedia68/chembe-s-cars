import { ShoppingBag, User } from 'lucide-react';
import type { PublicUser } from '../types/fleet';

interface HeaderProps {
  reservedCount: number;
  currentUser: PublicUser | null;
  activeSection: string;
  onOpenCart: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

const NAV_ITEMS = [
  { id: 'fleet', label: 'Inventory', href: '#fleet' },
  { id: 'why-chembes-cars', label: 'Why Us', href: '#why-chembes-cars' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export function Header({
  reservedCount,
  currentUser,
  activeSection,
  onOpenCart,
  onOpenAuth,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Uploaded Chembe's Cars Logo */}
          <a
            href="#top"
            className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
          >
            <img
              src="/assets/aistudio/c9c73a36-96dc-4a14-80dc-987914c85b42_4fb4c84c.png"
              alt="Chembe's Cars"
              className="h-11 sm:h-[52px] w-auto object-contain shrink-0 mix-blend-multiply"
            />
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 lg:gap-8"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`font-label text-[14px] leading-5 font-medium transition-colors duration-150 whitespace-nowrap shrink-0 underline-offset-[6px] hover:text-light-primary ${
                    isActive
                      ? 'text-light-primary font-semibold underline decoration-light-secondary-container decoration-2'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open reserved vehicles bag (${reservedCount} reserved)`}
              className="relative inline-flex items-center justify-center gap-2 w-10 h-10 sm:w-auto sm:h-10 sm:px-3.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <ShoppingBag className="w-4 h-4 shrink-0 text-light-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Reserved</span>
              {reservedCount > 0 ? (
                <span
                  aria-live="polite"
                  className="absolute -top-1.5 -right-1.5 sm:static inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-mono text-[11px] font-semibold tabular-nums"
                >
                  {reservedCount}
                </span>
              ) : (
                <span
                  aria-live="polite"
                  className="hidden sm:inline font-mono text-[12px] text-light-on-surface-variant tabular-nums"
                >
                  0
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 h-10 rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold transition-colors duration-150 hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[96px] sm:max-w-[140px] truncate">
                {currentUser ? currentUser.name : 'Sign In'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Section Strip (compact single row, under 15% sticky budget combined) */}
      <nav
        aria-label="Section navigation"
        className="md:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-4 py-2 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              className={`font-label text-[12px] leading-4 font-semibold shrink-0 whitespace-nowrap py-0.5 transition-colors ${
                isActive
                  ? 'text-light-primary underline underline-offset-4 decoration-light-secondary-container decoration-2'
                  : 'text-light-on-surface-variant hover:text-light-primary'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </>
  );
}
