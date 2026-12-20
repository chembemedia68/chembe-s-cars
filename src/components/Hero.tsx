import { ArrowRight } from 'lucide-react';
import { HERO_SHOWROOM_URL } from '../data/fleetData';
import { SafeImage } from './SafeImage';

interface HeroProps {
  isSignedIn: boolean;
  onOpenSignup: () => void;
}

export function Hero({ isSignedIn, onOpenSignup }: HeroProps) {
  return (
    <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        {/* Visual column first on mobile (matches Stitch mobile), right on desktop (matches Stitch desktop) */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="rounded-xl md:rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container-low shadow-md aspect-video">
            <SafeImage
              src={HERO_SHOWROOM_URL}
              alt="Chembe's Cars Lusaka sunlit showroom featuring a deep blue SUV"
              fallbackLabel="Lusaka Flagship Showroom · Great East Road"
              className="w-full h-full object-cover"
              loading="eager"
              decoding="sync"
            />
          </div>
        </div>

        {/* Copy column */}
        <div className="order-2 lg:order-1 lg:col-span-6 flex flex-col gap-4 md:gap-6">
          <h1 className="font-display text-[32px] leading-[38px] tracking-[-0.25px] sm:text-[42px] sm:leading-[48px] lg:text-[48px] lg:leading-[54px] lg:tracking-[-0.5px] font-bold text-light-on-surface text-balance">
            Drive Your Dream in Zambia
          </h1>

          <p className="font-body text-[14px] leading-[21px] md:text-[16px] md:leading-[24px] text-light-on-surface-variant max-w-[60ch] text-pretty">
            Buy, sell, or trade inspected vehicles online with live yard availability across Lusaka,
            Ndola, and Kitwe. Reserve instantly in ZMW with verified paperwork.
          </p>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3 md:gap-4 pt-1">
            <a
              href="#fleet"
              className="inline-flex items-center justify-center gap-2 px-4 md:px-6 py-2.5 min-h-[44px] md:min-h-[48px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold transition-colors duration-150 hover:bg-light-primary-container whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <span className="sm:hidden">Browse Fleet</span>
              <span className="hidden sm:inline">Browse Live Fleet</span>
              <ArrowRight className="w-[18px] h-[18px] hidden sm:inline shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onOpenSignup}
              className="inline-flex items-center justify-center gap-2 px-4 md:px-6 py-2.5 min-h-[44px] md:min-h-[48px] rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[14px] font-semibold transition-colors duration-150 hover:bg-brand-gold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              {isSignedIn ? (
                <span>My Account</span>
              ) : (
                <>
                  <span className="sm:hidden">Sign Up</span>
                  <span className="hidden sm:inline">Create Buyer Account</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 md:pt-5 border-t border-light-outline-variant mt-1">
            <div className="flex flex-col">
              <span className="font-headline text-[20px] md:text-[24px] leading-tight font-semibold text-light-primary tabular-nums">
                140-Pt
              </span>
              <span className="font-body text-[12px] md:text-[14px] leading-5 text-light-on-surface-variant">
                Road inspection
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-[20px] md:text-[24px] leading-tight font-semibold text-light-primary tabular-nums">
                24 hrs
              </span>
              <span className="font-body text-[12px] md:text-[14px] leading-5 text-light-on-surface-variant">
                RTSA title transfer
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-[20px] md:text-[24px] leading-tight font-semibold text-light-primary tabular-nums">
                100%
              </span>
              <span className="font-body text-[12px] md:text-[14px] leading-5 text-light-on-surface-variant">
                Live yard stock
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
