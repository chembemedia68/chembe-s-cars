// Supabase Edge Function: send-notification
// Single server-side transactional email endpoint for chembe's cars ltd.
//
// Triggers supported:
//   1. Supabase Database Webhooks (POST with header x-webhook-secret matching EMAIL_WEBHOOK_SECRET)
//      - INSERT on reservations, test_drives, inquiries, sell_requests
//        -> sends Order/Booking Confirmed email to the customer/seller (when applicable)
//        -> sends Activity Notification email to active admins (excluding self-actions)
//      - UPDATE on sell_requests, test_drives, inquiries, reservations
//        -> sends Status Update email only on meaningful status changes
//   2. Controlled Admin Test (POST { mode: 'test', emailType: 'order_confirmed' | 'status_update' | 'activity', to?: string })
//      - Requires a valid Supabase Auth JWT belonging to an active admin.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   - RESEND_API_KEY (already set)
//   - EMAIL_WEBHOOK_SECRET (create a random string; use the same value in Database Webhook headers)
//   - SITE_URL (optional non-secret URL, defaults to https://chembe-s-cars.vercel.app)
//   - SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY (automatically injected by Supabase Edge Functions)

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  FALLBACK_ADMIN_RECIPIENTS,
  createServiceRoleClient,
  getSiteUrl,
  lookupActiveAdmins,
  lookupUserEmailById,
  sendTransactionalEmail,
} from '../_shared/resend.ts';
import {
  type EmailDetailRow,
  type StatusTableName,
  type TransactionalEmailType,
  buildActivityEmail,
  buildConfirmedEmail,
  buildEventKey,
  buildStatusUpdateEmail,
  formatZmw,
  getMeaningfulStatusTransition,
  isSelfAction,
  isValidEmailAddress,
  normalizeEmail,
} from '../_shared/templates.ts';

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: Record<string, unknown> | null;
  old_record?: Record<string, unknown> | null;
}

function getCorsHeaders(req: Request, siteUrl: string): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  let allowedOrigin = siteUrl;
  if (origin) {
    try {
      const parsed = new URL(origin);
      const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      const isSameSite = parsed.origin === siteUrl;
      const isRunApp = parsed.hostname.endsWith('.run.app');
      const isVercel = parsed.hostname === 'chembe-s-cars.vercel.app';
      if (isSameSite || isLocal || isRunApp || isVercel) {
        allowedOrigin = parsed.origin;
      }
    } catch {
      // keep default allowedOrigin
    }
  }
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-webhook-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function constantTimeEquals(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function resolveRecordRecipient(
  adminClient: SupabaseClient | null,
  record: Record<string, unknown>,
  directEmailField: string,
  directNameField: string
): Promise<{ userId: string | null; email: string; name: string } | null> {
  const userId = typeof record.user_id === 'string' && record.user_id.trim() ? record.user_id.trim() : null;
  const rawDirectEmail = record[directEmailField];
  const fallbackName = String(record[directNameField] ?? '').trim();

  if (isValidEmailAddress(rawDirectEmail)) {
    return {
      userId,
      email: normalizeEmail(rawDirectEmail),
      name: fallbackName,
    };
  }

  const fromUser = await lookupUserEmailById(adminClient, userId);
  if (fromUser) {
    return {
      userId: fromUser.userId,
      email: fromUser.email,
      name: fallbackName || fromUser.name,
    };
  }

  return null;
}

function formatVehiclesSummary(rawVehicles: unknown): string {
  if (!Array.isArray(rawVehicles) || rawVehicles.length === 0) return 'Vehicle hold';
  const titles = rawVehicles
    .map((item) => {
      const rec = item as Record<string, unknown>;
      return String(rec.title ?? rec.id ?? '').trim();
    })
    .filter(Boolean);
  return titles.length > 0 ? titles.join(', ') : 'Vehicle hold';
}

function formatYardsSummary(rawVehicles: unknown): string {
  if (!Array.isArray(rawVehicles) || rawVehicles.length === 0) return '';
  const yards = Array.from(
    new Set(
      rawVehicles
        .map((item) => String((item as Record<string, unknown>).yard ?? '').trim())
        .filter(Boolean)
    )
  );
  return yards.join(', ');
}

async function handleInsertWebhook(
  adminClient: SupabaseClient | null,
  table: string,
  record: Record<string, unknown>,
  siteUrl: string
) {
  const results: Array<Record<string, unknown>> = [];
  const actorUserId = typeof record.user_id === 'string' ? record.user_id : null;
  const admins = await lookupActiveAdmins(adminClient);

  if (table === 'reservations') {
    const reference = String(record.reference ?? '').trim();
    if (!reference) return { skipped: true, reason: 'Missing reservation reference' };

    const depositMethod = String(record.deposit_method ?? 'none').toLowerCase();
    const depositStatus = String(record.deposit_status ?? 'none').toLowerCase();
    const vehiclesSummary = formatVehiclesSummary(record.vehicles);
    const yardsSummary = formatYardsSummary(record.vehicles);
    const totalLabel = formatZmw(record.total_zmw);
    const holdUntil = String(record.hold_until ?? '').trim();
    const customerName = String(record.customer_name ?? 'Buyer').trim();
    const depositRef = typeof record.deposit_reference === 'string' ? record.deposit_reference.trim() : '';

    const recipient = await resolveRecordRecipient(
      adminClient,
      record,
      'customer_email',
      'customer_name'
    );

    // Wait for verified payment before sending "Reservation Confirmed" on Lenco deposits.
    const shouldConfirmCustomer =
      depositMethod !== 'lenco' || depositStatus === 'confirmed';

    const depositDisplay =
      depositMethod === 'none'
        ? 'Pay after inspection (Free 48-hour hold)'
        : depositStatus === 'confirmed'
          ? `${depositMethod.toUpperCase()} deposit confirmed`
          : `${depositMethod.toUpperCase()} deposit pending verification`;

    const details: EmailDetailRow[] = [
      { label: 'Reference', value: reference },
      { label: 'Vehicle(s)', value: vehiclesSummary },
      { label: 'Total', value: totalLabel },
      ...(yardsSummary ? [{ label: 'Yard', value: yardsSummary }] : []),
      ...(holdUntil ? [{ label: 'Hold Until', value: holdUntil }] : []),
      { label: 'Deposit', value: depositDisplay },
      ...(depositRef ? [{ label: 'Deposit Ref', value: depositRef }] : []),
    ];

    if (recipient && shouldConfirmCustomer) {
      const rendered = buildConfirmedEmail({
        kind: 'reservation',
        reference,
        recipientName: recipient.name,
        headline:
          depositMethod !== 'none' && depositStatus !== 'confirmed'
            ? 'Your vehicle hold is saved (deposit pending)'
            : 'Your vehicle reservation is confirmed',
        summary:
          depositMethod !== 'none' && depositStatus !== 'confirmed'
            ? 'We have reserved your request while our Lusaka desk verifies your deposit reference.'
            : 'We have recorded your reservation and locked your selected vehicle(s) for inspection.',
        details,
        note: 'Our team will contact you during showroom hours (Mon–Sat, 08:00–17:30) to arrange viewing or delivery.',
        cta: { label: 'Browse Inventory', href: `${siteUrl}/#fleet` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['order_confirmed', 'reservations', reference]),
        emailType: 'order_confirmed',
        sourceTable: 'reservations',
        sourceId: reference,
        to: recipient.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'customer', emailType: 'order_confirmed', ...sendRes });
    }

    for (const admin of admins) {
      if (
        isSelfAction({
          actorUserId,
          actorEmail: recipient?.email ?? null,
          recipientUserId: admin.userId,
          recipientEmail: admin.email,
        })
      ) {
        continue;
      }

      const rendered = buildActivityEmail({
        actorLabel: customerName,
        actionSummary:
          depositMethod === 'lenco' && depositStatus === 'pending'
            ? 'created a vehicle reservation with a pending Lenco deposit'
            : 'created a new vehicle reservation',
        itemLabel: vehiclesSummary,
        reference,
        details: [
          { label: 'Total', value: totalLabel },
          ...(yardsSummary ? [{ label: 'Yard', value: yardsSummary }] : []),
          { label: 'Deposit', value: depositDisplay },
          ...(recipient ? [{ label: 'Customer Email', value: recipient.email }] : []),
        ],
        cta: { label: 'Open Admin Console', href: `${siteUrl}/#admin` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['activity', 'reservations', reference, admin.email]),
        emailType: 'activity',
        sourceTable: 'reservations',
        sourceId: reference,
        to: admin.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'admin', emailType: 'activity', ...sendRes });
    }

    return { ok: true, results };
  }

  if (table === 'test_drives') {
    const id = String(record.id ?? '').trim();
    if (!id) return { skipped: true, reason: 'Missing test drive id' };

    const vehicleTitle = String(record.vehicle_title ?? 'Vehicle').trim();
    const yard = String(record.yard ?? 'Lusaka').trim();
    const date = String(record.date ?? '').trim();
    const timeSlot = String(record.time_slot ?? '').trim();
    const name = String(record.name ?? 'Buyer').trim();
    const phone = String(record.phone ?? '').trim();
    const notes = typeof record.notes === 'string' ? record.notes.trim() : '';

    const recipient = await resolveRecordRecipient(adminClient, record, 'customer_email', 'name');

    const details: EmailDetailRow[] = [
      { label: 'Reference', value: id },
      { label: 'Vehicle', value: vehicleTitle },
      { label: 'Yard', value: yard },
      ...(date || timeSlot ? [{ label: 'Date & Time', value: `${date} ${timeSlot}`.trim() }] : []),
      ...(phone ? [{ label: 'Phone', value: phone }] : []),
      ...(notes ? [{ label: 'Notes', value: notes }] : []),
    ];

    if (recipient) {
      const rendered = buildConfirmedEmail({
        kind: 'test_drive',
        reference: id,
        recipientName: recipient.name,
        headline: 'Your test drive is booked',
        summary: `We look forward to hosting your viewing at our ${yard} yard.`,
        details,
        cta: { label: 'View Inventory', href: `${siteUrl}/#fleet` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['order_confirmed', 'test_drives', id]),
        emailType: 'order_confirmed',
        sourceTable: 'test_drives',
        sourceId: id,
        to: recipient.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'customer', emailType: 'order_confirmed', ...sendRes });
    }

    for (const admin of admins) {
      if (
        isSelfAction({
          actorUserId,
          actorEmail: recipient?.email ?? null,
          recipientUserId: admin.userId,
          recipientEmail: admin.email,
        })
      ) {
        continue;
      }

      const rendered = buildActivityEmail({
        actorLabel: name,
        actionSummary: 'booked a test drive',
        itemLabel: vehicleTitle,
        reference: id,
        details: [
          { label: 'Yard', value: yard },
          ...(date || timeSlot ? [{ label: 'Date & Time', value: `${date} ${timeSlot}`.trim() }] : []),
          ...(phone ? [{ label: 'Phone', value: phone }] : []),
        ],
        cta: { label: 'Open Admin Console', href: `${siteUrl}/#admin` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['activity', 'test_drives', id, admin.email]),
        emailType: 'activity',
        sourceTable: 'test_drives',
        sourceId: id,
        to: admin.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'admin', emailType: 'activity', ...sendRes });
    }

    return { ok: true, results };
  }

  if (table === 'sell_requests') {
    const id = String(record.id ?? '').trim();
    if (!id) return { skipped: true, reason: 'Missing sell request id' };

    const vehicleLabel = [record.year, record.make, record.model].filter(Boolean).join(' ').trim() || 'Vehicle';
    const sellerName = String(record.seller_name ?? 'Seller').trim();
    const sellerPhone = String(record.seller_phone ?? '').trim();
    const yard = String(record.yard ?? 'Lusaka').trim();
    const askingPrice = formatZmw(record.asking_price_zmw);
    const mileage = Number.isFinite(Number(record.mileage_km))
      ? `${Math.round(Number(record.mileage_km)).toLocaleString('en-US')} km`
      : '';

    const recipient = await resolveRecordRecipient(adminClient, record, 'seller_email', 'seller_name');

    const details: EmailDetailRow[] = [
      { label: 'Request ID', value: id },
      { label: 'Vehicle', value: vehicleLabel },
      { label: 'Yard', value: yard },
      { label: 'Asking Price', value: askingPrice },
      ...(mileage ? [{ label: 'Mileage', value: mileage }] : []),
      ...(sellerPhone ? [{ label: 'Phone', value: sellerPhone }] : []),
    ];

    if (recipient) {
      const rendered = buildConfirmedEmail({
        kind: 'sell_request',
        reference: id,
        recipientName: recipient.name,
        headline: 'We received your Sell Your Car request',
        summary: 'Our team is reviewing your vehicle details and will email you when the status changes.',
        details,
        cta: { label: 'Visit Storefront', href: siteUrl },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['order_confirmed', 'sell_requests', id]),
        emailType: 'order_confirmed',
        sourceTable: 'sell_requests',
        sourceId: id,
        to: recipient.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'customer', emailType: 'order_confirmed', ...sendRes });
    }

    for (const admin of admins) {
      if (
        isSelfAction({
          actorUserId,
          actorEmail: recipient?.email ?? null,
          recipientUserId: admin.userId,
          recipientEmail: admin.email,
        })
      ) {
        continue;
      }

      const rendered = buildActivityEmail({
        actorLabel: sellerName,
        actionSummary: 'submitted a Sell Your Car request',
        itemLabel: vehicleLabel,
        reference: id,
        details: [
          { label: 'Yard', value: yard },
          { label: 'Asking Price', value: askingPrice },
          ...(sellerPhone ? [{ label: 'Phone', value: sellerPhone }] : []),
        ],
        cta: { label: 'Review in Admin Console', href: `${siteUrl}/#admin` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['activity', 'sell_requests', id, admin.email]),
        emailType: 'activity',
        sourceTable: 'sell_requests',
        sourceId: id,
        to: admin.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'admin', emailType: 'activity', ...sendRes });
    }

    return { ok: true, results };
  }

  if (table === 'inquiries') {
    const id = String(record.id ?? '').trim();
    if (!id) return { skipped: true, reason: 'Missing inquiry id' };

    const name = String(record.name ?? 'Customer').trim();
    const phone = String(record.phone ?? '').trim();
    const message = String(record.message ?? '').trim();
    const vehicleId = typeof record.vehicle_id === 'string' ? record.vehicle_id.trim() : '';
    const yard = typeof record.yard === 'string' ? record.yard.trim() : '';

    const recipient = await resolveRecordRecipient(adminClient, record, 'customer_email', 'name');

    const details: EmailDetailRow[] = [
      { label: 'Inquiry ID', value: id },
      ...(vehicleId ? [{ label: 'Vehicle Ref', value: vehicleId }] : []),
      ...(yard ? [{ label: 'Yard', value: yard }] : []),
      ...(phone ? [{ label: 'Phone', value: phone }] : []),
      ...(message ? [{ label: 'Message', value: message.slice(0, 400) }] : []),
    ];

    if (recipient) {
      const rendered = buildConfirmedEmail({
        kind: 'inquiry',
        reference: id,
        recipientName: recipient.name,
        headline: 'We received your inquiry',
        summary: 'A sales specialist will respond during showroom hours (Mon–Sat, 08:00–17:30).',
        details,
        cta: { label: 'Browse Inventory', href: `${siteUrl}/#fleet` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['order_confirmed', 'inquiries', id]),
        emailType: 'order_confirmed',
        sourceTable: 'inquiries',
        sourceId: id,
        to: recipient.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'customer', emailType: 'order_confirmed', ...sendRes });
    }

    for (const admin of admins) {
      if (
        isSelfAction({
          actorUserId,
          actorEmail: recipient?.email ?? null,
          recipientUserId: admin.userId,
          recipientEmail: admin.email,
        })
      ) {
        continue;
      }

      const rendered = buildActivityEmail({
        actorLabel: name,
        actionSummary: 'sent a new customer inquiry',
        itemLabel: vehicleId ? `Vehicle ${vehicleId}` : 'General Inquiry',
        reference: id,
        details: [
          ...(phone ? [{ label: 'Phone', value: phone }] : []),
          ...(message ? [{ label: 'Message', value: message.slice(0, 400) }] : []),
        ],
        cta: { label: 'Open Admin Console', href: `${siteUrl}/#admin` },
        siteUrl,
      });

      const sendRes = await sendTransactionalEmail({
        eventKey: buildEventKey(['activity', 'inquiries', id, admin.email]),
        emailType: 'activity',
        sourceTable: 'inquiries',
        sourceId: id,
        to: admin.email,
        rendered,
        adminClient,
      });
      results.push({ target: 'admin', emailType: 'activity', ...sendRes });
    }

    return { ok: true, results };
  }

  return { skipped: true, reason: `Unsupported table for INSERT: ${table}` };
}

async function handleUpdateWebhook(
  adminClient: SupabaseClient | null,
  table: string,
  record: Record<string, unknown>,
  oldRecord: Record<string, unknown>,
  siteUrl: string
) {
  if (
    table !== 'sell_requests' &&
    table !== 'test_drives' &&
    table !== 'inquiries' &&
    table !== 'reservations'
  ) {
    return { skipped: true, reason: `Unsupported table for UPDATE: ${table}` };
  }

  const typedTable = table as StatusTableName;
  const isReservation = typedTable === 'reservations';
  const prevStatus = isReservation ? oldRecord.deposit_status : oldRecord.status;
  const nextStatus = isReservation ? record.deposit_status : record.status;

  const transition = getMeaningfulStatusTransition(typedTable, prevStatus, nextStatus);
  if (!transition) {
    return { skipped: true, reason: 'Status unchanged or not an email-worthy transition' };
  }

  const sourceId = isReservation
    ? String(record.reference ?? '').trim()
    : String(record.id ?? '').trim();
  if (!sourceId) {
    return { skipped: true, reason: 'Missing record identifier' };
  }

  let recipient: { userId: string | null; email: string; name: string } | null = null;
  let kindLabel = 'Request';
  let itemLabel = sourceId;
  let extraDetails: EmailDetailRow[] = [];
  let cta: { label: string; href: string } | undefined;

  if (typedTable === 'sell_requests') {
    kindLabel = 'Sell Request';
    itemLabel = [record.year, record.make, record.model].filter(Boolean).join(' ').trim() || sourceId;
    recipient = await resolveRecordRecipient(adminClient, record, 'seller_email', 'seller_name');
    if (record.yard) extraDetails.push({ label: 'Yard', value: String(record.yard) });
    if (record.published_vehicle_id) {
      extraDetails.push({ label: 'Listing ID', value: String(record.published_vehicle_id) });
    }
    cta =
      transition.next === 'approved'
        ? { label: 'View Live Inventory', href: `${siteUrl}/#fleet` }
        : { label: 'Contact Our Team', href: `${siteUrl}/#contact` };
  } else if (typedTable === 'test_drives') {
    kindLabel = 'Test Drive';
    itemLabel = String(record.vehicle_title ?? sourceId).trim();
    recipient = await resolveRecordRecipient(adminClient, record, 'customer_email', 'name');
    if (record.yard) extraDetails.push({ label: 'Yard', value: String(record.yard) });
    if (record.date || record.time_slot) {
      extraDetails.push({
        label: 'Scheduled',
        value: `${String(record.date ?? '')} ${String(record.time_slot ?? '')}`.trim(),
      });
    }
    cta = { label: 'Browse Inventory', href: `${siteUrl}/#fleet` };
  } else if (typedTable === 'inquiries') {
    kindLabel = 'Inquiry';
    itemLabel = record.vehicle_id ? `Vehicle ${String(record.vehicle_id)}` : 'General Inquiry';
    recipient = await resolveRecordRecipient(adminClient, record, 'customer_email', 'name');
    if (record.yard) extraDetails.push({ label: 'Yard', value: String(record.yard) });
    cta = { label: 'Contact Our Team', href: `${siteUrl}/#contact` };
  } else if (typedTable === 'reservations') {
    kindLabel = 'Reservation Deposit';
    itemLabel = formatVehiclesSummary(record.vehicles);
    recipient = await resolveRecordRecipient(adminClient, record, 'customer_email', 'customer_name');
    extraDetails = [
      { label: 'Total', value: formatZmw(record.total_zmw) },
      ...(record.deposit_reference
        ? [{ label: 'Deposit Ref', value: String(record.deposit_reference) }]
        : []),
      ...(record.hold_until ? [{ label: 'Hold Until', value: String(record.hold_until) }] : []),
    ];
    cta = { label: 'Browse Inventory', href: `${siteUrl}/#fleet` };
  }

  if (!recipient) {
    return { skipped: true, reason: 'No valid recipient email found on record or profile' };
  }

  const rendered = buildStatusUpdateEmail({
    kindLabel,
    reference: sourceId,
    recipientName: recipient.name,
    itemLabel,
    previousStatus: transition.prev || undefined,
    newStatus: transition.next,
    nextStep: transition.nextStep,
    details: extraDetails,
    cta,
    siteUrl,
  });

  const eventKey = buildEventKey([
    'status_update',
    typedTable,
    sourceId,
    transition.prev || 'initial',
    transition.next,
  ]);

  const sendRes = await sendTransactionalEmail({
    eventKey,
    emailType: 'status_update',
    sourceTable: typedTable,
    sourceId,
    to: recipient.email,
    rendered,
    adminClient,
  });

  return { ok: true, results: [sendRes] };
}

async function handleAdminTestSend(
  req: Request,
  adminClient: SupabaseClient | null,
  body: Record<string, unknown>,
  siteUrl: string,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!adminClient) {
    return jsonResponse(
      { ok: false, error: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required on the Edge Function.' },
      503,
      corsHeaders
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return jsonResponse({ ok: false, error: 'Missing Authorization bearer token.' }, 401, corsHeaders);
  }

  const { data: userData, error: authErr } = await adminClient.auth.getUser(token);
  const user = userData?.user;
  if (authErr || !user?.email) {
    return jsonResponse({ ok: false, error: 'Invalid or expired session token.' }, 401, corsHeaders);
  }

  const callerEmail = normalizeEmail(user.email);
  const { data: profile } = await adminClient
    .from('profiles')
    .select('role, status')
    .eq('user_id', user.id)
    .maybeSingle();

  const isFallbackAdmin = FALLBACK_ADMIN_RECIPIENTS.map(normalizeEmail).includes(callerEmail);
  const isDbAdmin = profile?.role === 'admin' && profile?.status === 'active';
  if (!isDbAdmin && !isFallbackAdmin) {
    return jsonResponse({ ok: false, error: 'Admin access required.' }, 403, corsHeaders);
  }

  const emailTypeRaw = String(body.emailType ?? 'order_confirmed');
  const emailType: TransactionalEmailType =
    emailTypeRaw === 'status_update' || emailTypeRaw === 'activity'
      ? emailTypeRaw
      : 'order_confirmed';

  const toEmail = isValidEmailAddress(body.to) ? normalizeEmail(body.to) : callerEmail;
  // Restrict test sends strictly to the signed-in admin's own address or listed admin addresses
  const allowedTargets = new Set([
    callerEmail,
    ...FALLBACK_ADMIN_RECIPIENTS.map(normalizeEmail),
  ]);
  if (!allowedTargets.has(toEmail)) {
    return jsonResponse(
      { ok: false, error: 'Test emails may only be sent to your own admin email address.' },
      403,
      corsHeaders
    );
  }

  const rendered =
    emailType === 'status_update'
      ? buildStatusUpdateEmail({
          kindLabel: 'Sell Request',
          reference: 'TEST-SELL-001',
          recipientName: 'Chembe Admin',
          itemLabel: '2022 Toyota Hilux GD-6',
          previousStatus: 'pending',
          newStatus: 'approved',
          nextStep: 'Your vehicle request has been approved (controlled test email).',
          details: [{ label: 'Yard', value: 'Lusaka' }],
          cta: { label: 'View Live Inventory', href: `${siteUrl}/#fleet` },
          siteUrl,
        })
      : emailType === 'activity'
        ? buildActivityEmail({
            actorLabel: 'Sample Buyer',
            actionSummary: 'triggered a controlled activity notification test',
            itemLabel: '2022 Toyota Hilux GD-6',
            reference: 'TEST-ACT-001',
            details: [{ label: 'Yard', value: 'Lusaka' }],
            cta: { label: 'Open Admin Console', href: `${siteUrl}/#admin` },
            siteUrl,
          })
        : buildConfirmedEmail({
            kind: 'reservation',
            reference: 'TEST-CHM-001',
            recipientName: 'Chembe Admin',
            headline: 'Controlled test reservation confirmed',
            summary: 'This is a single controlled test email verifying Resend delivery.',
            details: [
              { label: 'Reference', value: 'TEST-CHM-001' },
              { label: 'Vehicle(s)', value: '2022 Toyota Hilux GD-6' },
              { label: 'Total', value: formatZmw(795000) },
              { label: 'Yard', value: 'Lusaka' },
            ],
            cta: { label: 'Browse Inventory', href: `${siteUrl}/#fleet` },
            siteUrl,
          });

  const eventKey = buildEventKey(['admin_test', emailType, user.id, Date.now()]);
  const sendRes = await sendTransactionalEmail({
    eventKey,
    emailType,
    sourceTable: 'admin_test',
    sourceId: eventKey,
    to: toEmail,
    rendered,
    adminClient,
  });

  return jsonResponse({ ...sendRes, emailType, to: toEmail }, sendRes.ok ? 200 : 502, corsHeaders);
}

serve(async (req) => {
  const siteUrl = getSiteUrl();
  const corsHeaders = getCorsHeaders(req, siteUrl);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }

  const adminClient = createServiceRoleClient();

  // Route 1: Admin-only controlled test send
  if (body.mode === 'test') {
    return handleAdminTestSend(req, adminClient, body, siteUrl, corsHeaders);
  }

  // Route 2: Supabase Database Webhook (INSERT / UPDATE)
  const webhookPayload = body as WebhookPayload;
  if (
    (webhookPayload.type === 'INSERT' || webhookPayload.type === 'UPDATE') &&
    typeof webhookPayload.table === 'string' &&
    webhookPayload.record &&
    typeof webhookPayload.record === 'object'
  ) {
    const expectedSecret = Deno.env.get('EMAIL_WEBHOOK_SECRET')?.trim() ?? '';
    if (!expectedSecret) {
      console.error('[email] EMAIL_WEBHOOK_SECRET is not configured.');
      return jsonResponse(
        { ok: false, error: 'EMAIL_WEBHOOK_SECRET is not configured on this Edge Function.' },
        503,
        corsHeaders
      );
    }

    const receivedSecret = req.headers.get('x-webhook-secret')?.trim() ?? '';
    if (!constantTimeEquals(receivedSecret, expectedSecret)) {
      return jsonResponse({ ok: false, error: 'Unauthorized webhook request.' }, 401, corsHeaders);
    }

    try {
      const outcome =
        webhookPayload.type === 'INSERT'
          ? await handleInsertWebhook(adminClient, webhookPayload.table, webhookPayload.record, siteUrl)
          : await handleUpdateWebhook(
              adminClient,
              webhookPayload.table,
              webhookPayload.record,
              (webhookPayload.old_record ?? {}) as Record<string, unknown>,
              siteUrl
            );

      // Always acknowledge authenticated webhooks with 200 so a failed email does not trigger retries.
      return jsonResponse({ acknowledged: true, ...outcome }, 200, corsHeaders);
    } catch (err) {
      console.error('[email] Unhandled webhook error:', String(err));
      return jsonResponse({ acknowledged: true, ok: false, error: 'Email processing failed' }, 200, corsHeaders);
    }
  }

  return jsonResponse(
    { ok: false, error: 'Unsupported payload. Use a Database Webhook or admin mode="test".' },
    400,
    corsHeaders
  );
});
