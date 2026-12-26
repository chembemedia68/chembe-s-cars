import { ArrowRight } from 'lucide-react';
import { HERO_SHOWROOM_URL } from '../data/fleetData';
import { SafeImage } from './SafeImage';

interface HeroProps {
  isSignedIn: boolean;
  onOpenSignup: () => void;
}

export function Hero({ isSignedIn, onOpenSignup }: HeroProps) {
  return (
    <section className="relative bg-light-inverse-surface overflow-hidden">
      {/* Full-bleed golden-hour showroom photography */}
      <div className="relative min-h-[460px] sm:min-h-[520px] lg:min-h-[600px] flex flex-col justify-between">
        <SafeImage
          src={HERO_SHOWROOM_URL}
          alt="Chembe's Cars Lusaka flagship glass showroom at golden hour with a deep navy SUV"
          fallbackLabel="Lusaka Flagship Showroom · Great East Road"
          className="absolute inset-0 w-full h-full object-cover object-center sm:object-[68%_center]"
          loading="eager"
          decoding="sync"
        />

        {/* Measured multi-stop editorial contrast scrim for guaranteed AA legibility */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#071225]/94 via-[#071225]/76 to-[#071225]/52 sm:bg-gradient-to-r sm:from-[#071225]/90 sm:via-[#071225]/62 sm:to-[#071225]/15"
          aria-hidden="true"
        />

        {/* Primary hero copy */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 md:px-6 pt-12 pb-10 sm:py-20 lg:py-24 flex-1 flex items-center">
          <div className="max-w-xl flex flex-col gap-4 sm:gap-5">
            <p className="font-label text-[13px] font-semibold text-light-secondary-container tracking-[0.02em]">
              Lusaka · Kitwe · Ndola — Verified Zambian Dealer
            </p>

            <h1 className="font-display text-[34px] leading-[1.08] sm:text-[48px] lg:text-[60px] tracking-[-0.025em] font-bold text-white text-balance">
              Drive your next car with total confidence.
            </h1>

            <p className="font-body text-[15px] leading-[1.58] sm:text-[17px] text-white/90 max-w-[48ch] text-pretty">
              Inspected SUVs and 4×4 pickups ready across our Zambian yards. Clear Kwacha pricing,
              instant online holds, and verified ZRA &amp; RTSA paperwork.
            </p>

            <div className="flex items-center gap-2.5 sm:gap-3 pt-2">
              <a
                href="#fleet"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3 min-h-[46px] sm:min-h-[48px] rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[13px] sm:text-[14px] font-semibold transition-colors duration-150 hover:bg-[#FFC645] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#071225]"
              >
                <span>Browse Live Fleet</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={onOpenSignup}
                className="inline-flex items-center justify-center px-4 sm:px-6 py-3 min-h-[46px] sm:min-h-[48px] rounded-lg bg-white/15 backdrop-blur-sm border border-white/35 text-white font-label text-[13px] sm:text-[14px] font-semibold transition-colors duration-150 hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {isSignedIn ? 'My Account' : 'Create Account'}
              </button>
            </div>
          </div>
        </div>

        {/* Full-width hairline trust strip anchored to bottom edge */}
        <div className="relative z-10 border-t border-white/15 bg-[#071225]/55 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 grid grid-cols-3 gap-4 sm:gap-8">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
              <span className="font-mono text-[18px] sm:text-[22px] font-semibold text-white tabular-nums">
                140-pt
              </span>
              <span className="font-body text-[12px] sm:text-[13px] text-white/75">
                Road &amp; chassis inspection
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 sm:border-l sm:border-white/15 sm:pl-8">
              <span className="font-mono text-[18px] sm:text-[22px] font-semibold text-white tabular-nums">
                24 hrs
              </span>
              <span className="font-body text-[12px] sm:text-[13px] text-white/75">
                RTSA title transfer
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 sm:border-l sm:border-white/15 sm:pl-8">
              <span className="font-mono text-[18px] sm:text-[22px] font-semibold text-white tabular-nums">
                10 prov.
              </span>
              <span className="font-body text-[12px] sm:text-[13px] text-white/75">
                Nationwide carrier delivery
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
