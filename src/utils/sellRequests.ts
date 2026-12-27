import { YARD_ADDRESS_MAP } from '../data/marketplaceData';
import { formatMoney } from './currency';
import type {
  CurrencyCode,
  SellRequestRecord,
  SellRequestStatus,
  Vehicle,
  VehicleCategory,
  YardLocation,
} from '../types/fleet';

export interface CreateSellRequestInput {
  id: string;
  sellerName: string;
  sellerEmail?: string;
  sellerPhone: string;
  make: string;
  model: string;
  year: number;
  category: Exclude<VehicleCategory, 'all'>;
  yard: Exclude<YardLocation, 'all'>;
  mileageKm: number;
  askingPriceZmw: number;
  fuel: string;
  description?: string;
  photoPaths?: string[];
  createdAt?: string;
}

export function buildSellRequestRecord(input: CreateSellRequestInput): SellRequestRecord {
  const cleanMake = input.make.trim();
  const cleanModel = input.model.trim();
  const cleanName = input.sellerName.trim() || 'Private Seller';
  const cleanPhone = input.sellerPhone.trim();
  const safeYear = Math.min(2027, Math.max(1990, Math.round(input.year)));
  const safePrice = Math.max(1, Math.round(input.askingPriceZmw));
  const safeMileage = Math.max(0, Math.round(input.mileageKm));

  return {
    id: input.id.trim(),
    sellerName: cleanName,
    sellerEmail: input.sellerEmail?.trim() || undefined,
    sellerPhone: cleanPhone,
    make: cleanMake,
    model: cleanModel,
    year: safeYear,
    category: input.category === 'Pickup 4x4' ? 'Pickup 4x4' : 'SUV',
    yard: input.yard === 'Kitwe' || input.yard === 'Ndola' ? input.yard : 'Lusaka',
    mileageKm: safeMileage,
    askingPriceZmw: safePrice,
    fuel: input.fuel.trim() || 'Turbo Diesel',
    description:
      (input.description ?? '').trim() ||
      'Seller-submitted vehicle request awaiting physical inspection and documentation check.',
    photoPaths: (input.photoPaths ?? []).filter(Boolean),
    status: 'pending',
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}

export function convertSellRequestToVehicle(
  request: SellRequestRecord,
  vehicleId?: string
): Vehicle {
  const id = vehicleId?.trim() || `USR-${request.id.replace(/^SELL-/i, '')}`;
  const title = `${request.year} ${request.make} ${request.model}`.trim();
  const [coverImage = '', ...extraPhotos] = request.photoPaths.filter(Boolean);

  return {
    id,
    title,
    shortTitle: title,
    year: request.year,
    make: request.make,
    model: request.model,
    specs: `${request.fuel} · Automatic · ${request.category}`,
    shortSpecs: `${request.fuel} · Auto`,
    category: request.category,
    yard: request.yard,
    yardAddress: YARD_ADDRESS_MAP[request.yard],
    priceZmw: request.askingPriceZmw,
    mileageKm: request.mileageKm,
    fuel: request.fuel,
    transmission: 'Automatic',
    drivetrain: request.category === 'Pickup 4x4' ? '4WD' : 'AWD / 4WD',
    engine: request.fuel === 'Petrol Hybrid' ? 'Hybrid Powertrain' : 'Turbo Charged',
    color: 'Seller Submitted',
    seats: 5,
    image: coverImage,
    galleryImages: extraPhotos,
    description:
      request.description.trim() ||
      'Approved seller listing queued for 140-point yard inspection and RTSA verification.',
    inspectionHighlights: [
      'Pending Chembe’s Cars 140-point physical inspection',
      'Seller mileage & ownership details submitted online',
    ],
    documents: ['Seller White Book Check Pending', 'ZRA Duty Verification Pending'],
    isUserListing: true,
    sellerPhone: request.sellerPhone || undefined,
  };
}

export function getPendingSellRequestCount(requests: SellRequestRecord[]): number {
  return requests.filter((req) => req.status === 'pending').length;
}

export function filterSellRequests(
  requests: SellRequestRecord[],
  statusFilter: 'all' | SellRequestStatus,
  searchQuery: string
): SellRequestRecord[] {
  const q = searchQuery.trim().toLowerCase();
  return requests.filter((req) => {
    const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
    const matchesQuery =
      !q ||
      req.id.toLowerCase().includes(q) ||
      req.sellerName.toLowerCase().includes(q) ||
      req.sellerPhone.toLowerCase().includes(q) ||
      (req.sellerEmail ?? '').toLowerCase().includes(q) ||
      req.make.toLowerCase().includes(q) ||
      req.model.toLowerCase().includes(q) ||
      `${req.year}`.includes(q) ||
      req.yard.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
}

export function buildSellerWhatsappUrl(
  request: SellRequestRecord,
  currency: CurrencyCode,
  exchangeRate?: number
): string {
  const digits = request.sellerPhone.replace(/[^\d]/g, '');
  const phone = digits.startsWith('0')
    ? `260${digits.slice(1)}`
    : digits.startsWith('260')
    ? digits
    : `260${digits}`;
  const message = `Hello ${request.sellerName}, this is Chembe's Cars following up on your Sell Your Car request (${request.id}) for the ${request.year} ${request.make} ${request.model} listed at ${formatMoney(
    request.askingPriceZmw,
    currency,
    exchangeRate
  )}.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function getSellRequestStatusLabel(status: SellRequestStatus): string {
  switch (status) {
    case 'contacted':
      return 'Contacted';
    case 'approved':
      return 'Approved & Live';
    case 'declined':
      return 'Declined';
    default:
      return 'Pending Review';
  }
}
