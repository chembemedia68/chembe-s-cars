export const RESEND_COOLDOWN_SECONDS = 60;

export const CHECK_EMAIL_HEADING = 'Check your email';
export const CHECK_EMAIL_MESSAGE =
  "Check your email. We've sent you a verification link. Open it to finish creating your account.";
export const RESEND_SUCCESS_MESSAGE =
  "If an unverified account exists for that address, we've sent a new verification link. Please check your inbox and spam folder.";
export const RESEND_RATE_LIMIT_MESSAGE =
  'Too many requests right now. Please wait a minute before trying again.';
export const UNVERIFIED_SIGNIN_MESSAGE =
  'Your email address has not been verified yet. Open the link in your inbox or request a new one below.';
export const VERIFICATION_EXPIRED_MESSAGE =
  'This verification link has expired or has already been used. Enter your email below to get a new one.';
export const VERIFICATION_INVALID_MESSAGE =
  'We could not verify this link. Enter your email below to request a new verification email.';
export const FORGOT_PASSWORD_SUCCESS_MESSAGE =
  "If an account exists for this email, we've sent password reset instructions.";
export const FORGOT_PASSWORD_ERROR_MESSAGE =
  "We couldn't send reset instructions right now. Please wait a moment and try again.";
export const PASSWORD_MIN_LENGTH = 6;
export const RESET_INVALID_LINK_MESSAGE = 'This reset link is invalid or has expired';
export const RESET_PASSWORD_SUCCESS_MESSAGE =
  'Your password has been updated. You can now sign in with your new password.';
export const RESET_SAME_PASSWORD_MESSAGE =
  'Your new password must be different from your current password.';
export const RESET_WEAK_PASSWORD_MESSAGE =
  `Please choose a stronger password (at least ${PASSWORD_MIN_LENGTH} characters).`;
export const RESET_UPDATE_ERROR_MESSAGE =
  "We couldn't update your password right now. Please try again or request a new reset link.";

export type AuthCallbackLinkType =
  | 'signup'
  | 'email'
  | 'invite'
  | 'magiclink'
  | 'recovery'
  | 'email_change'
  | null;

export interface ParsedAuthCallback {
  tokenHash: string | null;
  type: AuthCallbackLinkType;
  code: string | null;
  hasAccessToken: boolean;
  hasError: boolean;
  errorKind: 'expired' | 'invalid' | null;
}

const VALID_TYPES = new Set<string>([
  'signup',
  'email',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
]);

export function getSafeAppOrigin(
  currentOrigin?: string,
  configuredSiteUrl?: string
): string {
  const candidates = [configuredSiteUrl, currentOrigin];
  for (const raw of candidates) {
    const trimmed = (raw ?? '').trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // try next candidate
    }
  }
  return '';
}

export function getAuthCallbackUrl(
  currentOrigin?: string,
  configuredSiteUrl?: string
): string {
  const origin = getSafeAppOrigin(currentOrigin, configuredSiteUrl);
  return origin ? `${origin}/auth/callback` : '/auth/callback';
}

export function getResetPasswordUrl(
  currentOrigin?: string,
  configuredSiteUrl?: string
): string {
  const origin = getSafeAppOrigin(currentOrigin, configuredSiteUrl);
  return origin ? `${origin}/reset-password` : '/reset-password';
}

export function parseAuthCallbackParams(
  search: string,
  hash: string
): ParsedAuthCallback {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawHash = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(rawHash);

  const tokenHash = searchParams.get('token_hash')?.trim() || null;
  const rawType = (searchParams.get('type') || hashParams.get('type') || '').trim().toLowerCase();
  const type = VALID_TYPES.has(rawType) ? (rawType as AuthCallbackLinkType) : null;
  const code = searchParams.get('code')?.trim() || null;
  const hasAccessToken = hashParams.has('access_token');

  const errorCode = (
    searchParams.get('error_code') ||
    hashParams.get('error_code') ||
    ''
  ).toLowerCase();
  const errorParam = (
    searchParams.get('error') ||
    hashParams.get('error') ||
    ''
  ).toLowerCase();
  const errorDesc = (
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    ''
  ).toLowerCase();

  const hasError = Boolean(errorCode || errorParam || errorDesc);
  let errorKind: 'expired' | 'invalid' | null = null;
  if (hasError) {
    if (
      errorCode === 'otp_expired' ||
      errorDesc.includes('expired') ||
      errorDesc.includes('invalid or has expired')
    ) {
      errorKind = 'expired';
    } else {
      errorKind = 'invalid';
    }
  }

  return {
    tokenHash,
    type,
    code,
    hasAccessToken,
    hasError,
    errorKind,
  };
}

export function isUnverifiedEmailError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === 'email_not_confirmed') return true;
  return /email not confirmed/i.test(err.message ?? '');
}

export function isDuplicateSignupError(
  err: { code?: string; message?: string } | null | undefined,
  userIdentities?: unknown[] | null
): boolean {
  if (Array.isArray(userIdentities) && userIdentities.length === 0) {
    return true;
  }
  if (!err) return false;
  if (err.code === 'user_already_exists' || err.code === 'email_exists') {
    return true;
  }
  return /already registered|already exists/i.test(err.message ?? '');
}

export function isRateLimitError(err: { code?: string; status?: number; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.status === 429) return true;
  if (err.code === 'over_email_send_rate_limit' || err.code === 'over_request_rate_limit') {
    return true;
  }
  return /rate limit|too many requests|for security purposes/i.test(err.message ?? '');
}

export function isValidEmail(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isForgotPasswordTemporaryError(
  err: { code?: string; status?: number; name?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (isRateLimitError(err)) return true;
  if (typeof err.status === 'number' && err.status >= 500) return true;
  if (err.name === 'AuthRetryableFetchError') return true;
  return /failed to fetch|network|timeout|temporarily unavailable|service unavailable/i.test(
    err.message ?? ''
  );
}

export function getFriendlyPasswordUpdateError(
  err: { code?: string; status?: number; name?: string; message?: string } | null | undefined
): { kind: 'session_expired' | 'same_password' | 'weak_password' | 'rate_limit' | 'generic'; message: string } {
  if (!err) {
    return { kind: 'generic', message: RESET_UPDATE_ERROR_MESSAGE };
  }
  const code = (err.code ?? '').toLowerCase();
  const msg = err.message ?? '';

  if (
    code === 'session_not_found' ||
    code === 'user_not_found' ||
    err.name === 'AuthSessionMissingError' ||
    err.status === 401 ||
    err.status === 403 ||
    /session missing|not logged in|invalid.*token|jwt expired|refresh token/i.test(msg)
  ) {
    return { kind: 'session_expired', message: RESET_INVALID_LINK_MESSAGE };
  }

  if (isRateLimitError(err)) {
    return { kind: 'rate_limit', message: RESEND_RATE_LIMIT_MESSAGE };
  }

  if (
    code === 'same_password' ||
    /different from the old|same.*password|previously used/i.test(msg)
  ) {
    return { kind: 'same_password', message: RESET_SAME_PASSWORD_MESSAGE };
  }

  if (
    code === 'weak_password' ||
    /weak|too short|at least \d+ characters|password should/i.test(msg)
  ) {
    return { kind: 'weak_password', message: RESET_WEAK_PASSWORD_MESSAGE };
  }

  return { kind: 'generic', message: RESET_UPDATE_ERROR_MESSAGE };
}

export function getFriendlyVerificationError(kind: 'expired' | 'invalid' | null | undefined): string {
  return kind === 'expired' ? VERIFICATION_EXPIRED_MESSAGE : VERIFICATION_INVALID_MESSAGE;
}
