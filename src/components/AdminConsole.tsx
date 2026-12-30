import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Car,
  CarFront,
  Check,
  Database,
  Download,
  Eye,
  EyeOff,
  Images,
  LayoutDashboard,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { YARD_ADDRESS_MAP, type ProvinceDeliveryInfo } from '../data/marketplaceData';
import {
  deleteAppFile,
  isStoragePath,
  uploadAppFile,
  uploadMultipleAppFiles,
} from '../lib/supabaseStorage';
import { formatKm, formatMoney } from '../utils/currency';
import { getNextVehicleId } from '../utils/fleetHydration';
import { getPendingSellRequestCount } from '../utils/sellRequests';
import { AdminSellRequestsTab } from './AdminSellRequestsTab';
import { SafeImage } from './SafeImage';
import type {
  CurrencyCode,
  FeatureSettings,
  InquiryRecord,
  InquiryStatus,
  PublicUser,
  ReservationOrder,
  ReviewRecord,
  SellRequestRecord,
  SellRequestStatus,
  TestDriveBooking,
  TestDriveStatus,
  UserAccount,
  UserRole,
  UserStatus,
  Vehicle,
  VehicleStatus,
  YardLocation,
} from '../types/fleet';

type AdminTab =
  | 'overview'
  | 'fleet'
  | 'sell-requests'
  | 'users'
  | 'reservations'
  | 'test-drives'
  | 'inquiries'
  | 'reviews-delivery';

interface AdminConsoleProps {
  currentUser: PublicUser | null;
  currency: CurrencyCode;
  settings: FeatureSettings;
  vehicles: Vehicle[];
  accounts: UserAccount[];
  orders: ReservationOrder[];
  testDrives: TestDriveBooking[];
  inquiries: InquiryRecord[];
  sellRequests: SellRequestRecord[];
  reviews: ReviewRecord[];
  deliveryRates: ProvinceDeliveryInfo[];
  getVehicleStatus: (id: string) => VehicleStatus;
  onExit: () => void;
  onAdminLogin: (email: string, password: string) => string | null;
  onUpdateSettings: (next: FeatureSettings) => void;
  onSaveVehicle: (vehicle: Vehicle, isNew: boolean, status?: VehicleStatus) => void;
  onDeleteVehicle: (id: string) => void;
  onSetVehicleStatus: (id: string, status: VehicleStatus) => void;
  onSaveUser: (user: UserAccount, isNew: boolean) => string | null;
  onDeleteUser: (id: string) => void;
  onReleaseReservation: (reference: string) => void;
  onDeleteReservation: (reference: string) => void;
  onUpdateTestDriveStatus: (id: string, status: TestDriveStatus) => void;
  onDeleteTestDrive: (id: string) => void;
  onUpdateInquiryStatus: (id: string, status: InquiryStatus) => void;
  onDeleteInquiry: (id: string) => void;
  onUpdateSellRequestStatus: (id: string, status: SellRequestStatus) => void;
  onSaveSellRequestNotes: (id: string, notes: string) => void;
  onApproveSellRequest: (request: SellRequestRecord) => void;
  onDeclineSellRequest: (id: string) => void;
  onDeleteSellRequest: (id: string) => void;
  onToggleReviewHidden: (id: string) => void;
  onDeleteReview: (id: string) => void;
  onUpdateDeliveryRate: (
    province: string,
    field: 'fromLusakaZmw' | 'fromCopperbeltZmw',
    value: number
  ) => void;
  onExportDatabase: () => void;
  onImportDatabase: (jsonText: string) => string | null;
  onResetDemoData: () => void;
  onNotify: (msg: string) => void;
}

const FEATURE_TOGGLES: Array<{
  key: keyof Pick<
    FeatureSettings,
    | 'currencySwitcher'
    | 'compareVehicles'
    | 'favoritesWatchlist'
    | 'financeCalculator'
    | 'tradeInEstimator'
    | 'sellYourCar'
    | 'recentlyViewed'
    | 'deliveryEstimator'
    | 'driverReviews'
    | 'testDriveScheduler'
  >;
  label: string;
  description: string;
}> = [
  {
    key: 'currencySwitcher',
    label: 'ZMW / USD Currency Switcher',
    description: 'Let buyers toggle prices between Zambian Kwacha and US Dollars.',
  },
  {
    key: 'compareVehicles',
    label: 'Side-by-Side Comparison',
    description: 'Show Compare toggles, bottom tray, and 3-car specs table.',
  },
  {
    key: 'favoritesWatchlist',
    label: 'Saved Watchlist (Favorites)',
    description: 'Allow saving cars with heart toggles and filtering by Saved only.',
  },
  {
    key: 'financeCalculator',
    label: 'Monthly Finance Calculator',
    description: 'Show installment estimator inside vehicle details and tools hub.',
  },
  {
    key: 'tradeInEstimator',
    label: 'Trade-In Valuation Estimator',
    description: 'Instant trade-in credit estimates linked to finance and contact forms.',
  },
  {
    key: 'sellYourCar',
    label: 'Sell Your Car Submissions',
    description: 'Allow visitors to send vehicle sell requests for admin review and approval.',
  },
  {
    key: 'recentlyViewed',
    label: 'Recently Viewed Strip',
    description: 'Display up to four recently inspected vehicles below the fleet.',
  },
  {
    key: 'deliveryEstimator',
    label: '10-Province Delivery Estimator',
    description: 'Interactive carrier fee and transit time calculator across Zambia.',
  },
  {
    key: 'driverReviews',
    label: 'Driver Reviews Section',
    description: 'Display verified buyer reviews and the review submission form.',
  },
  {
    key: 'testDriveScheduler',
    label: 'Test-Drive Scheduler',
    description: 'Enable date, yard, and time-slot scheduling in the Contact section.',
  },
];

const NAV_TABS: Array<{ id: AdminTab; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview & Controls', Icon: LayoutDashboard },
  { id: 'fleet', label: 'Fleet Inventory', Icon: Car },
  { id: 'sell-requests', label: 'Sell Requests', Icon: CarFront },
  { id: 'users', label: 'User Database', Icon: Users },
  { id: 'reservations', label: 'Reservations', Icon: CalendarClock },
  { id: 'test-drives', label: 'Test Drives', Icon: CalendarDays },
  { id: 'inquiries', label: 'Inquiries', Icon: MessageSquare },
  { id: 'reviews-delivery', label: 'Reviews & Delivery', Icon: Star },
];

export function AdminConsole({
  currentUser,
  currency,
  settings,
  vehicles,
  accounts,
  orders,
  testDrives,
  inquiries,
  sellRequests,
  reviews,
  deliveryRates,
  getVehicleStatus,
  onExit,
  onAdminLogin,
  onUpdateSettings,
  onSaveVehicle,
  onDeleteVehicle,
  onSetVehicleStatus,
  onSaveUser,
  onDeleteUser,
  onReleaseReservation,
  onDeleteReservation,
  onUpdateTestDriveStatus,
  onDeleteTestDrive,
  onUpdateInquiryStatus,
  onDeleteInquiry,
  onUpdateSellRequestStatus,
  onSaveSellRequestNotes,
  onApproveSellRequest,
  onDeclineSellRequest,
  onDeleteSellRequest,
  onToggleReviewHidden,
  onDeleteReview,
  onUpdateDeliveryRate,
  onExportDatabase,
  onImportDatabase,
  onResetDemoData,
  onNotify,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const pendingSellRequests = useMemo(
    () => getPendingSellRequestCount(sellRequests),
    [sellRequests]
  );
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // User DB filters & editor
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | UserStatus>('all');
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [isNewUser, setIsNewUser] = useState(false);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState<UserAccount | null>(null);

  // Fleet filters & editor
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetStatusFilter, setFleetStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [editingVehicleStatus, setEditingVehicleStatus] = useState<VehicleStatus>('Available');
  const [isNewVehicle, setIsNewVehicle] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const vehicleImageInputRef = useRef<HTMLInputElement | null>(null);
  const vehicleGalleryInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      const matchesRole = userRoleFilter === 'all' || acc.role === userRoleFilter;
      const matchesStatus = userStatusFilter === 'all' || acc.status === userStatusFilter;
      const matchesQuery =
        !q ||
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        (acc.phone ?? '').toLowerCase().includes(q) ||
        acc.id.toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [accounts, userSearch, userRoleFilter, userStatusFilter]);

  const fleetStatusCounts = useMemo(() => {
    const counts = { Available: 0, Reserved: 0, Sold: 0, Confirmed: 0 };
    for (const car of vehicles) {
      counts[getVehicleStatus(car.id)] += 1;
    }
    return counts;
  }, [vehicles, getVehicleStatus]);

  const filteredFleet = useMemo(() => {
    const q = fleetSearch.trim().toLowerCase();
    return vehicles.filter((car) => {
      const matchesStatus =
        fleetStatusFilter === 'all' || getVehicleStatus(car.id) === fleetStatusFilter;
      const matchesQuery =
        !q ||
        car.title.toLowerCase().includes(q) ||
        car.id.toLowerCase().includes(q) ||
        car.yard.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [vehicles, fleetSearch, fleetStatusFilter, getVehicleStatus]);

  const totalFleetValueZmw = useMemo(
    () => vehicles.reduce((sum, car) => sum + car.priceZmw, 0),
    [vehicles]
  );

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const err = onAdminLogin(loginEmail.trim(), loginPassword);
    if (err) {
      setLoginError(err);
    } else {
      setLoginPassword('');
    }
  };

  const handleOpenAddUser = () => {
    setUserFormError(null);
    setIsNewUser(true);
    setEditingUser({
      id: `USR-${String(100 + accounts.length + 1)}`,
      name: '',
      email: '',
      phone: '',
      password: 'changeme',
      role: 'buyer',
      status: 'active',
      createdAt: new Date().toISOString(),
    });
  };

  const handleSaveUserForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editingUser.name.trim() || !editingUser.email.trim()) {
      setUserFormError('Name and email are required.');
      return;
    }
    const err = onSaveUser(
      {
        ...editingUser,
        name: editingUser.name.trim(),
        email: editingUser.email.trim().toLowerCase(),
        phone: editingUser.phone?.trim() || undefined,
      },
      isNewUser
    );
    if (err) {
      setUserFormError(err);
      return;
    }
    setEditingUser(null);
    setUserFormError(null);
  };

  const handleExportUsersCsv = () => {
    const header = ['ID', 'Name', 'Email', 'Phone', 'Role', 'Status', 'Created'];
    const rows = accounts.map((a) => [
      a.id,
      `"${a.name.replace(/"/g, '""')}"`,
      a.email,
      a.phone ?? '',
      a.role,
      a.status,
      a.createdAt.split('T')[0],
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chembes-cars-users-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Exported user database to CSV.');
  };

  const handleOpenAddVehicle = () => {
    setIsNewVehicle(true);
    setEditingVehicleStatus('Available');
    setImageUploadError(null);
    setEditingVehicle({
      id: getNextVehicleId(vehicles),
      title: '',
      shortTitle: '',
      year: new Date().getFullYear(),
      make: '',
      model: '',
      specs: '2.8L Turbo Diesel · Automatic · 4WD',
      shortSpecs: 'Diesel · Auto · 4WD',
      category: 'SUV',
      yard: 'Lusaka',
      yardAddress: YARD_ADDRESS_MAP.Lusaka,
      priceZmw: 650000,
      mileageKm: 25000,
      fuel: 'Turbo Diesel',
      transmission: 'Automatic',
      drivetrain: '4WD',
      engine: '2.8L Turbo Diesel',
      color: 'White',
      seats: 5,
      image: '',
      description: 'Inspected and verified vehicle at Chembe’s Cars.',
      inspectionHighlights: ['140-point road inspection passed'],
      documents: ['ZRA Customs Duty Paid Clearance', 'RTSA White Book Ready'],
    });
  };

  const handleSaveVehicleForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle) return;
    const make = editingVehicle.make.trim();
    const model = editingVehicle.model.trim();
    const title = editingVehicle.title.trim() || `${editingVehicle.year} ${make} ${model}`.trim();
    if (!title || editingVehicle.priceZmw <= 0) return;

    onSaveVehicle(
      {
        ...editingVehicle,
        make: make || title.split(' ')[1] || 'Vehicle',
        model: model || title.split(' ').slice(2).join(' ') || title,
        title,
        shortTitle: editingVehicle.shortTitle.trim() || title,
        yardAddress: YARD_ADDRESS_MAP[editingVehicle.yard],
      },
      isNewVehicle,
      editingVehicleStatus
    );
    setEditingVehicle(null);
    setImageUploadError(null);
  };

  const handleUploadVehicleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingVehicle) return;

    setImageUploadError(null);
    setUploadingImage(true);
    const previousImage = editingVehicle.image;

    try {
      const result = await uploadAppFile({
        file,
        featureName: 'vehicles',
        itemId: editingVehicle.id,
      });

      if ('error' in result) {
        setImageUploadError(result.error);
        return;
      }

      if (isStoragePath(previousImage) && previousImage !== result.path) {
        await deleteAppFile(previousImage);
      }

      const updated: Vehicle = { ...editingVehicle, image: result.path };
      setEditingVehicle(updated);
      if (!isNewVehicle) {
        onSaveVehicle(updated, false);
      }
      onNotify('Vehicle photo uploaded to Supabase Storage.');
    } catch {
      setImageUploadError('Could not upload photo. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveVehicleImage = async () => {
    if (!editingVehicle || !editingVehicle.image) return;
    setImageUploadError(null);
    setUploadingImage(true);

    try {
      if (isStoragePath(editingVehicle.image)) {
        const res = await deleteAppFile(editingVehicle.image);
        if (!res.ok) {
          setImageUploadError(res.error || 'Failed to delete file from Storage.');
          return;
        }
      }

      const updated: Vehicle = { ...editingVehicle, image: '' };
      setEditingVehicle(updated);
      if (!isNewVehicle) {
        onSaveVehicle(updated, false);
      }
      onNotify('Vehicle photo removed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadGalleryImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0 || !editingVehicle) return;

    const currentGallery = editingVehicle.galleryImages ?? [];
    const remainingSlots = Math.max(0, 8 - currentGallery.length);
    if (remainingSlots === 0) {
      setImageUploadError('Maximum 8 gallery photos per vehicle.');
      return;
    }

    setImageUploadError(null);
    setUploadingImage(true);
    try {
      const { paths, errors } = await uploadMultipleAppFiles({
        files,
        featureName: 'vehicles',
        itemId: editingVehicle.id,
        maxCount: remainingSlots,
      });

      if (errors.length > 0) {
        setImageUploadError(errors[0]);
      }
      if (paths.length > 0) {
        const nextGallery = [...currentGallery, ...paths];
        const nextCover = editingVehicle.image || paths[0];
        const updated: Vehicle = {
          ...editingVehicle,
          image: nextCover,
          galleryImages: nextGallery,
        };
        setEditingVehicle(updated);
        if (!isNewVehicle) {
          onSaveVehicle(updated, false);
        }
        onNotify(`Added ${paths.length} gallery photo${paths.length === 1 ? '' : 's'}.`);
      }
    } catch {
      setImageUploadError('Could not upload gallery photos. Please try again.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemoveGalleryImage = async (targetPath: string) => {
    if (!editingVehicle) return;
    setImageUploadError(null);
    setUploadingImage(true);
    try {
      if (isStoragePath(targetPath) && targetPath !== editingVehicle.image) {
        await deleteAppFile(targetPath);
      }
      const nextGallery = (editingVehicle.galleryImages ?? []).filter((p) => p !== targetPath);
      const updated: Vehicle = { ...editingVehicle, galleryImages: nextGallery };
      setEditingVehicle(updated);
      if (!isNewVehicle) {
        onSaveVehicle(updated, false);
      }
      onNotify('Gallery photo removed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSetGalleryCover = (photoPath: string) => {
    if (!editingVehicle) return;
    const currentGallery = editingVehicle.galleryImages ?? [];
    const oldCover = editingVehicle.image;
    const nextGallery = oldCover && oldCover !== photoPath && !currentGallery.includes(oldCover)
      ? [oldCover, ...currentGallery.filter((p) => p !== photoPath)]
      : currentGallery.filter((p) => p !== photoPath);
    const updated: Vehicle = {
      ...editingVehicle,
      image: photoPath,
      galleryImages: nextGallery,
    };
    setEditingVehicle(updated);
    if (!isNewVehicle) {
      onSaveVehicle(updated, false);
    }
    onNotify('Updated cover photo.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportDatabase(String(reader.result || ''));
      if (result) {
        onNotify(result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Admin Login Gate when not authenticated as Admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-4 md:px-6 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-6 h-6 text-light-primary shrink-0" aria-hidden="true" />
              <span className="font-headline text-[18px] font-bold text-light-primary">
                Chembe&#39;s Cars Admin
              </span>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Back to Storefront</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-8 shadow-sm flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-[24px] font-bold text-light-on-surface">
                Admin Console Sign In
              </h1>
              <p className="font-body text-[14px] text-light-on-surface-variant">
                Manage storefront features, fleet inventory, reservations, and the user database.
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Admin email
                </span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Password
                </span>
                <div className="relative">
                  <input
                    name="password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              {loginError && (
                <p className="font-label text-[12px] font-semibold text-light-error">{loginError}</p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                Enter Admin Console
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-light-primary text-light-on-primary px-4 md:px-6 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-light-secondary-container shrink-0" aria-hidden="true" />
            <span className="font-headline text-[16px] md:text-[18px] font-bold truncate whitespace-nowrap">
              Chembe&#39;s Cars Admin
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline font-mono text-[12px] text-light-on-primary-container">
              {currentUser.email}
            </span>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-[13px] font-semibold hover:bg-brand-gold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Storefront</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="max-w-7xl w-full mx-auto px-4 md:px-6 py-6 flex flex-col lg:flex-row gap-6 flex-1">
        {/* Sidebar / Horizontal Mobile Tabs */}
        <aside className="lg:w-60 shrink-0">
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0"
          >
            {NAV_TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              const badgeCount = id === 'sell-requests' ? pendingSellRequests : 0;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center justify-between gap-2.5 px-3.5 py-2.5 min-h-[42px] rounded-xl font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold tabular-nums leading-none ${
                        active
                          ? 'bg-light-secondary-container text-light-on-secondary-container'
                          : 'bg-light-secondary-container text-light-on-secondary-container'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Panel */}
        <main className="flex-1 min-w-0 flex flex-col gap-6">
          {/* 1. OVERVIEW & FEATURE CONTROLS */}
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-6">
              <div>
                <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                  Overview &amp; Feature Controls
                </h1>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Control live storefront features, exchange rates, announcements, and database
                  backups.
                </p>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                    Fleet Value
                  </span>
                  <span className="font-mono text-[18px] md:text-[20px] font-semibold text-light-primary tabular-nums">
                    {formatMoney(totalFleetValueZmw, currency, settings.usdExchangeRate)}
                  </span>
                  <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                    {vehicles.length} listed vehicles
                  </span>
                </div>

                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                    Registered Users
                  </span>
                  <span className="font-mono text-[18px] md:text-[20px] font-semibold text-light-on-surface tabular-nums">
                    {accounts.length}
                  </span>
                  <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                    {accounts.filter((a) => a.role === 'admin').length} admin ·{' '}
                    {accounts.filter((a) => a.status === 'active').length} active
                  </span>
                </div>

                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                    Reservations &amp; Drives
                  </span>
                  <span className="font-mono text-[18px] md:text-[20px] font-semibold text-light-on-surface tabular-nums">
                    {orders.length} / {testDrives.length}
                  </span>
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Holds / scheduled drives
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('sell-requests')}
                  className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1 text-left hover:border-light-primary transition-colors cursor-pointer"
                >
                  <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
                    Sell Requests
                  </span>
                  <span className="font-mono text-[18px] md:text-[20px] font-semibold text-light-primary tabular-nums">
                    {pendingSellRequests} / {sellRequests.length}
                  </span>
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Pending review / total received
                  </span>
                </button>
              </div>

              {/* Storefront Configuration */}
              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  Exchange Rate &amp; Announcement Banner
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-semibold text-light-on-surface">
                      USD rate (ZMW per 1 USD)
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={0.1}
                      value={settings.usdExchangeRate}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0) {
                          onUpdateSettings({ ...settings, usdExchangeRate: val });
                        }
                      }}
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-mono text-[14px] tabular-nums focus:border-light-primary focus:outline-none"
                    />
                  </label>

                  <label className="md:col-span-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[12px] font-semibold text-light-on-surface">
                        Storefront announcement text
                      </span>
                      <button
                        type="button"
                        aria-pressed={settings.announcementEnabled}
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            announcementEnabled: !settings.announcementEnabled,
                          })
                        }
                        className={`px-2.5 py-1 rounded-md font-label text-[11px] font-semibold cursor-pointer ${
                          settings.announcementEnabled
                            ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {settings.announcementEnabled ? 'Banner On' : 'Banner Off'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={settings.announcementText}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, announcementText: e.target.value })
                      }
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] focus:border-light-primary focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Feature Toggle Matrix */}
              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-col gap-4">
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  Live Feature Toggles
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {FEATURE_TOGGLES.map((feat) => {
                    const enabled = settings[feat.key];
                    return (
                      <div
                        key={feat.key}
                        className="rounded-xl border border-light-outline-variant p-3.5 flex items-center justify-between gap-4 bg-light-surface"
                      >
                        <div className="min-w-0">
                          <p className="font-label text-[13px] font-semibold text-light-on-surface">
                            {feat.label}
                          </p>
                          <p className="font-body text-[12px] text-light-on-surface-variant">
                            {feat.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() =>
                            onUpdateSettings({ ...settings, [feat.key]: !enabled })
                          }
                          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                            enabled ? 'bg-brand-emerald' : 'bg-light-outline-variant'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                              enabled ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Database Backup & Restore */}
              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-light-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
                      Database Backup &amp; Reset
                    </h2>
                    <p className="font-body text-[12px] text-light-on-surface-variant">
                      Export all users, inventory, bookings, and settings as JSON or restore from a
                      backup file.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportDatabase}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>

                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Import JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={onResetDemoData}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-light-error/30 text-light-error font-label text-[12px] font-semibold hover:bg-light-error-container/40 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Data</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. FLEET INVENTORY MANAGER */}
          {activeTab === 'fleet' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                    Fleet Inventory
                  </h1>
                  <p className="font-body text-[14px] text-light-on-surface-variant">
                    Add, edit, price, or update availability across all yards.
                  </p>
                  <p className="font-mono text-[12px] text-light-on-surface-variant mt-1 tabular-nums">
                    {vehicles.length} total · {fleetStatusCounts.Available} available ·{' '}
                    {fleetStatusCounts.Reserved} reserved · {fleetStatusCounts.Sold} sold
                    {fleetStatusCounts.Confirmed > 0
                      ? ` · ${fleetStatusCounts.Confirmed} confirmed`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleOpenAddVehicle}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-light-primary-container cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Vehicle</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={fleetSearch}
                    onChange={(e) => setFleetSearch(e.target.value)}
                    placeholder="Search ID, title, or yard..."
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 min-h-[40px] font-body text-[13px] focus:border-light-primary focus:outline-none"
                  />
                </div>

                <select
                  value={fleetStatusFilter}
                  onChange={(e) => setFleetStatusFilter(e.target.value as 'all' | VehicleStatus)}
                  aria-label="Filter fleet by status"
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-label text-[13px] font-semibold focus:border-light-primary focus:outline-none cursor-pointer"
                >
                  <option value="all">All statuses ({vehicles.length})</option>
                  <option value="Available">Available ({fleetStatusCounts.Available})</option>
                  <option value="Reserved">Reserved ({fleetStatusCounts.Reserved})</option>
                  <option value="Sold">Sold ({fleetStatusCounts.Sold})</option>
                  <option value="Confirmed">Confirmed ({fleetStatusCounts.Confirmed})</option>
                </select>
              </div>

              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                  <thead className="bg-light-surface border-b border-light-outline-variant font-label text-[12px] text-light-on-surface-variant">
                    <tr>
                      <th className="px-4 py-3 font-semibold">ID / Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Yard</th>
                      <th className="px-4 py-3 font-semibold">Price</th>
                      <th className="px-4 py-3 font-semibold">Mileage</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFleet.map((car) => {
                      const status = getVehicleStatus(car.id);
                      return (
                        <tr
                          key={car.id}
                          className="border-b last:border-b-0 border-light-outline-variant/60 hover:bg-light-surface/50"
                        >
                          <td className="px-4 py-3">
                            <p className="font-label font-semibold text-light-on-surface">
                              {car.title}
                            </p>
                            <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                              {car.id} · {car.category}
                              {car.isUserListing ? ' · Seller submitted' : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-body">{car.yard}</td>
                          <td className="px-4 py-3 font-mono font-semibold text-light-primary tabular-nums">
                            {formatMoney(car.priceZmw, currency, settings.usdExchangeRate)}
                          </td>
                          <td className="px-4 py-3 font-mono text-light-on-surface-variant tabular-nums">
                            {formatKm(car.mileageKm)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={status}
                              onChange={(e) =>
                                onSetVehicleStatus(car.id, e.target.value as VehicleStatus)
                              }
                              aria-label={`Change status for ${car.title}`}
                              className="rounded-lg border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-label text-[12px] font-semibold focus:border-light-primary focus:outline-none cursor-pointer"
                            >
                              <option value="Available">Available</option>
                              <option value="Reserved">Reserved</option>
                              <option value="Sold">Sold</option>
                              <option value="Confirmed">Confirmed</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewVehicle(false);
                                setEditingVehicleStatus(getVehicleStatus(car.id));
                                setImageUploadError(null);
                                setEditingVehicle(car);
                              }}
                              aria-label={`Edit ${car.title}`}
                              className="inline-flex items-center justify-center p-2 rounded-lg text-light-primary hover:bg-light-surface-container-low cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteVehicle(car.id)}
                              aria-label={`Delete ${car.title}`}
                              className="inline-flex items-center justify-center p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer ml-1"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. USER DATABASE */}
          {activeTab === 'users' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                    User Database
                  </h1>
                  <p className="font-body text-[14px] text-light-on-surface-variant">
                    Manage buyer and admin accounts, permissions, statuses, and activity records.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportUsersCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddUser}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-light-primary-container cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add User</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, phone..."
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 min-h-[40px] font-body text-[13px] focus:border-light-primary focus:outline-none"
                  />
                </div>

                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as 'all' | UserRole)}
                  aria-label="Filter by role"
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-label text-[12px] font-semibold cursor-pointer"
                >
                  <option value="all">All roles</option>
                  <option value="admin">Admin</option>
                  <option value="buyer">Buyer</option>
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value as 'all' | UserStatus)}
                  aria-label="Filter by status"
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 min-h-[40px] font-label text-[12px] font-semibold cursor-pointer"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
                  <thead className="bg-light-surface border-b border-light-outline-variant font-label text-[12px] text-light-on-surface-variant">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Phone</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Created</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center font-body text-light-on-surface-variant"
                        >
                          No matching users found.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((acc) => {
                        const isSelf = acc.id === currentUser.id;
                        return (
                          <tr
                            key={acc.id}
                            className="border-b last:border-b-0 border-light-outline-variant/60 hover:bg-light-surface/50"
                          >
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setSelectedUserDetail(acc)}
                                className="text-left hover:text-light-primary cursor-pointer"
                              >
                                <p className="font-label font-semibold text-light-on-surface">
                                  {acc.name} {isSelf ? '(You)' : ''}
                                </p>
                                <p className="font-mono text-[11px] text-light-on-surface-variant">
                                  {acc.email} · {acc.id}
                                </p>
                              </button>
                            </td>
                            <td className="px-4 py-3 font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {acc.phone || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-label text-[12px] font-semibold capitalize ${
                                  acc.role === 'admin'
                                    ? 'text-light-primary'
                                    : 'text-light-on-surface-variant'
                                }`}
                              >
                                {acc.role}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-label text-[12px] font-semibold capitalize ${
                                  acc.status === 'active'
                                    ? 'text-light-tertiary'
                                    : 'text-light-error'
                                }`}
                              >
                                {acc.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                              {acc.createdAt.split('T')[0]}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsNewUser(false);
                                  setUserFormError(null);
                                  setEditingUser({ ...acc });
                                }}
                                aria-label={`Edit user ${acc.name}`}
                                className="inline-flex items-center justify-center p-2 rounded-lg text-light-primary hover:bg-light-surface-container-low cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => onDeleteUser(acc.id)}
                                aria-label={`Delete user ${acc.name}`}
                                className={`inline-flex items-center justify-center p-2 rounded-lg ml-1 ${
                                  isSelf
                                    ? 'text-light-outline-variant cursor-not-allowed'
                                    : 'text-light-error hover:bg-light-error-container/40 cursor-pointer'
                                }`}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {selectedUserDetail && (
                <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline text-[16px] font-semibold text-light-on-surface">
                      Activity: {selectedUserDetail.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSelectedUserDetail(null)}
                      aria-label="Close user activity"
                      className="p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Reservations linked to {selectedUserDetail.email}:{' '}
                    <span className="font-mono font-semibold text-light-primary tabular-nums">
                      {
                        orders.filter(
                          (o) =>
                            o.customerEmail.toLowerCase() ===
                            selectedUserDetail.email.toLowerCase()
                        ).length
                      }
                    </span>{' '}
                    · Test drives matching name/phone:{' '}
                    <span className="font-mono font-semibold text-light-primary tabular-nums">
                      {
                        testDrives.filter(
                          (t) =>
                            t.name.toLowerCase() === selectedUserDetail.name.toLowerCase() ||
                            (selectedUserDetail.phone && t.phone === selectedUserDetail.phone)
                        ).length
                      }
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 4. RESERVATIONS */}
          {activeTab === 'reservations' && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                  Reservations
                </h1>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Release confirmed 48-hour holds back into available stock or remove completed
                  records.
                </p>
              </div>

              {orders.length === 0 ? (
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center font-body text-[14px] text-light-on-surface-variant">
                  No reservations have been confirmed yet.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {orders.map((order) => (
                    <div
                      key={order.reference}
                      className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-[13px] font-semibold text-light-primary tabular-nums">
                            {order.reference}
                          </span>
                          <span className="font-body text-[13px] text-light-on-surface">
                            {order.customerName} ({order.customerEmail})
                          </span>
                        </div>
                        <p className="font-body text-[13px] text-light-on-surface-variant">
                          {order.vehicles.map((v) => `${v.title} (${v.yard})`).join(', ')}
                        </p>
                        <p className="font-mono text-[12px] text-light-on-surface-variant tabular-nums">
                          Total: {formatMoney(order.totalZmw, currency, settings.usdExchangeRate)} ·
                          Hold until {order.holdUntil}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReleaseReservation(order.reference)}
                          className="px-3.5 py-2 min-h-[38px] rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer whitespace-nowrap"
                        >
                          Release Hold
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteReservation(order.reference)}
                          aria-label={`Delete reservation ${order.reference}`}
                          className="p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. TEST DRIVES */}
          {activeTab === 'test-drives' && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                  Scheduled Test Drives
                </h1>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Track upcoming appointments across Lusaka, Kitwe, and Ndola yards.
                </p>
              </div>

              {testDrives.length === 0 ? (
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center font-body text-[14px] text-light-on-surface-variant">
                  No test drives scheduled yet.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {testDrives.map((td) => (
                    <div
                      key={td.id}
                      className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1">
                        <p className="font-label text-[14px] font-semibold text-light-on-surface">
                          {td.vehicleTitle} — {td.yard}
                        </p>
                        <p className="font-mono text-[12px] text-light-primary tabular-nums">
                          {td.id} · {td.date} at {td.timeSlot}
                        </p>
                        <p className="font-body text-[13px] text-light-on-surface-variant">
                          {td.name} · {td.phone}
                          {td.notes ? ` · ${td.notes}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={td.status ?? 'scheduled'}
                          onChange={(e) =>
                            onUpdateTestDriveStatus(td.id, e.target.value as TestDriveStatus)
                          }
                          aria-label={`Status for test drive ${td.id}`}
                          className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 font-label text-[12px] font-semibold cursor-pointer"
                        >
                          <option value="scheduled">Scheduled</option>
                          <option value="completed">Completed</option>
                          <option value="canceled">Canceled</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => onDeleteTestDrive(td.id)}
                          aria-label={`Delete test drive ${td.id}`}
                          className="p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                  Inquiries &amp; Leads
                </h1>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Review customer messages and track follow-up status.
                </p>
              </div>

              {inquiries.length === 0 ? (
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-8 text-center font-body text-[14px] text-light-on-surface-variant">
                  No customer inquiries submitted yet.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <p className="font-label text-[14px] font-semibold text-light-on-surface">
                          {inq.name} ·{' '}
                          <span className="font-mono text-light-primary tabular-nums">
                            {inq.phone}
                          </span>
                        </p>
                        <p className="font-body text-[13px] text-light-on-surface-variant">
                          {inq.message}
                        </p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                          #{inq.id} · {inq.createdAt.split('T')[0]}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={inq.status ?? 'new'}
                          onChange={(e) =>
                            onUpdateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                          }
                          aria-label={`Status for inquiry ${inq.id}`}
                          className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 font-label text-[12px] font-semibold cursor-pointer"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="resolved">Resolved</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => onDeleteInquiry(inq.id)}
                          aria-label={`Delete inquiry ${inq.id}`}
                          className="p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6b. SELL YOUR CAR REQUESTS */}
          {activeTab === 'sell-requests' && (
            <AdminSellRequestsTab
              requests={sellRequests}
              currency={currency}
              exchangeRate={settings.usdExchangeRate}
              onUpdateStatus={onUpdateSellRequestStatus}
              onSaveNotes={onSaveSellRequestNotes}
              onApproveAndPublish={onApproveSellRequest}
              onDecline={onDeclineSellRequest}
              onDelete={onDeleteSellRequest}
            />
          )}

          {/* 7. REVIEWS & DELIVERY RATES */}
          {activeTab === 'reviews-delivery' && (
            <div className="flex flex-col gap-6">
              <div>
                <h1 className="font-headline text-[24px] md:text-[28px] font-bold text-light-on-surface">
                  Reviews &amp; Delivery Rates
                </h1>
                <p className="font-body text-[14px] text-light-on-surface-variant">
                  Moderate driver reviews and configure transport fees across Zambia&#39;s 10
                  provinces.
                </p>
              </div>

              {/* Reviews Moderation */}
              <div className="flex flex-col gap-3">
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface">
                  Driver Reviews ({reviews.length})
                </h2>
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className={`rounded-xl border border-light-outline-variant p-4 flex flex-wrap items-start justify-between gap-4 ${
                      rev.hidden
                        ? 'bg-light-surface-container-low/50 opacity-75'
                        : 'bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <p className="font-label text-[14px] font-semibold text-light-on-surface">
                        {rev.author} · {rev.city} ({rev.rating}/5)
                        {rev.hidden ? ' — Hidden' : ''}
                      </p>
                      <p className="font-body text-[13px] text-light-on-surface-variant">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleReviewHidden(rev.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-[12px] font-semibold text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                      >
                        {rev.hidden ? (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{rev.hidden ? 'Show' : 'Hide'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReview(rev.id)}
                        aria-label={`Delete review by ${rev.author}`}
                        className="p-2 rounded-lg text-light-error hover:bg-light-error-container/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* 10-Province Delivery Fee Table */}
              <div className="flex flex-col gap-3">
                <h2 className="font-headline text-[18px] font-semibold text-light-on-surface flex items-center gap-2">
                  <Truck className="w-5 h-5 text-light-primary" aria-hidden="true" />
                  <span>Province Delivery Fees (ZMW)</span>
                </h2>
                <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-[13px]">
                    <thead className="bg-light-surface border-b border-light-outline-variant font-label text-[12px] text-light-on-surface-variant">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Province</th>
                        <th className="px-4 py-3 font-semibold">Hub City</th>
                        <th className="px-4 py-3 font-semibold">From Lusaka (ZMW)</th>
                        <th className="px-4 py-3 font-semibold">From Copperbelt (ZMW)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliveryRates.map((rate) => (
                        <tr
                          key={rate.province}
                          className="border-b last:border-b-0 border-light-outline-variant/60"
                        >
                          <td className="px-4 py-2.5 font-label font-semibold text-light-on-surface">
                            {rate.province}
                          </td>
                          <td className="px-4 py-2.5 font-body text-light-on-surface-variant">
                            {rate.hubCity}
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={rate.fromLusakaZmw}
                              onChange={(e) =>
                                onUpdateDeliveryRate(
                                  rate.province,
                                  'fromLusakaZmw',
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-28 rounded-lg border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-[13px] tabular-nums focus:border-light-primary focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={rate.fromCopperbeltZmw}
                              onChange={(e) =>
                                onUpdateDeliveryRate(
                                  rate.province,
                                  'fromCopperbeltZmw',
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-28 rounded-lg border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-[13px] tabular-nums focus:border-light-primary focus:outline-none"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add/Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-light-scrim/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveUserForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-bold text-light-on-surface">
                {isNewUser ? 'Add User' : `Edit ${editingUser.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close user form"
                className="p-1.5 rounded-full hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Full name</span>
              <input
                type="text"
                required
                value={editingUser.name}
                onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Email</span>
              <input
                type="email"
                required
                value={editingUser.email}
                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Phone</span>
              <input
                type="tel"
                value={editingUser.phone ?? ''}
                onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                placeholder="+260 ..."
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Password</span>
              <input
                type="text"
                required
                value={editingUser.password}
                onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px] font-mono"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-semibold">Role</span>
                <select
                  value={editingUser.role}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, role: e.target.value as UserRole })
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
                >
                  <option value="buyer">Buyer</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-semibold">Status</span>
                <select
                  value={editingUser.status}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, status: e.target.value as UserStatus })
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
            </div>

            {userFormError && (
              <p className="font-label text-[12px] font-semibold text-light-error">
                {userFormError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Save User</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add/Edit Vehicle Modal */}
      {editingVehicle && (
        <div
          className="fixed inset-0 z-50 bg-light-scrim/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingVehicle(null)}
        >
          <form
            onSubmit={handleSaveVehicleForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 shadow-xl grid grid-cols-1 sm:grid-cols-2 gap-3.5"
          >
            <div className="sm:col-span-2 flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-bold text-light-on-surface">
                {isNewVehicle ? 'Add New Vehicle' : `Edit ${editingVehicle.id}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                aria-label="Close vehicle form"
                className="p-1.5 rounded-full hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Title</span>
              <input
                type="text"
                required
                value={editingVehicle.title}
                onChange={(e) =>
                  setEditingVehicle({
                    ...editingVehicle,
                    title: e.target.value,
                    shortTitle: e.target.value,
                  })
                }
                placeholder="e.g. 2023 Toyota Fortuner 2.8 GD-6"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Price (ZMW)</span>
              <input
                type="number"
                required
                min={1000}
                step={5000}
                value={editingVehicle.priceZmw}
                onChange={(e) =>
                  setEditingVehicle({ ...editingVehicle, priceZmw: Number(e.target.value) })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px] font-mono tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Mileage (km)</span>
              <input
                type="number"
                required
                min={0}
                step={500}
                value={editingVehicle.mileageKm}
                onChange={(e) =>
                  setEditingVehicle({ ...editingVehicle, mileageKm: Number(e.target.value) })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px] font-mono tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Category</span>
              <select
                value={editingVehicle.category}
                onChange={(e) =>
                  setEditingVehicle({
                    ...editingVehicle,
                    category: e.target.value as 'SUV' | 'Pickup 4x4',
                  })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                <option value="SUV">SUV</option>
                <option value="Pickup 4x4">Pickup 4x4</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Yard</span>
              <select
                value={editingVehicle.yard}
                onChange={(e) =>
                  setEditingVehicle({
                    ...editingVehicle,
                    yard: e.target.value as Exclude<YardLocation, 'all'>,
                  })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                <option value="Lusaka">Lusaka</option>
                <option value="Kitwe">Kitwe</option>
                <option value="Ndola">Ndola</option>
              </select>
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Live Inventory Status</span>
              <select
                value={editingVehicleStatus}
                onChange={(e) => setEditingVehicleStatus(e.target.value as VehicleStatus)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                <option value="Available">Available</option>
                <option value="Reserved">Reserved</option>
                <option value="Sold">Sold</option>
                <option value="Confirmed">Confirmed</option>
              </select>
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold">Specs summary</span>
              <input
                type="text"
                value={editingVehicle.specs}
                onChange={(e) => setEditingVehicle({ ...editingVehicle, specs: e.target.value })}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[14px]"
              />
            </label>

            <div className="sm:col-span-2 flex flex-col gap-2">
              <span className="font-label text-[12px] font-semibold">
                Vehicle Photo (Storage or URL)
              </span>
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <div className="w-24 h-16 rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface shrink-0">
                  <SafeImage
                    src={editingVehicle.image}
                    alt={editingVehicle.title || 'Vehicle preview'}
                    fallbackLabel="No photo"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 w-full flex flex-col gap-2">
                  <input
                    ref={vehicleImageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleUploadVehicleImage}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => vehicleImageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {uploadingImage
                          ? 'Uploading...'
                          : editingVehicle.image
                          ? 'Replace Photo'
                          : 'Upload Photo'}
                      </span>
                    </button>
                    {editingVehicle.image && (
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={handleRemoveVehicleImage}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant text-light-error hover:bg-light-error-container/40 font-label text-[12px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove Photo</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={editingVehicle.image}
                    onChange={(e) =>
                      setEditingVehicle({ ...editingVehicle, image: e.target.value })
                    }
                    placeholder="https://... or upload a photo above"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px]"
                  />
                </div>
              </div>
              {imageUploadError && (
                <p className="font-label text-[12px] font-semibold text-light-error">
                  {imageUploadError}
                </p>
              )}

              {/* Additional Gallery Photos */}
              <div className="pt-2 border-t border-light-outline-variant/70 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-label text-[12px] font-semibold text-light-on-surface">
                    <Images className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>
                      Gallery Photos ({(editingVehicle.galleryImages ?? []).length}/8)
                    </span>
                  </span>
                  <input
                    ref={vehicleGalleryInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleUploadGalleryImages}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage || (editingVehicle.galleryImages ?? []).length >= 8}
                    onClick={() => vehicleGalleryInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface hover:bg-light-surface-container-low font-label text-[12px] font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Photos</span>
                  </button>
                </div>

                {(editingVehicle.galleryImages ?? []).length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {(editingVehicle.galleryImages ?? []).map((photoPath, idx) => (
                      <div
                        key={`${photoPath}-${idx}`}
                        className="group relative rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface aspect-video"
                      >
                        <SafeImage
                          src={photoPath}
                          alt={`Gallery ${idx + 1}`}
                          fallbackLabel={`#${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-light-scrim/70 p-1 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetGalleryCover(photoPath)}
                            className="font-label text-[10px] font-semibold text-white hover:underline cursor-pointer truncate"
                          >
                            Set cover
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove gallery photo ${idx + 1}`}
                            disabled={uploadingImage}
                            onClick={() => handleRemoveGalleryImage(photoPath)}
                            className="text-red-300 hover:text-white cursor-pointer p-0.5"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVehicle(null)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Save Vehicle</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
