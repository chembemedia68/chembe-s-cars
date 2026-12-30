import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildActivityEmail,
  buildConfirmedEmail,
  buildEventKey,
  buildStatusUpdateEmail,
  escapeHtml,
  getMeaningfulStatusTransition,
  isSelfAction,
  isValidEmailAddress,
  sanitizeHref,
  sanitizeSiteUrl,
} from './templates.ts';

test('escapeHtml neutralizes HTML and quotes', () => {
  assert.equal(
    escapeHtml(`<script>alert("x'&")</script>`),
    '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;'
  );
});

test('sanitizeSiteUrl and sanitizeHref block javascript and data URLs', () => {
  assert.equal(sanitizeSiteUrl('javascript:alert(1)'), 'https://chembe-s-cars.vercel.app');
  assert.equal(sanitizeSiteUrl('https://chembe-s-cars.vercel.app/some/path'), 'https://chembe-s-cars.vercel.app');
  assert.equal(sanitizeHref('javascript:alert(1)', 'https://chembe-s-cars.vercel.app'), null);
  assert.equal(sanitizeHref('data:text/html,hi', 'https://chembe-s-cars.vercel.app'), null);
  assert.equal(
    sanitizeHref('/#fleet', 'https://chembe-s-cars.vercel.app'),
    'https://chembe-s-cars.vercel.app/#fleet'
  );
});

test('isValidEmailAddress rejects fallback placeholder strings', () => {
  assert.equal(isValidEmailAddress('Walk-in Online Hold'), false);
  assert.equal(isValidEmailAddress(''), false);
  assert.equal(isValidEmailAddress('buyer@example.com'), true);
});

test('isSelfAction prevents notifying users about their own actions', () => {
  assert.equal(isSelfAction({ actorUserId: 'u1', recipientUserId: 'u1' }), true);
  assert.equal(
    isSelfAction({ actorEmail: 'Admin@Example.com', recipientEmail: 'admin@example.com' }),
    true
  );
  assert.equal(
    isSelfAction({
      actorUserId: 'u1',
      actorEmail: 'buyer@example.com',
      recipientUserId: 'u2',
      recipientEmail: 'admin@example.com',
    }),
    false
  );
});

test('getMeaningfulStatusTransition filters no-op and non-email transitions', () => {
  assert.equal(getMeaningfulStatusTransition('sell_requests', 'pending', 'pending'), null);
  assert.equal(getMeaningfulStatusTransition('sell_requests', 'contacted', 'pending'), null);
  assert.equal(getMeaningfulStatusTransition('inquiries', 'contacted', 'new'), null);
  assert.equal(getMeaningfulStatusTransition('reservations', 'none', 'pending'), null);

  const approved = getMeaningfulStatusTransition('sell_requests', 'pending', 'approved');
  assert.ok(approved);
  assert.equal(approved.prev, 'pending');
  assert.equal(approved.next, 'approved');

  const depositConfirmed = getMeaningfulStatusTransition('reservations', 'pending', 'confirmed');
  assert.ok(depositConfirmed);
  assert.equal(depositConfirmed.next, 'confirmed');
});

test('buildEventKey normalizes parts deterministically', () => {
  assert.equal(
    buildEventKey(['status_update', 'sell_requests', 'SELL 101', 'pending', 'approved']),
    'status_update:sell_requests:sell-101:pending:approved'
  );
});

test('all 3 templates produce inline HTML, plain text, brand name, and escaped inputs', () => {
  const confirmed = buildConfirmedEmail({
    kind: 'reservation',
    reference: 'CHM-2026-1001',
    recipientName: 'Chanda <b>Mwansa</b>',
    headline: 'Your vehicle reservation is confirmed',
    summary: 'Locked for 48 hours.',
    details: [
      { label: 'Reference', value: 'CHM-2026-1001' },
      { label: 'Total', value: 'ZMW 795,000' },
    ],
    cta: { label: 'Browse Inventory', href: 'https://chembe-s-cars.vercel.app/#fleet' },
    siteUrl: 'https://chembe-s-cars.vercel.app',
  });
  assert.match(confirmed.subject, /CHM-2026-1001/);
  assert.match(confirmed.html, /chembe&#39;s cars ltd/);
  assert.match(confirmed.html, /#0B1F44/);
  assert.doesNotMatch(confirmed.html, /<b>Mwansa<\/b>/);
  assert.match(confirmed.text, /chembe's cars ltd/);

  const status = buildStatusUpdateEmail({
    kindLabel: 'Sell Request',
    reference: 'SELL-101',
    recipientName: 'Mutale',
    itemLabel: '2022 Toyota Hilux GD-6',
    previousStatus: 'pending',
    newStatus: 'approved',
    nextStep: 'Your vehicle is now live.',
    cta: { label: 'View Live Inventory', href: 'https://chembe-s-cars.vercel.app/#fleet' },
    siteUrl: 'https://chembe-s-cars.vercel.app',
  });
  assert.match(status.subject, /Approved/);
  assert.match(status.html, /Pending -&gt; Approved/);
  assert.match(status.text, /What happens next:/);

  const activity = buildActivityEmail({
    actorLabel: 'Bwalya',
    actionSummary: 'submitted a Sell Your Car request',
    itemLabel: '2021 Prado TX-L',
    reference: 'SELL-102',
    cta: { label: 'Open Admin Console', href: 'javascript:alert(1)' },
    siteUrl: 'https://chembe-s-cars.vercel.app',
  });
  assert.match(activity.subject, /SELL-102/);
  assert.doesNotMatch(activity.html, /javascript:/);
  assert.match(activity.text, /Bwalya submitted a Sell Your Car request/);
});
