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

export function getFriendlyVerificationError(kind: 'expired' | 'invalid' | null | undefined): string {
  return kind === 'expired' ? VERIFICATION_EXPIRED_MESSAGE : VERIFICATION_INVALID_MESSAGE;
}
