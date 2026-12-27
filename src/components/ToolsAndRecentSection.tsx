import { ArrowLeftRight, ArrowUpRight, Calculator, CarFront, Clock } from 'lucide-react';
import { formatMoney } from '../utils/currency';
import type { CurrencyCode, Vehicle } from '../types/fleet';
import { SafeImage } from './SafeImage';

interface ToolsAndRecentSectionProps {
  recentlyViewed: Vehicle[];
  currency: CurrencyCode;
  exchangeRate?: number;
  tradeInCreditZmw: number;
  userListingsCount: number;
  showRecentlyViewed: boolean;
  showFinance: boolean;
  showTradeIn: boolean;
  showSell: boolean;
  onSelectVehicle: (car: Vehicle) => void;
  onOpenFinance: () => void;
  onOpenTradeIn: () => void;
  onOpenSell: () => void;
  onClearRecent: () => void;
}

export function ToolsAndRecentSection({
  recentlyViewed,
  currency,
  exchangeRate,
  tradeInCreditZmw,
  userListingsCount,
  showRecentlyViewed,
  showFinance,
  showTradeIn,
  showSell,
  onSelectVehicle,
  onOpenFinance,
  onOpenTradeIn,
  onOpenSell,
  onClearRecent,
}: ToolsAndRecentSectionProps) {
  const showRecentStrip = showRecentlyViewed && recentlyViewed.length > 0;
  const visibleToolCount = (showFinance ? 1 : 0) + (showTradeIn ? 1 : 0) + (showSell ? 1 : 0);

  if (!showRecentStrip && visibleToolCount === 0) {
    return null;
  }

  const toolGridCols =
    visibleToolCount === 1
      ? 'grid-cols-1 max-w-md'
      : visibleToolCount === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-3';

  return (
    <section className="max-w-7xl w-full mx-auto px-4 md:px-6 pb-12 md:pb-16 flex flex-col gap-10">
      {/* Recently Viewed Strip */}
      {showRecentStrip && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-headline text-[18px] font-semibold text-light-on-surface flex items-center gap-2">
              <Clock className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
              <span>Recently Viewed</span>
            </h3>
            <button
              type="button"
              onClick={onClearRecent}
              className="font-label text-[13px] font-medium text-light-on-surface-variant hover:text-light-primary hover:underline cursor-pointer"
            >
              Clear history
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentlyViewed.map((car) => (
              <button
                key={car.id}
                type="button"
                onClick={() => onSelectVehicle(car)}
                className="group flex items-center gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-2.5 text-left hover:border-light-primary transition-colors cursor-pointer"
              >
                <div className="w-20 aspect-video rounded-md overflow-hidden bg-light-surface-container-low shrink-0">
                  <SafeImage
                    src={car.image}
                    alt={car.title}
                    fallbackLabel={car.id}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-title text-[13px] font-semibold text-light-on-surface truncate">
                    {car.shortTitle}
                  </p>
                  <p className="font-mono text-[12px] font-medium text-light-primary tabular-nums mt-0.5">
                    {formatMoney(car.priceZmw, currency, exchangeRate)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Buyer & Seller Tools — Clean Architectural Grid */}
      {visibleToolCount > 0 && (
        <div
          className={`grid ${toolGridCols} divide-y md:divide-y-0 md:divide-x divide-light-outline-variant rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden`}
        >
          {showFinance && (
            <button
              type="button"
              onClick={onOpenFinance}
              className="group p-6 text-left hover:bg-light-surface-container-low/70 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <Calculator className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                  <ArrowUpRight
                    className="w-4 h-4 text-light-on-surface-variant group-hover:text-light-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-headline text-[18px] font-semibold text-light-on-surface pt-1">
                  Finance Calculator
                </h3>
                <p className="font-body text-[14px] leading-relaxed text-light-on-surface-variant">
                  Estimate monthly payments across 12–72 month terms with deposit and rate sliders.
                </p>
              </div>
              <span className="font-label text-[13px] font-semibold text-light-primary group-hover:underline">
                Calculate payments
              </span>
            </button>
          )}

          {showTradeIn && (
            <button
              type="button"
              onClick={onOpenTradeIn}
              className="group p-6 text-left hover:bg-light-surface-container-low/70 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <ArrowLeftRight
                    className="w-5 h-5 text-light-secondary shrink-0"
                    aria-hidden="true"
                  />
                  <ArrowUpRight
                    className="w-4 h-4 text-light-on-surface-variant group-hover:text-light-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-headline text-[18px] font-semibold text-light-on-surface pt-1">
                  Trade-In Estimator
                </h3>
                <p className="font-body text-[14px] leading-relaxed text-light-on-surface-variant">
                  {tradeInCreditZmw > 0
                    ? `Credit applied: ${formatMoney(tradeInCreditZmw, currency, exchangeRate)} toward financing.`
                    : 'Get an instant ZMW trade-in range for your current vehicle and apply it as credit.'}
                </p>
              </div>
              <span className="font-label text-[13px] font-semibold text-light-primary group-hover:underline">
                Estimate value
              </span>
            </button>
          )}

          {showSell && (
            <button
              type="button"
              onClick={onOpenSell}
              className="group p-6 text-left hover:bg-light-surface-container-low/70 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <CarFront className="w-5 h-5 text-brand-emerald shrink-0" aria-hidden="true" />
                  <ArrowUpRight
                    className="w-4 h-4 text-light-on-surface-variant group-hover:text-light-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-headline text-[18px] font-semibold text-light-on-surface pt-1">
                  Sell Your Car
                </h3>
                <p className="font-body text-[14px] leading-relaxed text-light-on-surface-variant">
                  {userListingsCount > 0
                    ? `Manage your ${userListingsCount} submitted listing${userListingsCount === 1 ? '' : 's'} or send another request.`
                    : 'Upload photos and send your vehicle to our team for review and live listing.'}
                </p>
              </div>
              <span className="font-label text-[13px] font-semibold text-light-primary group-hover:underline">
                Submit a car
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
