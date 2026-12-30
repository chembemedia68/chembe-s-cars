import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, MailCheck, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import {
  CHECK_EMAIL_HEADING,
  CHECK_EMAIL_MESSAGE,
  FORGOT_PASSWORD_ERROR_MESSAGE,
  FORGOT_PASSWORD_SUCCESS_MESSAGE,
  PASSWORD_MIN_LENGTH,
  RESEND_COOLDOWN_SECONDS,
  RESEND_RATE_LIMIT_MESSAGE,
  RESEND_SUCCESS_MESSAGE,
  RESET_INVALID_LINK_MESSAGE,
  RESET_PASSWORD_SUCCESS_MESSAGE,
  UNVERIFIED_SIGNIN_MESSAGE,
  getAuthCallbackUrl,
  getFriendlyPasswordUpdateError,
  getFriendlyVerificationError,
  getResetPasswordUrl,
  isDuplicateSignupError,
  isForgotPasswordTemporaryError,
  isRateLimitError,
  isUnverifiedEmailError,
  isValidEmail,
  parseAuthCallbackParams,
} from '../utils/authUrls';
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

export type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'check-email' | 'verify';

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
  recoverySessionActive?: boolean;
  onClearRecoverySession?: () => void;
  onAuthVerified?: (message: string) => void;
  onNotify?: (msg: string) => void;
}

function getConfiguredSiteUrl(): string | undefined {
  return (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() || undefined;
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
  recoverySessionActive = false,
  onClearRecoverySession,
  onAuthVerified,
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

  // Email verification & resend state
  const [verificationEmail, setVerificationEmail] = useState('');
  const [unverifiedSignin, setUnverifiedSignin] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<'idle' | 'verifying' | 'error'>('idle');
  const [verifyErrorText, setVerifyErrorText] = useState<string | null>(null);
  const [recoveryState, setRecoveryState] = useState<'idle' | 'checking' | 'ready' | 'invalid'>('idle');

  const handledCallbackRef = useRef<string | null>(null);
  const handledRecoveryRef = useRef<string | null>(null);

  // Countdown timer for Resend verification email cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const finishVerificationSuccess = useCallback(
    (message: string) => {
      window.history.replaceState({}, '', '/');
      setVerifyState('idle');
      setVerifyErrorText(null);
      setUnverifiedSignin(false);
      if (onAuthVerified) {
        onAuthVerified(message);
      } else {
        onClose();
        onNotify?.(message);
      }
    },
    [onAuthVerified, onClose, onNotify]
  );

  // Initialize modal state whenever opened or initialMode changes
  useEffect(() => {
    if (!open) return;

    const params = new URLSearchParams(window.location.search);
    const signupStatus = params.get('signup');
    const resetStatus = params.get('reset');
    const verifiedStatus = params.get('verified');
    const prefilledEmail = params.get('email');
    const path = window.location.pathname.toLowerCase();
    const isRecoveryHash = window.location.hash.includes('type=recovery');

    let savedEmail = '';
    try {
      savedEmail = window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
    } catch {
      savedEmail = '';
    }

    if (initialMode === 'verify' || path === '/auth/callback') {
      setMode('verify');
      setVerifyState('verifying');
      setVerifyErrorText(null);
      setNotice(null);
    } else if (initialMode === 'reset' || path === '/reset-password' || isRecoveryHash) {
      setMode('reset');
      setRecoveryState((prev) =>
        recoverySessionActive || prev === 'ready' ? 'ready' : 'checking'
      );
      setNotice(null);
    } else if (initialMode === 'forgot' || path === '/forgot-password') {
      setMode('forgot');
      setNotice(null);
      if (savedEmail) {
        setEmail(savedEmail);
      }
    } else if (signupStatus === 'success' || signupStatus === 'pending') {
      setMode('check-email');
      if (prefilledEmail) {
        setEmail(prefilledEmail);
        setVerificationEmail(prefilledEmail);
      }
      setNotice(CHECK_EMAIL_MESSAGE);
    } else if (verifiedStatus === 'success') {
      setMode('signin');
      if (prefilledEmail) setEmail(prefilledEmail);
      setNotice('Your email address is verified. You can now sign in.');
    } else if (resetStatus === 'success') {
      setMode('signin');
      if (prefilledEmail) setEmail(prefilledEmail);
      setNotice(RESET_PASSWORD_SUCCESS_MESSAGE);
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
    setUnverifiedSignin(false);
    setResendNotice(null);
    setResendError(null);
    setSubmitting(false);
  }, [open, initialMode, recoverySessionActive]);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Process /auth/callback links safely (token_hash, PKCE ?code=, implicit hash, or errors)
  useEffect(() => {
    if (!open || mode !== 'verify') return;

    const callbackKey = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (handledCallbackRef.current === callbackKey) return;
    handledCallbackRef.current = callbackKey;

    const runVerification = async () => {
      setVerifyState('verifying');
      setVerifyErrorText(null);

      const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

      const checkAlreadyVerifiedSession = async (): Promise<boolean> => {
        const { data } = await supabase.auth.getSession();
        return Boolean(data.session?.user?.email_confirmed_at);
      };

      try {
        // Explicit error in query string or URL hash
        if (parsed.hasError) {
          if (await checkAlreadyVerifiedSession()) {
            if (isMountedRef.current) {
              finishVerificationSuccess("Your email is already verified. You're signed in.");
            }
            return;
          }
          window.history.replaceState({}, '', '/auth/callback');
          if (isMountedRef.current) {
            setVerifyState('error');
            setVerifyErrorText(getFriendlyVerificationError(parsed.errorKind));
          }
          return;
        }

        // Cross-device token_hash link (recommended SPA template format)
        if (parsed.tokenHash && parsed.type) {
          const { data, error: otpError } = await supabase.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.type,
          });

          if (otpError) {
            if (await checkAlreadyVerifiedSession()) {
              if (isMountedRef.current) {
                finishVerificationSuccess("Your email is already verified. You're signed in.");
              }
              return;
            }
            window.history.replaceState({}, '', '/auth/callback');
            if (isMountedRef.current) {
              const kind = /expired/i.test(otpError.message) ? 'expired' : 'invalid';
              setVerifyState('error');
              setVerifyErrorText(getFriendlyVerificationError(kind));
            }
            return;
          }

          if (parsed.type === 'recovery') {
            window.history.replaceState({}, '', '/reset-password');
            if (isMountedRef.current) {
              setVerifyState('idle');
              setRecoveryState('ready');
              setMode('reset');
            }
            return;
          }

          if (data.session?.user) {
            if (isMountedRef.current) {
              finishVerificationSuccess('Email verified! Welcome to Chembe’s Cars.');
            }
            return;
          }

          window.history.replaceState({}, '', '/login?verified=success');
          if (isMountedRef.current) {
            setVerifyState('idle');
            setMode('signin');
            setNotice('Your email address is verified. You can now sign in.');
          }
          return;
        }

        // PKCE code exchange flow (?code=...)
        if (parsed.code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(
            parsed.code
          );

          if (exchangeError) {
            if (await checkAlreadyVerifiedSession()) {
              if (isMountedRef.current) {
                finishVerificationSuccess("Your email is already verified. You're signed in.");
              }
              return;
            }
            window.history.replaceState({}, '', '/auth/callback');
            if (isMountedRef.current) {
              const kind = /expired/i.test(exchangeError.message) ? 'expired' : 'invalid';
              setVerifyState('error');
              setVerifyErrorText(getFriendlyVerificationError(kind));
            }
            return;
          }

          if (parsed.type === 'recovery') {
            window.history.replaceState({}, '', '/reset-password');
            if (isMountedRef.current) {
              setVerifyState('idle');
              setRecoveryState('ready');
              setMode('reset');
            }
            return;
          }

          if (data.session?.user) {
            if (isMountedRef.current) {
              finishVerificationSuccess('Email verified! Welcome to Chembe’s Cars.');
            }
            return;
          }

          window.history.replaceState({}, '', '/login?verified=success');
          if (isMountedRef.current) {
            setVerifyState('idle');
            setMode('signin');
            setNotice('Your email address is verified. You can now sign in.');
          }
          return;
        }

        // Implicit hash tokens (#access_token=...) or revisited /auth/callback by an already signed-in user
        const alreadyVerified = await checkAlreadyVerifiedSession();
        if (alreadyVerified) {
          if (isMountedRef.current) {
            finishVerificationSuccess(
              parsed.hasAccessToken
                ? 'Email verified! Welcome to Chembe’s Cars.'
                : "Your email is already verified. You're signed in."
            );
          }
          return;
        }

        window.history.replaceState({}, '', '/auth/callback');
        if (isMountedRef.current) {
          setVerifyState('error');
          setVerifyErrorText(getFriendlyVerificationError('expired'));
        }
      } catch {
        if (isMountedRef.current) {
          setVerifyState('error');
          setVerifyErrorText(getFriendlyVerificationError('invalid'));
        }
      }
    };

    void runVerification();
  }, [open, mode, finishVerificationSuccess]);

  // Promote reset view to ready immediately when Supabase broadcasts PASSWORD_RECOVERY
  useEffect(() => {
    if (open && mode === 'reset' && recoverySessionActive) {
      setRecoveryState('ready');
    }
  }, [open, mode, recoverySessionActive]);

  // Verify a real recovery session exists before showing the new-password form
  useEffect(() => {
    if (!open || mode !== 'reset') return;
    if (recoverySessionActive || recoveryState === 'ready') {
      if (recoveryState !== 'ready') setRecoveryState('ready');
      return;
    }

    const recoveryKey = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (handledRecoveryRef.current === recoveryKey) return;
    handledRecoveryRef.current = recoveryKey;

    const verifyRecoveryLink = async () => {
      setRecoveryState('checking');
      const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

      try {
        if (parsed.hasError) {
          window.history.replaceState({}, '', '/reset-password');
          if (isMountedRef.current) setRecoveryState('invalid');
          return;
        }

        // Recommended SPA flow: token_hash + type=recovery
        if (parsed.tokenHash && parsed.type === 'recovery') {
          const { data, error: otpError } = await supabase.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: 'recovery',
          });
          window.history.replaceState({}, '', '/reset-password');
          if (isMountedRef.current) {
            setRecoveryState(!otpError && data.session ? 'ready' : 'invalid');
          }
          return;
        }

        // PKCE flow: ?code=... on /reset-password
        if (parsed.code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(
            parsed.code
          );
          window.history.replaceState({}, '', '/reset-password');
          if (isMountedRef.current) {
            setRecoveryState(!exchangeError && data.session ? 'ready' : 'invalid');
          }
          return;
        }

        // Implicit hash fragment flow: #access_token=...&type=recovery
        if (parsed.hasAccessToken && parsed.type === 'recovery') {
          // Give Supabase JS a moment to process the URL fragment and emit PASSWORD_RECOVERY
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          const { data } = await supabase.auth.getSession();
          window.history.replaceState({}, '', '/reset-password');
          if (isMountedRef.current) {
            setRecoveryState(data.session ? 'ready' : 'invalid');
          }
          return;
        }

        // Direct visit, used link, or normal signed-in session without a recovery event
        if (isMountedRef.current) {
          setRecoveryState('invalid');
        }
      } catch {
        window.history.replaceState({}, '', '/reset-password');
        if (isMountedRef.current) {
          setRecoveryState('invalid');
        }
      }
    };

    void verifyRecoveryLink();
  }, [open, mode, recoverySessionActive, recoveryState]);

  if (!open) return null;

  const handleResendVerification = async (rawTargetEmail?: string) => {
    const targetEmail = (rawTargetEmail ?? verificationEmail ?? email).trim().toLowerCase();
    setResendError(null);
    setResendNotice(null);

    if (!isValidEmail(targetEmail)) {
      setResendError('Please enter a valid email address.');
      return;
    }

    if (resendCooldown > 0 || resendLoading) return;

    setResendLoading(true);
    try {
      const emailRedirectTo = getAuthCallbackUrl(
        window.location.origin,
        getConfiguredSiteUrl()
      );
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: { emailRedirectTo },
      });

      if (resendErr && isRateLimitError(resendErr)) {
        setResendError(RESEND_RATE_LIMIT_MESSAGE);
        return;
      }

      // Always show the same neutral success message whether or not the email exists
      setVerificationEmail(targetEmail);
      setResendNotice(RESEND_SUCCESS_MESSAGE);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setResendError('Unable to send verification email right now. Please try again shortly.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setResendNotice(null);
    setResendError(null);
    setUnverifiedSignin(false);
    setSubmitting(true);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    try {
      if (mode === 'forgot') {
        if (!isValidEmail(trimmedEmail)) {
          setError('Please enter a valid email address.');
          return;
        }

        const redirectTo = getResetPasswordUrl(
          window.location.origin,
          getConfiguredSiteUrl()
        );
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail.toLowerCase(),
          {
            redirectTo,
          }
        );

        if (resetError && isForgotPasswordTemporaryError(resetError)) {
          setError(FORGOT_PASSWORD_ERROR_MESSAGE);
          return;
        }

        setNotice(FORGOT_PASSWORD_SUCCESS_MESSAGE);
        return;
      }

      if (mode === 'reset') {
        if (recoveryState !== 'ready') {
          setRecoveryState('invalid');
          return;
        }
        if (password.length < PASSWORD_MIN_LENGTH) {
          setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`);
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
          const mapped = getFriendlyPasswordUpdateError(updateError);
          if (mapped.kind === 'session_expired') {
            onClearRecoverySession?.();
            setRecoveryState('invalid');
            return;
          }
          setError(mapped.message);
          return;
        }

        // Sign out cleanly after password recovery so the user signs back in with the new password
        await supabase.auth.signOut();
        onClearRecoverySession?.();
        setRecoveryState('idle');
        handledRecoveryRef.current = null;
        window.history.replaceState({}, '', '/login?reset=success');
        setMode('signin');
        if (recoveryEmail) setEmail(recoveryEmail);
        setPassword('');
        setConfirmPassword('');
        setNotice(RESET_PASSWORD_SUCCESS_MESSAGE);
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters long.');
          return;
        }

        const emailRedirectTo = getAuthCallbackUrl(
          window.location.origin,
          getConfiguredSiteUrl()
        );
        const { data, error: authError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo,
            ...(trimmedName ? { data: { name: trimmedName } } : {}),
          },
        });

        if (authError) {
          if (isRateLimitError(authError)) {
            setError(RESEND_RATE_LIMIT_MESSAGE);
            return;
          }
          // Do not reveal whether the email address already has an account
          if (!isDuplicateSignupError(authError)) {
            setError('Unable to create your account right now. Please check your details and try again.');
            return;
          }
        }

        // Prevent auto-login before verification even if Confirm email were disabled
        if (data?.session) {
          await supabase.auth.signOut();
        }

        window.history.replaceState({}, '', '/login?signup=pending');
        setName('');
        setPassword('');
        setVerificationEmail(trimmedEmail);
        setEmail(trimmedEmail);
        setMode('check-email');
        setNotice(CHECK_EMAIL_MESSAGE);
        return;
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (authError) {
        if (isUnverifiedEmailError(authError)) {
          setVerificationEmail(trimmedEmail);
          setUnverifiedSignin(true);
          setError(UNVERIFIED_SIGNIN_MESSAGE);
          return;
        }
        if (isRateLimitError(authError)) {
          setError(RESEND_RATE_LIMIT_MESSAGE);
          return;
        }
        setError('Invalid email address or password.');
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
      setError(
        mode === 'forgot'
          ? FORGOT_PASSWORD_ERROR_MESSAGE
          : 'Unable to reach authentication service. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderResendAction = (targetEmail?: string) => (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void handleResendVerification(targetEmail)}
        disabled={resendLoading || resendCooldown > 0}
        className="w-full min-h-[42px] rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-[13px] font-semibold hover:bg-light-surface-container transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
      >
        {resendLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        {resendLoading
          ? 'Sending verification email...'
          : resendCooldown > 0
          ? `Resend verification email (${resendCooldown}s)`
          : 'Resend verification email'}
      </button>
      {resendNotice && (
        <p
          role="status"
          className="rounded-lg bg-light-tertiary-container/60 border border-brand-emerald/30 px-3 py-2 font-label text-[12px] font-semibold text-light-tertiary"
        >
          {resendNotice}
        </p>
      )}
      {resendError && (
        <p role="alert" className="font-label text-[12px] font-semibold text-light-error">
          {resendError}
        </p>
      )}
    </div>
  );

  const modalTitle =
    mode === 'verify'
      ? verifyState === 'error'
        ? 'Verification Link Issue'
        : 'Verifying Email'
      : mode === 'check-email'
      ? CHECK_EMAIL_HEADING
      : mode === 'reset'
      ? 'Reset Password'
      : mode === 'forgot'
      ? 'Forgot Password'
      : currentUser
      ? 'My Profile & Settings'
      : "Chembe's Cars Account";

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
          currentUser &&
          mode !== 'reset' &&
          mode !== 'forgot' &&
          mode !== 'verify' &&
          mode !== 'check-email'
            ? 'max-w-2xl'
            : 'max-w-md'
        } max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-6 md:p-7 shadow-xl flex flex-col gap-5`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="auth-modal-title"
            className="font-headline text-[22px] md:text-[24px] leading-tight font-semibold text-light-on-surface"
          >
            {modalTitle}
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

        {currentUser &&
        mode !== 'reset' &&
        mode !== 'forgot' &&
        mode !== 'verify' &&
        mode !== 'check-email' ? (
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
        ) : mode === 'verify' ? (
          verifyState === 'verifying' ? (
            <div className="py-6 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-light-primary" aria-hidden="true" />
              <p className="font-body text-[14px] text-light-on-surface-variant">
                Verifying your email address. Please wait a moment...
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p
                role="alert"
                className="rounded-lg bg-light-error-container/70 border border-light-error/30 px-3.5 py-2.5 font-body text-[13px] text-light-on-error-container"
              >
                {verifyErrorText || getFriendlyVerificationError('invalid')}
              </p>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Email address
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  value={verificationEmail || email}
                  onChange={(e) => {
                    setVerificationEmail(e.target.value);
                    setEmail(e.target.value);
                  }}
                  placeholder="you@chembecars.zm"
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface px-3.5 py-2.5 min-h-[42px] font-body text-[14px] text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>
              {renderResendAction(verificationEmail || email)}
              <button
                type="button"
                onClick={() => {
                  window.history.replaceState({}, '', '/login');
                  setMode('signin');
                  setVerifyState('idle');
                  setVerifyErrorText(null);
                  setResendNotice(null);
                  setResendError(null);
                }}
                className="font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer text-center"
              >
                Back to Sign In
              </button>
            </div>
          )
        ) : mode === 'check-email' ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-light-tertiary-container/50 border border-brand-emerald/25 p-4 flex items-start gap-3">
              <MailCheck className="w-5 h-5 shrink-0 text-light-tertiary mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="font-label text-[14px] font-semibold text-light-on-surface">
                  {CHECK_EMAIL_MESSAGE}
                </p>
                {(verificationEmail || email) && (
                  <p className="font-body text-[13px] text-light-on-surface-variant">
                    Sent to <strong className="text-light-on-surface">{verificationEmail || email}</strong>.
                    Be sure to check your spam or junk folder too.
                  </p>
                )}
              </div>
            </div>

            {renderResendAction(verificationEmail || email)}

            <button
              type="button"
              onClick={() => {
                window.history.replaceState({}, '', '/login');
                setMode('signin');
                setNotice(null);
                setError(null);
                setResendNotice(null);
                setResendError(null);
              }}
              className="w-full min-h-[42px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        ) : mode === 'reset' && recoveryState !== 'ready' ? (
          recoveryState === 'checking' || recoveryState === 'idle' ? (
            <div className="py-6 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-light-primary" aria-hidden="true" />
              <p className="font-body text-[14px] text-light-on-surface-variant">
                Checking your password reset link...
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p
                role="alert"
                className="rounded-lg bg-light-error-container/70 border border-light-error/30 px-3.5 py-2.5 font-body text-[13px] text-light-on-error-container"
              >
                {RESET_INVALID_LINK_MESSAGE}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClearRecoverySession?.();
                  handledRecoveryRef.current = null;
                  setRecoveryState('idle');
                  setPassword('');
                  setConfirmPassword('');
                  setError(null);
                  setNotice(null);
                  window.history.replaceState({}, '', '/forgot-password');
                  setMode('forgot');
                }}
                className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                Request a new password reset link
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearRecoverySession?.();
                  handledRecoveryRef.current = null;
                  setRecoveryState('idle');
                  window.history.replaceState({}, '', '/login');
                  setMode('signin');
                  setError(null);
                  setNotice(null);
                }}
                className="font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer text-center"
              >
                Back to Sign In
              </button>
            </div>
          )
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
                    setUnverifiedSignin(false);
                    setResendNotice(null);
                    setResendError(null);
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
                    setUnverifiedSignin(false);
                    setResendNotice(null);
                    setResendError(null);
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
                Choose a new password for your account. Password must be at least {PASSWORD_MIN_LENGTH} characters long.
              </p>
            )}

            {(mode === 'signin' || mode === 'forgot') && notice && (
              <p
                role="status"
                className="rounded-lg bg-light-tertiary-container/60 border border-brand-emerald/30 px-3.5 py-2.5 font-label text-[12px] font-semibold text-light-tertiary inline-flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </p>
            )}

            <form
              onSubmit={handleSubmit}
              noValidate={mode === 'forgot' || mode === 'reset'}
              className="flex flex-col gap-3.5"
            >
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
                          if (window.location.pathname.toLowerCase() === '/login') {
                            window.history.replaceState({}, '', '/forgot-password');
                          }
                          setMode('forgot');
                          setPassword('');
                          setShowPassword(false);
                          setError(null);
                          setNotice(null);
                          setUnverifiedSignin(false);
                          setResendNotice(null);
                          setResendError(null);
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
                      minLength={mode === 'signup' || mode === 'reset' ? 6 : 4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'reset'
                          ? 'Enter new password'
                          : mode === 'signup'
                          ? 'At least 6 characters'
                          : 'Enter password'
                      }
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
                <p role="alert" className="font-label text-[12px] font-semibold text-light-error">
                  {error}
                </p>
              )}

              {mode === 'signin' && unverifiedSignin && renderResendAction(verificationEmail || email)}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-label text-[14px] font-semibold hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {submitting
                  ? mode === 'signup'
                    ? 'Creating account...'
                    : mode === 'forgot'
                    ? 'Sending reset instructions...'
                    : mode === 'reset'
                    ? 'Updating password...'
                    : 'Signing in...'
                  : mode === 'signup'
                  ? "Create Chembe's Cars Account"
                  : mode === 'forgot'
                  ? 'Send Reset Instructions'
                  : mode === 'reset'
                  ? 'Update Password'
                  : 'Sign In to Account'}
              </button>

              {(mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  onClick={() => {
                    if (mode === 'reset') {
                      onClearRecoverySession?.();
                      handledRecoveryRef.current = null;
                      setRecoveryState('idle');
                    }
                    if (
                      window.location.pathname.toLowerCase() === '/forgot-password' ||
                      window.location.pathname.toLowerCase() === '/reset-password'
                    ) {
                      window.history.replaceState({}, '', '/login');
                    }
                    setMode('signin');
                    setPassword('');
                    setConfirmPassword('');
                    setError(null);
                    setNotice(null);
                  }}
                  className="font-label text-[13px] font-semibold text-light-primary hover:underline cursor-pointer text-center"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
