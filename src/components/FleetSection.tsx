import { useState } from 'react';
import {
  Bookmark,
  Car,
  Check,
  ChevronDown,
  Heart,
  Images,
  MessageCircle,
  Scale,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { formatKm, formatMoney } from '../utils/currency';
import type {
  CurrencyCode,
  FuelFilter,
  SortOption,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
  YardLocation,
} from '../types/fleet';
import { SafeImage } from './SafeImage';

interface FleetSectionProps {
  vehicles: Vehicle[];
  totalCount: number;
  category: VehicleCategory;
  yard: YardLocation;
  searchQuery: string;
  currency: CurrencyCode;
  exchangeRate?: number;
  showCurrencySwitcher: boolean;
  showCompare: boolean;
  showFavorites: boolean;
  sortBy: SortOption;
  fuelFilter: FuelFilter;
  maxPriceZmw: number;
  savedOnly: boolean;
  favoriteIds: string[];
  compareIds: string[];
  getVehicleStatus: (id: string) => VehicleStatus;
  onCategoryChange: (cat: VehicleCategory) => void;
  onYardChange: (yard: YardLocation) => void;
  onSearchChange: (q: string) => void;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onSortChange: (sort: SortOption) => void;
  onFuelChange: (fuel: FuelFilter) => void;
  onMaxPriceChange: (price: number) => void;
  onSavedOnlyChange: (saved: boolean) => void;
  onResetFilters: () => void;
  onToggleReserve: (vehicle: Vehicle) => void;
  onToggleFavorite: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onDeleteUserListing: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onRequestTestDrive: (vehicle: Vehicle) => void;
  onSaveCurrentSearch?: () => void;
}

const CATEGORY_OPTIONS: Array<{ value: VehicleCategory; label: string; mobileLabel: string }> = [
  { value: 'all', label: 'All Fleet', mobileLabel: 'All' },
  { value: 'Pickup 4x4', label: 'Pickup 4x4', mobileLabel: 'Pickup 4x4' },
  { value: 'SUV', label: 'SUV', mobileLabel: 'SUV' },
];

const YARD_OPTIONS: Array<{ value: YardLocation; label: string }> = [
  { value: 'all', label: 'All Yards' },
  { value: 'Lusaka', label: 'Lusaka' },
  { value: 'Kitwe', label: 'Kitwe' },
  { value: 'Ndola', label: 'Ndola' },
];

const MAX_PRICE_OPTIONS = [
  { value: 2000000, label: 'Any price' },
  { value: 500000, label: 'Up to ZMW 500k' },
  { value: 850000, label: 'Up to ZMW 850k' },
  { value: 1200000, label: 'Up to ZMW 1.2M' },
];

export function FleetSection({
  vehicles,
  totalCount,
  category,
  yard,
  searchQuery,
  currency,
  exchangeRate,
  showCurrencySwitcher,
  showCompare,
  showFavorites,
  sortBy,
  fuelFilter,
  maxPriceZmw,
  savedOnly,
  favoriteIds,
  compareIds,
  getVehicleStatus,
  onCategoryChange,
  onYardChange,
  onSearchChange,
  onCurrencyChange,
  onSortChange,
  onFuelChange,
  onMaxPriceChange,
  onSavedOnlyChange,
  onResetFilters,
  onToggleReserve,
  onToggleFavorite,
  onToggleCompare,
  onDeleteUserListing,
  onSelectVehicle,
  onRequestTestDrive,
  onSaveCurrentSearch,
}: FleetSectionProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeAdvancedCount =
    (fuelFilter !== 'all' ? 1 : 0) +
    (maxPriceZmw < 2000000 ? 1 : 0) +
    (showFavorites && savedOnly ? 1 : 0);

  return (
    <section
      id="fleet"
      className="max-w-7xl w-full mx-auto px-4 md:px-6 py-8 md:py-12 flex flex-col gap-5 md:gap-7 scroll-mt-20"
    >
      {/* Section Header + Currency Toggle */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-[26px] leading-[32px] md:text-[36px] md:leading-[42px] tracking-[-0.15px] md:tracking-[-0.25px] font-bold text-light-on-surface">
            <span className="md:hidden">Live Fleet</span>
            <span className="hidden md:inline">Live Fleet Inventory</span>
          </h2>
          <p className="font-body text-[14px] leading-5 md:text-[16px] md:leading-6 text-light-on-surface-variant max-w-[60ch] hidden sm:block">
            Real-time stock from our Lusaka and Copperbelt showrooms. Filter by body style, price,
            fuel, or save favorites.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {showCurrencySwitcher && (
            <div
              role="group"
              aria-label="Display currency"
              className="inline-flex items-center p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant"
            >
              {(['ZMW', 'USD'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={currency === code}
                  onClick={() => onCurrencyChange(code)}
                  className={`px-2.5 py-1 rounded-md font-mono text-[12px] font-semibold transition-colors cursor-pointer ${
                    currency === code
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          )}

          <span
            aria-live="polite"
            className="font-mono text-[12px] leading-4 tracking-[0.2px] font-medium text-light-on-surface-variant tabular-nums whitespace-nowrap"
          >
            <span className="sm:hidden">{vehicles.length} cars</span>
            <span className="hidden sm:inline">
              Showing {vehicles.length} of {totalCount}
            </span>
          </span>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-3 md:p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-4 items-center">
          <div className="lg:col-span-4">
            <label className="flex flex-col">
              <span className="sr-only">Search fleet</span>
              <div className="relative flex items-center">
                <Search
                  className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search Hilux, Prado, Harrier, Ford..."
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-10 pr-4 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-shadow"
                />
              </div>
            </label>
          </div>

          <div
            className="lg:col-span-4 flex items-center gap-2 overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Filter by vehicle category"
          >
            {CATEGORY_OPTIONS.map((opt) => {
              const active = category === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryChange(opt.value)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-full font-label text-[12px] leading-4 tracking-[0.2px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-1 ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <span className="sm:hidden">{opt.mobileLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="relative flex items-center">
              <select
                value={yard}
                onChange={(e) => onYardChange(e.target.value as YardLocation)}
                aria-label="Filter by yard location"
                className="w-full appearance-none rounded-lg border border-light-outline-variant bg-light-surface pl-3 pr-8 py-2.5 min-h-[42px] font-label text-[12px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
              >
                {YARD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-light-on-surface-variant absolute right-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            <div className="relative flex items-center">
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                aria-label="Sort vehicles"
                className="w-full appearance-none rounded-lg border border-light-outline-variant bg-light-surface pl-3 pr-8 py-2.5 min-h-[42px] font-label text-[12px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low–High</option>
                <option value="price-desc">Price: High–Low</option>
                <option value="mileage-asc">Lowest km</option>
                <option value="year-desc">Newest year</option>
              </select>
              <ChevronDown
                className="w-4 h-4 text-light-on-surface-variant absolute right-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={`col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border font-label text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'bg-light-primary-container text-light-on-primary border-light-primary-container'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Filters{activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Expandable Advanced Filter Row */}
        {showAdvanced && (
          <div className="pt-3 border-t border-light-outline-variant grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Max price ({currency})
              </span>
              <select
                value={maxPriceZmw}
                onChange={(e) => onMaxPriceChange(Number(e.target.value))}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 min-h-[40px] font-label text-[12px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {MAX_PRICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Fuel type
              </span>
              <select
                value={fuelFilter}
                onChange={(e) => onFuelChange(e.target.value as FuelFilter)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 min-h-[40px] font-label text-[12px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="all">All fuels</option>
                <option value="Diesel">Diesel / Bi-Turbo</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </label>

            <div className="flex items-end sm:pt-4 gap-2">
              {showFavorites && (
                <button
                  type="button"
                  aria-pressed={savedOnly}
                  onClick={() => onSavedOnlyChange(!savedOnly)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border font-label text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    savedOnly
                      ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                      : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 shrink-0 ${savedOnly ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Saved only ({favoriteIds.length})</span>
                </button>
              )}

              {onSaveCurrentSearch && (
                <button
                  type="button"
                  onClick={onSaveCurrentSearch}
                  className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-lg border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Save search</span>
                </button>
              )}

              {activeAdvancedCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-3 py-2 min-h-[40px] rounded-lg font-label text-[12px] font-semibold text-light-primary hover:underline whitespace-nowrap cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Vehicle Grid or Empty State */}
      {vehicles.length === 0 ? (
        <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-8 md:p-12 text-center flex flex-col items-center gap-3">
          <Car className="w-9 h-9 text-light-on-surface-variant" aria-hidden="true" />
          <h3 className="font-headline text-[18px] leading-6 font-semibold text-light-on-surface">
            No matching vehicles in live stock
          </h3>
          <p className="font-body text-[14px] text-light-on-surface-variant max-w-md">
            Clear your search or filters to view available cars across Lusaka, Kitwe, and Ndola.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer whitespace-nowrap"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 items-stretch">
          {vehicles.map((car) => {
            const status = getVehicleStatus(car.id);
            const isReserved = status === 'Reserved';
            const isConfirmed = status === 'Confirmed';
            const isCompared = compareIds.includes(car.id);
            const isFavorite = favoriteIds.includes(car.id);

            const badgeClasses = isConfirmed
              ? 'bg-light-primary text-light-on-primary'
              : isReserved
              ? 'bg-light-secondary-container text-light-on-secondary-container'
              : 'bg-light-tertiary-container text-light-on-tertiary-container';

            const dotClasses = isConfirmed
              ? 'bg-light-secondary-container'
              : isReserved
              ? 'bg-light-secondary'
              : 'bg-brand-emerald';

            return (
              <article
                key={car.id}
                className="group h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-150 flex flex-col justify-between"
              >
                <div className="relative aspect-video w-full bg-light-surface-container-low overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(car)}
                    aria-label={`View full details for ${car.title}`}
                    className="w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary"
                  >
                    <SafeImage
                      src={car.image}
                      alt={car.title}
                      fallbackLabel={car.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <span
                    className={`pointer-events-none absolute top-2.5 left-2.5 md:top-3 md:left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${badgeClasses} font-label text-[12px] leading-4 tracking-[0.2px] font-semibold`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${dotClasses} shrink-0`}
                      aria-hidden="true"
                    />
                    <span>
                      {car.isUserListing ? 'Seller Listing' : status} · {car.yard}
                    </span>
                  </span>

                  <div className="absolute top-2.5 right-2.5 md:top-3 md:right-3 flex items-center gap-1.5">
                    {(car.galleryImages?.length ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-light-scrim/70 text-white font-mono text-[11px] font-medium tabular-nums">
                        <Images className="w-3 h-3" aria-hidden="true" />
                        <span>{1 + (car.galleryImages?.length ?? 0)}</span>
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full bg-light-surface-container-lowest/90 text-light-on-surface font-mono text-[12px] leading-4 tracking-[0.2px] font-medium tabular-nums">
                      {car.id}
                    </span>
                    {showFavorites && (
                      <button
                        type="button"
                        aria-pressed={isFavorite}
                        aria-label={
                          isFavorite
                            ? `Remove ${car.title} from saved watchlist`
                            : `Save ${car.title} to watchlist`
                        }
                        onClick={() => onToggleFavorite(car)}
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors cursor-pointer ${
                          isFavorite
                            ? 'bg-light-error text-white border-light-error'
                            : 'bg-light-surface-container-lowest/90 text-light-on-surface border-light-outline-variant hover:text-light-error'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 md:p-6 flex flex-col gap-3 md:gap-4 flex-1 justify-between">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectVehicle(car)}
                        className="text-left font-title text-[16px] md:text-[18px] leading-snug font-semibold text-light-on-surface hover:text-light-primary transition-colors cursor-pointer"
                      >
                        {car.title}
                      </button>

                      {showCompare && (
                        <button
                          type="button"
                          aria-pressed={isCompared}
                          aria-label={
                            isCompared
                              ? `Remove ${car.title} from comparison`
                              : `Add ${car.title} to comparison`
                          }
                          onClick={() => onToggleCompare(car)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg border font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                            isCompared
                              ? 'bg-light-primary-container text-light-on-primary border-light-primary-container'
                              : 'bg-light-surface text-light-on-surface-variant border-light-outline-variant hover:border-light-primary hover:text-light-primary'
                          }`}
                        >
                          {isCompared ? (
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{isCompared ? 'Added' : 'Compare'}</span>
                        </button>
                      )}
                    </div>
                    <p className="font-body text-[14px] leading-5 text-light-on-surface-variant">
                      {car.specs}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                    <span className="font-mono text-[15px] md:text-[16px] leading-5 font-semibold text-light-primary tabular-nums">
                      {formatMoney(car.priceZmw, currency, exchangeRate)}
                    </span>
                    <span className="font-mono text-[12px] leading-4 tracking-[0.2px] font-medium text-light-on-surface-variant tabular-nums">
                      {formatKm(car.mileageKm)}
                    </span>
                  </div>

                  <footer className="pt-0.5 flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isConfirmed}
                      onClick={() => onToggleReserve(car)}
                      className={`flex-1 min-w-[130px] inline-flex items-center justify-center px-3.5 py-2.5 min-h-[44px] rounded-lg font-label text-[13px] md:text-[14px] font-semibold transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-1 ${
                        isConfirmed
                          ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                          : isReserved
                          ? 'bg-light-secondary-container text-light-on-secondary-container hover:bg-brand-gold cursor-pointer'
                          : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                      }`}
                    >
                      {isConfirmed
                        ? 'Hold Confirmed'
                        : isReserved
                        ? 'Reserved'
                        : 'Reserve Now'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestTestDrive(car)}
                      className="inline-flex items-center justify-center px-3.5 py-2.5 min-h-[44px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] md:text-[14px] font-semibold hover:bg-light-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-1"
                    >
                      Test Drive
                    </button>

                    <a
                      href={`https://wa.me/260767486515?text=${encodeURIComponent(
                        `Hello Chembe's Cars, I'm interested in the ${car.title} (${car.id}) in ${car.yard} listed at ${formatMoney(
                          car.priceZmw,
                          currency,
                          exchangeRate
                        )}.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Chat on WhatsApp about ${car.title}`}
                      title="Ask on WhatsApp"
                      className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#25D366] text-[#0b2a14] hover:brightness-95 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                    </a>

                    {car.isUserListing && (
                      <button
                        type="button"
                        aria-label={`Delete your listing ${car.title}`}
                        onClick={() => onDeleteUserListing(car.id)}
                        className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-light-outline-variant text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
