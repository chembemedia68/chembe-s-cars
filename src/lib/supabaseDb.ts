import { supabase } from '../supabaseClient';
import type { ProvinceDeliveryInfo } from '../data/marketplaceData';
import type {
  CurrencyCode,
  FeatureSettings,
  InquiryRecord,
  InquiryStatus,
  ReservationOrder,
  ReviewRecord,
  TestDriveBooking,
  TestDriveStatus,
  UserAccount,
  UserRole,
  UserStatus,
  Vehicle,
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
  preferences: {
    favoriteIds: string[];
    recentIds: string[];
    compareIds: string[];
    reservedIds: string[];
    currency: CurrencyCode;
    tradeInCreditZmw: number;
  } | null;
  reservedVehicleIdsFromDb: string[] | null;
  confirmedVehicleIdsFromDb: string[] | null;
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
    statusVal === 'Reserved' || statusVal === 'Confirmed' ? statusVal : 'Available';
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
    status,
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

  const cleanVehicles = mappedVehicles
    ? mappedVehicles.map(({ _status: _omit, ...rest }) => rest)
    : null;

  let profiles: UserAccount[] | null = null;
  let reservations: ReservationOrder[] | null = null;
  let testDrives: TestDriveBooking[] | null = null;
  let inquiries: InquiryRecord[] | null = null;
  let preferences: SupabaseStorePayload['preferences'] = null;

  if (userId) {
    const [profilesRes, reservationsRes, testDrivesRes, inquiriesRes, prefsRes] =
      await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('reservations').select('*').order('created_at', { ascending: false }),
        supabase.from('test_drives').select('*').order('created_at', { ascending: false }),
        supabase.from('inquiries').select('*').order('created_at', { ascending: false }),
        supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
      ]);

    if (handleDbError('load profiles', profilesRes.error)) tablesReady = false;
    if (handleDbError('load reservations', reservationsRes.error)) tablesReady = false;
    if (handleDbError('load test_drives', testDrivesRes.error)) tablesReady = false;
    if (handleDbError('load inquiries', inquiriesRes.error)) tablesReady = false;
    if (handleDbError('load user_preferences', prefsRes.error)) tablesReady = false;

    profiles = profilesRes.error
      ? null
      : (profilesRes.data ?? []).map((r) => mapProfileFromRow(r as Record<string, unknown>));
    reservations = reservationsRes.error
      ? null
      : (reservationsRes.data ?? []).map((r) => mapReservationFromRow(r as Record<string, unknown>));
    testDrives = testDrivesRes.error
      ? null
      : (testDrivesRes.data ?? []).map((r) => mapTestDriveFromRow(r as Record<string, unknown>));
    inquiries = inquiriesRes.error
      ? null
      : (inquiriesRes.data ?? []).map((r) => mapInquiryFromRow(r as Record<string, unknown>));

    if (!prefsRes.error && prefsRes.data) {
      const p = prefsRes.data as Record<string, unknown>;
      preferences = {
        favoriteIds: Array.isArray(p.favorite_ids) ? p.favorite_ids.map(String) : [],
        recentIds: Array.isArray(p.recent_ids) ? p.recent_ids.map(String) : [],
        compareIds: Array.isArray(p.compare_ids) ? p.compare_ids.map(String) : [],
        reservedIds: Array.isArray(p.reserved_ids) ? p.reserved_ids.map(String) : [],
        currency: p.currency === 'USD' ? 'USD' : 'ZMW',
        tradeInCreditZmw: Number(p.trade_in_credit_zmw ?? 0),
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
    preferences,
    reservedVehicleIdsFromDb: reservedFromDb,
    confirmedVehicleIdsFromDb: confirmedFromDb,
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
export async function createVehicleDb(vehicle: Vehicle): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase
    .from('vehicles')
    .insert(mapVehicleToRow(vehicle, { userId, status: 'Available' }));
  if (error) {
    handleDbError('create vehicle', error);
    return false;
  }
  return true;
}

export async function updateVehicleDb(vehicle: Vehicle): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase
    .from('vehicles')
    .update(mapVehicleToRow(vehicle))
    .eq('id', vehicle.id);
  if (error) {
    handleDbError('update vehicle', error);
    return false;
  }
  return true;
}

export async function updateVehicleStatusDb(id: string, status: VehicleStatus): Promise<boolean> {
  const userId = await getActiveAuthUserId();
  if (!userId) return false;
  const { error } = await supabase.from('vehicles').update({ status }).eq('id', id);
  if (error) {
    handleDbError('update vehicle status', error);
    return false;
  }
  return true;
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
  name: string;
  phone?: string;
}): Promise<string | null> {
  const authUserId = await getActiveAuthUserId();
  if (!authUserId) return null;
  const { error } = await supabase
    .from('profiles')
    .update({
      name: fields.name.trim(),
      phone: fields.phone?.trim() || null,
    })
    .eq('user_id', authUserId);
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
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    handleDbError('upsert user_preferences', error);
    return false;
  }
  return true;
}
