import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CalendarDays,
  CarFront,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { formatMoney } from '../utils/currency';
import { supabase } from '../supabaseClient';
import type {
  CurrencyCode,
  InquiryRecord,
  PublicUser,
  ReservationOrder,
  TestDriveBooking,
  Vehicle,
} from '../types/fleet';

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

const REMEMBERED_EMAIL_KEY = 'chembe_cars_remembered_email';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  currency: CurrencyCode;
  exchangeRate?: number;
  currentUser: PublicUser | null;
  orders: ReservationOrder[];
  testDrives: TestDriveBooking[];
  savedVehicles: Vehicle[];
  userListings: Vehicle[];
  inquiries: InquiryRecord[];
  onClose: () => void;
  onSignIn: (email: string, password: string) => string | null;
  onSignUp: (name: string, email: string, password: string) => string | null;
  onSignOut: () => void;
  onCancelTestDrive: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onDeleteListing: (id: string) => void;
  onOpenAdmin: () => void;
}

export function AuthModal({
  open,
  initialMode,
  currency,
  exchangeRate,
  currentUser,
  orders,
  testDrives,
  savedVehicles,
  userListings,
  inquiries,
  onClose,
  onSignIn,
  onSignUp,
  onSignOut,
  onCancelTestDrive,
  onSelectVehicle,
  onDeleteListing,
  onOpenAdmin,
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
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-7 shadow-xl flex flex-col gap-5"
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
              ? 'Buyer Account'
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
          <div className="flex flex-col gap-5">
            <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-title text-[16px] font-semibold text-light-on-surface truncate">
                    {currentUser.name}
                  </p>
                  {currentUser.role === 'admin' && (
                    <span className="px-2 py-0.5 rounded-full font-label text-[10px] font-semibold uppercase tracking-wide shrink-0 bg-light-secondary-container text-light-on-secondary-container">
                      {currentUser.role}
                    </span>
                  )}
                </div>
                <p className="font-body text-[13px] text-light-on-surface-variant truncate">
                  {currentUser.email}
                </p>
              </div>
            </div>

            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-light-secondary-container" aria-hidden="true" />
                <span>Open Admin Console</span>
              </button>
            )}

            {/* Saved Watchlist */}
            <div className="flex flex-col gap-2">
              <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-light-error" aria-hidden="true" />
                <span>Saved Watchlist ({savedVehicles.length})</span>
              </h3>
              {savedVehicles.length === 0 ? (
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  Tap the heart icon on any car to save it here.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {savedVehicles.map((car) => (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectVehicle(car);
                      }}
                      className="rounded-lg border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <span className="font-label text-[13px] font-semibold text-light-on-surface truncate">
                        {car.title}
                      </span>
                      <span className="font-mono text-[12px] font-semibold text-light-primary tabular-nums shrink-0">
                        {formatMoney(car.priceZmw, currency, exchangeRate)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scheduled Test Drives */}
            {testDrives.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-light-primary" aria-hidden="true" />
                  <span>Scheduled Test Drives ({testDrives.length})</span>
                </h3>
                <div className="flex flex-col gap-2">
                  {testDrives.map((td) => (
                    <div
                      key={td.id}
                      className="rounded-lg border border-light-outline-variant p-3 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-[13px] font-semibold text-light-on-surface truncate">
                          {td.vehicleTitle}
                        </p>
                        <p className="font-mono text-[11px] text-light-primary tabular-nums">
                          {td.date} · {td.timeSlot} · {td.yard}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCancelTestDrive(td.id)}
                        className="text-light-error font-label text-[11px] font-semibold hover:underline cursor-pointer shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Confirmed Reservations */}
            <div className="flex flex-col gap-2">
              <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-light-primary" aria-hidden="true" />
                <span>Confirmed Reservations ({orders.length})</span>
              </h3>
              {orders.length === 0 ? (
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  No confirmed vehicle holds yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {orders.map((order) => (
                    <div
                      key={order.reference}
                      className="rounded-lg border border-light-outline-variant p-3 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12px] font-semibold text-light-primary tabular-nums">
                          {order.reference}
                        </span>
                        <span className="font-mono text-[13px] font-semibold text-light-on-surface tabular-nums">
                          {formatMoney(order.totalZmw, currency, exchangeRate)}
                        </span>
                      </div>
                      <p className="font-body text-[12px] text-light-on-surface-variant">
                        {order.vehicles.map((v) => v.title).join(', ')}
                      </p>
                      <p className="font-label text-[11px] font-semibold text-light-tertiary">
                        48-hour hold until {order.holdUntil}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Seller Listings */}
            {userListings.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                  <CarFront className="w-4 h-4 text-brand-emerald" aria-hidden="true" />
                  <span>My Seller Listings ({userListings.length})</span>
                </h3>
                <div className="flex flex-col gap-1.5">
                  {userListings.map((car) => (
                    <div
                      key={car.id}
                      className="rounded-lg border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-label text-[13px] font-semibold text-light-on-surface truncate">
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
              </div>
            )}

            {/* Recent Inquiries */}
            {inquiries.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="font-label text-[13px] font-semibold text-light-on-surface flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-light-primary" aria-hidden="true" />
                  <span>Recent Inquiries ({inquiries.length})</span>
                </h3>
                <div className="flex flex-col gap-2 max-h-32 overflow-y-auto">
                  {inquiries.slice(0, 3).map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-lg bg-light-surface border border-light-outline-variant p-2.5 text-[12px]"
                    >
                      <p className="font-mono font-semibold text-light-primary">#{inq.id}</p>
                      <p className="font-body text-light-on-surface-variant line-clamp-2">
                        {inq.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant text-light-error font-label text-[14px] font-semibold hover:bg-light-error-container/40 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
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
