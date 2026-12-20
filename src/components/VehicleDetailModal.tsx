import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileCheck2,
  Fuel,
  Gauge,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  Scale,
  Settings2,
  Users,
  X,
} from 'lucide-react';
import { formatKm, formatMoney } from '../utils/currency';
import type { CurrencyCode, Vehicle, VehicleStatus } from '../types/fleet';
import { FinanceCalculator } from './FinanceCalculator';
import { SafeImage } from './SafeImage';

interface VehicleDetailModalProps {
  vehicle: Vehicle | null;
  status: VehicleStatus;
  currency: CurrencyCode;
  exchangeRate?: number;
  showFinance: boolean;
  showCompare: boolean;
  showFavorites: boolean;
  tradeInCreditZmw: number;
  isFavorite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleReserve: (vehicle: Vehicle) => void;
  onToggleFavorite: (vehicle: Vehicle) => void;
  onToggleCompare: (vehicle: Vehicle) => void;
  onClearTradeIn: () => void;
  onRequestTestDrive: (vehicle: Vehicle) => void;
  onNotify: (msg: string) => void;
}

export function VehicleDetailModal({
  vehicle,
  status,
  currency,
  exchangeRate,
  showFinance,
  showCompare,
  showFavorites,
  tradeInCreditZmw,
  isFavorite,
  isCompared,
  onClose,
  onToggleReserve,
  onToggleFavorite,
  onToggleCompare,
  onClearTradeIn,
  onRequestTestDrive,
  onNotify,
}: VehicleDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'finance'>('overview');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setActiveTab('overview');
    setActivePhotoIndex(0);
  }, [vehicle?.id, showFinance]);

  if (!vehicle) return null;

  const photos = [
    ...(vehicle.image ? [vehicle.image] : []),
    ...(vehicle.galleryImages ?? []).filter((p) => p && p !== vehicle.image),
  ];
  const currentPhoto = photos[activePhotoIndex] ?? vehicle.image;
  const whatsappUrl = `https://wa.me/260767486515?text=${encodeURIComponent(
    `Hello Chembe's Cars, I'm interested in the ${vehicle.title} (${vehicle.id}) listed at ${formatMoney(
      vehicle.priceZmw,
      currency,
      exchangeRate
    )} in ${vehicle.yard}. Is it still available?`
  )}`;

  const isReserved = status === 'Reserved';
  const isConfirmed = status === 'Confirmed';

  const statusBadgeClass = isConfirmed
    ? 'bg-light-primary text-light-on-primary'
    : isReserved
    ? 'bg-light-secondary-container text-light-on-secondary-container'
    : 'bg-light-tertiary-container text-light-on-tertiary-container';

  const handleCopyShareLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}?vehicle=${encodeURIComponent(
      vehicle.id
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`Share link copied for ${vehicle.shortTitle}.`);
    } catch {
      onNotify(`Vehicle link ready: ?vehicle=${vehicle.id}`);
    }
  };

  const handleDownloadSpecSheet = () => {
    const lines = [
      "CHEMBE'S CARS LIMITED — VEHICLE SPEC SHEET",
      '==========================================',
      `Stock ID: ${vehicle.id}`,
      `Vehicle: ${vehicle.title}`,
      `Price: ${formatMoney(vehicle.priceZmw, currency, exchangeRate)}`,
      `Est. 10% Hold Deposit: ${formatMoney(Math.round(vehicle.priceZmw * 0.1), currency, exchangeRate)}`,
      `Status: ${status}`,
      `Yard Location: ${vehicle.yard} (${vehicle.yardAddress})`,
      '',
      'SPECIFICATIONS',
      `Category: ${vehicle.category}`,
      `Year: ${vehicle.year}`,
      `Mileage: ${formatKm(vehicle.mileageKm)}`,
      `Engine: ${vehicle.engine}`,
      `Fuel: ${vehicle.fuel}`,
      `Transmission: ${vehicle.transmission}`,
      `Drivetrain: ${vehicle.drivetrain}`,
      `Seats / Color: ${vehicle.seats} seats · ${vehicle.color}`,
      '',
      '140-POINT INSPECTION HIGHLIGHTS',
      ...vehicle.inspectionHighlights.map((item) => `- ${item}`),
      '',
      'VERIFIED DOCUMENTATION',
      ...vehicle.documents.map((doc) => `- ${doc}`),
      '',
      'Contact: +260 767486515 | sales@chembecars.zm',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `${vehicle.id}-${vehicle.make}-${vehicle.model}.txt`.replace(/\s+/g, '-');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
    onNotify(`Downloaded spec sheet for ${vehicle.id}.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex flex-col">
          <div className="relative aspect-video w-full bg-light-surface-container-low">
            <SafeImage
              src={currentPhoto}
              alt={`${vehicle.title} photo ${activePhotoIndex + 1}`}
              fallbackLabel={vehicle.title}
              className="w-full h-full object-cover"
              loading="eager"
            />

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant text-light-on-surface inline-flex items-center justify-center hover:bg-light-surface-container-lowest cursor-pointer shadow-sm"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setActivePhotoIndex((prev) => (prev + 1) % photos.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant text-light-on-surface inline-flex items-center justify-center hover:bg-light-surface-container-lowest cursor-pointer shadow-sm"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
                <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-light-scrim/70 text-white font-mono text-[11px] font-medium tabular-nums">
                  {activePhotoIndex + 1} / {photos.length}
                </span>
              </>
            )}

            <div className="absolute top-3 right-3 flex items-center gap-2">
              {showFavorites && (
                <button
                  type="button"
                  aria-pressed={isFavorite}
                  aria-label={isFavorite ? 'Remove from saved' : 'Save vehicle'}
                  onClick={() => onToggleFavorite(vehicle)}
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full border cursor-pointer transition-colors ${
                    isFavorite
                      ? 'bg-light-error text-white border-light-error'
                      : 'bg-light-surface-container-lowest/95 border-light-outline-variant text-light-on-surface hover:text-light-error'
                  }`}
                >
                  <Heart
                    className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close vehicle details"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest/95 border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${statusBadgeClass} font-label text-[12px] font-semibold`}
              >
                {status} · {vehicle.yard} Yard
              </span>
              <span className="px-2.5 py-1 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface font-mono text-[12px] font-medium tabular-nums">
                {vehicle.id}
              </span>
            </div>
          </div>

          {photos.length > 1 && (
            <div className="px-4 sm:px-7 pt-3 flex items-center gap-2 overflow-x-auto snap-x snap-mandatory">
              {photos.map((photo, idx) => (
                <button
                  key={`${photo}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className={`snap-start w-20 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                    idx === activePhotoIndex
                      ? 'border-light-primary opacity-100'
                      : 'border-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={photo}
                    alt={`${vehicle.shortTitle} thumbnail ${idx + 1}`}
                    fallbackLabel={`${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-light-outline-variant pb-4">
            <div className="flex flex-col gap-1">
              <h2
                id="vehicle-detail-title"
                className="font-headline text-[22px] sm:text-[26px] leading-tight font-bold text-light-on-surface"
              >
                {vehicle.title}
              </h2>
              <div className="flex items-center gap-1.5 text-light-on-surface-variant font-body text-[14px]">
                <MapPin className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                <span>{vehicle.yardAddress}</span>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="font-mono text-[20px] font-semibold text-light-primary tabular-nums">
                {formatMoney(vehicle.priceZmw, currency, exchangeRate)}
              </p>
              <p className="font-label text-[12px] font-semibold text-light-on-surface-variant tabular-nums">
                Est. 10% hold:{' '}
                {formatMoney(Math.round(vehicle.priceZmw * 0.1), currency, exchangeRate)}
              </p>
            </div>
          </div>

          {/* Utility Row: Tabs + Share + Download Spec Sheet */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-light-surface-container-low">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3.5 py-1.5 rounded-md font-label text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'overview'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Specs &amp; Inspection
              </button>
              {showFinance && (
                <button
                  type="button"
                  onClick={() => setActiveTab('finance')}
                  className={`px-3.5 py-1.5 rounded-md font-label text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'finance'
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Monthly Finance
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy link</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSpecSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Spec sheet</span>
              </button>
            </div>
          </div>

          {showFinance && activeTab === 'finance' ? (
            <FinanceCalculator
              vehiclePriceZmw={vehicle.priceZmw}
              currency={currency}
              exchangeRate={exchangeRate}
              tradeInCreditZmw={tradeInCreditZmw}
              onClearTradeIn={onClearTradeIn}
            />
          ) : (
            <>
              <p className="font-body text-[14px] sm:text-[15px] leading-relaxed text-light-on-surface-variant">
                {vehicle.description}
              </p>

              {/* Key Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-light-surface-container-low p-3 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-light-on-surface-variant font-label text-[12px] font-semibold">
                    <Gauge className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Mileage</span>
                  </div>
                  <span className="font-mono text-[14px] font-semibold text-light-on-surface tabular-nums">
                    {formatKm(vehicle.mileageKm)}
                  </span>
                </div>

                <div className="rounded-lg bg-light-surface-container-low p-3 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-light-on-surface-variant font-label text-[12px] font-semibold">
                    <Fuel className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Fuel / Engine</span>
                  </div>
                  <span className="font-label text-[13px] font-semibold text-light-on-surface">
                    {vehicle.engine}
                  </span>
                </div>

                <div className="rounded-lg bg-light-surface-container-low p-3 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-light-on-surface-variant font-label text-[12px] font-semibold">
                    <Settings2 className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Transmission</span>
                  </div>
                  <span className="font-label text-[13px] font-semibold text-light-on-surface">
                    {vehicle.transmission}
                  </span>
                </div>

                <div className="rounded-lg bg-light-surface-container-low p-3 flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-light-on-surface-variant font-label text-[12px] font-semibold">
                    <Users className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Capacity / Color</span>
                  </div>
                  <span className="font-label text-[13px] font-semibold text-light-on-surface">
                    {vehicle.seats} seats · {vehicle.color}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="flex flex-col gap-2">
                  <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-brand-emerald" aria-hidden="true" />
                    <span>140-Point Inspection Highlights</span>
                  </h3>
                  <ul className="flex flex-col gap-1.5 text-[13px] font-body text-light-on-surface-variant">
                    {vehicle.inspectionHighlights.map((item) => (
                      <li key={item} className="leading-snug">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-light-primary" aria-hidden="true" />
                    <span>Verified Documentation</span>
                  </h3>
                  <ul className="flex flex-col gap-1.5 text-[13px] font-body text-light-on-surface-variant">
                    {vehicle.documents.map((doc) => (
                      <li key={doc} className="leading-snug">
                        · {doc}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-4 border-t border-light-outline-variant">
            <button
              type="button"
              disabled={isConfirmed}
              onClick={() => onToggleReserve(vehicle)}
              className={`flex-1 min-h-[46px] px-5 py-2.5 rounded-lg font-label text-[14px] font-semibold transition-colors whitespace-nowrap ${
                isConfirmed
                  ? 'bg-light-surface-container text-light-on-surface-variant cursor-not-allowed'
                  : isReserved
                  ? 'bg-light-secondary-container text-light-on-secondary-container hover:bg-brand-gold cursor-pointer'
                  : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container cursor-pointer'
              }`}
            >
              {isConfirmed
                ? 'Reservation Confirmed'
                : isReserved
                ? 'Remove from Reserved Bag'
                : 'Reserve Now'}
            </button>

            {showCompare && (
              <button
                type="button"
                aria-pressed={isCompared}
                onClick={() => onToggleCompare(vehicle)}
                className={`min-h-[46px] px-4 py-2.5 rounded-lg border inline-flex items-center justify-center gap-1.5 font-label text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isCompared
                    ? 'bg-light-primary-container text-light-on-primary border-light-primary-container'
                    : 'border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {isCompared ? (
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{isCompared ? 'In Comparison' : 'Compare'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestTestDrive(vehicle);
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[14px] font-semibold hover:bg-light-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
            >
              Book Test Drive
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-[#25D366] text-[#0b2a14] font-label text-[14px] font-semibold hover:brightness-95 transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
