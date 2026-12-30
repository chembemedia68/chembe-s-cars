import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FORGOT_PASSWORD_SUCCESS_MESSAGE,
  getAuthCallbackUrl,
  getFriendlyPasswordUpdateError,
  getFriendlyVerificationError,
  getResetPasswordUrl,
  getSafeAppOrigin,
  isDuplicateSignupError,
  isForgotPasswordTemporaryError,
  isRateLimitError,
  isUnverifiedEmailError,
  isValidEmail,
  parseAuthCallbackParams,
  RESET_INVALID_LINK_MESSAGE,
  RESET_SAME_PASSWORD_MESSAGE,
  RESET_UPDATE_ERROR_MESSAGE,
  RESET_WEAK_PASSWORD_MESSAGE,
  VERIFICATION_EXPIRED_MESSAGE,
  VERIFICATION_INVALID_MESSAGE,
} from './authUrls.ts';

test('getSafeAppOrigin prefers valid configured origin and rejects unsafe schemes', () => {
  assert.equal(
    getSafeAppOrigin('http://localhost:3000', 'https://chembe-s-cars.vercel.app/login'),
    'https://chembe-s-cars.vercel.app'
  );
  assert.equal(
    getSafeAppOrigin('https://chembe-s-cars.vercel.app', 'javascript:alert(1)'),
    'https://chembe-s-cars.vercel.app'
  );
  assert.equal(
    getAuthCallbackUrl('https://chembe-s-cars.vercel.app'),
    'https://chembe-s-cars.vercel.app/auth/callback'
  );
  assert.equal(
    getResetPasswordUrl('https://chembe-s-cars.vercel.app'),
    'https://chembe-s-cars.vercel.app/reset-password'
  );
});

test('parseAuthCallbackParams handles token_hash, PKCE code, implicit hash, and errors', () => {
  const tokenHashParsed = parseAuthCallbackParams('?token_hash=abc123&type=signup', '');
  assert.equal(tokenHashParsed.tokenHash, 'abc123');
  assert.equal(tokenHashParsed.type, 'signup');
  assert.equal(tokenHashParsed.hasError, false);

  const pkceParsed = parseAuthCallbackParams('?code=pkce-xyz', '');
  assert.equal(pkceParsed.code, 'pkce-xyz');
  assert.equal(pkceParsed.hasError, false);

  const implicitParsed = parseAuthCallbackParams('', '#access_token=tok&type=signup');
  assert.equal(implicitParsed.hasAccessToken, true);
  assert.equal(implicitParsed.type, 'signup');

  const expiredParsed = parseAuthCallbackParams(
    '',
    '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
  );
  assert.equal(expiredParsed.hasError, true);
  assert.equal(expiredParsed.errorKind, 'expired');
  assert.equal(
    getFriendlyVerificationError(expiredParsed.errorKind),
    VERIFICATION_EXPIRED_MESSAGE
  );

  const invalidParsed = parseAuthCallbackParams('?error=server_error', '');
  assert.equal(invalidParsed.hasError, true);
  assert.equal(invalidParsed.errorKind, 'invalid');
  assert.equal(
    getFriendlyVerificationError(invalidParsed.errorKind),
    VERIFICATION_INVALID_MESSAGE
  );
});

test('auth error classifiers detect unverified, duplicate, and rate-limited responses', () => {
  assert.equal(isUnverifiedEmailError({ code: 'email_not_confirmed' }), true);
  assert.equal(isUnverifiedEmailError({ message: 'Email not confirmed' }), true);
  assert.equal(isUnverifiedEmailError({ message: 'Invalid login credentials' }), false);

  assert.equal(isDuplicateSignupError(null, []), true);
  assert.equal(isDuplicateSignupError({ code: 'user_already_exists' }, undefined), true);
  assert.equal(isDuplicateSignupError({ message: 'User already registered' }, undefined), true);
  assert.equal(isDuplicateSignupError({ message: 'Password too short' }, undefined), false);

  assert.equal(isRateLimitError({ status: 429 }), true);
  assert.equal(isRateLimitError({ code: 'over_email_send_rate_limit' }), true);
  assert.equal(isRateLimitError({ message: 'Invalid credentials' }), false);
});

test('isValidEmail and forgot-password helpers handle format and safe error classification', () => {
  assert.equal(isValidEmail('buyer@chembecars.zm'), true);
  assert.equal(isValidEmail('  buyer+1@example.com  '), true);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('user@domain'), false);
  assert.equal(isValidEmail('user@ domain.com'), false);

  assert.equal(isForgotPasswordTemporaryError({ status: 429 }), true);
  assert.equal(isForgotPasswordTemporaryError({ code: 'over_email_send_rate_limit' }), true);
  assert.equal(isForgotPasswordTemporaryError({ status: 503 }), true);
  assert.equal(isForgotPasswordTemporaryError({ name: 'AuthRetryableFetchError' }), true);
  assert.equal(isForgotPasswordTemporaryError({ message: 'Failed to fetch' }), true);
  assert.equal(isForgotPasswordTemporaryError({ message: 'User not found' }), false);
  assert.equal(isForgotPasswordTemporaryError({ status: 400 }), false);

  assert.equal(
    FORGOT_PASSWORD_SUCCESS_MESSAGE,
    "If an account exists for this email, we've sent password reset instructions."
  );
});

test('getFriendlyPasswordUpdateError maps Supabase errors without leaking raw text', () => {
  assert.deepEqual(getFriendlyPasswordUpdateError({ code: 'same_password' }), {
    kind: 'same_password',
    message: RESET_SAME_PASSWORD_MESSAGE,
  });
  assert.deepEqual(
    getFriendlyPasswordUpdateError({ message: 'New password should be different from the old password.' }),
    { kind: 'same_password', message: RESET_SAME_PASSWORD_MESSAGE }
  );
  assert.deepEqual(getFriendlyPasswordUpdateError({ code: 'weak_password' }), {
    kind: 'weak_password',
    message: RESET_WEAK_PASSWORD_MESSAGE,
  });
  assert.deepEqual(getFriendlyPasswordUpdateError({ name: 'AuthSessionMissingError' }), {
    kind: 'session_expired',
    message: RESET_INVALID_LINK_MESSAGE,
  });
  assert.equal(getFriendlyPasswordUpdateError({ status: 429 }).kind, 'rate_limit');

  const rawFallback = getFriendlyPasswordUpdateError({
    message: 'Internal database constraint xyz_secret_detail failed',
  });
  assert.equal(rawFallback.kind, 'generic');
  assert.equal(rawFallback.message, RESET_UPDATE_ERROR_MESSAGE);
  assert.equal(rawFallback.message.includes('xyz_secret_detail'), false);
});
