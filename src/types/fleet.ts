export type VehicleCategory = 'all' | 'Pickup 4x4' | 'SUV';

export type YardLocation = 'all' | 'Lusaka' | 'Kitwe' | 'Ndola';

export type VehicleStatus = 'Available' | 'Reserved' | 'Confirmed' | 'Sold';

export type CurrencyCode = 'ZMW' | 'USD';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'mileage-asc' | 'year-desc';

export type FuelFilter = 'all' | 'Diesel' | 'Hybrid';

export type UserRole = 'admin' | 'buyer';

export type UserStatus = 'active' | 'suspended';

export type InquiryStatus = 'new' | 'contacted' | 'resolved';

export type TestDriveStatus = 'scheduled' | 'completed' | 'canceled';

export type SellRequestStatus = 'pending' | 'contacted' | 'approved' | 'declined';

export interface FeatureSettings {
  currencySwitcher: boolean;
  compareVehicles: boolean;
  favoritesWatchlist: boolean;
  financeCalculator: boolean;
  tradeInEstimator: boolean;
  sellYourCar: boolean;
  recentlyViewed: boolean;
  deliveryEstimator: boolean;
  driverReviews: boolean;
  testDriveScheduler: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  usdExchangeRate: number;
}

export interface Vehicle {
  id: string;
  title: string;
  shortTitle: string;
  year: number;
  make: string;
  model: string;
  specs: string;
  shortSpecs: string;
  category: Exclude<VehicleCategory, 'all'>;
  yard: Exclude<YardLocation, 'all'>;
  yardAddress: string;
  priceZmw: number;
  mileageKm: number;
  fuel: string;
  transmission: string;
  drivetrain: string;
  engine: string;
  color: string;
  seats: number;
  image: string;
  description: string;
  inspectionHighlights: string[];
  documents: string[];
  galleryImages?: string[];
  isUserListing?: boolean;
  sellerPhone?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  lastLoginAt?: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  city?: string;
  avatarPath?: string;
  preferredYard?: Exclude<YardLocation, 'all'>;
  memberSince?: string;
}

export interface UserProfileSettings {
  preferredYard: Exclude<YardLocation, 'all'>;
  preferredProvince: string;
  priceDropEmails: boolean;
  testDriveSms: boolean;
  newArrivalsNewsletter: boolean;
  monthlyBudgetZmw: number;
  downPaymentPct: number;
  loanTermMonths: number;
}

export interface SavedSearch {
  id: string;
  label: string;
  query: string;
  category: VehicleCategory;
  yard: YardLocation;
  fuel: FuelFilter;
  maxPriceZmw: number;
  sortBy: SortOption;
  createdAt: string;
}

export interface PriceAlert {
  id: string;
  vehicleId: string;
  vehicleTitle: string;
  targetPriceZmw: number;
  createdAt: string;
}

export interface VehicleNote {
  vehicleId: string;
  text: string;
  updatedAt: string;
}

export interface ReservationOrder {
  reference: string;
  vehicleIds: string[];
  vehicles: Array<{
    id: string;
    title: string;
    yard: string;
    priceZmw: number;
  }>;
  totalZmw: number;
  tradeInCreditZmw?: number;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  holdUntil: string;
  depositMethod?: 'none' | 'lenco' | 'airtel' | 'mtn' | 'zamtel';
  depositPhone?: string;
  depositReference?: string;
  depositAmountZmw?: number;
  depositStatus?: 'none' | 'pending' | 'confirmed';
}

export interface InquiryRecord {
  id: string;
  name: string;
  phone: string;
  message: string;
  vehicleId?: string;
  yard?: Exclude<YardLocation, 'all'>;
  preferredDate?: string;
  preferredTime?: string;
  customerEmail?: string;
  status?: InquiryStatus;
  createdAt: string;
}

export interface TestDriveBooking {
  id: string;
  vehicleId?: string;
  vehicleTitle: string;
  yard: Exclude<YardLocation, 'all'>;
  date: string;
  timeSlot: string;
  name: string;
  phone: string;
  customerEmail?: string;
  notes?: string;
  status?: TestDriveStatus;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  author: string;
  city: string;
  vehiclePurchased: string;
  rating: number;
  comment: string;
  hidden?: boolean;
  createdAt: string;
}

export interface TradeInResult {
  vehicleLabel: string;
  lowZmw: number;
  midZmw: number;
  highZmw: number;
  condition: 'Excellent' | 'Good' | 'Fair';
  yard: Exclude<YardLocation, 'all'>;
}

export interface SellRequestRecord {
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
  description: string;
  photoPaths: string[];
  status: SellRequestStatus;
  adminNotes?: string;
  publishedVehicleId?: string;
  createdAt: string;
}
