import { supabase } from '../supabaseClient';
import type { ProvinceDeliveryInfo } from '../data/marketplaceData';
import type {
  CurrencyCode,
  FeatureSettings,
  FuelFilter,
  InquiryRecord,
  InquiryStatus,
  PriceAlert,
  ReservationOrder,
  ReviewRecord,
  SavedSearch,
  SellRequestRecord,
  SellRequestStatus,
  SortOption,
  TestDriveBooking,
  TestDriveStatus,
  UserAccount,
  UserProfileSettings,
  UserRole,
  UserStatus,
  Vehicle,
  VehicleCategory,
  VehicleNote,
  VehicleStatus,
  YardLocation,
} from '../types/fleet';

export interface SupabaseStorePayload {
  settings: FeatureSettings | null;
  vehicles: Vehicle[] | null;
  deliveryRates: ProvinceDeliveryInfo[] | null;
  reviews: ReviewRecord[] | null;
  profiles: UserAccount[] | null;
  reservations: ReservationOrder[] | null;
  testDrives: TestDriveBooking[] | null;
  inquiries: InquiryRecord[] | null;
  sellRequests: SellRequestRecord[] | null;
  savedSearches: SavedSearch[] | null;
  priceAlerts: PriceAlert[] | null;
  vehicleNotes: VehicleNote[] | null;
  ownProfileExtra: {
    city?: string;
    avatarPath?: string;
    preferredYard?: Exclude<YardLocation, 'all'>;
  } | null;
  preferences: {
    favoriteIds: string[];
    recentIds: string[];
    compareIds: string[];
    reservedIds: string[];
    currency: CurrencyCode;
    tradeInCreditZmw: number;
    userSettings?: Partial<UserProfileSettings>;
  } | null;
  reservedVehicleIdsFromDb: string[] | null;
  confirmedVehicleIdsFromDb: string[] | null;
  soldVehicleIdsFromDb: string[] | null;
  tablesReady: boolean;
}

let warnedMissingTables = false;

function handleDbError(operation: string, error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const isMissingTable =
    code === '42P01' || code === 'PGRST205' || (error.message ?? '').includes('does not exist');
  if (isMissingTable) {
    if (!warnedMissingTables) {
      warnedMissingTables = true;
      console.warn(
        '[Supabase] Database tables not created yet. Run supabase/schema.sql in your Supabase SQL Editor.'
      );
    }
    return true;
  }
  console.warn(`[Supabase] ${operation} failed:`, error.message || code);
  return false;
}

async function getActiveAuthUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// -----------------------------------------------------------------------------
// Row Mappers (snake_case <-> camelCase)
// -----------------------------------------------------------------------------
function mapSettingsFromRow(row: Record<string, unknown>): FeatureSettings {
  return {
    currencySwitcher: Boolean(row.currency_switcher),
    compareVehicles: Boolean(row.compare_vehicles),
    favoritesWatchlist: Boolean(row.favorites_watchlist),
    financeCalculator: Boolean(row.finance_calculator),
    tradeInEstimator: Boolean(row.trade_in_estimator),
    sellYourCar: Boolean(row.sell_your_car),
    recentlyViewed: Boolean(row.recently_viewed),
    deliveryEstimator: Boolean(row.delivery_estimator),
    driverReviews: Boolean(row.driver_reviews),
    testDriveScheduler: Boolean(row.test_drive_scheduler),
    announcementEnabled: Boolean(row.announcement_enabled),
    announcementText: String(row.announcement_text ?? ''),
    usdExchangeRate: Number(row.usd_exchange_rate) > 0 ? Number(row.usd_exchange_rate) : 27.5,
  };
}

function mapSettingsToRow(settings: FeatureSettings, userId?: string | null) {
  return {
    id: 'default',
    ...(userId ? { user_id: userId } : {}),
    currency_switcher: settings.currencySwitcher,
    compare_vehicles: settings.compareVehicles,
    favorites_watchlist: settings.favoritesWatchlist,
    finance_calculator: settings.financeCalculator,
    trade_in_estimator: settings.tradeInEstimator,
    sell_your_car: settings.sellYourCar,
    recently_viewed: settings.recentlyViewed,
    delivery_estimator: settings.deliveryEstimator,
    driver_reviews: settings.driverReviews,
    test_drive_scheduler: settings.testDriveScheduler,
    announcement_enabled: settings.announcementEnabled,
    announcement_text: settings.announcementText,
    usd_exchange_rate: settings.usdExchangeRate > 0 ? settings.usdExchangeRate : 27.5,
  };
}

function mapVehicleFromRow(row: Record<string, unknown>): Vehicle & { _status?: VehicleStatus } {
  const statusVal = row.status;
  const status: VehicleStatus =
    statusVal === 'Reserved' || statusVal === 'Confirmed' || statusVal === 'Sold'
      ? statusVal
      : 'Available';
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    shortTitle: String(row.short_title ?? row.title ?? ''),
    year: Number(row.year ?? new Date().getFullYear()),
    make: String(row.make ?? ''),
    model: String(row.model ?? ''),
    specs: String(row.specs ?? ''),
    shortSpecs: String(row.short_specs ?? row.specs ?? ''),
    category: row.category === 'Pickup 4x4' ? 'Pickup 4x4' : 'SUV',
    yard: row.yard === 'Kitwe' || row.yard === 'Ndola' ? row.yard : 'Lusaka',
    yardAddress: String(row.yard_address ?? ''),
    priceZmw: Number(row.price_zmw ?? 0),
    mileageKm: Number(row.mileage_km ?? 0),
    fuel: String(row.fuel ?? ''),
    transmission: String(row.transmission ?? ''),
    drivetrain: String(row.drivetrain ?? ''),
    engine: String(row.engine ?? ''),
    color: String(row.color ?? ''),
    seats: Number(row.seats ?? 5),
    image: String(row.image ?? ''),
    description: String(row.description ?? ''),
    inspectionHighlights: Array.isArray(row.inspection_highlights)
      ? row.inspection_highlights.map(String)
      : [],
    documents: Array.isArray(row.documents) ? row.documents.map(String) : [],
    galleryImages: Array.isArray(row.gallery_images)
      ? row.gallery_images.map(String).filter(Boolean)
      : [],
    isUserListing: Boolean(row.is_user_listing),
    sellerPhone: row.seller_phone ? String(row.seller_phone) : undefined,
    _status: status,
  };
}

function mapVehicleToRow(
  vehicle: Vehicle,
  options?: { userId?: string | null; status?: VehicleStatus }
) {
  return {
    id: vehicle.id,
    ...(options?.userId ? { user_id: options.userId } : {}),
    title: vehicle.title,
    short_title: vehicle.shortTitle || vehicle.title,
    year: vehicle.year,
    make: vehicle.make,
    model: vehicle.model,
    specs: vehicle.specs,
    short_specs: vehicle.shortSpecs || vehicle.specs,
    category: vehicle.category,
    yard: vehicle.yard,
    yard_address: vehicle.yardAddress,
    price_zmw: Math.max(0, Math.round(vehicle.priceZmw)),
    mileage_km: Math.max(0, Math.round(vehicle.mileageKm)),
    fuel: vehicle.fuel,
    transmission: vehicle.transmission,
    drivetrain: vehicle.drivetrain,
    engine: vehicle.engine,
    color: vehicle.color,
    seats: Math.max(1, Math.min(20, Math.round(vehicle.seats))),
    image: vehicle.image,
    description: vehicle.description,
    inspection_highlights: vehicle.inspectionHighlights ?? [],
    documents: vehicle.documents ?? [],
    gallery_images: vehicle.galleryImages ?? [],
    is_user_listing: Boolean(vehicle.isUserListing),
    seller_phone: vehicle.sellerPhone ?? null,
    ...(options?.status ? { status: options.status } : {}),
  };
}

function mapDeliveryFromRow(row: Record<string, unknown>): ProvinceDeliveryInfo {
  return {
    province: String(row.province),
    hubCity: String(row.hub_city ?? ''),
    fromLusakaZmw: Number(row.from_lusaka_zmw ?? 0),
    fromCopperbeltZmw: Number(row.from_copperbelt_zmw ?? 0),
    transitDaysFromLusaka: String(row.transit_days_from_lusaka ?? ''),
    transitDaysFromCopperbelt: String(row.transit_days_from_copperbelt ?? ''),
  };
}

function mapProfileFromRow(row: Record<string, unknown>): UserAccount {
  return {
    id: String(row.id),
    name: String(row.name ?? 'User'),
    email: String(row.email ?? ''),
    phone: row.phone ? String(row.phone) : undefined,
    password: '', // Never stored or retrieved from profiles table
    role: row.role === 'admin' ? ('admin' as UserRole) : ('buyer' as UserRole),
    status: row.status === 'suspended' ? ('suspended' as UserStatus) : ('active' as UserStatus),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : undefined,
  };
}

function mapReservationFromRow(row: Record<string, unknown>): ReservationOrder {
  const vehiclesRaw = Array.isArray(row.vehicles) ? row.vehicles : [];
  return {
    reference: String(row.reference),
    vehicleIds: Array.isArray(row.vehicle_ids) ? row.vehicle_ids.map(String) : [],
    vehicles: vehiclesRaw.map((v) => {
      const item = v as Record<string, unknown>;
      return {
        id: String(item.id ?? ''),
        title: String(item.title ?? ''),
        yard: String(item.yard ?? ''),
        priceZmw: Number(item.priceZmw ?? 0),
      };
    }),
    totalZmw: Number(row.total_zmw ?? 0),
    tradeInCreditZmw:
      row.trade_in_credit_zmw !== null && row.trade_in_credit_zmw !== undefined
        ? Number(row.trade_in_credit_zmw)
        : undefined,
    customerName: String(row.customer_name ?? 'Guest Buyer'),
    customerEmail: String(row.customer_email ?? ''),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    holdUntil: String(row.hold_until ?? ''),
    depositMethod:
      row.deposit_method === 'lenco' ||
      row.deposit_method === 'airtel' ||
      row.deposit_method === 'mtn' ||
      row.deposit_method === 'zamtel'
        ? row.deposit_method
        : 'none',
    depositPhone: row.deposit_phone ? String(row.deposit_phone) : undefined,
    depositReference: row.deposit_reference ? String(row.deposit_reference) : undefined,
    depositAmountZmw:
      row.deposit_amount_zmw !== null && row.deposit_amount_zmw !== undefined
        ? Number(row.deposit_amount_zmw)
        : undefined,
    depositStatus:
      row.deposit_status === 'pending' || row.deposit_status === 'confirmed'
        ? row.deposit_status
        : 'none',
  };
}

function mapTestDriveFromRow(row: Record<string, unknown>): TestDriveBooking {
  const status: TestDriveStatus =
    row.status === 'completed' || row.status === 'canceled' ? row.status : 'scheduled';
  const yard: Exclude<YardLocation, 'all'> =
    row.yard === 'Kitwe' || row.yard === 'Ndola' ? row.yard : 'Lusaka';
  return {
    id: String(row.id),
    vehicleId: row.vehicle_id ? String(row.vehicle_id) : undefined,
    vehicleTitle: String(row.vehicle_title ?? ''),
    yard,
    date: String(row.date ?? ''),
    timeSlot: String(row.time_slot ?? ''),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    status,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapInquiryFromRow(row: Record<string, unknown>): InquiryRecord {
  const status: InquiryStatus =
    row.status === 'contacted' || row.status === 'resolved' ? row.status : 'new';
  const yardRaw = row.yard;
  const yard: Exclude<YardLocation, 'all'> | undefined =
    yardRaw === 'Lusaka' || yardRaw === 'Kitwe' || yardRaw === 'Ndola' ? yardRaw : undefined;
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    message: String(row.message ?? ''),
    vehicleId: row.vehicle_id ? String(row.vehicle_id) : undefined,
    yard,
    preferredDate: row.preferred_date ? String(row.preferred_date) : undefined,
    preferredTime: row.preferred_time ? String(row.preferred_time) : undefined,
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    status,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapSellRequestFromRow(row: Record<string, unknown>): SellRequestRecord {
  const status: SellRequestStatus =
    row.status === 'contacted' || row.status === 'approved' || row.status === 'declined'
      ? row.status
      : 'pending';
  const yard: Exclude<YardLocation, 'all'> =
    row.yard === 'Kitwe' || row.yard === 'Ndola' ? row.yard : 'Lusaka';
  const category: Exclude<VehicleCategory, 'all'> =
    row.category === 'Pickup 4x4' ? 'Pickup 4x4' : 'SUV';
  return {
    id: String(row.id),
    sellerName: String(row.seller_name ?? 'Private Seller'),
    sellerEmail: row.seller_email ? String(row.seller_email) : undefined,
    sellerPhone: String(row.seller_phone ?? ''),
    make: String(row.make ?? ''),
    model: String(row.model ?? ''),
    year: Number(row.year ?? new Date().getFullYear()),
    category,
    yard,
    mileageKm: Number(row.mileage_km ?? 0),
    askingPriceZmw: Number(row.asking_price_zmw ?? 0),
    fuel: String(row.fuel ?? 'Turbo Diesel'),
    description: String(row.description ?? ''),
    photoPaths: Array.isArray(row.photo_paths) ? row.photo_paths.map(String).filter(Boolean) : [],
    status,
    adminNotes: row.admin_notes ? String(row.admin_notes) : undefined,
    publishedVehicleId: row.published_vehicle_id ? String(row.published_vehicle_id) : undefined,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapReviewFromRow(row: Record<string, unknown>): ReviewRecord {
  return {
    id: String(row.id),
    author: String(row.author ?? ''),
    city: String(row.city ?? ''),
    vehiclePurchased: String(row.vehicle_purchased ?? ''),
    rating: Math.max(1, Math.min(5, Number(row.rating ?? 5))),
    comment: String(row.comment ?? ''),
    hidden: Boolean(row.hidden),
    createdAt: row.created_at ? String(row.created_at).split('T')[0] : '',
  };
}

// -----------------------------------------------------------------------------
// READ: Load public catalog + authenticated user's data (RLS-filtered)
// -----------------------------------------------------------------------------
export async function loadSupabaseStoreData(): Promise<SupabaseStorePayload> {
  const userId = await getActiveAuthUserId();
  let tablesReady = true;

  const [settingsRes, vehiclesRes, deliveryRes, reviewsRes] = await Promise.all([
    supabase.from('app_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('vehicles').select('*').order('created_at', { ascending: false }),
    supabase.from('delivery_rates').select('*').order('province', { ascending: true }),
    supabase.from('reviews').select('*').order('created_at', { ascending: false }),
  ]);

  if (handleDbError('load app_settings', settingsRes.error)) tablesReady = false;
  if (handleDbError('load vehicles', vehiclesRes.error)) tablesReady = false;
  if (handleDbError('load delivery_rates', deliveryRes.error)) tablesReady = false;
  if (handleDbError('load reviews', reviewsRes.error)) tablesReady = false;

  const mappedVehicles = vehiclesRes.error
    ? null
    : (vehiclesRes.data ?? []).map((row) => mapVehicleFromRow(row as Record<string, unknown>));

  const reservedFromDb = mappedVehicles
    ? mappedVehicles.filter((v) => v._status === 'Reserved').map((v) => v.id)
    : null;
  const confirmedFromDb = mappedVehicles
    ? mappedVehicles.filter((v) => v._status === 'Confirmed').map((v) => v.id)
    : null;
  const soldFromDb = mappedVehicles
    ? mappedVehicles.filter((v) => v._status === 'Sold').map((v) => v.id)
    : null;

  const cleanVehicles = mappedVehicles
    ? mappedVehicles.map(({ _status: _omit, ...rest }) => rest)
    : null;

  let profiles: UserAccount[] | null = null;
  let reservations: ReservationOrder[] | null = null;
  let testDrives: TestDriveBooking[] | null = null;
  let inquiries: InquiryRecord[] | null = null;
  let sellRequests: SellRequestRecord[] | null = null;
  let savedSearches: SavedSearch[] | null = null;
  let priceAlerts: PriceAlert[] | null = null;
  let vehicleNotes: VehicleNote[] | null = null;
  let ownProfileExtra: SupabaseStorePayload['ownProfileExtra'] = null;
  let preferences: SupabaseStorePayload['preferences'] = null;

  if (userId) {
    const [
      profilesRes,
      reservationsRes,
      testDrivesRes,
      inquiriesRes,
      sellRequestsRes,
      prefsRes,
      searchesRes,
      alertsRes,
      notesRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('reservations').select('*').order('created_at', { ascending: false }),
      supabase.from('test_drives').select('*').order('created_at', { ascending: false }),
      supabase.from('inquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('sell_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('saved_searches').select('*').order('created_at', { ascending: false }),
      supabase.from('price_alerts').select('*').order('created_at', { ascending: false }),
      supabase.from('vehicle_notes').select('*').order('updated_at', { ascending: false }),
    ]);

    if (handleDbError('load profiles', profilesRes.error)) tablesReady = false;
    if (handleDbError('load reservations', reservationsRes.error)) tablesReady = false;
    if (handleDbError('load test_drives', testDrivesRes.error)) tablesReady = false;
    if (handleDbError('load inquiries', inquiriesRes.error)) tablesReady = false;
    if (handleDbError('load user_preferences', prefsRes.error)) tablesReady = false;
    handleDbError('load sell_requests', sellRequestsRes.error);
    handleDbError('load saved_searches', searchesRes.error);
    handleDbError('load price_alerts', alertsRes.error);
    handleDbError('load vehicle_notes', notesRes.error);

    if (!sellRequestsRes.error && sellRequestsRes.data) {
      sellRequests = (sellRequestsRes.data as Array<Record<string, unknown>>).map((r) =>
        mapSellRequestFromRow(r)
      );
    }

    profiles = profilesRes.error
      ? null
      : (profilesRes.data ?? []).map((r) => mapProfileFromRow(r as Record<string, unknown>));

    if (!profilesRes.error && profilesRes.data) {
      const ownRow = (profilesRes.data as Array<Record<string, unknown>>).find(
        (r) => String(r.user_id ?? '') === userId
      );
      if (ownRow) {
        const yardRaw = ownRow.preferred_yard;
        ownProfileExtra = {
          city: ownRow.city ? String(ownRow.city) : undefined,
          avatarPath: ownRow.avatar_path ? String(ownRow.avatar_path) : undefined,
          preferredYard:
            yardRaw === 'Lusaka' || yardRaw === 'Kitwe' || yardRaw === 'Ndola'
              ? yardRaw
              : undefined,
        };
      }
    }

    reservations = reservationsRes.error
      ? null
      : (reservationsRes.data ?? []).map((r) => mapReservationFromRow(r as Record<string, unknown>));
    testDrives = testDrivesRes.error
      ? null
      : (testDrivesRes.data ?? []).map((r) => mapTestDriveFromRow(r as Record<string, unknown>));
    inquiries = inquiriesRes.error
      ? null
      : (inquiriesRes.data ?? []).map((r) => mapInquiryFromRow(r as Record<string, unknown>));

    if (!searchesRes.error && searchesRes.data) {
      savedSearches = (searchesRes.data as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id),
        label: String(r.label ?? ''),
        query: String(r.query ?? ''),
        category: (r.category === 'Pickup 4x4' || r.category === 'SUV'
          ? r.category
          : 'all') as VehicleCategory,
        yard: (r.yard === 'Lusaka' || r.yard === 'Kitwe' || r.yard === 'Ndola'
          ? r.yard
          : 'all') as YardLocation,
        fuel: (r.fuel === 'Diesel' || r.fuel === 'Hybrid' ? r.fuel : 'all') as FuelFilter,
        maxPriceZmw: Number(r.max_price_zmw ?? 2000000),
        sortBy: (r.sort_by === 'price-asc' ||
        r.sort_by === 'price-desc' ||
        r.sort_by === 'mileage-asc' ||
        r.sort_by === 'year-desc'
          ? r.sort_by
          : 'featured') as SortOption,
        createdAt: r.created_at ? String(r.created_at) : new Date().toISOString(),
      }));
    }

    if (!alertsRes.error && alertsRes.data) {
      priceAlerts = (alertsRes.data as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id),
        vehicleId: String(r.vehicle_id),
        vehicleTitle: String(r.vehicle_title ?? ''),
        targetPriceZmw: Number(r.target_price_zmw ?? 0),
        createdAt: r.created_at ? String(r.created_at) : new Date().toISOString(),
      }));
    }

    if (!notesRes.error && notesRes.data) {
      vehicleNotes = (notesRes.data as Array<Record<string, unknown>>).map((r) => ({
        vehicleId: String(r.vehicle_id),
        text: String(r.text ?? ''),
        updatedAt: r.updated_at ? String(r.updated_at) : new Date().toISOString(),
      }));
    }

    if (!prefsRes.error && prefsRes.data) {
      const p = prefsRes.data as Record<string, unknown>;
      const yardRaw = p.preferred_yard;
      preferences = {
        favoriteIds: Array.isArray(p.favorite_ids) ? p.favorite_ids.map(String) : [],
        recentIds: Array.isArray(p.recent_ids) ? p.recent_ids.map(String) : [],
        compareIds: Array.isArray(p.compare_ids) ? p.compare_ids.map(String) : [],
        reservedIds: Array.isArray(p.reserved_ids) ? p.reserved_ids.map(String) : [],
        currency: p.currency === 'USD' ? 'USD' : 'ZMW',
        tradeInCreditZmw: Number(p.trade_in_credit_zmw ?? 0),
        userSettings: {
          ...(yardRaw === 'Lusaka' || yardRaw === 'Kitwe' || yardRaw === 'Ndola'
            ? { preferredYard: yardRaw }
            : {}),
          ...(p.preferred_province ? { preferredProvince: String(p.preferred_province) } : {}),
          ...(typeof p.price_drop_emails === 'boolean'
            ? { priceDropEmails: p.price_drop_emails }
            : {}),
          ...(typeof p.test_drive_sms === 'boolean' ? { testDriveSms: p.test_drive_sms } : {}),
          ...(typeof p.new_arrivals_newsletter === 'boolean'
            ? { newArrivalsNewsletter: p.new_arrivals_newsletter }
            : {}),
          ...(Number(p.monthly_budget_zmw) >= 1000
            ? { monthlyBudgetZmw: Number(p.monthly_budget_zmw) }
            : {}),
          ...(typeof p.down_payment_pct === 'number'
            ? { downPaymentPct: p.down_payment_pct }
            : {}),
          ...(typeof p.loan_term_months === 'number'
            ? { loanTermMonths: p.loan_term_months }
            : {}),
        },
      };
    }
  }

  return {
    settings:
      !settingsRes.error && settingsRes.data
        ? mapSettingsFromRow(settingsRes.data as Record<string, unknown>)
        : null,
    vehicles: cleanVehicles,
    deliveryRates: deliveryRes.error
      ? null
      : (deliveryRes.data ?? []).map((r) => mapDeliveryFromRow(r as Record<string, unknown>)),
    reviews: reviewsRes.error
      ? null
      : (reviewsRes.data ?? []).map((r) => mapReviewFromRow(r as Record<string, unknown>)),
    profiles,
    reservations,
    testDrives,
    inquiries,
    sellRequests,
    savedSearches,
    priceAlerts,
    vehicleNotes,
    ownProfileExtra,
    preferences,
    reservedVehicleIdsFromDb: reservedFromDb,
    confirmedVehicleIdsFromDb: confirmedFromDb,
    soldVehicleIdsFromDb: soldFromDb,
    tablesReady,
  };
}

// -----------------------------------------------------------------------------
// App Settings (Admin)
// -----------------------------------------------------------------------------
export async function updateAppSettingsDb(settings: FeatureSettings): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase
    .from('app_settings')
    .upsert(mapSettingsToRow(settings, userId), { onConflict: 'id' });
  if (error) {
    handleDbError('update app_settings', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Vehicles (Admin & User Seller Listings)
// -----------------------------------------------------------------------------
export interface VehicleDbResult {
  ok: boolean;
  error?: string;
}

export async function createVehicleDb(
  vehicle: Vehicle,
  status: VehicleStatus = 'Available'
): Promise<VehicleDbResult> {
  const userId = await getActiveAuthUserId();
  if (!userId) return { ok: false, error: 'Sign in as admin to save vehicles to Supabase.' };
  const { error } = await supabase
    .from('vehicles')
    .insert(mapVehicleToRow(vehicle, { userId, status }));
  if (error) {
    handleDbError('create vehicle', error);
    return { ok: false, error: error.message || error.code || 'Could not save vehicle.' };
  }
  return { ok: true };
}

export async function updateVehicleDb(
  vehicle: Vehicle,
  status?: VehicleStatus
): Promise<VehicleDbResult> {
  const userId = await getActiveAuthUserId();
  if (!userId) return { ok: false, error: 'Sign in as admin to update vehicles in Supabase.' };
  const payload = mapVehicleToRow(vehicle, status ? { status } : undefined);
  const { data, error } = await supabase
    .from('vehicles')
    .update(payload)
    .eq('id', vehicle.id)
    .select('id');
  if (error) {
    handleDbError('update vehicle', error);
    return { ok: false, error: error.message || error.code || 'Could not update vehicle.' };
  }
  // If this was a local/seeded vehicle not yet stored in Supabase, insert it now
  // so future refreshes and buyers see the saved changes.
  if (!data || data.length === 0) {
    const { error: insertError } = await supabase
      .from('vehicles')
      .insert(mapVehicleToRow(vehicle, { userId, status: status ?? 'Available' }));
    if (insertError) {
      handleDbError('insert missing vehicle on update', insertError);
      return {
        ok: false,
        error: insertError.message || insertError.code || 'Could not persist vehicle.',
      };
    }
  }
  return { ok: true };
}

export async function updateVehicleStatusDb(
  id: string,
  status: VehicleStatus,
  fallbackVehicle?: Vehicle
): Promise<VehicleDbResult> {
  const userId = await getActiveAuthUserId();
  if (!userId) return { ok: false, error: 'Sign in as admin to update vehicle status.' };
  const { data, error } = await supabase
    .from('vehicles')
    .update({ status })
    .eq('id', id)
    .select('id');
  if (error) {
    handleDbError('update vehicle status', error);
    return { ok: false, error: error.message || error.code || 'Could not update vehicle status.' };
  }
  if ((!data || data.length === 0) && fallbackVehicle) {
    const { error: insertError } = await supabase
      .from('vehicles')
      .insert(mapVehicleToRow(fallbackVehicle, { userId, status }));
    if (insertError) {
      handleDbError('insert missing vehicle on status update', insertError);
      return {
        ok: false,
        error: insertError.message || insertError.code || 'Could not save vehicle status.',
      };
    }
  }
  return { ok: true };
}

export async function deleteVehicleDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('vehicles').delete().eq('id', id);
  if (error) {
    handleDbError('delete vehicle', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Delivery Rates (Admin)
// -----------------------------------------------------------------------------
export async function updateDeliveryRateDb(
  province: string,
  field: 'fromLusakaZmw' | 'fromCopperbeltZmw',
  value: number
): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const column = field === 'fromLusakaZmw' ? 'from_lusaka_zmw' : 'from_copperbelt_zmw';
  const safeValue = Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  const { error } = await supabase
    .from('delivery_rates')
    .update({ [column]: safeValue, user_id: userId })
    .eq('province', province);
  if (error) {
    handleDbError('update delivery_rate', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// User Profiles (Admin User Database — never writes passwords)
// -----------------------------------------------------------------------------
export async function createProfileDb(user: UserAccount): Promise<string | null> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return null;
  const { error } = await supabase.from('profiles').insert({
    id: user.id,
    name: user.name.trim(),
    email: user.email.trim().toLowerCase(),
    phone: user.phone?.trim() || null,
    role: user.role,
    status: user.status,
  });
  if (error) {
    handleDbError('create profile', error);
    return error.message;
  }
  return null;
}

export async function updateProfileDb(user: UserAccount): Promise<string | null> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return null;
  const { error } = await supabase
    .from('profiles')
    .update({
      name: user.name.trim(),
      email: user.email.trim().toLowerCase(),
      phone: user.phone?.trim() || null,
      role: user.role,
      status: user.status,
      ...(user.lastLoginAt ? { last_login_at: user.lastLoginAt } : {}),
    })
    .eq('id', user.id);
  if (error) {
    handleDbError('update profile', error);
    return error.message;
  }
  return null;
}

export async function deleteProfileDb(id: string): Promise<boolean> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return false;
  const { error } = await supabase.from('profiles').delete().eq('id', id);
  if (error) {
    handleDbError('delete profile', error);
    return false;
  }
  return true;
}

export async function touchLastLoginDb(email: string): Promise<void> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return;
  const { error } = await supabase
    .from('profiles')
    .update({ last_login_at: new Date().toISOString() })
    .eq('email', email.trim().toLowerCase());
  if (error) {
    handleDbError('touch last_login_at', error);
  }
}

export async function updateOwnProfileDb(fields: {
  name?: string;
  phone?: string;
  city?: string;
  avatarPath?: string | null;
  preferredYard?: Exclude<YardLocation, 'all'>;
}): Promise<string | null> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return null;
  const patch: Record<string, unknown> = {};
  if (fields.name !== undefined) patch.name = fields.name.trim();
  if (fields.phone !== undefined) patch.phone = fields.phone.trim() || null;
  if (fields.city !== undefined) patch.city = fields.city.trim() || null;
  if (fields.avatarPath !== undefined) patch.avatar_path = fields.avatarPath || null;
  if (fields.preferredYard !== undefined) patch.preferred_yard = fields.preferredYard;

  const { error } = await supabase.from('profiles').update(patch).eq('user_id', authUserId);
  if (error) {
    handleDbError('update own profile', error);
    return error.message;
  }
  return null;
}

// -----------------------------------------------------------------------------
// Reservations
// -----------------------------------------------------------------------------
export async function createReservationDb(order: ReservationOrder): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reservations').insert({
    reference: order.reference,
    user_id: userId,
    vehicle_ids: order.vehicleIds,
    vehicles: order.vehicles,
    total_zmw: Math.max(0, Math.round(order.totalZmw)),
    trade_in_credit_zmw:
      order.tradeInCreditZmw && order.tradeInCreditZmw > 0
        ? Math.round(order.tradeInCreditZmw)
        : null,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    hold_until: order.holdUntil,
    deposit_method: order.depositMethod ?? 'none',
    deposit_phone: order.depositPhone ?? null,
    deposit_reference: order.depositReference ?? null,
    deposit_amount_zmw:
      order.depositAmountZmw && order.depositAmountZmw > 0
        ? Math.round(order.depositAmountZmw)
        : null,
    deposit_status: order.depositStatus ?? 'none',
  });
  if (error) {
    handleDbError('create reservation', error);
    return false;
  }
  if (order.vehicleIds.length > 0) {
    const { error: vehErr } = await supabase
      .from('vehicles')
      .update({ status: 'Confirmed' })
      .in('id', order.vehicleIds);
    handleDbError('confirm vehicles status', vehErr);
  }
  return true;
}

export async function releaseReservationVehiclesDb(vehicleIds: string[]): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId || vehicleIds.length === 0) return false;
  const { error } = await supabase
    .from('vehicles')
    .update({ status: 'Available' })
    .in('id', vehicleIds);
  if (error) {
    handleDbError('release reservation vehicles', error);
    return false;
  }
  return true;
}

export async function deleteReservationDb(reference: string, vehicleIds: string[]): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  if (vehicleIds.length > 0) {
    await supabase.from('vehicles').update({ status: 'Available' }).in('id', vehicleIds);
  }
  const { error } = await supabase.from('reservations').delete().eq('reference', reference);
  if (error) {
    handleDbError('delete reservation', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Test Drives
// -----------------------------------------------------------------------------
export async function createTestDriveDb(booking: TestDriveBooking): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('test_drives').insert({
    id: booking.id,
    user_id: userId,
    vehicle_id: booking.vehicleId ?? null,
    vehicle_title: booking.vehicleTitle,
    yard: booking.yard,
    date: booking.date,
    time_slot: booking.timeSlot,
    name: booking.name,
    phone: booking.phone,
    ...(booking.customerEmail?.trim() ? { customer_email: booking.customerEmail.trim().toLowerCase() } : {}),
    notes: booking.notes ?? null,
    status: booking.status ?? 'scheduled',
  });
  if (error) {
    handleDbError('create test_drive', error);
    return false;
  }
  return true;
}

export async function updateTestDriveStatusDb(
  id: string,
  status: TestDriveStatus
): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('test_drives').update({ status }).eq('id', id);
  if (error) {
    handleDbError('update test_drive', error);
    return false;
  }
  return true;
}

export async function deleteTestDriveDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('test_drives').delete().eq('id', id);
  if (error) {
    handleDbError('delete test_drive', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Inquiries
// -----------------------------------------------------------------------------
export async function createInquiryDb(inquiry: InquiryRecord): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('inquiries').insert({
    id: inquiry.id,
    user_id: userId,
    name: inquiry.name,
    phone: inquiry.phone,
    message: inquiry.message,
    vehicle_id: inquiry.vehicleId ?? null,
    yard: inquiry.yard ?? null,
    preferred_date: inquiry.preferredDate ?? null,
    preferred_time: inquiry.preferredTime ?? null,
    ...(inquiry.customerEmail?.trim() ? { customer_email: inquiry.customerEmail.trim().toLowerCase() } : {}),
    status: inquiry.status ?? 'new',
  });
  if (error) {
    handleDbError('create inquiry', error);
    return false;
  }
  return true;
}

export async function updateInquiryStatusDb(id: string, status: InquiryStatus): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('inquiries').update({ status }).eq('id', id);
  if (error) {
    handleDbError('update inquiry', error);
    return false;
  }
  return true;
}

export async function deleteInquiryDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('inquiries').delete().eq('id', id);
  if (error) {
    handleDbError('delete inquiry', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Reviews (Moderation)
// -----------------------------------------------------------------------------
export async function createReviewDb(review: ReviewRecord): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reviews').insert({
    id: review.id,
    user_id: userId,
    author: review.author,
    city: review.city,
    vehicle_purchased: review.vehiclePurchased,
    rating: Math.max(1, Math.min(5, Math.round(review.rating))),
    comment: review.comment,
    hidden: Boolean(review.hidden),
  });
  if (error) {
    handleDbError('create review', error);
    return false;
  }
  return true;
}

export async function updateReviewHiddenDb(id: string, hidden: boolean): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reviews').update({ hidden }).eq('id', id);
  if (error) {
    handleDbError('update review hidden', error);
    return false;
  }
  return true;
}

export async function deleteReviewDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) {
    handleDbError('delete review', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Per-User Storefront Preferences (auth.uid())
// -----------------------------------------------------------------------------
export async function upsertUserPreferencesDb(prefs: {
  favoriteIds: string[];
  recentIds: string[];
  compareIds: string[];
  reservedIds: string[];
  currency: CurrencyCode;
  tradeInCreditZmw: number;
  userSettings?: UserProfileSettings;
}): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('user_preferences').upsert(
    {
      user_id: userId,
      favorite_ids: prefs.favoriteIds,
      recent_ids: prefs.recentIds,
      compare_ids: prefs.compareIds,
      reserved_ids: prefs.reservedIds,
      currency: prefs.currency,
      trade_in_credit_zmw: Math.max(0, Math.round(prefs.tradeInCreditZmw)),
      ...(prefs.userSettings
        ? {
            preferred_yard: prefs.userSettings.preferredYard,
            preferred_province: prefs.userSettings.preferredProvince,
            price_drop_emails: prefs.userSettings.priceDropEmails,
            test_drive_sms: prefs.userSettings.testDriveSms,
            new_arrivals_newsletter: prefs.userSettings.newArrivalsNewsletter,
            monthly_budget_zmw: Math.max(1000, Math.round(prefs.userSettings.monthlyBudgetZmw)),
            down_payment_pct: Math.max(0, Math.min(80, Math.round(prefs.userSettings.downPaymentPct))),
            loan_term_months: Math.max(12, Math.min(72, Math.round(prefs.userSettings.loanTermMonths))),
          }
        : {}),
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    handleDbError('upsert user_preferences', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Saved Searches, Price Alerts, Vehicle Notes (auth.uid())
// -----------------------------------------------------------------------------
export async function createSavedSearchDb(search: SavedSearch): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('saved_searches').insert({
    id: search.id,
    user_id: userId,
    label: search.label,
    query: search.query,
    category: search.category,
    yard: search.yard,
    fuel: search.fuel,
    max_price_zmw: search.maxPriceZmw,
    sort_by: search.sortBy,
  });
  if (error) {
    handleDbError('create saved_search', error);
    return false;
  }
  return true;
}

export async function deleteSavedSearchDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('saved_searches').delete().eq('id', id);
  if (error) {
    handleDbError('delete saved_search', error);
    return false;
  }
  return true;
}

export async function upsertPriceAlertDb(alert: PriceAlert): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('price_alerts').upsert(
    {
      id: alert.id,
      user_id: userId,
      vehicle_id: alert.vehicleId,
      vehicle_title: alert.vehicleTitle,
      target_price_zmw: Math.max(1, Math.round(alert.targetPriceZmw)),
    },
    { onConflict: 'user_id,vehicle_id' }
  );
  if (error) {
    handleDbError('upsert price_alert', error);
    return false;
  }
  return true;
}

export async function deletePriceAlertDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('price_alerts').delete().eq('id', id);
  if (error) {
    handleDbError('delete price_alert', error);
    return false;
  }
  return true;
}

export async function upsertVehicleNoteDb(vehicleId: string, text: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  if (!text.trim()) {
    const { error } = await supabase
      .from('vehicle_notes')
      .delete()
      .eq('user_id', userId)
      .eq('vehicle_id', vehicleId);
    if (error) {
      handleDbError('delete vehicle_note', error);
      return false;
    }
    return true;
  }
  const { error } = await supabase.from('vehicle_notes').upsert(
    {
      user_id: userId,
      vehicle_id: vehicleId,
      text: text.trim(),
    },
    { onConflict: 'user_id,vehicle_id' }
  );
  if (error) {
    handleDbError('upsert vehicle_note', error);
    return false;
  }
  return true;
}

// -----------------------------------------------------------------------------
// Sell Your Car Requests (Public submit, Admin review & approve)
// -----------------------------------------------------------------------------
export async function createSellRequestDb(request: SellRequestRecord): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  const { error } = await supabase.from('sell_requests').insert({
    id: request.id,
    ...(userId ? { user_id: userId } : {}),
    seller_name: request.sellerName.trim(),
    seller_email: request.sellerEmail?.trim() || null,
    seller_phone: request.sellerPhone.trim(),
    make: request.make.trim(),
    model: request.model.trim(),
    year: request.year,
    category: request.category,
    yard: request.yard,
    mileage_km: Math.max(0, Math.round(request.mileageKm)),
    asking_price_zmw: Math.max(1, Math.round(request.askingPriceZmw)),
    fuel: request.fuel.trim() || 'Turbo Diesel',
    description: request.description.trim(),
    photo_paths: request.photoPaths ?? [],
    status: 'pending',
  });
  if (error) {
    handleDbError('create sell_request', error);
    return false;
  }
  return true;
}

export async function updateSellRequestDb(
  id: string,
  patch: {
    status?: SellRequestStatus;
    adminNotes?: string;
    publishedVehicleId?: string;
  }
): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const rowPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) rowPatch.status = patch.status;
  if (patch.adminNotes !== undefined) rowPatch.admin_notes = patch.adminNotes.trim() || null;
  if (patch.publishedVehicleId !== undefined) {
    rowPatch.published_vehicle_id = patch.publishedVehicleId || null;
  }
  const { error } = await supabase.from('sell_requests').update(rowPatch).eq('id', id);
  if (error) {
    handleDbError('update sell_request', error);
    return false;
  }
  return true;
}

export async function deleteSellRequestDb(id: string): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('sell_requests').delete().eq('id', id);
  if (error) {
    handleDbError('delete sell_request', error);
    return false;
  }
  return true;
}

// Transactional emails are triggered strictly server-side by Supabase Database Webhooks
// targeting the send-notification Edge Function (never from the browser).

