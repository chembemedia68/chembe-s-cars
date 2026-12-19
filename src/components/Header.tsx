import { ShoppingCart, User } from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/fleetData';
import type { PublicUser } from '../types/fleet';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  reservedCount: number;
  currentUser: PublicUser | null;
  activeSection: string;
  onOpenCart: () => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

const NAV_ITEMS = [
  { id: 'fleet', label: 'Fleet', href: '#fleet' },
  { id: 'why-chembes-cars', label: "Why Chembe's Cars", href: '#why-chembes-cars' },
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
      {/* Primary Header & Navigation */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-sm border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 md:py-3.5 flex items-center justify-between gap-3 md:gap-8">
          <a
            href="#top"
            className="flex items-center gap-2 md:gap-3 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-lg"
          >
            <SafeImage
              src={BRAND_LOGO_URL}
              alt="Chembe's Cars Zambia Marketplace Logo"
              variant="logo"
              className="h-9 w-auto md:h-12 object-contain shrink-0"
            />
            <div className="flex flex-col">
              <span className="font-title text-[16px] leading-tight font-semibold text-light-primary whitespace-nowrap">
                Chembe&#39;s Cars
              </span>
              <span className="font-label text-[12px] leading-4 font-semibold text-light-on-surface-variant hidden md:block whitespace-nowrap">
                Zambia Marketplace
              </span>
            </div>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-8"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className={`font-label text-[14px] leading-5 tracking-[0.1px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 underline-offset-4 hover:text-light-primary hover:underline ${
                    isActive ? 'text-light-primary underline' : 'text-light-on-surface'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open reserved vehicles bag (${reservedCount} reserved)`}
              className="relative inline-flex items-center justify-center gap-2 w-10 h-10 md:w-auto md:h-auto md:px-4 md:py-2 md:min-h-[44px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[14px] font-semibold hover:bg-light-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <ShoppingCart className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Reserved</span>
              <span
                aria-live="polite"
                className="absolute -top-1.5 -right-1.5 md:static inline-flex items-center justify-center min-w-[18px] h-[18px] md:min-w-6 md:h-6 px-1 md:px-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-[11px] md:text-[12px] font-semibold tabular-nums"
              >
                {reservedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="inline-flex items-center justify-center gap-1.5 md:gap-2 px-3 md:px-5 py-2 min-h-[40px] md:min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[12px] md:text-[14px] font-semibold transition-colors duration-150 hover:bg-light-primary-container whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <User className="w-4 h-4 md:w-[18px] md:h-[18px] shrink-0" aria-hidden="true" />
              <span className="max-w-[96px] md:max-w-[140px] truncate">
                {currentUser ? currentUser.name : (
                  <>
                    <span className="md:hidden">Sign In</span>
                    <span className="hidden md:inline">Sign In / Sign Up</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Quick Section Nav */}
      <nav
        aria-label="Section navigation"
        className="lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-4 py-2 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              className={`font-label text-[12px] leading-4 font-semibold shrink-0 whitespace-nowrap py-0.5 transition-colors ${
                isActive ? 'text-light-primary underline underline-offset-4' : 'text-light-on-surface-variant hover:text-light-primary'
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
