import type { CurrencyCode, Vehicle, VehicleStatus } from '../types/fleet';
import { formatKm, formatMoney } from './currency';

export const COMPANY_CONTACT = {
  legalName: "Chembe's Cars Limited",
  shortName: "Chembe's Cars",
  tagline: 'Buy · Sell · Trade · Online',
  dealerBadge: 'Zambia Registered Dealer',
  phoneDisplay: '+260 767486515',
  phoneHref: 'tel:+260767486515',
  whatsappNumber: '260767486515',
  email: 'sales@chembecars.zm',
  emailHref: 'mailto:sales@chembecars.zm',
  flagshipAddress: 'Plot 4820, Great East Road, Lusaka, Zambia',
  yardsSummary: 'Lusaka · Kitwe · Ndola',
  hours: 'Mon–Sat, 08:00–17:30',
  logoPath: '/assets/aistudio/c9c73a36-96dc-4a14-80dc-987914c85b42_4fb4c84c.png',
  copyright: "© 2026 Chembe's Cars Limited",
} as const;

export interface SpecRow {
  label: string;
  value: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export function buildSpecSheetFilename(vehicle: Pick<Vehicle, 'id' | 'make' | 'model'>): string {
  const raw = `${vehicle.id}-${vehicle.make}-${vehicle.model}-Spec-Sheet`;
  const clean = raw
    .trim()
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${clean || 'vehicle-spec-sheet'}.pdf`;
}

export function buildVehicleWhatsappUrl(
  vehicle: Pick<Vehicle, 'id' | 'title' | 'priceZmw' | 'yard'>,
  currency: CurrencyCode,
  exchangeRate?: number
): string {
  const message = `Hello ${COMPANY_CONTACT.shortName}, I'm interested in the ${vehicle.title} (${vehicle.id}) listed at ${formatMoney(
    vehicle.priceZmw,
    currency,
    exchangeRate
  )} in ${vehicle.yard}. Could you share more details or arrange a viewing?`;
  return `https://wa.me/${COMPANY_CONTACT.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildVehicleSpecRows(vehicle: Vehicle): SpecRow[] {
  return [
    { label: 'Category', value: vehicle.category },
    { label: 'Year', value: String(vehicle.year) },
    { label: 'Mileage', value: formatKm(vehicle.mileageKm) },
    { label: 'Engine', value: vehicle.engine },
    { label: 'Fuel Type', value: vehicle.fuel },
    { label: 'Transmission', value: vehicle.transmission },
    { label: 'Drivetrain', value: vehicle.drivetrain },
    { label: 'Seating Capacity', value: `${vehicle.seats} seats` },
    { label: 'Exterior Color', value: vehicle.color },
    { label: 'Yard Location', value: `${vehicle.yard} Yard` },
  ];
}

export function buildHoldSummary(
  vehicle: Pick<Vehicle, 'id' | 'priceZmw' | 'yard'>,
  status: VehicleStatus,
  currency: CurrencyCode,
  exchangeRate?: number
): {
  priceFormatted: string;
  depositFormatted: string;
  balanceFormatted: string;
  statusLabel: string;
} {
  const depositZmw = Math.round(vehicle.priceZmw * 0.1);
  const balanceZmw = Math.max(0, vehicle.priceZmw - depositZmw);
  return {
    priceFormatted: formatMoney(vehicle.priceZmw, currency, exchangeRate),
    depositFormatted: formatMoney(depositZmw, currency, exchangeRate),
    balanceFormatted: formatMoney(balanceZmw, currency, exchangeRate),
    statusLabel:
      status === 'Sold'
        ? 'SOLD'
        : status === 'Confirmed'
        ? 'CONFIRMED'
        : status === 'Reserved'
        ? 'RESERVED'
        : 'AVAILABLE',
  };
}

export function fitContain(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0 || maxWidth <= 0 || maxHeight <= 0) {
    return { width: 0, height: 0 };
  }
  const scale = Math.min(maxWidth / naturalWidth, maxHeight / naturalHeight);
  return {
    width: naturalWidth * scale,
    height: naturalHeight * scale,
  };
}

export function computeCoverCrop(
  naturalWidth: number,
  naturalHeight: number,
  targetWidth: number,
  targetHeight: number
): Rect {
  if (naturalWidth <= 0 || naturalHeight <= 0 || targetWidth <= 0 || targetHeight <= 0) {
    return { x: 0, y: 0, width: naturalWidth, height: naturalHeight };
  }
  const srcRatio = naturalWidth / naturalHeight;
  const dstRatio = targetWidth / targetHeight;

  if (srcRatio > dstRatio) {
    const cropWidth = naturalHeight * dstRatio;
    return {
      x: (naturalWidth - cropWidth) / 2,
      y: 0,
      width: cropWidth,
      height: naturalHeight,
    };
  }

  const cropHeight = naturalWidth / dstRatio;
  return {
    x: 0,
    y: (naturalHeight - cropHeight) / 2,
    width: naturalWidth,
    height: cropHeight,
  };
}

/**
 * Returns the cover photo first followed by unique non-empty gallery photos
 * so the PDF displays every vehicle image exactly once in listing order.
 */
export function collectUniqueVehiclePhotos(
  vehicle: Pick<Vehicle, 'image' | 'galleryImages'>,
  maxTotal = 9
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const candidates = [vehicle.image, ...(vehicle.galleryImages ?? [])];

  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= maxTotal) break;
  }

  return result;
}

