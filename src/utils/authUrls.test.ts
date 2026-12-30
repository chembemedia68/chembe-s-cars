import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAuthCallbackUrl,
  getFriendlyVerificationError,
  getResetPasswordUrl,
  getSafeAppOrigin,
  isDuplicateSignupError,
  isRateLimitError,
  isUnverifiedEmailError,
  parseAuthCallbackParams,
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
