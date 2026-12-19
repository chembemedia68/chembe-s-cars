import { ArrowLeftRight, Calculator, CarFront, Clock } from 'lucide-react';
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
    <section className="max-w-7xl w-full mx-auto px-4 md:px-6 pb-8 md:pb-12 flex flex-col gap-6 md:gap-8">
      {/* Recently Viewed Vehicles */}
      {showRecentStrip && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-headline text-[18px] leading-6 font-semibold text-light-on-surface flex items-center gap-2">
              <Clock className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
              <span>Recently Viewed</span>
            </h3>
            <button
              type="button"
              onClick={onClearRecent}
              className="font-label text-[12px] font-semibold text-light-on-surface-variant hover:text-light-primary hover:underline cursor-pointer"
            >
              Clear history
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentlyViewed.map((car) => (
              <button
                key={car.id}
                type="button"
                onClick={() => onSelectVehicle(car)}
                className="flex items-center gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-2.5 text-left hover:border-light-primary hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="w-16 h-12 rounded-lg overflow-hidden bg-light-surface-container-low shrink-0">
                  <SafeImage
                    src={car.image}
                    alt={car.title}
                    fallbackLabel={car.id}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-title text-[13px] font-semibold text-light-on-surface truncate">
                    {car.shortTitle}
                  </p>
                  <p className="font-mono text-[12px] font-semibold text-light-primary tabular-nums">
                    {formatMoney(car.priceZmw, currency, exchangeRate)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Buyer & Seller Tools */}
      {visibleToolCount > 0 && (
        <div className={`grid ${toolGridCols} gap-4 items-stretch`}>
          {showFinance && (
            <button
              type="button"
              onClick={onOpenFinance}
              className="h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 text-left hover:border-light-primary hover:shadow-sm transition-all flex flex-col gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Calculator className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="font-headline text-[16px] font-semibold text-light-on-surface">
                  Finance Calculator
                </span>
              </div>
              <p className="font-body text-[13px] leading-relaxed text-light-on-surface-variant">
                Estimate monthly payments across 12–72 month terms with deposit and rate sliders.
              </p>
            </button>
          )}

          {showTradeIn && (
            <button
              type="button"
              onClick={onOpenTradeIn}
              className="h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 text-left hover:border-light-primary hover:shadow-sm transition-all flex flex-col gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <ArrowLeftRight
                  className="w-5 h-5 text-light-secondary shrink-0"
                  aria-hidden="true"
                />
                <span className="font-headline text-[16px] font-semibold text-light-on-surface">
                  Trade-In Estimator
                </span>
              </div>
              <p className="font-body text-[13px] leading-relaxed text-light-on-surface-variant">
                {tradeInCreditZmw > 0
                  ? `Credit applied: ${formatMoney(tradeInCreditZmw, currency, exchangeRate)} toward financing.`
                  : 'Get an instant ZMW trade-in range for your current vehicle and apply it as credit.'}
              </p>
            </button>
          )}

          {showSell && (
            <button
              type="button"
              onClick={onOpenSell}
              className="h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 text-left hover:border-light-primary hover:shadow-sm transition-all flex flex-col gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <CarFront className="w-5 h-5 text-brand-emerald shrink-0" aria-hidden="true" />
                <span className="font-headline text-[16px] font-semibold text-light-on-surface">
                  Sell Your Car
                </span>
              </div>
              <p className="font-body text-[13px] leading-relaxed text-light-on-surface-variant">
                {userListingsCount > 0
                  ? `Manage your ${userListingsCount} submitted listing${userListingsCount === 1 ? '' : 's'} or post another.`
                  : 'Submit your vehicle details to publish a listing directly in the fleet preview.'}
              </p>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
