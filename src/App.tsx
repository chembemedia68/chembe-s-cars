import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Megaphone, MessageCircle } from 'lucide-react';
import { AdminConsole } from './components/AdminConsole';
import { AuthModal, type AuthMode } from './components/AuthModal';
import { CompareModal } from './components/CompareModal';
import { CompareTray } from './components/CompareTray';
import { FinanceModal } from './components/FinanceModal';
import { FleetSection } from './components/FleetSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { InfoSections } from './components/InfoSections';
import { LegalModal } from './components/LegalModal';
import { ReservedDrawer, type ReservationDepositPayload } from './components/ReservedDrawer';
import { ReviewsDeliverySection } from './components/ReviewsDeliverySection';
import { SellCarModal } from './components/SellCarModal';
import { ToolsAndRecentSection } from './components/ToolsAndRecentSection';
import { TradeInModal } from './components/TradeInModal';
import { VehicleDetailModal } from './components/VehicleDetailModal';
import { INITIAL_FLEET } from './data/fleetData';
import {
  healSeededVehicleImages,
  hydrateFleetFromRemote,
  matchesFleetPriceFilter,
} from './utils/fleetHydration';
import { convertSellRequestToVehicle } from './utils/sellRequests';
import { supabase } from './supabaseClient';
import { deleteAppFile, isStoragePath } from './lib/supabaseStorage';
import {
  createInquiryDb,
  createProfileDb,
  createReservationDb,
  createReviewDb,
  createSavedSearchDb,
  createSellRequestDb,
  createTestDriveDb,
  createVehicleDb,
  deleteInquiryDb,
  deletePriceAlertDb,
  deleteProfileDb,
  deleteReservationDb,
  deleteReviewDb,
  deleteSavedSearchDb,
  deleteSellRequestDb,
  deleteTestDriveDb,
  deleteVehicleDb,
  loadSupabaseStoreData,
  releaseReservationVehiclesDb,
  touchLastLoginDb,
  updateAppSettingsDb,
  updateDeliveryRateDb,
  updateInquiryStatusDb,
  updateOwnProfileDb,
  updateProfileDb,
  updateReviewHiddenDb,
  updateSellRequestDb,
  updateTestDriveStatusDb,
  updateVehicleDb,
  updateVehicleStatusDb,
  upsertPriceAlertDb,
  upsertUserPreferencesDb,
  upsertVehicleNoteDb,
} from './lib/supabaseDb';
import {
  DEFAULT_FEATURE_SETTINGS,
  DEFAULT_USER_PROFILE_SETTINGS,
  INITIAL_ACCOUNTS,
  INITIAL_REVIEWS,
  PROVINCE_DELIVERIES,
  isAdminEmail,
  type ProvinceDeliveryInfo,
} from './data/marketplaceData';
import type {
  CurrencyCode,
  FeatureSettings,
  FuelFilter,
  InquiryRecord,
  InquiryStatus,
  PriceAlert,
  PublicUser,
  ReservationOrder,
  ReviewRecord,
  SavedSearch,
  SellRequestRecord,
  SellRequestStatus,
  SortOption,
  TestDriveBooking,
  TestDriveStatus,
  TradeInResult,
  UserAccount,
  UserProfileSettings,
  Vehicle,
  VehicleCategory,
  VehicleNote,
  VehicleStatus,
  YardLocation,
} from './types/fleet';

const MAX_COMPARE = 3;
const MAX_RECENT = 4;

const STORAGE_KEYS = {
  reservedIds: 'chembes_cars_reserved_ids_v1',
  confirmedIds: 'chembes_cars_confirmed_ids_v1',
  soldIds: 'chembes_cars_sold_ids_v1',
  compareIds: 'chembes_cars_compare_ids_v1',
  favoriteIds: 'chembes_cars_favorite_ids_v1',
  recentIds: 'chembes_cars_recent_ids_v1',
  userListings: 'chembes_cars_user_listings_v1',
  fleet: 'chembes_cars_fleet_v1',
  settings: 'chembes_cars_settings_v1',
  deliveryRates: 'chembes_cars_delivery_rates_v1',
  orders: 'chembes_cars_orders_v1',
  testDrives: 'chembes_cars_test_drives_v1',
  inquiries: 'chembes_cars_inquiries_v1',
  sellRequests: 'chembes_cars_sell_requests_v1',
  reviews: 'chembes_cars_reviews_v1',
  accounts: 'chembes_cars_accounts_v1',
  currentUser: 'chembes_cars_current_user_v1',
  currency: 'chembes_cars_currency_v1',
  tradeInCredit: 'chembes_cars_trade_in_credit_v1',
  userSettings: 'chembes_cars_user_settings_v1',
  savedSearches: 'chembes_cars_saved_searches_v1',
  priceAlerts: 'chembes_cars_price_alerts_v1',
  vehicleNotes: 'chembes_cars_vehicle_notes_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeAccounts(raw: unknown): UserAccount[] {
  const list = Array.isArray(raw) ? raw : [];
  const normalized: UserAccount[] = list
    .filter((item): item is Partial<UserAccount> & { email: string } =>
      Boolean(item && typeof item === 'object' && typeof (item as { email?: unknown }).email === 'string')
    )
    .map((acc, idx) => {
      const email = acc.email.trim().toLowerCase();
      const isSeedAdmin = isAdminEmail(email);
      return {
        id: acc.id || `USR-${String(idx + 1).padStart(3, '0')}`,
        name: (acc.name && acc.name.trim()) || email.split('@')[0] || 'Buyer',
        email,
        phone: acc.phone,
        password: typeof acc.password === 'string' ? acc.password : '',
        role: acc.role === 'admin' || isSeedAdmin ? 'admin' : 'buyer',
        status: acc.status === 'suspended' ? 'suspended' : 'active',
        createdAt: acc.createdAt || new Date().toISOString(),
        lastLoginAt: acc.lastLoginAt,
      };
    });

  const hasAdmin = normalized.some((acc) => acc.role === 'admin');
  if (!hasAdmin) {
    return [...INITIAL_ACCOUNTS, ...normalized];
  }
  return normalized;
}

function normalizeCurrentUser(raw: unknown, accounts: UserAccount[]): PublicUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<PublicUser>;
  if (typeof candidate.email !== 'string') return null;
  const email = candidate.email.trim().toLowerCase();
  const matched = accounts.find((acc) => acc.email.toLowerCase() === email);
  if (matched) {
    if (matched.status === 'suspended') return null;
    return {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      role: matched.role,
      phone: candidate.phone ?? matched.phone,
      city: candidate.city,
      avatarPath: candidate.avatarPath,
      preferredYard: candidate.preferredYard,
      memberSince: candidate.memberSince ?? matched.createdAt,
    };
  }
  return {
    id: candidate.id || 'USR-GUEST',
    name: candidate.name || email.split('@')[0] || 'Buyer',
    email,
    role: candidate.role === 'admin' ? 'admin' : 'buyer',
    phone: candidate.phone,
    city: candidate.city,
    avatarPath: candidate.avatarPath,
    preferredYard: candidate.preferredYard,
    memberSince: candidate.memberSince,
  };
}

function loadInitialFleet(): Vehicle[] {
  const storedFleet = readStorage<Vehicle[] | null>(STORAGE_KEYS.fleet, null);
  if (Array.isArray(storedFleet)) {
    return hydrateFleetFromRemote(storedFleet, INITIAL_FLEET);
  }
  const legacyUserListings = readStorage<Vehicle[]>(STORAGE_KEYS.userListings, []);
  if (Array.isArray(legacyUserListings) && legacyUserListings.length > 0) {
    return healSeededVehicleImages([...INITIAL_FLEET, ...legacyUserListings], INITIAL_FLEET);
  }
  return INITIAL_FLEET;
}

function loadInitialSettings(): FeatureSettings {
  const stored = readStorage<Partial<FeatureSettings> | null>(STORAGE_KEYS.settings, null);
  if (!stored || typeof stored !== 'object') {
    return DEFAULT_FEATURE_SETTINGS;
  }
  const rate =
    typeof stored.usdExchangeRate === 'number' && stored.usdExchangeRate > 0
      ? stored.usdExchangeRate
      : DEFAULT_FEATURE_SETTINGS.usdExchangeRate;
  return {
    ...DEFAULT_FEATURE_SETTINGS,
    ...stored,
    usdExchangeRate: rate,
  };
}

function loadInitialDeliveryRates(): ProvinceDeliveryInfo[] {
  const stored = readStorage<ProvinceDeliveryInfo[] | null>(STORAGE_KEYS.deliveryRates, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return PROVINCE_DELIVERIES;
}

export default function App() {
  // Filter & display state
  const [category, setCategory] = useState<VehicleCategory>('all');
  const [yard, setYard] = useState<YardLocation>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [fuelFilter, setFuelFilter] = useState<FuelFilter>('all');
  const [maxPriceZmw, setMaxPriceZmw] = useState(2000000);
  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [savedOnly, setSavedOnly] = useState(false);

  // Admin & global database state (hidden route: #admin, ?admin=1, or Ctrl/Cmd+Shift+A)
  const [adminViewOpen, setAdminViewOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return window.location.hash.toLowerCase() === '#admin' || params.has('admin');
  });
  const [settings, setSettings] = useState<FeatureSettings>(loadInitialSettings);
  const [vehicles, setVehicles] = useState<Vehicle[]>(loadInitialFleet);
  const [deliveryRates, setDeliveryRates] = useState<ProvinceDeliveryInfo[]>(
    loadInitialDeliveryRates
  );

  // Persisted marketplace state
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    readStorage<CurrencyCode>(STORAGE_KEYS.currency, 'ZMW')
  );
  const [tradeInCreditZmw, setTradeInCreditZmw] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.tradeInCredit, 0)
  );
  const [reservedIds, setReservedIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.reservedIds, [])
  );
  const [confirmedIds, setConfirmedIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.confirmedIds, [])
  );
  const [soldIds, setSoldIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.soldIds, [])
  );
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.compareIds, []).slice(0, MAX_COMPARE)
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.favoriteIds, [])
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.recentIds, []).slice(0, MAX_RECENT)
  );
  const [orders, setOrders] = useState<ReservationOrder[]>(() =>
    readStorage<ReservationOrder[]>(STORAGE_KEYS.orders, [])
  );
  const [testDrives, setTestDrives] = useState<TestDriveBooking[]>(() =>
    readStorage<TestDriveBooking[]>(STORAGE_KEYS.testDrives, [])
  );
  const [inquiries, setInquiries] = useState<InquiryRecord[]>(() =>
    readStorage<InquiryRecord[]>(STORAGE_KEYS.inquiries, [])
  );
  const [sellRequests, setSellRequests] = useState<SellRequestRecord[]>(() =>
    readStorage<SellRequestRecord[]>(STORAGE_KEYS.sellRequests, [])
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>(() =>
    readStorage<ReviewRecord[]>(STORAGE_KEYS.reviews, INITIAL_REVIEWS)
  );
  const [accounts, setAccounts] = useState<UserAccount[]>(() =>
    normalizeAccounts(readStorage<unknown>(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS))
  );
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(() => {
    const initialAccounts = normalizeAccounts(
      readStorage<unknown>(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS)
    );
    return normalizeCurrentUser(
      readStorage<unknown>(STORAGE_KEYS.currentUser, null),
      initialAccounts
    );
  });
  const [userSettings, setUserSettings] = useState<UserProfileSettings>(() => ({
    ...DEFAULT_USER_PROFILE_SETTINGS,
    ...readStorage<Partial<UserProfileSettings>>(STORAGE_KEYS.userSettings, {}),
  }));
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() =>
    readStorage<SavedSearch[]>(STORAGE_KEYS.savedSearches, [])
  );
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>(() =>
    readStorage<PriceAlert[]>(STORAGE_KEYS.priceAlerts, [])
  );
  const [vehicleNotes, setVehicleNotes] = useState<VehicleNote[]>(() =>
    readStorage<VehicleNote[]>(STORAGE_KEYS.vehicleNotes, [])
  );

  // Overlays & modals
  const [cartOpen, setCartOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [tradeInOpen, setTradeInOpen] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    return (
      path === '/login' ||
      path === '/forgot-password' ||
      path === '/reset-password' ||
      path === '/auth/callback' ||
      window.location.hash.includes('type=recovery')
    );
  });
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>(() => {
    if (typeof window === 'undefined') return 'signin';
    const path = window.location.pathname.toLowerCase();
    if (path === '/auth/callback') {
      return 'verify';
    }
    if (path === '/forgot-password') {
      return 'forgot';
    }
    if (path === '/reset-password' || window.location.hash.includes('type=recovery')) {
      return 'reset';
    }
    return 'signin';
  });
  const [recoverySessionActive, setRecoverySessionActive] = useState(false);
  const [sessionChecking, setSessionChecking] = useState(false);
  const [sessionVerified, setSessionVerified] = useState(false);
  const [supabaseHydrated, setSupabaseHydrated] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const [lastOrder, setLastOrder] = useState<ReservationOrder | null>(null);

  // Contact / Test-drive prefill
  const [prefillMessage, setPrefillMessage] = useState('');
  const [prefillVehicleId, setPrefillVehicleId] = useState<string | undefined>(undefined);
  const [prefillYard, setPrefillYard] = useState<Exclude<YardLocation, 'all'> | undefined>(
    undefined
  );

  const [toast, setToast] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState('fleet');

  const effectiveCurrency: CurrencyCode = settings.currencySwitcher ? currency : 'ZMW';
  const exchangeRate = settings.usdExchangeRate;

  const userListings = useMemo(
    () => vehicles.filter((car) => Boolean(car.isUserListing)),
    [vehicles]
  );

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.currency, JSON.stringify(currency));
      window.localStorage.setItem(STORAGE_KEYS.tradeInCredit, JSON.stringify(tradeInCreditZmw));
      window.localStorage.setItem(STORAGE_KEYS.reservedIds, JSON.stringify(reservedIds));
      window.localStorage.setItem(STORAGE_KEYS.confirmedIds, JSON.stringify(confirmedIds));
      window.localStorage.setItem(STORAGE_KEYS.soldIds, JSON.stringify(soldIds));
      window.localStorage.setItem(STORAGE_KEYS.compareIds, JSON.stringify(compareIds));
      window.localStorage.setItem(STORAGE_KEYS.favoriteIds, JSON.stringify(favoriteIds));
      window.localStorage.setItem(STORAGE_KEYS.recentIds, JSON.stringify(recentIds));
      window.localStorage.setItem(STORAGE_KEYS.fleet, JSON.stringify(vehicles));
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      window.localStorage.setItem(STORAGE_KEYS.deliveryRates, JSON.stringify(deliveryRates));
      window.localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
      window.localStorage.setItem(STORAGE_KEYS.testDrives, JSON.stringify(testDrives));
      window.localStorage.setItem(STORAGE_KEYS.inquiries, JSON.stringify(inquiries));
      window.localStorage.setItem(STORAGE_KEYS.sellRequests, JSON.stringify(sellRequests));
      window.localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(reviews));
      window.localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(accounts));
      window.localStorage.setItem(STORAGE_KEYS.userSettings, JSON.stringify(userSettings));
      window.localStorage.setItem(STORAGE_KEYS.savedSearches, JSON.stringify(savedSearches));
      window.localStorage.setItem(STORAGE_KEYS.priceAlerts, JSON.stringify(priceAlerts));
      window.localStorage.setItem(STORAGE_KEYS.vehicleNotes, JSON.stringify(vehicleNotes));
      if (currentUser) {
        window.localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(currentUser));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.currentUser);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [
    currency,
    tradeInCreditZmw,
    reservedIds,
    confirmedIds,
    soldIds,
    compareIds,
    favoriteIds,
    recentIds,
    vehicles,
    settings,
    deliveryRates,
    orders,
    testDrives,
    inquiries,
    sellRequests,
    reviews,
    accounts,
    currentUser,
    userSettings,
    savedSearches,
    priceAlerts,
    vehicleNotes,
  ]);

  // Persist per-user storefront preferences & profile settings to Supabase (debounced)
  useEffect(() => {
    if (!supabaseHydrated || !currentUser) return;
    const timer = window.setTimeout(() => {
      void upsertUserPreferencesDb({
        favoriteIds,
        recentIds,
        compareIds,
        reservedIds,
        currency,
        tradeInCreditZmw,
        userSettings,
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    supabaseHydrated,
    currentUser,
    favoriteIds,
    recentIds,
    compareIds,
    reservedIds,
    currency,
    tradeInCreditZmw,
    userSettings,
  ]);

  // Support shareable deep-link (?vehicle=ZM-101)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vehicleParam = params.get('vehicle');
    if (vehicleParam) {
      const matched = vehicles.find(
        (car) => car.id.toLowerCase() === vehicleParam.toLowerCase()
      );
      if (matched) {
        setSelectedVehicle(matched);
      }
    }
    // run once on mount against initial list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore and sync Supabase Auth session
  useEffect(() => {
    const syncSupabaseUser = (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!user?.email) return;
      const normalized = user.email.trim().toLowerCase();
      const metaName =
        typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()
          ? user.user_metadata.name.trim()
          : normalized.split('@')[0] || 'Buyer';
      const formattedName = metaName.charAt(0).toUpperCase() + metaName.slice(1);
      const isSeedAdmin = isAdminEmail(normalized);
      const now = new Date().toISOString();

      setAccounts((prev) => {
        const existing = prev.find((acc) => acc.email.toLowerCase() === normalized);
        if (existing) {
          return prev.map((acc) =>
            acc.id === existing.id ? { ...acc, lastLoginAt: now } : acc
          );
        }
        return [
          ...prev,
          {
            id: user.id,
            name: formattedName,
            email: normalized,
            password: '',
            role: isSeedAdmin ? 'admin' : 'buyer',
            status: 'active',
            createdAt: now,
            lastLoginAt: now,
          },
        ];
      });

      setCurrentUser((prev) => {
        if (prev?.email.toLowerCase() === normalized) return prev;
        return {
          id: user.id,
          name: formattedName,
          email: normalized,
          role: isSeedAdmin ? 'admin' : 'buyer',
        };
      });
    };

    const hydrateFromSupabase = async () => {
      try {
        const payload = await loadSupabaseStoreData();
        if (!payload.tablesReady) {
          setSupabaseHydrated(false);
          return;
        }
        if (payload.settings) setSettings(payload.settings);
        if (payload.vehicles && payload.vehicles.length > 0) {
          setVehicles(hydrateFleetFromRemote(payload.vehicles, INITIAL_FLEET));
        }
        if (payload.deliveryRates && payload.deliveryRates.length > 0) {
          setDeliveryRates(payload.deliveryRates);
        }
        if (payload.reviews) setReviews(payload.reviews);
        if (payload.profiles) setAccounts(payload.profiles);
        if (payload.ownProfileExtra) {
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  city: payload.ownProfileExtra?.city ?? prev.city,
                  avatarPath: payload.ownProfileExtra?.avatarPath ?? prev.avatarPath,
                  preferredYard: payload.ownProfileExtra?.preferredYard ?? prev.preferredYard,
                }
              : prev
          );
        }
        if (payload.reservations) setOrders(payload.reservations);
        if (payload.testDrives) setTestDrives(payload.testDrives);
        if (payload.inquiries) setInquiries(payload.inquiries);
        if (payload.sellRequests) setSellRequests(payload.sellRequests);
        if (payload.savedSearches) setSavedSearches(payload.savedSearches);
        if (payload.priceAlerts) setPriceAlerts(payload.priceAlerts);
        if (payload.vehicleNotes) setVehicleNotes(payload.vehicleNotes);
        if (payload.reservedVehicleIdsFromDb) setReservedIds(payload.reservedVehicleIdsFromDb);
        if (payload.confirmedVehicleIdsFromDb) setConfirmedIds(payload.confirmedVehicleIdsFromDb);
        if (payload.soldVehicleIdsFromDb) setSoldIds(payload.soldVehicleIdsFromDb);
        if (payload.preferences) {
          setFavoriteIds(payload.preferences.favoriteIds);
          setRecentIds(payload.preferences.recentIds.slice(0, MAX_RECENT));
          setCompareIds(payload.preferences.compareIds.slice(0, MAX_COMPARE));
          if (payload.preferences.reservedIds.length > 0) {
            setReservedIds((prev) =>
              Array.from(new Set([...prev, ...payload.preferences!.reservedIds]))
            );
          }
          setCurrency(payload.preferences.currency);
          setTradeInCreditZmw(payload.preferences.tradeInCreditZmw);
          if (payload.preferences.userSettings) {
            setUserSettings((prev) => ({
              ...prev,
              ...payload.preferences!.userSettings,
            }));
          }
        }
        setSupabaseHydrated(true);
      } catch (err) {
        console.warn('[Supabase] Failed to hydrate store data:', err);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        syncSupabaseUser(data.session.user);
      }
      void hydrateFromSupabase();
    });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        if (session?.user) {
          syncSupabaseUser(session.user);
        }
        setRecoverySessionActive(true);
        setAuthInitialMode('reset');
        setAuthModalOpen(true);
        return;
      }
      if (session?.user) {
        syncSupabaseUser(session.user);
        void hydrateFromSupabase();
      } else if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        setSessionVerified(false);
        setAdminViewOpen(false);
        setOrders([]);
        setTestDrives([]);
        setInquiries([]);
        setSellRequests([]);
        setSavedSearches([]);
        setPriceAlerts([]);
        setVehicleNotes([]);
        void hydrateFromSupabase();
      }
    });

    return () => {
      subscriptionData.subscription.unsubscribe();
    };
  }, []);

  // Protect private pages (Admin Console / /admin / /dashboard) with supabase.auth.getSession()
  useEffect(() => {
    const path = window.location.pathname.toLowerCase();
    const isPrivatePath = path === '/admin' || path === '/dashboard' || path.startsWith('/admin/');
    const needsSessionCheck = adminViewOpen || isPrivatePath;

    if (!needsSessionCheck) {
      setSessionChecking(false);
      return;
    }

    let cancelled = false;
    setSessionChecking(true);

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.session) {
          setSessionVerified(false);
          setAdminViewOpen(false);
          window.location.replace('/login');
          return;
        }
        setSessionVerified(true);
        if (isPrivatePath && !adminViewOpen) {
          setAdminViewOpen(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSessionVerified(false);
        setAdminViewOpen(false);
        window.location.replace('/login');
      })
      .finally(() => {
        if (!cancelled) {
          setSessionChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [adminViewOpen]);

  // Active nav highlight while scrolling
  useEffect(() => {
    if (adminViewOpen) return;
    const sectionIds = ['fleet', 'why-chembes-cars', 'about', 'contact'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [adminViewOpen]);

  // Close overlays with Escape & open hidden Admin with Ctrl/Cmd+Shift+A
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash.toLowerCase() === '#admin') {
        setAdminViewOpen(true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          setAdminViewOpen((prev) => !prev);
        }
        return;
      }

      if (e.key === 'Escape') {
        setSelectedVehicle(null);
        setAuthModalOpen(false);
        setCartOpen(false);
        setCompareOpen(false);
        setFinanceOpen(false);
        setTradeInOpen(false);
        setSellOpen(false);
        setLegalDoc(null);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const getVehicleStatus = useCallback(
    (id: string): VehicleStatus => {
      if (soldIds.includes(id)) return 'Sold';
      if (confirmedIds.includes(id)) return 'Confirmed';
      if (reservedIds.includes(id)) return 'Reserved';
      return 'Available';
    },
    [soldIds, confirmedIds, reservedIds]
  );

  // Filter + Sort fleet
  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = vehicles.filter((car) => {
      const matchesCat = category === 'all' || car.category === category;
      const matchesYard = yard === 'all' || car.yard === yard;
      const matchesPrice = matchesFleetPriceFilter(car.priceZmw, maxPriceZmw);
      const matchesStatus = statusFilter === 'all' || getVehicleStatus(car.id) === statusFilter;
      const matchesFuel =
        fuelFilter === 'all' || car.fuel.toLowerCase().includes(fuelFilter.toLowerCase());
      const matchesSaved =
        !settings.favoritesWatchlist || !savedOnly || favoriteIds.includes(car.id);
      const matchesQuery =
        !q ||
        car.title.toLowerCase().includes(q) ||
        car.specs.toLowerCase().includes(q) ||
        car.yard.toLowerCase().includes(q) ||
        car.id.toLowerCase().includes(q);
      return (
        matchesCat &&
        matchesYard &&
        matchesPrice &&
        matchesStatus &&
        matchesFuel &&
        matchesSaved &&
        matchesQuery
      );
    });

    const sorted = [...matched];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceZmw - b.priceZmw);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceZmw - a.priceZmw);
    else if (sortBy === 'mileage-asc') sorted.sort((a, b) => a.mileageKm - b.mileageKm);
    else if (sortBy === 'year-desc') sorted.sort((a, b) => b.year - a.year);
    return sorted;
  }, [
    vehicles,
    category,
    yard,
    searchQuery,
    sortBy,
    fuelFilter,
    maxPriceZmw,
    statusFilter,
    getVehicleStatus,
    savedOnly,
    favoriteIds,
    settings.favoritesWatchlist,
  ]);

  const reservedVehicles = useMemo(
    () => vehicles.filter((car) => reservedIds.includes(car.id)),
    [vehicles, reservedIds]
  );

  const savedVehicles = useMemo(
    () => vehicles.filter((car) => favoriteIds.includes(car.id)),
    [vehicles, favoriteIds]
  );

  const recentlyViewed = useMemo(
    () =>
      recentIds
        .map((id) => vehicles.find((car) => car.id === id))
        .filter((car): car is Vehicle => Boolean(car)),
    [vehicles, recentIds]
  );

  const compareVehicles = useMemo(
    () =>
      compareIds
        .map((id) => vehicles.find((car) => car.id === id))
        .filter((car): car is Vehicle => Boolean(car)),
    [vehicles, compareIds]
  );

  const handleSelectVehicle = useCallback((car: Vehicle) => {
    setSelectedVehicle(car);
    setRecentIds((prev) => [car.id, ...prev.filter((id) => id !== car.id)].slice(0, MAX_RECENT));
  }, []);

  const handleToggleFavorite = useCallback(
    (vehicle: Vehicle) => {
      setFavoriteIds((prev) => {
        if (prev.includes(vehicle.id)) {
          showToast(`Removed ${vehicle.shortTitle} from saved watchlist.`);
          return prev.filter((id) => id !== vehicle.id);
        }
        showToast(`Saved ${vehicle.shortTitle} to your watchlist.`);
        return [...prev, vehicle.id];
      });
    },
    [showToast]
  );

  const handleToggleCompare = useCallback(
    (vehicle: Vehicle) => {
      setCompareIds((prev) => {
        if (prev.includes(vehicle.id)) {
          showToast(`Removed ${vehicle.shortTitle} from comparison.`);
          return prev.filter((id) => id !== vehicle.id);
        }
        if (prev.length >= MAX_COMPARE) {
          showToast(`You can compare up to ${MAX_COMPARE} vehicles at a time. Remove one first.`);
          return prev;
        }
        showToast(`${vehicle.shortTitle} added to comparison (${prev.length + 1}/${MAX_COMPARE}).`);
        return [...prev, vehicle.id];
      });
    },
    [showToast]
  );

  const handleRemoveCompare = useCallback((vehicleId: string) => {
    setCompareIds((prev) => {
      const next = prev.filter((id) => id !== vehicleId);
      if (next.length === 0) setCompareOpen(false);
      return next;
    });
  }, []);

  const handleClearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
    showToast('Comparison cleared.');
  }, [showToast]);

  const handleToggleReserve = useCallback(
    (vehicle: Vehicle) => {
      if (confirmedIds.includes(vehicle.id) || soldIds.includes(vehicle.id)) return;
      setLastOrder(null);
      setReservedIds((prev) => {
        if (prev.includes(vehicle.id)) {
          showToast(`Removed ${vehicle.shortTitle} from reserved bag.`);
          return prev.filter((id) => id !== vehicle.id);
        }
        showToast(`${vehicle.shortTitle} added to reserved bag.`);
        return [...prev, vehicle.id];
      });
    },
    [confirmedIds, soldIds, showToast]
  );

  const handleRemoveFromCart = useCallback(
    (vehicleId: string) => {
      const car = vehicles.find((v) => v.id === vehicleId);
      setReservedIds((prev) => prev.filter((id) => id !== vehicleId));
      if (car) showToast(`Removed ${car.shortTitle} from reserved bag.`);
    },
    [vehicles, showToast]
  );

  const handleConfirmReservation = useCallback(
    (deposit?: ReservationDepositPayload) => {
      if (reservedVehicles.length === 0) return;

      const holdDate = new Date(Date.now() + 48 * 60 * 60 * 1000);
      const holdUntil = holdDate.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

      const refNum = `CHM-${new Date().getFullYear()}-${String(1000 + orders.length + 1)}`;
      const newOrder: ReservationOrder = {
        reference: refNum,
        vehicleIds: reservedVehicles.map((v) => v.id),
        vehicles: reservedVehicles.map((v) => ({
          id: v.id,
          title: v.title,
          yard: v.yard,
          priceZmw: v.priceZmw,
        })),
        totalZmw: reservedVehicles.reduce((sum, v) => sum + v.priceZmw, 0),
        tradeInCreditZmw: tradeInCreditZmw > 0 ? tradeInCreditZmw : undefined,
        customerName: currentUser?.name || 'Guest Buyer',
        customerEmail: deposit?.depositEmail || currentUser?.email || 'Walk-in Online Hold',
        createdAt: new Date().toISOString(),
        holdUntil,
        depositMethod: deposit?.depositMethod ?? 'none',
        depositPhone: deposit?.depositPhone,
        depositReference: deposit?.depositReference,
        depositAmountZmw: deposit?.depositAmountZmw,
        depositStatus: deposit?.depositStatus ?? 'none',
      };

      setOrders((prev) => [newOrder, ...prev]);
      setConfirmedIds((prev) => Array.from(new Set([...prev, ...newOrder.vehicleIds])));
      setReservedIds([]);
      setLastOrder(newOrder);
      void createReservationDb(newOrder);
      const toastMessage =
        newOrder.depositMethod === 'lenco'
          ? newOrder.depositStatus === 'confirmed'
            ? `Reservation ${refNum} confirmed — Lenco deposit verified!`
            : `Reservation ${refNum} saved — Lenco deposit pending verification.`
          : newOrder.depositMethod !== 'none'
            ? `Reservation ${refNum} confirmed (Mobile Money deposit logged).`
            : `Reservation ${refNum} confirmed!`;
      showToast(toastMessage);
    },
    [reservedVehicles, orders.length, tradeInCreditZmw, currentUser, showToast]
  );

  const handleSubmitSellRequest = useCallback(
    (request: SellRequestRecord) => {
      setSellRequests((prev) => [request, ...prev.filter((item) => item.id !== request.id)]);
      void createSellRequestDb(request);
      showToast(`Sell request ${request.id} sent to Chembe’s Cars for review.`);
    },
    [showToast]
  );

  const handleUpdateSellRequestStatus = useCallback(
    (id: string, status: SellRequestStatus) => {
      setSellRequests((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
      void updateSellRequestDb(id, { status });
      showToast(`Sell request ${id} marked ${status}.`);
    },
    [showToast]
  );

  const handleSaveSellRequestNotes = useCallback(
    (id: string, notes: string) => {
      setSellRequests((prev) =>
        prev.map((item) => (item.id === id ? { ...item, adminNotes: notes.trim() || undefined } : item))
      );
      void updateSellRequestDb(id, { adminNotes: notes });
      showToast('Saved review note.');
    },
    [showToast]
  );

  const handleApproveSellRequest = useCallback(
    (request: SellRequestRecord) => {
      if (request.publishedVehicleId) {
        showToast(`${request.id} is already live as ${request.publishedVehicleId}.`);
        return;
      }
      const baseId = `USR-${request.id.replace(/^SELL-/i, '')}`;
      const uniqueId = vehicles.some((v) => v.id === baseId)
        ? `${baseId}-${Date.now().toString(36).slice(-3).toUpperCase()}`
        : baseId;
      const vehicle = convertSellRequestToVehicle(request, uniqueId);
      setVehicles((prev) => [vehicle, ...prev]);
      void createVehicleDb(vehicle, 'Available').then((res) => {
        if (!res.ok) {
          showToast(`Saved locally, but Supabase sync failed: ${res.error}`);
        }
      });
      setSellRequests((prev) =>
        prev.map((item) =>
          item.id === request.id
            ? { ...item, status: 'approved', publishedVehicleId: vehicle.id }
            : item
        )
      );
      void updateSellRequestDb(request.id, {
        status: 'approved',
        publishedVehicleId: vehicle.id,
      });
      showToast(`Approved ${request.id} and published ${vehicle.title} (${vehicle.id}).`);
    },
    [vehicles, showToast]
  );

  const handleDeclineSellRequest = useCallback(
    (id: string) => {
      handleUpdateSellRequestStatus(id, 'declined');
    },
    [handleUpdateSellRequestStatus]
  );

  const handleDeleteSellRequest = useCallback(
    (id: string) => {
      const target = sellRequests.find((item) => item.id === id);
      if (target && !target.publishedVehicleId) {
        target.photoPaths.forEach((imgPath) => {
          if (isStoragePath(imgPath)) {
            void deleteAppFile(imgPath);
          }
        });
      }
      setSellRequests((prev) => prev.filter((item) => item.id !== id));
      void deleteSellRequestDb(id);
      showToast('Sell request removed.');
    },
    [sellRequests, showToast]
  );

  const handleDeleteVehicle = useCallback(
    (id: string, notice = 'Vehicle removed from fleet.') => {
      const target = vehicles.find((item) => item.id === id);
      if (target) {
        if (isStoragePath(target.image)) {
          void deleteAppFile(target.image);
        }
        (target.galleryImages ?? []).forEach((imgPath) => {
          if (isStoragePath(imgPath) && imgPath !== target.image) {
            void deleteAppFile(imgPath);
          }
        });
      }
      setVehicles((prev) => prev.filter((item) => item.id !== id));
      setReservedIds((prev) => prev.filter((r) => r !== id));
      setConfirmedIds((prev) => prev.filter((c) => c !== id));
      setSoldIds((prev) => prev.filter((s) => s !== id));
      setCompareIds((prev) => prev.filter((c) => c !== id));
      setFavoriteIds((prev) => prev.filter((f) => f !== id));
      setRecentIds((prev) => prev.filter((r) => r !== id));
      if (selectedVehicle?.id === id) setSelectedVehicle(null);
      void deleteVehicleDb(id);
      showToast(notice);
    },
    [vehicles, selectedVehicle, showToast]
  );

  const handleDeleteUserListing = useCallback(
    (id: string) => handleDeleteVehicle(id, 'Seller listing removed.'),
    [handleDeleteVehicle]
  );

  const handleOpenAuth = useCallback((mode: 'signin' | 'signup') => {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleSignIn = useCallback(
    (email: string, _password: string): string | null => {
      const normalized = email.trim().toLowerCase();
      const existing = accounts.find((acc) => acc.email.toLowerCase() === normalized);

      if (existing) {
        if (existing.status === 'suspended') {
          return 'This account has been suspended. Contact the administrator.';
        }
        const now = new Date().toISOString();
        setAccounts((prev) =>
          prev.map((acc) => (acc.id === existing.id ? { ...acc, lastLoginAt: now } : acc))
        );
        setCurrentUser({
          id: existing.id,
          name: existing.name,
          email: existing.email,
          role: existing.role,
        });
        void touchLastLoginDb(normalized);
        showToast(`Welcome back, ${existing.name}.`);
        return null;
      }

      const fallbackName = normalized.split('@')[0] || 'Buyer';
      const formattedName = fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);
      const isSeedAdmin = isAdminEmail(normalized);
      const now = new Date().toISOString();
      const newAcc: UserAccount = {
        id: `USR-${String(accounts.length + 1).padStart(3, '0')}`,
        name: formattedName,
        email: normalized,
        password: '',
        role: isSeedAdmin ? 'admin' : 'buyer',
        status: 'active',
        createdAt: now,
        lastLoginAt: now,
      };
      setAccounts((prev) => [...prev, newAcc]);
      setCurrentUser({
        id: newAcc.id,
        name: newAcc.name,
        email: newAcc.email,
        role: newAcc.role,
      });
      showToast(`Signed in as ${newAcc.name}.`);
      return null;
    },
    [accounts, showToast]
  );

  const handleSignUp = useCallback(
    (name: string, email: string, _password: string): string | null => {
      if (!name.trim()) return 'Please enter your full name.';
      const normalized = email.trim().toLowerCase();
      const existing = accounts.find((acc) => acc.email.toLowerCase() === normalized);
      const now = new Date().toISOString();

      if (existing) {
        setCurrentUser({
          id: existing.id,
          name: existing.name,
          email: existing.email,
          role: existing.role,
        });
        showToast(`Welcome, ${existing.name}.`);
        return null;
      }

      const isSeedAdmin = isAdminEmail(normalized);
      const newAcc: UserAccount = {
        id: `USR-${String(accounts.length + 1).padStart(3, '0')}`,
        name: name.trim(),
        email: normalized,
        password: '',
        role: isSeedAdmin ? 'admin' : 'buyer',
        status: 'active',
        createdAt: now,
        lastLoginAt: now,
      };
      setAccounts((prev) => [...prev, newAcc]);
      setCurrentUser({
        id: newAcc.id,
        name: newAcc.name,
        email: newAcc.email,
        role: newAcc.role,
      });
      showToast(`Account created for ${newAcc.name}.`);
      return null;
    },
    [accounts, showToast]
  );

  const handleAdminLogin = useCallback(
    (email: string, password: string): string | null => {
      const normalized = email.trim().toLowerCase();
      const existing = accounts.find((acc) => acc.email.toLowerCase() === normalized);
      if (!existing) {
        return 'No account found with that email.';
      }
      if (existing.role !== 'admin') {
        return 'This account does not have administrator privileges.';
      }
      if (existing.status === 'suspended') {
        return 'This administrator account is suspended.';
      }
      if (existing.password !== password) {
        return 'Incorrect password.';
      }
      const now = new Date().toISOString();
      setAccounts((prev) =>
        prev.map((acc) => (acc.id === existing.id ? { ...acc, lastLoginAt: now } : acc))
      );
      setCurrentUser({
        id: existing.id,
        name: existing.name,
        email: existing.email,
        role: existing.role,
      });
      showToast(`Admin session active for ${existing.name}.`);
      return null;
    },
    [accounts, showToast]
  );

  const handleSignOut = useCallback(() => {
    void supabase.auth.signOut();
    setCurrentUser(null);
    setAdminViewOpen(false);
    showToast('Signed out of Chembe’s Cars account.');
  }, [showToast]);

  // User Profile & Settings handlers (synced to Supabase when signed in)
  const handleUpdateProfile = useCallback(
    (updates: Partial<PublicUser>) => {
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const next: PublicUser = { ...prev, ...updates };
        if (
          updates.name !== undefined ||
          updates.phone !== undefined ||
          updates.city !== undefined ||
          updates.avatarPath !== undefined ||
          updates.preferredYard !== undefined
        ) {
          void updateOwnProfileDb({
            name: next.name,
            phone: next.phone,
            city: next.city,
            avatarPath: next.avatarPath ?? null,
            preferredYard: next.preferredYard,
          });
          setAccounts((accPrev) =>
            accPrev.map((acc) =>
              acc.email.toLowerCase() === prev.email.toLowerCase()
                ? { ...acc, name: next.name, phone: next.phone }
                : acc
            )
          );
        }
        return next;
      });
    },
    []
  );

  const handleSaveCurrentSearch = useCallback(() => {
    if (!currentUser) {
      setAuthInitialMode('signin');
      setAuthModalOpen(true);
      showToast('Sign in to save searches to your profile.');
      return;
    }
    const labelParts = [
      searchQuery.trim() || (category === 'all' ? 'All Fleet' : category),
      yard === 'all' ? 'All Yards' : yard,
      fuelFilter === 'all' ? '' : fuelFilter,
      maxPriceZmw < 2000000 ? `≤ ZMW ${(maxPriceZmw / 1000).toFixed(0)}k` : '',
    ].filter(Boolean);
    const newSearch: SavedSearch = {
      id: `SRCH-${Date.now().toString(36).toUpperCase()}`,
      label: labelParts.join(' · '),
      query: searchQuery,
      category,
      yard,
      fuel: fuelFilter,
      maxPriceZmw,
      sortBy,
      createdAt: new Date().toISOString(),
    };
    setSavedSearches((prev) => [newSearch, ...prev].slice(0, 15));
    void createSavedSearchDb(newSearch);
    showToast('Search saved to your profile.');
  }, [currentUser, searchQuery, category, yard, fuelFilter, maxPriceZmw, sortBy, showToast]);

  const handleApplySavedSearch = useCallback(
    (search: SavedSearch) => {
      setSearchQuery(search.query);
      setCategory(search.category);
      setYard(search.yard);
      setFuelFilter(search.fuel);
      setMaxPriceZmw(search.maxPriceZmw);
      setSortBy(search.sortBy);
      const fleetEl = document.getElementById('fleet');
      if (fleetEl) fleetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast(`Applied saved search: ${search.label}`);
    },
    [showToast]
  );

  const handleDeleteSavedSearch = useCallback(
    (id: string) => {
      setSavedSearches((prev) => prev.filter((item) => item.id !== id));
      void deleteSavedSearchDb(id);
      showToast('Saved search removed.');
    },
    [showToast]
  );

  const handleAddPriceAlert = useCallback(
    (vehicle: Vehicle, targetPriceZmw: number) => {
      const alert: PriceAlert = {
        id: `ALT-${Date.now().toString(36).toUpperCase()}`,
        vehicleId: vehicle.id,
        vehicleTitle: vehicle.title,
        targetPriceZmw,
        createdAt: new Date().toISOString(),
      };
      setPriceAlerts((prev) => [alert, ...prev.filter((item) => item.vehicleId !== vehicle.id)]);
      void upsertPriceAlertDb(alert);
      showToast(`Price alert set for ${vehicle.shortTitle}.`);
    },
    [showToast]
  );

  const handleDeletePriceAlert = useCallback(
    (id: string) => {
      setPriceAlerts((prev) => prev.filter((item) => item.id !== id));
      void deletePriceAlertDb(id);
      showToast('Price alert removed.');
    },
    [showToast]
  );

  const handleSaveVehicleNote = useCallback(
    (vehicleId: string, text: string) => {
      setVehicleNotes((prev) => {
        const without = prev.filter((n) => n.vehicleId !== vehicleId);
        if (!text) return without;
        return [
          { vehicleId, text, updatedAt: new Date().toISOString() },
          ...without,
        ];
      });
      void upsertVehicleNoteDb(vehicleId, text);
      showToast(text ? 'Vehicle note saved.' : 'Vehicle note cleared.');
    },
    [showToast]
  );

  const handleClearRecentlyViewed = useCallback(() => {
    setRecentIds([]);
    showToast('Recently viewed history cleared.');
  }, [showToast]);

  // Admin Console CRUD handlers
  const handleUpdateSettings = useCallback((next: FeatureSettings) => {
    setSettings(next);
    void updateAppSettingsDb(next);
  }, []);

  const applyVehicleStatusState = useCallback((id: string, status: VehicleStatus) => {
    setReservedIds((prev) => {
      const without = prev.filter((item) => item !== id);
      return status === 'Reserved' ? [...without, id] : without;
    });
    setConfirmedIds((prev) => {
      const without = prev.filter((item) => item !== id);
      return status === 'Confirmed' ? [...without, id] : without;
    });
    setSoldIds((prev) => {
      const without = prev.filter((item) => item !== id);
      return status === 'Sold' ? [...without, id] : without;
    });
  }, []);

  const handleSaveVehicle = useCallback(
    (vehicle: Vehicle, isNew: boolean, status?: VehicleStatus) => {
      setVehicles((prev) => {
        if (isNew) {
          const withoutDup = prev.filter((v) => v.id !== vehicle.id);
          return [vehicle, ...withoutDup];
        }
        return prev.map((v) => (v.id === vehicle.id ? vehicle : v));
      });
      if (selectedVehicle?.id === vehicle.id) {
        setSelectedVehicle(vehicle);
      }
      if (status) {
        applyVehicleStatusState(vehicle.id, status);
      }
      const nextStatus: VehicleStatus = status ?? getVehicleStatus(vehicle.id);
      if (isNew) {
        void createVehicleDb(vehicle, nextStatus).then((res) => {
          if (!res.ok) {
            showToast(`Added locally, but Supabase sync failed: ${res.error}`);
          }
        });
      } else {
        void updateVehicleDb(vehicle, status).then((res) => {
          if (!res.ok) {
            showToast(`Updated locally, but Supabase sync failed: ${res.error}`);
          }
        });
      }
      showToast(isNew ? `Added ${vehicle.title} (${vehicle.id}).` : `Updated ${vehicle.title}.`);
    },
    [selectedVehicle, applyVehicleStatusState, getVehicleStatus, showToast]
  );

  const handleSetVehicleStatus = useCallback(
    (id: string, status: VehicleStatus) => {
      applyVehicleStatusState(id, status);
      const fallbackVehicle = vehicles.find((v) => v.id === id);
      void updateVehicleStatusDb(id, status, fallbackVehicle).then((res) => {
        if (!res.ok) {
          showToast(`Updated locally, but Supabase sync failed: ${res.error}`);
        }
      });
      showToast(`${id} marked ${status}.`);
    },
    [applyVehicleStatusState, vehicles, showToast]
  );

  const handleSaveUser = useCallback(
    (user: UserAccount, isNew: boolean): string | null => {
      const normalizedEmail = user.email.trim().toLowerCase();
      if (!normalizedEmail) return 'Email address is required.';
      const conflict = accounts.find(
        (acc) => acc.email.toLowerCase() === normalizedEmail && (isNew || acc.id !== user.id)
      );
      if (conflict) {
        return 'Another account already uses this email address.';
      }
      if (!isNew && user.role !== 'admin') {
        const remainingAdmins = accounts.filter(
          (acc) => acc.id !== user.id && acc.role === 'admin' && acc.status === 'active'
        );
        if (remainingAdmins.length === 0) {
          return 'At least one active administrator account is required.';
        }
      }
      if (!isNew && user.status === 'suspended') {
        const remainingAdmins = accounts.filter(
          (acc) => acc.id !== user.id && acc.role === 'admin' && acc.status === 'active'
        );
        const existing = accounts.find((acc) => acc.id === user.id);
        if (existing?.role === 'admin' && remainingAdmins.length === 0) {
          return 'Cannot suspend the last active administrator account.';
        }
      }

      const cleaned: UserAccount = {
        ...user,
        email: normalizedEmail,
        name: user.name.trim(),
      };

      setAccounts((prev) => {
        if (isNew) return [cleaned, ...prev];
        return prev.map((acc) => (acc.id === cleaned.id ? cleaned : acc));
      });

      if (isNew) {
        void createProfileDb(cleaned);
      } else {
        void updateProfileDb(cleaned);
      }

      if (currentUser?.id === cleaned.id) {
        if (cleaned.status === 'suspended') {
          setCurrentUser(null);
          setAdminViewOpen(false);
        } else {
          setCurrentUser({
            id: cleaned.id,
            name: cleaned.name,
            email: cleaned.email,
            role: cleaned.role,
          });
        }
      }

      showToast(isNew ? `Created account for ${cleaned.name}.` : `Updated ${cleaned.name}.`);
      return null;
    },
    [accounts, currentUser, showToast]
  );

  const handleDeleteUser = useCallback(
    (id: string) => {
      const target = accounts.find((acc) => acc.id === id);
      if (!target) return;
      if (target.role === 'admin') {
        const otherAdmins = accounts.filter(
          (acc) => acc.id !== id && acc.role === 'admin' && acc.status === 'active'
        );
        if (otherAdmins.length === 0) {
          showToast('Cannot delete the last active administrator account.');
          return;
        }
      }
      setAccounts((prev) => prev.filter((acc) => acc.id !== id));
      void deleteProfileDb(id);
      if (currentUser?.id === id) {
        setCurrentUser(null);
        setAdminViewOpen(false);
      }
      showToast(`Deleted user ${target.name}.`);
    },
    [accounts, currentUser, showToast]
  );

  const handleReleaseReservation = useCallback(
    (reference: string) => {
      const order = orders.find((o) => o.reference === reference);
      if (!order) return;
      setConfirmedIds((prev) => prev.filter((id) => !order.vehicleIds.includes(id)));
      setReservedIds((prev) => prev.filter((id) => !order.vehicleIds.includes(id)));
      void releaseReservationVehiclesDb(order.vehicleIds);
      showToast(`Released vehicle hold for ${reference}.`);
    },
    [orders, showToast]
  );

  const handleDeleteReservation = useCallback(
    (reference: string) => {
      const order = orders.find((o) => o.reference === reference);
      if (order) {
        setConfirmedIds((prev) => prev.filter((id) => !order.vehicleIds.includes(id)));
      }
      setOrders((prev) => prev.filter((o) => o.reference !== reference));
      void deleteReservationDb(reference, order?.vehicleIds ?? []);
      showToast(`Removed reservation ${reference}.`);
    },
    [orders, showToast]
  );

  const handleUpdateTestDriveStatus = useCallback(
    (id: string, status: TestDriveStatus) => {
      setTestDrives((prev) => prev.map((td) => (td.id === id ? { ...td, status } : td)));
      void updateTestDriveStatusDb(id, status);
      showToast(`Test drive ${id} marked ${status}.`);
    },
    [showToast]
  );

  const handleDeleteTestDrive = useCallback(
    (id: string) => {
      setTestDrives((prev) => prev.filter((td) => td.id !== id));
      void deleteTestDriveDb(id);
      showToast(`Deleted test drive ${id}.`);
    },
    [showToast]
  );

  const handleUpdateInquiryStatus = useCallback(
    (id: string, status: InquiryStatus) => {
      setInquiries((prev) => prev.map((inq) => (inq.id === id ? { ...inq, status } : inq)));
      void updateInquiryStatusDb(id, status);
      showToast(`Inquiry ${id} marked ${status}.`);
    },
    [showToast]
  );

  const handleDeleteInquiry = useCallback(
    (id: string) => {
      setInquiries((prev) => prev.filter((inq) => inq.id !== id));
      void deleteInquiryDb(id);
      showToast(`Deleted inquiry ${id}.`);
    },
    [showToast]
  );

  const handleToggleReviewHidden = useCallback(
    (id: string) => {
      const target = reviews.find((rev) => rev.id === id);
      const nextHidden = target ? !target.hidden : true;
      setReviews((prev) =>
        prev.map((rev) => (rev.id === id ? { ...rev, hidden: !rev.hidden } : rev))
      );
      void updateReviewHiddenDb(id, nextHidden);
      showToast('Updated review visibility.');
    },
    [reviews, showToast]
  );

  const handleDeleteReview = useCallback(
    (id: string) => {
      setReviews((prev) => prev.filter((rev) => rev.id !== id));
      void deleteReviewDb(id);
      showToast('Review deleted.');
    },
    [showToast]
  );

  const handleUpdateDeliveryRate = useCallback(
    (province: string, field: 'fromLusakaZmw' | 'fromCopperbeltZmw', value: number) => {
      const safeValue = Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
      setDeliveryRates((prev) =>
        prev.map((row) => (row.province === province ? { ...row, [field]: safeValue } : row))
      );
      void updateDeliveryRateDb(province, field, safeValue);
    },
    []
  );

  const handleExportDatabase = useCallback(() => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      version: 1,
      settings,
      vehicles,
      accounts,
      orders,
      testDrives,
      inquiries,
      sellRequests,
      reviews,
      deliveryRates,
      reservedIds,
      confirmedIds,
      soldIds,
      favoriteIds,
      recentIds,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chembes-cars-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Database backup downloaded.');
  }, [
    settings,
    vehicles,
    accounts,
    orders,
    testDrives,
    inquiries,
    sellRequests,
    reviews,
    deliveryRates,
    reservedIds,
    confirmedIds,
    soldIds,
    favoriteIds,
    recentIds,
    showToast,
  ]);

  const handleImportDatabase = useCallback(
    (jsonText: string): string | null => {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object') {
          return 'Invalid backup file format.';
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          setSettings({ ...DEFAULT_FEATURE_SETTINGS, ...(parsed.settings as Partial<FeatureSettings>) });
        }
        if (Array.isArray(parsed.vehicles)) {
          setVehicles(parsed.vehicles as Vehicle[]);
        }
        if (Array.isArray(parsed.accounts)) {
          setAccounts(normalizeAccounts(parsed.accounts));
        }
        if (Array.isArray(parsed.orders)) {
          setOrders(parsed.orders as ReservationOrder[]);
        }
        if (Array.isArray(parsed.testDrives)) {
          setTestDrives(parsed.testDrives as TestDriveBooking[]);
        }
        if (Array.isArray(parsed.inquiries)) {
          setInquiries(parsed.inquiries as InquiryRecord[]);
        }
        if (Array.isArray(parsed.sellRequests)) {
          setSellRequests(parsed.sellRequests as SellRequestRecord[]);
        }
        if (Array.isArray(parsed.reviews)) {
          setReviews(parsed.reviews as ReviewRecord[]);
        }
        if (Array.isArray(parsed.deliveryRates)) {
          setDeliveryRates(parsed.deliveryRates as ProvinceDeliveryInfo[]);
        }
        if (Array.isArray(parsed.reservedIds)) {
          setReservedIds(parsed.reservedIds as string[]);
        }
        if (Array.isArray(parsed.confirmedIds)) {
          setConfirmedIds(parsed.confirmedIds as string[]);
        }
        if (Array.isArray(parsed.soldIds)) {
          setSoldIds(parsed.soldIds as string[]);
        }
        if (Array.isArray(parsed.favoriteIds)) {
          setFavoriteIds(parsed.favoriteIds as string[]);
        }
        if (Array.isArray(parsed.recentIds)) {
          setRecentIds((parsed.recentIds as string[]).slice(0, MAX_RECENT));
        }
        showToast('Database backup imported.');
        return null;
      } catch {
        return 'Could not parse JSON file. Please choose a valid backup.';
      }
    },
    [showToast]
  );

  const handleResetDemoData = useCallback(() => {
    setSettings(DEFAULT_FEATURE_SETTINGS);
    setVehicles(INITIAL_FLEET);
    setDeliveryRates(PROVINCE_DELIVERIES);
    setReviews(INITIAL_REVIEWS);
    setAccounts(INITIAL_ACCOUNTS);
    setOrders([]);
    setTestDrives([]);
    setInquiries([]);
    setSellRequests([]);
    setReservedIds([]);
    setConfirmedIds([]);
    setSoldIds([]);
    setCompareIds([]);
    setFavoriteIds([]);
    setRecentIds([]);
    setTradeInCreditZmw(0);
    setCurrency('ZMW');
    setCurrentUser({
      id: INITIAL_ACCOUNTS[0].id,
      name: INITIAL_ACCOUNTS[0].name,
      email: INITIAL_ACCOUNTS[0].email,
      role: INITIAL_ACCOUNTS[0].role,
    });
    showToast('Storefront and database reset to default demo state.');
  }, [showToast]);

  const handleRequestTestDrive = useCallback((vehicle: Vehicle) => {
    setPrefillVehicleId(vehicle.id);
    setPrefillYard(vehicle.yard);
    setPrefillMessage(
      `I would like to book a test drive for the ${vehicle.title} (${vehicle.id}) at the ${vehicle.yard} yard.`
    );
    const contactEl = document.getElementById('contact');
    if (contactEl) contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleSendAppraisalInquiry = useCallback((result: TradeInResult) => {
    setPrefillVehicleId(undefined);
    setPrefillYard(result.yard);
    setPrefillMessage(
      `Trade-in appraisal request for my ${result.vehicleLabel} (${result.condition} condition). Online estimate: ZMW ${result.midZmw.toLocaleString(
        'en-US'
      )}.`
    );
    const contactEl = document.getElementById('contact');
    if (contactEl) contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleApplyTradeInCredit = useCallback(
    (result: TradeInResult) => {
      setTradeInCreditZmw(result.midZmw);
      showToast(`Applied ZMW ${result.midZmw.toLocaleString('en-US')} trade-in credit.`);
      if (settings.financeCalculator) {
        setFinanceOpen(true);
      }
    },
    [settings.financeCalculator, showToast]
  );

  const handleSubmitInquiry = useCallback(
    (data: { name: string; phone: string; message: string; vehicleId?: string }) => {
      const record: InquiryRecord = {
        id: `INQ-${String(100 + inquiries.length + 1)}`,
        name: data.name,
        phone: data.phone,
        message: data.message,
        vehicleId: data.vehicleId,
        customerEmail: currentUser?.email,
        status: 'new',
        createdAt: new Date().toISOString(),
      };
      setInquiries((prev) => [record, ...prev]);
      void createInquiryDb(record);
      showToast(`Inquiry #${record.id} submitted.`);
    },
    [inquiries.length, currentUser?.email, showToast]
  );

  const handleScheduleTestDrive = useCallback(
    (data: Omit<TestDriveBooking, 'id' | 'createdAt'>) => {
      const booking: TestDriveBooking = {
        ...data,
        id: `TD-${String(300 + testDrives.length + 1)}`,
        customerEmail: currentUser?.email,
        status: 'scheduled',
        createdAt: new Date().toISOString(),
      };
      setTestDrives((prev) => [booking, ...prev]);
      void createTestDriveDb(booking);
      showToast(`Test drive scheduled (${booking.date} · ${booking.timeSlot}).`);
    },
    [testDrives.length, currentUser?.email, showToast]
  );

  const handleCancelTestDrive = useCallback(
    (id: string) => {
      setTestDrives((prev) => prev.filter((td) => td.id !== id));
      void deleteTestDriveDb(id);
      showToast('Test drive booking canceled.');
    },
    [showToast]
  );

  const handleAddReview = useCallback(
    (data: Omit<ReviewRecord, 'id' | 'createdAt'>) => {
      const review: ReviewRecord = {
        ...data,
        id: `REV-${String(reviews.length + 1)}`,
        createdAt: new Date().toISOString().split('T')[0],
      };
      setReviews((prev) => [review, ...prev]);
      void createReviewDb(review);
      showToast('Thank you! Your review has been posted.');
    },
    [reviews.length, showToast]
  );

  const handleResetFilters = useCallback(() => {
    setCategory('all');
    setYard('all');
    setSearchQuery('');
    setSortBy('featured');
    setFuelFilter('all');
    setMaxPriceZmw(2000000);
    setStatusFilter('all');
    setSavedOnly(false);
  }, []);

  if (adminViewOpen) {
    if (sessionChecking || !sessionVerified) {
      return null;
    }
    return (
      <>
        <AdminConsole
          currentUser={currentUser}
          currency={effectiveCurrency}
          settings={settings}
          vehicles={vehicles}
          accounts={accounts}
          orders={orders}
          testDrives={testDrives}
          inquiries={inquiries}
          sellRequests={sellRequests}
          reviews={reviews}
          deliveryRates={deliveryRates}
          getVehicleStatus={getVehicleStatus}
          onExit={() => {
            setAdminViewOpen(false);
            if (window.location.hash.toLowerCase() === '#admin' || window.location.search.includes('admin')) {
              const url = new URL(window.location.href);
              url.hash = '';
              url.searchParams.delete('admin');
              window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
            }
          }}
          onAdminLogin={handleAdminLogin}
          onUpdateSettings={handleUpdateSettings}
          onSaveVehicle={handleSaveVehicle}
          onDeleteVehicle={(id) => handleDeleteVehicle(id)}
          onSetVehicleStatus={handleSetVehicleStatus}
          onSaveUser={handleSaveUser}
          onDeleteUser={handleDeleteUser}
          onReleaseReservation={handleReleaseReservation}
          onDeleteReservation={handleDeleteReservation}
          onUpdateTestDriveStatus={handleUpdateTestDriveStatus}
          onDeleteTestDrive={handleDeleteTestDrive}
          onUpdateInquiryStatus={handleUpdateInquiryStatus}
          onDeleteInquiry={handleDeleteInquiry}
          onUpdateSellRequestStatus={handleUpdateSellRequestStatus}
          onSaveSellRequestNotes={handleSaveSellRequestNotes}
          onApproveSellRequest={handleApproveSellRequest}
          onDeclineSellRequest={handleDeclineSellRequest}
          onDeleteSellRequest={handleDeleteSellRequest}
          onToggleReviewHidden={handleToggleReviewHidden}
          onDeleteReview={handleDeleteReview}
          onUpdateDeliveryRate={handleUpdateDeliveryRate}
          onExportDatabase={handleExportDatabase}
          onImportDatabase={handleImportDatabase}
          onResetDemoData={handleResetDemoData}
          onNotify={showToast}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-light-inverse-surface text-light-inverse-on-surface shadow-lg font-label text-[13px] font-semibold"
          >
            <CheckCircle2
              className="w-4 h-4 text-light-secondary-container shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">{toast}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div
      id="top"
      className={`min-h-screen flex flex-col bg-light-surface text-light-on-surface ${
        settings.compareVehicles && compareVehicles.length > 0 ? 'pb-16 md:pb-[72px]' : ''
      }`}
    >
      {settings.announcementEnabled && settings.announcementText.trim() && (
        <div className="bg-light-primary text-light-on-primary px-4 py-2 text-center">
          <p className="max-w-7xl mx-auto inline-flex items-center justify-center gap-2 font-label text-[12px] md:text-[13px] font-semibold">
            <Megaphone
              className="w-4 h-4 text-light-secondary-container shrink-0"
              aria-hidden="true"
            />
            <span>{settings.announcementText}</span>
          </p>
        </div>
      )}

      <Header
        reservedCount={reservedIds.length}
        currentUser={currentUser}
        activeSection={activeSection}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={handleOpenAuth}
      />

      <main className="flex-1">
        <Hero
          isSignedIn={Boolean(currentUser)}
          onOpenSignup={() => handleOpenAuth(currentUser ? 'signin' : 'signup')}
        />

        <FleetSection
          vehicles={filteredVehicles}
          totalCount={vehicles.length}
          category={category}
          yard={yard}
          searchQuery={searchQuery}
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          showCurrencySwitcher={settings.currencySwitcher}
          showCompare={settings.compareVehicles}
          showFavorites={settings.favoritesWatchlist}
          sortBy={sortBy}
          fuelFilter={fuelFilter}
          maxPriceZmw={maxPriceZmw}
          statusFilter={statusFilter}
          allVehicles={vehicles}
          savedOnly={savedOnly}
          favoriteIds={favoriteIds}
          compareIds={compareIds}
          getVehicleStatus={getVehicleStatus}
          onCategoryChange={setCategory}
          onYardChange={setYard}
          onSearchChange={setSearchQuery}
          onCurrencyChange={setCurrency}
          onSortChange={setSortBy}
          onFuelChange={setFuelFilter}
          onMaxPriceChange={setMaxPriceZmw}
          onStatusFilterChange={setStatusFilter}
          onSavedOnlyChange={setSavedOnly}
          onResetFilters={handleResetFilters}
          onToggleReserve={handleToggleReserve}
          onToggleFavorite={handleToggleFavorite}
          onToggleCompare={handleToggleCompare}
          onDeleteUserListing={handleDeleteUserListing}
          onSelectVehicle={handleSelectVehicle}
          onRequestTestDrive={handleRequestTestDrive}
          onSaveCurrentSearch={handleSaveCurrentSearch}
        />

        <ToolsAndRecentSection
          recentlyViewed={recentlyViewed}
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          tradeInCreditZmw={tradeInCreditZmw}
          userListingsCount={userListings.length}
          showRecentlyViewed={settings.recentlyViewed}
          showFinance={settings.financeCalculator}
          showTradeIn={settings.tradeInEstimator}
          showSell={settings.sellYourCar}
          onSelectVehicle={handleSelectVehicle}
          onOpenFinance={() => setFinanceOpen(true)}
          onOpenTradeIn={() => setTradeInOpen(true)}
          onOpenSell={() => setSellOpen(true)}
          onClearRecent={() => setRecentIds([])}
        />

        <ReviewsDeliverySection
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          reviews={reviews}
          deliveryRates={deliveryRates}
          showDeliveryEstimator={settings.deliveryEstimator}
          showDriverReviews={settings.driverReviews}
          onAddReview={handleAddReview}
        />

        <InfoSections
          vehicles={vehicles}
          showTestDriveScheduler={settings.testDriveScheduler}
          prefillMessage={prefillMessage}
          prefillVehicleId={prefillVehicleId}
          prefillYard={prefillYard}
          onClearPrefill={() => {
            setPrefillMessage('');
            setPrefillVehicleId(undefined);
            setPrefillYard(undefined);
          }}
          onSubmitInquiry={handleSubmitInquiry}
          onScheduleTestDrive={handleScheduleTestDrive}
          latestInquiry={inquiries[0] || null}
          latestBooking={testDrives[0] || null}
        />
      </main>

      <Footer onOpenLegal={setLegalDoc} />

      {/* Modals & Drawers */}
      <VehicleDetailModal
        vehicle={selectedVehicle}
        status={selectedVehicle ? getVehicleStatus(selectedVehicle.id) : 'Available'}
        currency={effectiveCurrency}
        exchangeRate={exchangeRate}
        showFinance={settings.financeCalculator}
        showCompare={settings.compareVehicles}
        showFavorites={settings.favoritesWatchlist}
        tradeInCreditZmw={tradeInCreditZmw}
        isFavorite={selectedVehicle ? favoriteIds.includes(selectedVehicle.id) : false}
        isCompared={selectedVehicle ? compareIds.includes(selectedVehicle.id) : false}
        onClose={() => setSelectedVehicle(null)}
        onToggleReserve={handleToggleReserve}
        onToggleFavorite={handleToggleFavorite}
        onToggleCompare={handleToggleCompare}
        onClearTradeIn={() => {
          setTradeInCreditZmw(0);
          showToast('Trade-in credit cleared.');
        }}
        onRequestTestDrive={handleRequestTestDrive}
        onNotify={showToast}
      />

      {settings.compareVehicles && (
        <>
          <CompareTray
            vehicles={compareVehicles}
            maxCount={MAX_COMPARE}
            onRemove={handleRemoveCompare}
            onClear={handleClearCompare}
            onOpenCompare={() => setCompareOpen(true)}
          />

          <CompareModal
            open={compareOpen}
            vehicles={compareVehicles}
            allVehicles={vehicles}
            currency={effectiveCurrency}
            exchangeRate={exchangeRate}
            maxCount={MAX_COMPARE}
            getVehicleStatus={getVehicleStatus}
            onClose={() => setCompareOpen(false)}
            onAddVehicle={handleToggleCompare}
            onRemoveVehicle={handleRemoveCompare}
            onToggleReserve={handleToggleReserve}
            onRequestTestDrive={handleRequestTestDrive}
          />
        </>
      )}

      {settings.financeCalculator && (
        <FinanceModal
          open={financeOpen}
          vehicles={vehicles}
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          showTradeIn={settings.tradeInEstimator}
          tradeInCreditZmw={tradeInCreditZmw}
          onClearTradeIn={() => {
            setTradeInCreditZmw(0);
            showToast('Trade-in credit cleared.');
          }}
          onOpenTradeIn={() => setTradeInOpen(true)}
          onClose={() => setFinanceOpen(false)}
        />
      )}

      {settings.tradeInEstimator && (
        <TradeInModal
          open={tradeInOpen}
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          onClose={() => setTradeInOpen(false)}
          onApplyCredit={handleApplyTradeInCredit}
          onSendAppraisalInquiry={handleSendAppraisalInquiry}
        />
      )}

      {settings.sellYourCar && (
        <SellCarModal
          open={sellOpen}
          currency={effectiveCurrency}
          exchangeRate={exchangeRate}
          currentUser={currentUser}
          sellRequests={sellRequests}
          userListings={userListings}
          onClose={() => setSellOpen(false)}
          onSubmitSellRequest={handleSubmitSellRequest}
          onDeleteSellRequest={handleDeleteSellRequest}
          onDeleteListing={handleDeleteUserListing}
          onPromptSignIn={() => handleOpenAuth('signin')}
        />
      )}

      <ReservedDrawer
        open={cartOpen}
        reservedVehicles={reservedVehicles}
        currency={effectiveCurrency}
        exchangeRate={exchangeRate}
        tradeInCreditZmw={tradeInCreditZmw}
        currentUser={currentUser}
        lastOrder={lastOrder}
        onClose={() => setCartOpen(false)}
        onRemoveVehicle={handleRemoveFromCart}
        onConfirmReservation={handleConfirmReservation}
        onClearLastOrder={() => setLastOrder(null)}
        onPromptSignIn={() => {
          setCartOpen(false);
          handleOpenAuth('signin');
        }}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        currency={effectiveCurrency}
        exchangeRate={exchangeRate}
        currentUser={currentUser}
        allVehicles={vehicles}
        orders={orders}
        testDrives={testDrives}
        savedVehicles={savedVehicles}
        userListings={userListings}
        inquiries={inquiries}
        userSettings={userSettings}
        savedSearches={savedSearches}
        priceAlerts={priceAlerts}
        vehicleNotes={vehicleNotes}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onSignOut={handleSignOut}
        onCancelTestDrive={handleCancelTestDrive}
        onSelectVehicle={handleSelectVehicle}
        onDeleteListing={handleDeleteUserListing}
        onOpenAdmin={() => setAdminViewOpen(true)}
        onUpdateProfile={handleUpdateProfile}
        onUpdateUserSettings={setUserSettings}
        onCurrencyChange={setCurrency}
        onApplySavedSearch={handleApplySavedSearch}
        onDeleteSavedSearch={handleDeleteSavedSearch}
        onAddPriceAlert={handleAddPriceAlert}
        onDeletePriceAlert={handleDeletePriceAlert}
        onSaveVehicleNote={handleSaveVehicleNote}
        onClearRecentlyViewed={handleClearRecentlyViewed}
        recoverySessionActive={recoverySessionActive}
        onClearRecoverySession={() => setRecoverySessionActive(false)}
        onAuthVerified={(message) => {
          setAuthModalOpen(false);
          setAuthInitialMode('signin');
          showToast(message);
        }}
        onNotify={showToast}
      />

      <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />

      {/* Floating Direct WhatsApp Button */}
      <a
        href="https://wa.me/260767486515?text=Hello%20Chembe%27s%20Cars%2C%20I%27d%20like%20to%20inquire%20about%20available%20vehicles."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Chembe's Cars on WhatsApp"
        title="Chat on WhatsApp"
        className={`fixed right-4 md:right-6 z-20 w-12 h-12 rounded-full bg-[#0B6B3A] text-white shadow-lg border border-white/20 hover:bg-[#25D366] hover:text-[#082411] hover:scale-105 transition-all inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
          settings.compareVehicles && compareVehicles.length > 0 ? 'bottom-20 md:bottom-24' : 'bottom-5'
        }`}
      >
        <MessageCircle className="w-5 h-5" aria-hidden="true" />
      </a>

      {/* Transient Action Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-2rem)] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-light-inverse-surface text-light-inverse-on-surface shadow-lg font-label text-[13px] font-semibold transition-all ${
            settings.compareVehicles && compareVehicles.length > 0 ? 'bottom-20' : 'bottom-4'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-light-secondary-container shrink-0" aria-hidden="true" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
