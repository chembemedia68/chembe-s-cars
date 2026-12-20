import type {
  FeatureSettings,
  ReviewRecord,
  TradeInResult,
  UserAccount,
  UserProfileSettings,
  YardLocation,
} from '../types/fleet';

export const DEFAULT_USER_PROFILE_SETTINGS: UserProfileSettings = {
  preferredYard: 'Lusaka',
  preferredProvince: 'Lusaka',
  priceDropEmails: true,
  testDriveSms: true,
  newArrivalsNewsletter: false,
  monthlyBudgetZmw: 18000,
  downPaymentPct: 25,
  loanTermMonths: 48,
};

export const DEFAULT_FEATURE_SETTINGS: FeatureSettings = {
  currencySwitcher: true,
  compareVehicles: true,
  favoritesWatchlist: true,
  financeCalculator: true,
  tradeInEstimator: true,
  sellYourCar: true,
  recentlyViewed: true,
  deliveryEstimator: true,
  driverReviews: true,
  testDriveScheduler: true,
  announcementEnabled: false,
  announcementText: 'Special weekend viewing hours across Lusaka, Kitwe, and Ndola yards.',
  usdExchangeRate: 27.5,
};

export const ADMIN_EMAILS = ['chembemulila89@gmail.com', 'mulilachembe@yahoo.com'] as const;

export function isAdminEmail(email: string): boolean {
  return (ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export const INITIAL_ACCOUNTS: UserAccount[] = [
  {
    id: 'USR-001',
    name: 'Chembe Mulila',
    email: 'chembemulila89@gmail.com',
    phone: '+260 767486515',
    password: 'admin',
    role: 'admin',
    status: 'active',
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'USR-002',
    name: 'Chembe Mulila',
    email: 'mulilachembe@yahoo.com',
    phone: '+260 767486515',
    password: '',
    role: 'admin',
    status: 'active',
    createdAt: '2026-01-10T08:00:00.000Z',
  },
];

export interface ProvinceDeliveryInfo {
  province: string;
  hubCity: string;
  fromLusakaZmw: number;
  fromCopperbeltZmw: number;
  transitDaysFromLusaka: string;
  transitDaysFromCopperbelt: string;
}

export const PROVINCE_DELIVERIES: ProvinceDeliveryInfo[] = [
  {
    province: 'Lusaka',
    hubCity: 'Lusaka',
    fromLusakaZmw: 0,
    fromCopperbeltZmw: 6500,
    transitDaysFromLusaka: 'Same day',
    transitDaysFromCopperbelt: '1–2 days',
  },
  {
    province: 'Copperbelt',
    hubCity: 'Kitwe / Ndola',
    fromLusakaZmw: 6500,
    fromCopperbeltZmw: 0,
    transitDaysFromLusaka: '1–2 days',
    transitDaysFromCopperbelt: 'Same day',
  },
  {
    province: 'Central',
    hubCity: 'Kabwe',
    fromLusakaZmw: 4200,
    fromCopperbeltZmw: 5200,
    transitDaysFromLusaka: '1 day',
    transitDaysFromCopperbelt: '1 day',
  },
  {
    province: 'Southern',
    hubCity: 'Livingstone',
    fromLusakaZmw: 8900,
    fromCopperbeltZmw: 13500,
    transitDaysFromLusaka: '1–2 days',
    transitDaysFromCopperbelt: '2–3 days',
  },
  {
    province: 'Eastern',
    hubCity: 'Chipata',
    fromLusakaZmw: 10500,
    fromCopperbeltZmw: 14800,
    transitDaysFromLusaka: '2 days',
    transitDaysFromCopperbelt: '3 days',
  },
  {
    province: 'North-Western',
    hubCity: 'Solwezi',
    fromLusakaZmw: 11200,
    fromCopperbeltZmw: 6200,
    transitDaysFromLusaka: '2–3 days',
    transitDaysFromCopperbelt: '1 day',
  },
  {
    province: 'Northern',
    hubCity: 'Kasama',
    fromLusakaZmw: 14200,
    fromCopperbeltZmw: 12900,
    transitDaysFromLusaka: '3 days',
    transitDaysFromCopperbelt: '2–3 days',
  },
  {
    province: 'Luapula',
    hubCity: 'Mansa',
    fromLusakaZmw: 13400,
    fromCopperbeltZmw: 7900,
    transitDaysFromLusaka: '2–3 days',
    transitDaysFromCopperbelt: '1–2 days',
  },
  {
    province: 'Muchinga',
    hubCity: 'Chinsali',
    fromLusakaZmw: 12800,
    fromCopperbeltZmw: 11500,
    transitDaysFromLusaka: '2–3 days',
    transitDaysFromCopperbelt: '2–3 days',
  },
  {
    province: 'Western',
    hubCity: 'Mongu',
    fromLusakaZmw: 12500,
    fromCopperbeltZmw: 16200,
    transitDaysFromLusaka: '2–3 days',
    transitDaysFromCopperbelt: '3–4 days',
  },
];

export const INITIAL_REVIEWS: ReviewRecord[] = [
  {
    id: 'REV-1',
    author: 'Chanda Mwansa',
    city: 'Lusaka',
    vehiclePurchased: 'Toyota Hilux GD-6',
    rating: 5,
    comment:
      'Reserved online Friday evening and picked up on Great East Road Saturday morning. White book and ZRA clearance were completely ready.',
    createdAt: '2026-10-14',
  },
  {
    id: 'REV-2',
    author: 'Mutale Kapembwa',
    city: 'Kitwe',
    vehiclePurchased: 'Toyota Harrier Hybrid',
    rating: 5,
    comment:
      'The hybrid battery health report gave me peace of mind before paying a ngwee. Transparent pricing and zero back-and-forth.',
    createdAt: '2026-11-02',
  },
  {
    id: 'REV-3',
    author: 'Bwalya Tembo',
    city: 'Livingstone',
    vehiclePurchased: 'Ford Ranger Wildtrak',
    rating: 4,
    comment:
      'Video walkaround from the Ndola yard matched the truck accurately. Car arrived in Livingstone on carrier right inside two days.',
    createdAt: '2026-11-28',
  },
];

export function estimateTradeIn(params: {
  makeModel: string;
  year: number;
  mileageKm: number;
  condition: 'Excellent' | 'Good' | 'Fair';
  yard: Exclude<YardLocation, 'all'>;
}): TradeInResult {
  const currentYear = new Date().getFullYear();
  const age = Math.max(0, Math.min(20, currentYear - params.year));

  const modelLower = params.makeModel.toLowerCase();
  let baseValue = 360000;
  if (modelLower.includes('prado') || modelLower.includes('land cruiser')) baseValue = 980000;
  else if (modelLower.includes('hilux') || modelLower.includes('ranger')) baseValue = 680000;
  else if (modelLower.includes('fortuner') || modelLower.includes('everest')) baseValue = 720000;
  else if (modelLower.includes('harrier') || modelLower.includes('rav4')) baseValue = 470000;
  else if (modelLower.includes('corolla') || modelLower.includes('vitz') || modelLower.includes('fit')) {
    baseValue = 230000;
  }

  const depreciation = Math.pow(0.91, age);
  const mileageFactor = Math.max(0.55, 1 - Math.max(0, params.mileageKm - 20000) / 450000);
  const conditionFactor =
    params.condition === 'Excellent' ? 1.08 : params.condition === 'Good' ? 1.0 : 0.84;

  const mid = Math.max(65000, Math.round((baseValue * depreciation * mileageFactor * conditionFactor) / 5000) * 5000);
  const low = Math.round((mid * 0.92) / 5000) * 5000;
  const high = Math.round((mid * 1.08) / 5000) * 5000;

  return {
    vehicleLabel: `${params.year} ${params.makeModel.trim()}`,
    lowZmw: low,
    midZmw: mid,
    highZmw: high,
    condition: params.condition,
    yard: params.yard,
  };
}

export const TIME_SLOTS = ['09:00', '11:00', '14:00', '16:00'];

export const YARD_ADDRESS_MAP: Record<Exclude<YardLocation, 'all'>, string> = {
  Lusaka: 'Plot 4820, Great East Road, Lusaka',
  Kitwe: 'Plot 1204, Independence Avenue, Kitwe',
  Ndola: 'Plot 885, Broadway Road, Ndola',
};
