import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Calculator,
  CalendarClock,
  CalendarDays,
  Camera,
  CarFront,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  MessageSquare,
  NotebookPen,
  Settings,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { PROVINCE_DELIVERIES } from '../data/marketplaceData';
import { deleteAppFile, isStoragePath, uploadAppFile } from '../lib/supabaseStorage';
import { supabase } from '../supabaseClient';
import { formatMoney } from '../utils/currency';
import { SafeImage } from './SafeImage';
import type {
  CurrencyCode,
  InquiryRecord,
  PriceAlert,
  PublicUser,
  ReservationOrder,
  SavedSearch,
  TestDriveBooking,
  UserProfileSettings,
  Vehicle,
  VehicleNote,
  YardLocation,
} from '../types/fleet';

type ProfileTab = 'profile' | 'activity' | 'alerts' | 'settings';

interface UserProfileViewProps {
  currentUser: PublicUser;
  currency: CurrencyCode;
  exchangeRate?: number;
  allVehicles: Vehicle[];
  orders: ReservationOrder[];
  testDrives: TestDriveBooking[];
  savedVehicles: Vehicle[];
  userListings: Vehicle[];
  inquiries: InquiryRecord[];
  userSettings: UserProfileSettings;
  savedSearches: SavedSearch[];
  priceAlerts: PriceAlert[];
  vehicleNotes: VehicleNote[];
  onClose: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onCancelTestDrive: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onDeleteListing: (id: string) => void;
  onUpdateProfile: (updates: Partial<PublicUser>) => void;
  onUpdateUserSettings: (next: UserProfileSettings) => void;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onApplySavedSearch: (search: SavedSearch) => void;
  onDeleteSavedSearch: (id: string) => void;
  onAddPriceAlert: (vehicle: Vehicle, targetPriceZmw: number) => void;
  onDeletePriceAlert: (id: string) => void;
  onSaveVehicleNote: (vehicleId: string, text: string) => void;
  onClearRecentlyViewed: () => void;
  onNotify?: (msg: string) => void;
}

const TABS: Array<{ id: ProfileTab; label: string; Icon: typeof User }> = [
  { id: 'profile', label: 'Profile', Icon: User },
  { id: 'activity', label: 'Activity', Icon: Clock },
  { id: 'alerts', label: 'Alerts & Budget', Icon: Bell },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

const ANNUAL_RATE = 0.185; // 18.5% APR aligned with Zambian auto financing

export function UserProfileView({
  currentUser,
  currency,
  exchangeRate,
  allVehicles,
  orders,
  testDrives,
  savedVehicles,
  userListings,
  inquiries,
  userSettings,
  savedSearches,
  priceAlerts,
  vehicleNotes,
  onClose,
  onSignOut,
  onOpenAdmin,
  onCancelTestDrive,
  onSelectVehicle,
  onDeleteListing,
  onUpdateProfile,
  onUpdateUserSettings,
  onCurrencyChange,
  onApplySavedSearch,
  onDeleteSavedSearch,
  onAddPriceAlert,
  onDeletePriceAlert,
  onSaveVehicleNote,
  onClearRecentlyViewed,
  onNotify,
}: UserProfileViewProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [emailVerified, setEmailVerified] = useState(false);

  // Editable profile fields
  const [editName, setEditName] = useState(currentUser.name);
  const [editPhone, setEditPhone] = useState(currentUser.phone ?? '');
  const [editCity, setEditCity] = useState(currentUser.city ?? userSettings.preferredProvince);
  const [editYard, setEditYard] = useState<Exclude<YardLocation, 'all'>>(
    currentUser.preferredYard ?? userSettings.preferredYard
  );
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  // Avatar upload
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Vehicle notes editor
  const [openNoteVehicleId, setOpenNoteVehicleId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Price alert form
  const [alertVehicleId, setAlertVehicleId] = useState(allVehicles[0]?.id ?? '');
  const [alertTargetPrice, setAlertTargetPrice] = useState(
    allVehicles[0] ? Math.round(allVehicles[0].priceZmw * 0.9) : 500000
  );

  // Change password inside Settings
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdStatus, setPwdStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setEditName(currentUser.name);
    setEditPhone(currentUser.phone ?? '');
    setEditCity(currentUser.city ?? userSettings.preferredProvince);
    setEditYard(currentUser.preferredYard ?? userSettings.preferredYard);
  }, [currentUser, userSettings.preferredProvince, userSettings.preferredYard]);

  useEffect(() => {
    let cancelled = false;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!cancelled && data.user?.email_confirmed_at) {
          setEmailVerified(true);
        }
      })
      .catch(() => {
        // leave unverified badge false when offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const initials = useMemo(() => {
    const parts = (currentUser.name || currentUser.email || 'U').trim().split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }, [currentUser.name, currentUser.email]);

  const memberSinceLabel = useMemo(() => {
    const raw = currentUser.memberSince;
    if (!raw) return 'Active member';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return 'Active member';
    return `Member since ${d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
  }, [currentUser.memberSince]);

  // Financing Pre-Qualification Snapshot calculation
  const buyingPower = useMemo(() => {
    const monthly = Math.max(1000, userSettings.monthlyBudgetZmw);
    const downPct = Math.max(0, Math.min(80, userSettings.downPaymentPct)) / 100;
    const months = Math.max(12, Math.min(72, userSettings.loanTermMonths));
    const r = ANNUAL_RATE / 12;
    const maxLoan = (monthly * (1 - Math.pow(1 + r, -months))) / r;
    const maxVehiclePrice = downPct >= 1 ? maxLoan : maxLoan / (1 - downPct);
    const estimatedDown = maxVehiclePrice * downPct;
    return {
      maxLoan: Math.round(maxLoan / 1000) * 1000,
      maxVehiclePrice: Math.round(maxVehiclePrice / 1000) * 1000,
      estimatedDown: Math.round(estimatedDown / 1000) * 1000,
    };
  }, [userSettings.monthlyBudgetZmw, userSettings.downPaymentPct, userSettings.loanTermMonths]);

  // Unified chronological Activity Timeline
  const timeline = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'reservation' | 'test-drive' | 'inquiry' | 'listing';
      title: string;
      subtitle: string;
      badge: string;
      date: string;
      sortTime: number;
    }> = [];

    for (const order of orders) {
      items.push({
        id: `res-${order.reference}`,
        kind: 'reservation',
        title: `Reserved ${order.vehicles.map((v) => v.title).join(', ')}`,
        subtitle: `${order.reference} · ${formatMoney(order.totalZmw, currency, exchangeRate)} · Hold until ${order.holdUntil}`,
        badge: 'Confirmed',
        date: order.createdAt.split('T')[0] || '',
        sortTime: Date.parse(order.createdAt) || 0,
      });
    }

    for (const td of testDrives) {
      items.push({
        id: `td-${td.id}`,
        kind: 'test-drive',
        title: `Test drive: ${td.vehicleTitle}`,
        subtitle: `${td.date} · ${td.timeSlot} · ${td.yard} Yard`,
        badge: td.status || 'scheduled',
        date: td.createdAt.split('T')[0] || td.date,
        sortTime: Date.parse(td.createdAt) || 0,
      });
    }

    for (const inq of inquiries) {
      items.push({
        id: `inq-${inq.id}`,
        kind: 'inquiry',
        title: `Inquiry #${inq.id}`,
        subtitle: inq.message,
        badge: inq.status || 'new',
        date: inq.createdAt.split('T')[0] || '',
        sortTime: Date.parse(inq.createdAt) || 0,
      });
    }

    for (const listing of userListings) {
      items.push({
        id: `lst-${listing.id}`,
        kind: 'listing',
        title: `Listed ${listing.title}`,
        subtitle: `${listing.yard} · ${formatMoney(listing.priceZmw, currency, exchangeRate)}`,
        badge: 'Live Listing',
        date: 'Seller',
        sortTime: 0,
      });
    }

    return items.sort((a, b) => b.sortTime - a.sortTime);
  }, [orders, testDrives, inquiries, userListings, currency, exchangeRate]);

  const matchedAlertCount = useMemo(
    () =>
      priceAlerts.filter((alert) => {
        const car = allVehicles.find((v) => v.id === alert.vehicleId);
        return car && car.priceZmw <= alert.targetPriceZmw;
      }).length,
    [priceAlerts, allVehicles]
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);
    setUploadingAvatar(true);
    const previousAvatar = currentUser.avatarPath;

    try {
      const result = await uploadAppFile({
        file,
        featureName: 'avatars',
        itemId: currentUser.id,
      });
      if ('error' in result) {
        setAvatarError(result.error);
        return;
      }
      if (isStoragePath(previousAvatar) && previousAvatar !== result.path) {
        await deleteAppFile(previousAvatar);
      }
      onUpdateProfile({ avatarPath: result.path });
      onNotify?.('Profile photo updated.');
    } catch {
      setAvatarError('Could not upload photo. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!currentUser.avatarPath) return;
    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      if (isStoragePath(currentUser.avatarPath)) {
        await deleteAppFile(currentUser.avatarPath);
      }
      onUpdateProfile({ avatarPath: undefined });
      onNotify?.('Profile photo removed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfileForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = editName.trim();
    if (!cleanedName) return;
    onUpdateProfile({
      name: cleanedName,
      phone: editPhone.trim() || undefined,
      city: editCity.trim() || undefined,
      preferredYard: editYard,
    });
    onUpdateUserSettings({
      ...userSettings,
      preferredYard: editYard,
      preferredProvince: editCity.trim() || userSettings.preferredProvince,
    });
    setProfileSavedMsg('Profile changes saved.');
    window.setTimeout(() => setProfileSavedMsg(null), 3000);
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const car = allVehicles.find((v) => v.id === alertVehicleId);
    if (!car || alertTargetPrice <= 0) return;
    onAddPriceAlert(car, Math.round(alertTargetPrice));
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdStatus(null);
    if (newPassword.length < 6) {
      setPwdStatus({ type: 'err', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdStatus({ type: 'err', text: 'Passwords do not match.' });
      return;
    }
    setPwdSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwdStatus({ type: 'err', text: error.message });
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPwd(false);
      setShowConfirmPwd(false);
      setPwdStatus({ type: 'ok', text: 'Password updated successfully.' });
    } catch {
      setPwdStatus({ type: 'err', text: 'Unable to update password right now.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleExportMyData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: {
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone,
        city: currentUser.city,
        preferredYard: currentUser.preferredYard ?? userSettings.preferredYard,
        memberSince: currentUser.memberSince,
      },
      settings: {
        currency,
        ...userSettings,
      },
      watchlistIds: savedVehicles.map((v) => v.id),
      savedSearches,
      priceAlerts,
      vehicleNotes,
      reservations: orders,
      testDrives,
      inquiries,
      sellerListings: userListings.map((l) => ({ id: l.id, title: l.title, priceZmw: l.priceZmw })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chembes-cars-account-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.('Your account data export downloaded.');
  };

  const handleDownloadSummaryTxt = () => {
    const lines = [
      "CHEMBE'S CARS — BUYER PROFILE SUMMARY",
      `Generated: ${new Date().toLocaleString('en-GB')}`,
      '',
      `Name: ${currentUser.name}`,
      `Email: ${currentUser.email}`,
      `Phone: ${currentUser.phone || 'Not set'}`,
      `Preferred Yard: ${userSettings.preferredYard}`,
      `Preferred Province: ${userSettings.preferredProvince}`,
      `Currency: ${currency}`,
      '',
      `Estimated Max Buying Power: ${formatMoney(buyingPower.maxVehiclePrice, currency, exchangeRate)}`,
      `Monthly Budget: ${formatMoney(userSettings.monthlyBudgetZmw, currency, exchangeRate)} (${userSettings.downPaymentPct}% deposit, ${userSettings.loanTermMonths} months)`,
      '',
      `Saved Watchlist (${savedVehicles.length}):`,
      ...(savedVehicles.length
        ? savedVehicles.map((v) => `- ${v.title} (${formatMoney(v.priceZmw, currency, exchangeRate)})`)
        : ['- None']),
      '',
      `Price Alerts (${priceAlerts.length}):`,
      ...(priceAlerts.length
        ? priceAlerts.map((a) => `- ${a.vehicleTitle}: target ${formatMoney(a.targetPriceZmw, currency, exchangeRate)}`)
        : ['- None']),
      '',
      `Confirmed Reservations (${orders.length}):`,
      ...(orders.length
        ? orders.map((o) => `- ${o.reference}: ${o.vehicles.map((v) => v.title).join(', ')} (${formatMoney(o.totalZmw, currency, exchangeRate)})`)
        : ['- None']),
      '',
      `Scheduled Test Drives (${testDrives.length}):`,
      ...(testDrives.length
        ? testDrives.map((t) => `- ${t.vehicleTitle}: ${t.date} ${t.timeSlot} at ${t.yard}`)
        : ['- None']),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chembes-cars-summary-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.('Buyer summary downloaded.');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Profile Header */}
      <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            <div className="w-14 h-14 rounded-full overflow-hidden bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-[18px] font-bold border-2 border-light-surface-container-lowest shadow-sm">
              {currentUser.avatarPath ? (
                <SafeImage
                  src={currentUser.avatarPath}
                  alt={currentUser.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initials || 'U'}</span>
              )}
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Upload profile photo"
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-primary inline-flex items-center justify-center hover:bg-light-primary hover:text-light-on-primary transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-title text-[17px] font-semibold text-light-on-surface truncate">
                {currentUser.name}
              </p>
              {currentUser.role === 'admin' && (
                <span className="px-2 py-0.5 rounded-full font-label text-[10px] font-semibold uppercase tracking-wide shrink-0 bg-light-secondary-container text-light-on-secondary-container">
                  {currentUser.role}
                </span>
              )}
              {emailVerified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[10px] font-semibold bg-light-tertiary-container text-light-tertiary">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <p className="font-body text-[13px] text-light-on-surface-variant truncate">
              {currentUser.email}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-label text-light-on-surface-variant">
              <span>{memberSinceLabel}</span>
              <span>· {userSettings.preferredYard} Yard</span>
              {currentUser.avatarPath && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                  className="text-light-error hover:underline cursor-pointer"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>
        </div>

        {avatarError && (
          <p className="font-label text-[12px] font-semibold text-light-error">{avatarError}</p>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2">
            <p className="font-mono text-[16px] font-semibold text-light-on-surface tabular-nums">
              {savedVehicles.length}
            </p>
            <p className="font-label text-[11px] text-light-on-surface-variant">Watchlist</p>
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2">
            <p className="font-mono text-[16px] font-semibold text-light-on-surface tabular-nums">
              {testDrives.length}
            </p>
            <p className="font-label text-[11px] text-light-on-surface-variant">Test Drives</p>
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2">
            <p className="font-mono text-[16px] font-semibold text-light-on-surface tabular-nums">
              {orders.length}
            </p>
            <p className="font-label text-[11px] text-light-on-surface-variant">Reservations</p>
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant px-3 py-2">
            <p className="font-mono text-[16px] font-semibold text-light-primary tabular-nums">
              {priceAlerts.length}
              {matchedAlertCount > 0 && (
                <span className="ml-1 text-[10px] font-label text-brand-emerald">
                  ({matchedAlertCount} met)
                </span>
              )}
            </p>
            <p className="font-label text-[11px] text-light-on-surface-variant">Price Alerts</p>
          </div>
        </div>

        {currentUser.role === 'admin' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[13px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-light-secondary-container" aria-hidden="true" />
            <span>Open Admin Console</span>
          </button>
        )}
      </div>

      {/* Section Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-light-surface-container-low">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`py-2 px-2 rounded-md font-label text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === id
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PROFILE & WATCHLIST + NOTES */}
      {activeTab === 'profile' && (
        <div className="flex flex-col gap-5">
          <form
            onSubmit={handleSaveProfileForm}
            className="rounded-xl border border-light-outline-variant p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <h3 className="sm:col-span-2 font-label text-[13px] font-semibold text-light-on-surface">
              Personal Details
            </h3>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Full name
              </span>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Phone number
              </span>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+260 97..."
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                City / Province
              </span>
              <input
                type="text"
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                placeholder="e.g. Lusaka"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Preferred Viewing Yard
              </span>
              <select
                value={editYard}
                onChange={(e) => setEditYard(e.target.value as Exclude<YardLocation, 'all'>)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="Lusaka">Lusaka</option>
                <option value="Kitwe">Kitwe</option>
                <option value="Ndola">Ndola</option>
              </select>
            </label>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
              {profileSavedMsg ? (
                <span className="font-label text-[12px] font-semibold text-light-tertiary">
                  {profileSavedMsg}
                </span>
              ) : (
                <span className="font-body text-[11px] text-light-on-surface-variant">
                  Used to pre-fill test drives and inquiries.
                </span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[12px] font-semibold hover:bg-light-primary-container cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>

          {/* Saved Watchlist + Feature #4: Private Vehicle Notes */}
          <div className="flex flex-col gap-2">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-light-error" aria-hidden="true" />
              <span>Saved Watchlist &amp; Private Notes ({savedVehicles.length})</span>
            </h3>
            {savedVehicles.length === 0 ? (
              <p className="font-body text-[12px] text-light-on-surface-variant rounded-lg border border-dashed border-light-outline-variant p-3">
                Tap the heart icon on any car to save it here and attach private inspection notes.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {savedVehicles.map((car) => {
                  const existingNote = vehicleNotes.find((n) => n.vehicleId === car.id);
                  const isEditing = openNoteVehicleId === car.id;
                  return (
                    <div
                      key={car.id}
                      className="rounded-lg border border-light-outline-variant p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectVehicle(car);
                          }}
                          className="min-w-0 text-left flex-1 cursor-pointer hover:underline"
                        >
                          <p className="font-label text-[13px] font-semibold text-light-on-surface truncate">
                            {car.title}
                          </p>
                          <p className="font-mono text-[11px] text-light-primary tabular-nums">
                            {formatMoney(car.priceZmw, currency, exchangeRate)} · {car.yard}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setOpenNoteVehicleId(null);
                            } else {
                              setOpenNoteVehicleId(car.id);
                              setNoteDraft(existingNote?.text ?? '');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline-variant font-label text-[11px] font-semibold text-light-on-surface hover:bg-light-surface-container-low cursor-pointer shrink-0"
                        >
                          <NotebookPen className="w-3 h-3" aria-hidden="true" />
                          <span>{existingNote?.text ? 'Edit note' : 'Add note'}</span>
                        </button>
                      </div>

                      {!isEditing && existingNote?.text && (
                        <p className="rounded-md bg-light-surface-container-low px-2.5 py-1.5 font-body text-[12px] text-light-on-surface-variant">
                          {existingNote.text}
                        </p>
                      )}

                      {isEditing && (
                        <div className="flex flex-col gap-2">
                          <textarea
                            rows={2}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="e.g. Check white book serial number, ask about spare key..."
                            className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[12px] text-light-on-surface focus:border-light-primary focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setOpenNoteVehicleId(null)}
                              className="px-3 py-1 rounded-md border border-light-outline-variant font-label text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSaveVehicleNote(car.id, noteDraft.trim());
                                setOpenNoteVehicleId(null);
                              }}
                              className="px-3 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-[11px] font-semibold cursor-pointer"
                            >
                              Save note
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadSummaryTxt}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant text-light-on-surface font-label text-[13px] font-semibold hover:bg-light-surface-container-low cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Summary</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant text-light-error font-label text-[13px] font-semibold hover:bg-light-error-container/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITY TIMELINE & SAVED SEARCHES */}
      {activeTab === 'activity' && (
        <div className="flex flex-col gap-5">
          {/* Feature #1: Saved Searches */}
          <div className="flex flex-col gap-2">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>Saved Searches ({savedSearches.length})</span>
            </h3>
            {savedSearches.length === 0 ? (
              <p className="font-body text-[12px] text-light-on-surface-variant rounded-lg border border-dashed border-light-outline-variant p-3">
                Use the &ldquo;Save search&rdquo; button in the fleet filter bar to bookmark your
                favorite filters here.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {savedSearches.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-light-outline-variant p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-label text-[13px] font-semibold text-light-on-surface truncate">
                        {item.label}
                      </p>
                      <p className="font-body text-[11px] text-light-on-surface-variant">
                        {item.category === 'all' ? 'All types' : item.category} ·{' '}
                        {item.yard === 'all' ? 'All yards' : item.yard} ·{' '}
                        {item.fuel === 'all' ? 'All fuel' : item.fuel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onApplySavedSearch(item);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-md bg-light-primary text-light-on-primary font-label text-[11px] font-semibold cursor-pointer"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedSearch(item.id)}
                        aria-label={`Delete saved search ${item.label}`}
                        className="text-light-error hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Feature #5: Unified Activity Timeline */}
          <div className="flex flex-col gap-2">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>Account Timeline ({timeline.length})</span>
            </h3>
            {timeline.length === 0 ? (
              <p className="font-body text-[12px] text-light-on-surface-variant rounded-lg border border-dashed border-light-outline-variant p-3">
                Your reservations, test drives, inquiries, and listings will appear here.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                {timeline.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-light-outline-variant p-3 flex items-start gap-2.5"
                  >
                    <div className="mt-0.5 shrink-0 text-light-primary">
                      {entry.kind === 'reservation' && (
                        <CalendarClock className="w-4 h-4" aria-hidden="true" />
                      )}
                      {entry.kind === 'test-drive' && (
                        <CalendarDays className="w-4 h-4" aria-hidden="true" />
                      )}
                      {entry.kind === 'inquiry' && (
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      )}
                      {entry.kind === 'listing' && (
                        <CarFront className="w-4 h-4 text-brand-emerald" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-label text-[12px] font-semibold text-light-on-surface truncate">
                          {entry.title}
                        </p>
                        <span className="font-mono text-[10px] uppercase text-light-tertiary bg-light-tertiary-container/60 px-1.5 py-0.5 rounded shrink-0">
                          {entry.badge}
                        </span>
                      </div>
                      <p className="font-body text-[11px] text-light-on-surface-variant line-clamp-2">
                        {entry.subtitle}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick manage scheduled test drives */}
          {testDrives.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="font-label text-[12px] font-semibold text-light-on-surface">
                Manage Scheduled Test Drives
              </h4>
              {testDrives.map((td) => (
                <div
                  key={td.id}
                  className="rounded-lg bg-light-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-body text-[12px] text-light-on-surface truncate">
                    {td.vehicleTitle} · {td.date} {td.timeSlot}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCancelTestDrive(td.id)}
                    className="font-label text-[11px] font-semibold text-light-error hover:underline cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}

          {userListings.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="font-label text-[12px] font-semibold text-light-on-surface">
                My Seller Listings
              </h4>
              {userListings.map((car) => (
                <div
                  key={car.id}
                  className="rounded-lg bg-light-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-body text-[12px] text-light-on-surface truncate">
                    {car.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteListing(car.id)}
                    aria-label={`Remove listing ${car.title}`}
                    className="text-light-error hover:underline cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRICE ALERTS & FINANCING SNAPSHOT */}
      {activeTab === 'alerts' && (
        <div className="flex flex-col gap-5">
          {/* Feature #3: Personal Financing Snapshot */}
          <div className="rounded-xl border border-light-outline-variant p-4 flex flex-col gap-3">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>Personal Buying Power Snapshot</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  Monthly budget (ZMW)
                </span>
                <input
                  type="number"
                  min={2000}
                  step={1000}
                  value={userSettings.monthlyBudgetZmw}
                  onChange={(e) =>
                    onUpdateUserSettings({
                      ...userSettings,
                      monthlyBudgetZmw: Math.max(1000, Number(e.target.value) || 0),
                    })
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  Deposit (%)
                </span>
                <input
                  type="number"
                  min={0}
                  max={80}
                  step={5}
                  value={userSettings.downPaymentPct}
                  onChange={(e) =>
                    onUpdateUserSettings({
                      ...userSettings,
                      downPaymentPct: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                    })
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  Term (months)
                </span>
                <select
                  value={userSettings.loanTermMonths}
                  onChange={(e) =>
                    onUpdateUserSettings({
                      ...userSettings,
                      loanTermMonths: Number(e.target.value),
                    })
                  }
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-mono tabular-nums"
                >
                  <option value={24}>24 mo</option>
                  <option value={36}>36 mo</option>
                  <option value={48}>48 mo</option>
                  <option value={60}>60 mo</option>
                  <option value={72}>72 mo</option>
                </select>
              </label>
            </div>

            <div className="rounded-lg bg-light-surface-container-low p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-label text-[11px] text-light-on-surface-variant">
                  Estimated max vehicle price
                </p>
                <p className="font-mono text-[18px] font-semibold text-light-primary tabular-nums">
                  {formatMoney(buyingPower.maxVehiclePrice, currency, exchangeRate)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-label text-[11px] text-light-on-surface-variant">
                  Est. deposit / loan (18.5% APR)
                </p>
                <p className="font-mono text-[12px] font-semibold text-light-on-surface tabular-nums">
                  {formatMoney(buyingPower.estimatedDown, currency, exchangeRate)} ·{' '}
                  {formatMoney(buyingPower.maxLoan, currency, exchangeRate)}
                </p>
              </div>
            </div>
          </div>

          {/* Feature #2: Price Drop Alerts */}
          <div className="flex flex-col gap-3">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-light-primary" aria-hidden="true" />
              <span>Price Drop Alerts ({priceAlerts.length})</span>
            </h3>

            <form
              onSubmit={handleCreateAlert}
              className="rounded-xl border border-light-outline-variant p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_140px_auto] gap-2.5 items-end"
            >
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  Vehicle
                </span>
                <select
                  value={alertVehicleId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAlertVehicleId(nextId);
                    const found = allVehicles.find((v) => v.id === nextId);
                    if (found) setAlertTargetPrice(Math.round(found.priceZmw * 0.9));
                  }}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px]"
                >
                  {allVehicles.map((car) => (
                    <option key={car.id} value={car.id}>
                      {car.title} ({formatMoney(car.priceZmw, currency, exchangeRate)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  Target (ZMW)
                </span>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  required
                  value={alertTargetPrice}
                  onChange={(e) => setAlertTargetPrice(Number(e.target.value))}
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-mono tabular-nums"
                />
              </label>

              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-lg bg-light-primary text-light-on-primary font-label text-[12px] font-semibold hover:bg-light-primary-container cursor-pointer"
              >
                Set Alert
              </button>
            </form>

            {priceAlerts.length === 0 ? (
              <p className="font-body text-[12px] text-light-on-surface-variant">
                No price alerts configured yet.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {priceAlerts.map((alert) => {
                  const car = allVehicles.find((v) => v.id === alert.vehicleId);
                  const targetMet = Boolean(car && car.priceZmw <= alert.targetPriceZmw);
                  const diff = car ? Math.max(0, car.priceZmw - alert.targetPriceZmw) : 0;
                  return (
                    <div
                      key={alert.id}
                      className={`rounded-lg border p-3 flex items-center justify-between gap-2 ${
                        targetMet
                          ? 'border-brand-emerald/40 bg-light-tertiary-container/40'
                          : 'border-light-outline-variant'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-label text-[13px] font-semibold text-light-on-surface truncate">
                          {alert.vehicleTitle}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-light-on-surface-variant">
                          Target: {formatMoney(alert.targetPriceZmw, currency, exchangeRate)} ·{' '}
                          {targetMet ? (
                            <span className="font-semibold text-light-tertiary">Target met!</span>
                          ) : (
                            <span>{formatMoney(diff, currency, exchangeRate)} above target</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePriceAlert(alert.id)}
                        aria-label={`Delete alert for ${alert.vehicleTitle}`}
                        className="text-light-error hover:underline cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="flex flex-col gap-4">
          {/* Preferences */}
          <div className="rounded-xl border border-light-outline-variant p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <h3 className="sm:col-span-3 font-label text-[13px] font-semibold text-light-on-surface">
              Storefront Preferences
            </h3>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Currency
              </span>
              <select
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                <option value="ZMW">ZMW (Kwacha)</option>
                <option value="USD">USD (US Dollar)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Default Yard
              </span>
              <select
                value={userSettings.preferredYard}
                onChange={(e) =>
                  onUpdateUserSettings({
                    ...userSettings,
                    preferredYard: e.target.value as Exclude<YardLocation, 'all'>,
                  })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                <option value="Lusaka">Lusaka</option>
                <option value="Kitwe">Kitwe</option>
                <option value="Ndola">Ndola</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Delivery Province
              </span>
              <select
                value={userSettings.preferredProvince}
                onChange={(e) =>
                  onUpdateUserSettings({
                    ...userSettings,
                    preferredProvince: e.target.value,
                  })
                }
                className="rounded-lg border border-light-outline-variant bg-light-surface px-3 py-2 text-[13px] font-semibold"
              >
                {PROVINCE_DELIVERIES.map((p) => (
                  <option key={p.province} value={p.province}>
                    {p.province}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Notifications */}
          <div className="rounded-xl border border-light-outline-variant p-4 flex flex-col gap-2.5">
            <h3 className="font-label text-[13px] font-semibold text-light-on-surface">
              Notification Preferences
            </h3>
            {(
              [
                {
                  key: 'priceDropEmails',
                  label: 'Email me when watched vehicles drop in price',
                },
                {
                  key: 'testDriveSms',
                  label: 'SMS / WhatsApp reminders before scheduled test drives',
                },
                {
                  key: 'newArrivalsNewsletter',
                  label: 'Weekly summary of newly arrived vehicles in Zambia',
                },
              ] as const
            ).map((item) => (
              <label key={item.key} className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={userSettings[item.key]}
                  onChange={(e) =>
                    onUpdateUserSettings({
                      ...userSettings,
                      [item.key]: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded border-light-outline-variant accent-light-primary cursor-pointer"
                />
                <span className="font-body text-[13px] text-light-on-surface">{item.label}</span>
              </label>
            ))}
          </div>

          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-xl border border-light-outline-variant p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <h3 className="sm:col-span-2 font-label text-[13px] font-semibold text-light-on-surface">
              Change Password
            </h3>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                New password
              </span>
              <div className="relative">
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-3 pr-9 py-2 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((prev) => !prev)}
                  aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                Confirm password
              </span>
              <div className="relative">
                <input
                  type={showConfirmPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-3 pr-9 py-2 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPwd((prev) => !prev)}
                  aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
              {pwdStatus ? (
                <span
                  className={`font-label text-[12px] font-semibold ${
                    pwdStatus.type === 'ok' ? 'text-light-tertiary' : 'text-light-error'
                  }`}
                >
                  {pwdStatus.text}
                </span>
              ) : (
                <span className="font-body text-[11px] text-light-on-surface-variant">
                  Updates your Supabase Auth password securely.
                </span>
              )}
              <button
                type="submit"
                disabled={pwdSaving}
                className="px-4 py-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[12px] font-semibold hover:bg-light-primary-container cursor-pointer disabled:opacity-60"
              >
                {pwdSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>

          {/* Privacy & Data Controls */}
          <div className="rounded-xl border border-light-outline-variant p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-label text-[13px] font-semibold text-light-on-surface">
                Privacy &amp; Account Data
              </p>
              <p className="font-body text-[11px] text-light-on-surface-variant">
                Download your data as JSON or clear browsing history.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportMyData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-[12px] font-semibold hover:bg-light-surface-container-low cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export Data (JSON)</span>
              </button>
              <button
                type="button"
                onClick={onClearRecentlyViewed}
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant text-light-error font-label text-[12px] font-semibold hover:bg-light-error-container/40 cursor-pointer"
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
