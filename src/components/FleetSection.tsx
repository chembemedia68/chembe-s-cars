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
  statusFilter: 'all' | VehicleStatus;
  allVehicles: Vehicle[];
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
  onStatusFilterChange: (status: 'all' | VehicleStatus) => void;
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
  { value: 'Pickup 4x4', label: 'Pickup 4×4', mobileLabel: '4×4' },
  { value: 'SUV', label: 'SUVs', mobileLabel: 'SUVs' },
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
  statusFilter,
  allVehicles,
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
  onStatusFilterChange,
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
    (statusFilter !== 'all' ? 1 : 0) +
    (showFavorites && savedOnly ? 1 : 0);

  const statusCounts = allVehicles.reduce(
    (acc, car) => {
      acc[getVehicleStatus(car.id)] += 1;
      return acc;
    },
    { Available: 0, Reserved: 0, Sold: 0, Confirmed: 0 }
  );

  return (
    <section
      id="fleet"
      className="max-w-7xl w-full mx-auto px-4 md:px-6 py-12 md:py-16 flex flex-col gap-6 md:gap-8 scroll-mt-16"
    >
      {/* Editorial Section Header + Currency Segmented Toggle */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-headline text-[28px] leading-[1.15] md:text-[38px] tracking-[-0.02em] font-bold text-light-on-surface text-balance">
            Live Inventory
          </h2>
          <p className="font-body text-[14px] md:text-[15px] text-light-on-surface-variant max-w-[58ch]">
            Inspected vehicles across Lusaka, Kitwe, and Ndola — showing available, reserved, and
            sold stock.
          </p>
          {allVehicles.length > 0 && (
            <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
              {statusCounts.Available} available · {statusCounts.Reserved} reserved ·{' '}
              {statusCounts.Sold} sold
              {statusCounts.Confirmed > 0 ? ` · ${statusCounts.Confirmed} confirmed` : ''}
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0">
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
                  className={`px-3 py-1.5 rounded-md font-mono text-[12px] font-semibold transition-colors cursor-pointer ${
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
            className="font-mono text-[12px] font-medium text-light-on-surface-variant tabular-nums whitespace-nowrap"
          >
            {vehicles.length} of {totalCount} cars
          </span>
        </div>
      </div>

      {/* Architectural Filter Toolbar */}
      <div className="border-y border-light-outline-variant py-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Search */}
          <div className="lg:col-span-4">
            <label className="block">
              <span className="sr-only">Search fleet</span>
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search Hilux, Prado, Defender..."
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 h-11 font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/15 focus:outline-none transition-shadow"
                />
              </div>
            </label>
          </div>

          {/* Segmented Category Control */}
          <div
            className="lg:col-span-3 inline-flex items-center p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant"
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
                  className={`flex-1 px-3 h-9 rounded-md font-label text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="sm:hidden">{opt.mobileLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Yard, Sort & More Filters */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="relative flex items-center">
              <select
                value={yard}
                onChange={(e) => onYardChange(e.target.value as YardLocation)}
                aria-label="Filter by yard location"
                className="w-full appearance-none rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-3.5 pr-8 h-11 font-label text-[13px] font-medium text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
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
                className="w-full appearance-none rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-3.5 pr-8 h-11 font-label text-[13px] font-medium text-light-on-surface focus:border-light-primary focus:outline-none cursor-pointer"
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
              className={`col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 h-11 rounded-lg border font-label text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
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
          <div className="pt-3 border-t border-light-outline-variant/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-light-on-surface-variant">
                Status
              </span>
              <select
                value={statusFilter}
                onChange={(e) => onStatusFilterChange(e.target.value as 'all' | VehicleStatus)}
                aria-label="Filter by availability status"
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 h-10 font-label text-[13px] font-medium text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="all">All statuses ({allVehicles.length})</option>
                <option value="Available">Available ({statusCounts.Available})</option>
                <option value="Reserved">Reserved ({statusCounts.Reserved})</option>
                <option value="Sold">Sold ({statusCounts.Sold})</option>
                {statusCounts.Confirmed > 0 && (
                  <option value="Confirmed">Confirmed ({statusCounts.Confirmed})</option>
                )}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-light-on-surface-variant">
                Max price ({currency})
              </span>
              <select
                value={maxPriceZmw}
                onChange={(e) => onMaxPriceChange(Number(e.target.value))}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 h-10 font-label text-[13px] font-medium text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {MAX_PRICE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-light-on-surface-variant">
                Fuel type
              </span>
              <select
                value={fuelFilter}
                onChange={(e) => onFuelChange(e.target.value as FuelFilter)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 h-10 font-label text-[13px] font-medium text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="all">All fuels</option>
                <option value="Diesel">Diesel / Bi-Turbo</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </label>

            <div className="flex items-center gap-2">
              {showFavorites && (
                <button
                  type="button"
                  aria-pressed={savedOnly}
                  onClick={() => onSavedOnlyChange(!savedOnly)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg border font-label text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    savedOnly
                      ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 shrink-0 ${savedOnly ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Saved ({favoriteIds.length})</span>
                </button>
              )}

              {onSaveCurrentSearch && (
                <button
                  type="button"
                  onClick={onSaveCurrentSearch}
                  className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                  <span>Save search</span>
                </button>
              )}

              {activeAdvancedCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-2.5 h-10 rounded-lg font-label text-[13px] font-semibold text-light-primary hover:underline whitespace-nowrap cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Showroom Vehicle Grid */}
      {vehicles.length === 0 ? (
        <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-10 md:p-14 text-center flex flex-col items-center gap-3">
          <Car className="w-9 h-9 text-light-on-surface-variant" aria-hidden="true" />
          <h3 className="font-headline text-[20px] font-semibold text-light-on-surface">
            No matching vehicles in live stock
          </h3>
          <p className="font-body text-[14px] text-light-on-surface-variant max-w-md">
            Clear your search or filters to view all available vehicles across Lusaka, Kitwe, and
            Ndola.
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {vehicles.map((car) => {
            const status = getVehicleStatus(car.id);
            const isReserved = status === 'Reserved';
            const isConfirmed = status === 'Confirmed';
            const isSold = status === 'Sold';
            const isUnavailable = isConfirmed || isSold;
            const isCompared = compareIds.includes(car.id);
            const isFavorite = favoriteIds.includes(car.id);

            const statusTextClass = isSold
              ? 'text-light-error'
              : isConfirmed
              ? 'text-light-primary'
              : isReserved
              ? 'text-light-secondary'
              : 'text-light-tertiary';

            return (
              <article
                key={car.id}
                className="group h-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg flex flex-col"
              >
                {/* Clean Unobstructed 16:9 Photograph */}
                <div className="relative aspect-video w-full bg-light-surface-container-low overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectVehicle(car)}
                    aria-label={`View full details for ${car.title}`}
                    className="w-full h-full block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-light-primary"
                  >
                    <SafeImage
                      src={car.image}
                      alt={car.title}
                      fallbackLabel={car.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  {/* Minimal functional overlay controls only (zero status pills over hood) */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {(car.galleryImages?.length ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#071225]/70 backdrop-blur-sm text-white font-mono text-[11px] font-medium tabular-nums">
                        <Images className="w-3 h-3" aria-hidden="true" />
                        <span>{1 + (car.galleryImages?.length ?? 0)}</span>
                      </span>
                    )}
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
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full backdrop-blur-sm transition-colors cursor-pointer ${
                          isFavorite
                            ? 'bg-light-error text-white'
                            : 'bg-white/90 text-light-on-surface hover:text-light-error'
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

                {/* Card Body — Zero-Pill Typography & Tabular Figures */}
                <div className="p-5 flex flex-col gap-3 flex-1 justify-between">
                  <div className="flex flex-col gap-1.5">
                    {/* Quiet unboxed metadata line */}
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className={`font-semibold ${statusTextClass}`}>
                          {status}
                        </span>
                        {car.isUserListing && (
                          <>
                            <span className="text-light-outline" aria-hidden="true">·</span>
                            <span className="text-light-on-surface-variant">Seller</span>
                          </>
                        )}
                        <span className="text-light-outline" aria-hidden="true">·</span>
                        <span className="text-light-on-surface-variant">{car.yard}</span>
                        <span className="text-light-outline" aria-hidden="true">·</span>
                        <span className="font-mono text-light-on-surface-variant tabular-nums">
                          {car.id}
                        </span>
                      </div>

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
                          className={`inline-flex items-center gap-1 font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isCompared
                              ? 'text-light-primary underline underline-offset-4'
                              : 'text-light-on-surface-variant hover:text-light-primary'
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

                    <button
                      type="button"
                      onClick={() => onSelectVehicle(car)}
                      className="text-left font-headline text-[18px] leading-snug font-semibold text-light-on-surface hover:text-light-primary transition-colors cursor-pointer"
                    >
                      {car.title}
                    </button>

                    <p className="font-body text-[13px] leading-5 text-light-on-surface-variant">
                      {car.shortSpecs || car.specs}
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 mt-1">
                    <div className="flex items-baseline justify-between gap-2 pt-3 border-t border-light-outline-variant">
                      <span className="font-mono text-[16px] font-semibold text-light-primary tabular-nums">
                        {formatMoney(car.priceZmw, currency, exchangeRate)}
                      </span>
                      <span className="font-mono text-[12px] font-medium text-light-on-surface-variant tabular-nums">
                        {formatKm(car.mileageKm)}
                      </span>
                    </div>

                    <footer className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isUnavailable}
                        onClick={() => onToggleReserve(car)}
                        className={`flex-1 inline-flex items-center justify-center px-3.5 h-10 rounded-lg font-label text-[13px] font-semibold transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                          isUnavailable
                            ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                            : isReserved
                            ? 'bg-light-secondary-container text-light-on-secondary-container hover:bg-[#FFC645] cursor-pointer'
                            : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
                        }`}
                      >
                        {isSold
                          ? 'Sold'
                          : isConfirmed
                          ? 'Confirmed'
                          : isReserved
                          ? 'Reserved'
                          : 'Reserve Now'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestTestDrive(car)}
                        className="inline-flex items-center justify-center px-3 h-10 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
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
                        className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#E7F8EE] text-[#0B6B3A] border border-[#CBEED9] hover:bg-[#25D366] hover:text-[#082411] hover:border-[#25D366] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        <MessageCircle className="w-[17px] h-[17px]" aria-hidden="true" />
                      </a>

                      {car.isUserListing && (
                        <button
                          type="button"
                          aria-label={`Delete your listing ${car.title}`}
                          onClick={() => onDeleteUserListing(car.id)}
                          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </footer>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
