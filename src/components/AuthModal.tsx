import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { UserProfileView } from './UserProfileView';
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
} from '../types/fleet';

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

const REMEMBERED_EMAIL_KEY = 'chembe_cars_remembered_email';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  currency: CurrencyCode;
  exchangeRate?: number;
  currentUser: PublicUser | null;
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
  onSignIn: (email: string, password: string) => string | null;
  onSignUp: (name: string, email: string, password: string) => string | null;
  onSignOut: () => void;
  onCancelTestDrive: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onDeleteListing: (id: string) => void;
  onOpenAdmin: () => void;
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

export function AuthModal({
  open,
  initialMode,
  currency,
  exchangeRate,
  currentUser,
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
  onSignIn,
  onSignUp: _onSignUp,
  onSignOut,
  onCancelTestDrive,
  onSelectVehicle,
  onDeleteListing,
  onOpenAdmin,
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
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberLogin, setRememberLogin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const params = new URLSearchParams(window.location.search);
      const signupStatus = params.get('signup');
      const resetStatus = params.get('reset');
      const prefilledEmail = params.get('email');
      const path = window.location.pathname.toLowerCase();
      const isRecoveryHash = window.location.hash.includes('type=recovery');

      let savedEmail = '';
      try {
        savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
      } catch {
        savedEmail = '';
      }

      if (initialMode === 'reset' || path === '/reset-password' || isRecoveryHash) {
        setMode('reset');
        setNotice(null);
      } else if (signupStatus === 'success') {
        setMode('signin');
        if (prefilledEmail) setEmail(prefilledEmail);
        setNotice(
          'Your account has been created. Please check your email and verify your address before logging in.'
        );
      } else if (resetStatus === 'success') {
        setMode('signin');
        if (prefilledEmail) setEmail(prefilledEmail);
        setNotice('Your password has been updated. You can now sign in with your new password.');
      } else {
        setMode(initialMode);
        setNotice(null);
        if (savedEmail) {
          setEmail(savedEmail);
          setRememberLogin(true);
        }
      }

      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    try {
      if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });

        if (resetError) {
          setError(resetError.message);
          return;
        }

        setNotice(
          'Password reset link sent. Please check your email to choose a new password.'
        );
        return;
      }

      if (mode === 'reset') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }

        const recoveryEmail = trimmedEmail || currentUser?.email || '';
        const { error: updateError } = await supabase.auth.updateUser({
          password,
        });

        if (updateError) {
          setError(updateError.message);
          return;
        }

        await supabase.auth.signOut();
        const nextUrl = recoveryEmail
          ? `/login?reset=success&email=${encodeURIComponent(recoveryEmail)}`
          : '/login?reset=success';
        window.history.replaceState({}, '', nextUrl);
        setMode('signin');
        if (recoveryEmail) setEmail(recoveryEmail);
        setPassword('');
        setConfirmPassword('');
        setNotice('Your password has been updated. You can now sign in with your new password.');
        return;
      }

      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: trimmedName ? { data: { name: trimmedName } } : undefined,
        });

        if (authError) {
          setError(authError.message);
          return;
        }

        // Prevent auto-login even if email confirmation is disabled in Supabase
        if (data.session) {
          await supabase.auth.signOut();
        }

        const nextUrl = `/login?signup=success&email=${encodeURIComponent(trimmedEmail)}`;
        window.history.replaceState({}, '', nextUrl);
        setMode('signin');
        setName('');
        setEmail(trimmedEmail);
        setPassword('');
        setNotice(
          'Your account has been created. Please check your email and verify your address before logging in.'
        );
        return;
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      if (!data.session) {
        setError('Unable to start a session. Please try again.');
        return;
      }

      const err = onSignIn(trimmedEmail, password);
      if (err) {
        setError(err);
        return;
      }

      try {
        if (rememberLogin) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // ignore storage quota errors
      }

      setName('');
      if (!rememberLogin) setEmail('');
      setPassword('');
      onClose();
      window.location.href = '/';
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          currentUser && mode !== 'reset' ? 'max-w-2xl' : 'max-w-md'
        } max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-7 shadow-xl flex flex-col gap-5`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="auth-modal-title"
            className="font-headline text-[22px] md:text-[24px] leading-tight font-semibold text-light-on-surface"
          >
            {mode === 'reset'
              ? 'Reset Password'
              : mode === 'forgot'
              ? 'Forgot Password'
              : currentUser
              ? 'My Profile & Settings'
              : "Chembe's Cars Account"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>

        {currentUser && mode !== 'reset' ? (
          <UserProfileView
            currentUser={currentUser}
            currency={currency}
            exchangeRate={exchangeRate}
            allVehicles={allVehicles}
            orders={orders}
            testDrives={testDrives}
            savedVehicles={savedVehicles}
            userListings={userListings}
            inquiries={inquiries}
            userSettings={userSettings}
            savedSearches={savedSearches}
            priceAlerts={priceAlerts}
            vehicleNotes={vehicleNotes}
            onClose={onClose}
            onSignOut={onSignOut}
            onOpenAdmin={onOpenAdmin}
            onCancelTestDrive={onCancelTestDrive}
            onSelectVehicle={onSelectVehicle}
            onDeleteListing={onDeleteListing}
            onUpdateProfile={onUpdateProfile}
            onUpdateUserSettings={onUpdateUserSettings}
            onCurrencyChange={onCurrencyChange}
            onApplySavedSearch={onApplySavedSearch}
            onDeleteSavedSearch={onDeleteSavedSearch}
            onAddPriceAlert={onAddPriceAlert}
            onDeletePriceAlert={onDeletePriceAlert}
            onSaveVehicleNote={onSaveVehicleNote}
            onClearRecentlyViewed={onClearRecentlyViewed}
            onNotify={onNotify}
          />
        ) : (
          <>
            {(mode === 'signin' || mode === 'signup') && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-light-surface-container-low">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`py-2 rounded-md font-label text-[14px] font-semibold transition-colors cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`py-2 rounded-md font-label text-[14px] font-semibold transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            )}

            {mode === 'forgot' && (
              <p className="font-body text-[13px] text-light-on-surface-variant">
                Enter your account email and we will send you a link to reset your password.
              </p>
            )}

            {mode === 'reset' && (
              <p className="font-body text-[13px] text-light-on-surface-variant">
                Choose a new password for your account (at least 6 characters).
              </p>
            )}

            {(mode === 'signin' || mode === 'forgot') && notice && (
              <p
                role="status"
                className="rounded-lg bg-light-tertiary-container/60 border border-brand-emerald/30 px-3.5 py-2.5 font-label text-[12px] font-semibold text-light-tertiary"
              >
                {notice}
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {mode === 'signup' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface">
                    Full name
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Mutale Banda"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>
              )}

              {mode !== 'reset' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface">
                    Email address
                  </span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@chembecars.zm"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>
              )}

              {mode !== 'forgot' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password-input"
                      className="font-label text-[12px] font-semibold text-light-on-surface"
                    >
                      {mode === 'reset' ? 'New password' : 'Password'}
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setPassword('');
                          setShowPassword(false);
                          setError(null);
                          setNotice(null);
                        }}
                        className="font-label text-[12px] font-semibold text-light-primary hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password-input"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      required
                      minLength={mode === 'reset' ? 6 : 4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'reset' ? 'Enter new password' : 'Enter password'}
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'reset' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-semibold text-light-on-surface">
                    Confirm new password
                  </span>
                  <div className="relative">
                    <input
                      name="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full rounded-lg border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>
              )}

              {mode === 'signin' && (
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberLogin}
                    onChange={(e) => setRememberLogin(e.target.checked)}
                    className="w-4 h-4 rounded border-light-outline-variant accent-light-primary cursor-pointer"
                  />
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Remember my email for next sign in
                  </span>
                </label>
              )}

              {error && (
                <p className="font-label text-[12px] font-semibold text-light-error">{error}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting
                  ? mode === 'signup'
                    ? 'Creating account...'
                    : mode === 'forgot'
                    ? 'Sending reset link...'
                    : mode === 'reset'
                    ? 'Updating password...'
                    : 'Signing in...'
                  : mode === 'signup'
                  ? "Create Chembe's Cars Account"
                  : mode === 'forgot'
                  ? 'Send Reset Link'
                  : mode === 'reset'
                  ? 'Update Password'
                  : 'Sign In to Account'}
              </button>

              {(mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setConfirmPassword('');
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer text-center"
                >
                  Back to Sign In
                </button>
              )}

              <p className="font-body text-[12px] text-light-on-surface-variant text-center">
                Saved locally in this browser for offline demo access.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
