// Pure, dependency-free transactional email templates & transition rules
// for chembe's cars ltd. Safe to import from both Deno Edge Functions and Node tests.

export type TransactionalEmailType = 'order_confirmed' | 'status_update' | 'activity';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface EmailButton {
  label: string;
  href: string;
}

export interface EmailDetailRow {
  label: string;
  value: string;
}

export interface OrderConfirmedInput {
  kind: 'reservation' | 'test_drive' | 'sell_request' | 'inquiry';
  reference: string;
  recipientName: string;
  headline: string;
  summary: string;
  details: EmailDetailRow[];
  note?: string;
  cta?: EmailButton;
  siteUrl: string;
}

export interface StatusUpdateInput {
  kindLabel: string;
  reference: string;
  recipientName: string;
  itemLabel: string;
  previousStatus?: string;
  newStatus: string;
  nextStep: string;
  details?: EmailDetailRow[];
  cta?: EmailButton;
  siteUrl: string;
}

export interface ActivityInput {
  actorLabel: string;
  actionSummary: string;
  itemLabel: string;
  reference?: string;
  details?: EmailDetailRow[];
  cta?: EmailButton;
  siteUrl: string;
}

const BRAND_NAME = "chembe's cars ltd";
const BRAND_NAVY = '#0B1F44';
const BRAND_GOLD = '#F5B82E';
const BRAND_GOLD_TEXT = '#241800';
const BRAND_BG = '#F6F7FA';
const BRAND_BORDER = '#E1E6EE';
const BRAND_TEXT = '#101828';
const BRAND_MUTED = '#4A5568';
const BRAND_EMERALD = '#0B6B3A';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeSiteUrl(rawUrl: string | undefined, fallback = 'https://chembe-s-cars.vercel.app'): string {
  const candidate = (rawUrl ?? '').trim();
  const value = candidate || fallback;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallback;
    }
    return parsed.origin;
  } catch {
    return fallback;
  }
}

export function sanitizeHref(rawHref: string | undefined, allowedOrigin: string): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, allowedOrigin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidEmailAddress(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return false;
  if (trimmed === 'walk-in online hold') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function formatZmw(amount: unknown): string {
  const num = Number(amount);
  if (!Number.isFinite(num) || num < 0) return 'ZMW 0';
  return `ZMW ${Math.round(num).toLocaleString('en-US')}`;
}

export function buildEventKey(parts: Array<string | number | null | undefined>): string {
  return parts
    .map((part) => String(part ?? '').trim().toLowerCase().replace(/[^a-z0-9._:@-]+/g, '-'))
    .filter(Boolean)
    .join(':');
}

export function isSelfAction(params: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  recipientUserId?: string | null;
  recipientEmail?: string | null;
}): boolean {
  const actorUid = params.actorUserId?.trim();
  const recipientUid = params.recipientUserId?.trim();
  if (actorUid && recipientUid && actorUid === recipientUid) {
    return true;
  }
  const actorEmail = isValidEmailAddress(params.actorEmail) ? normalizeEmail(params.actorEmail) : '';
  const recipientEmail = isValidEmailAddress(params.recipientEmail)
    ? normalizeEmail(params.recipientEmail)
    : '';
  return Boolean(actorEmail && recipientEmail && actorEmail === recipientEmail);
}

export type StatusTableName = 'sell_requests' | 'test_drives' | 'inquiries' | 'reservations';

const MEANINGFUL_TRANSITIONS: Record<StatusTableName, Record<string, string>> = {
  sell_requests: {
    contacted:
      'Our team has reviewed your vehicle details and reached out to arrange the next inspection step.',
    approved:
      'Your vehicle request has been approved and published on our live inventory for buyers across Zambia.',
    declined:
      'We are unable to list this vehicle right now. Reply to this email or contact our team if you would like to resubmit later.',
  },
  test_drives: {
    completed:
      'Thank you for visiting our yard. Reply or contact our team anytime if you would like to reserve the vehicle or request ZRA/RTSA details.',
    canceled:
      'This test drive booking has been canceled. You can request a new date or yard visit whenever it suits you.',
  },
  inquiries: {
    contacted:
      'A sales specialist has picked up your inquiry and will follow up with the details you requested.',
    resolved:
      'Your inquiry has been marked resolved. Let us know if there is anything else we can help with.',
  },
  reservations: {
    confirmed:
      'Your 10% hold deposit has been verified. Our Lusaka desk will confirm your inspection and handover schedule.',
  },
};

export function getMeaningfulStatusTransition(
  table: StatusTableName,
  previousStatus: unknown,
  nextStatus: unknown
): { prev: string; next: string; nextStep: string } | null {
  const prev = String(previousStatus ?? '').trim().toLowerCase();
  const next = String(nextStatus ?? '').trim().toLowerCase();
  if (!next || prev === next) return null;
  const nextStep = MEANINGFUL_TRANSITIONS[table]?.[next];
  if (!nextStep) return null;
  return { prev, next, nextStep };
}

function renderEmailShell(params: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  cta?: EmailButton;
  siteUrl: string;
}): string {
  const safeOrigin = sanitizeSiteUrl(params.siteUrl);
  const logoUrl = safeOrigin.startsWith('https://')
    ? `${safeOrigin}/assets/aistudio/c9c73a36-96dc-4a14-80dc-987914c85b42_4fb4c84c.png`
    : null;
  const safeCtaHref = params.cta ? sanitizeHref(params.cta.href, safeOrigin) : null;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${BRAND_BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND_TEXT};">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:${BRAND_BG};padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background-color:#FFFFFF;border:1px solid ${BRAND_BORDER};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:${BRAND_NAVY};padding:20px 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="vertical-align:middle;">
                    ${
                      logoUrl
                        ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(BRAND_NAME)}" height="36" style="display:block;height:36px;width:auto;border:0;background:#FFFFFF;border-radius:6px;padding:3px 6px;margin-bottom:10px;" />`
                        : ''
                    }
                    <div style="font-size:16px;font-weight:700;letter-spacing:0.01em;color:#FFFFFF;margin:0;">${escapeHtml(BRAND_NAME)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 20px 24px;">
              <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${BRAND_EMERALD};">${escapeHtml(params.eyebrow)}</p>
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.25;font-weight:700;color:${BRAND_NAVY};">${escapeHtml(params.title)}</h1>
              ${params.bodyHtml}
              ${
                safeCtaHref && params.cta
                  ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 6px 0;">
                      <tr>
                        <td style="background-color:${BRAND_GOLD};border-radius:8px;">
                          <a href="${escapeHtml(safeCtaHref)}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:${BRAND_GOLD_TEXT};text-decoration:none;border-radius:8px;">${escapeHtml(params.cta.label)}</a>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;border-top:1px solid ${BRAND_BORDER};background-color:#FAFBFD;font-size:12px;line-height:1.5;color:${BRAND_MUTED};">
              <div style="font-weight:600;color:${BRAND_NAVY};">${escapeHtml(BRAND_NAME)}</div>
              <div>Lusaka · Kitwe · Ndola, Zambia · +260 767486515 · sales@chembecars.zm</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderDetailsHtml(details: EmailDetailRow[]): string {
  const rows = details.filter((d) => d.value.trim().length > 0);
  if (rows.length === 0) return '';
  const trs = rows
    .map(
      (row, idx) => `<tr>
        <td style="padding:9px 12px;font-size:13px;color:${BRAND_MUTED};border-top:${idx === 0 ? 'none' : `1px solid ${BRAND_BORDER}`};width:40%;vertical-align:top;">${escapeHtml(row.label)}</td>
        <td style="padding:9px 12px;font-size:13px;font-weight:600;color:${BRAND_TEXT};border-top:${idx === 0 ? 'none' : `1px solid ${BRAND_BORDER}`};vertical-align:top;">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:18px 0;border:1px solid ${BRAND_BORDER};border-radius:8px;border-collapse:separate;background-color:#FAFBFD;">${trs}</table>`;
}

function renderDetailsText(details: EmailDetailRow[]): string {
  return details
    .filter((d) => d.value.trim().length > 0)
    .map((d) => `- ${d.label}: ${d.value}`)
    .join('\n');
}

// -----------------------------------------------------------------------------
// Template 1: Order or booking confirmed
// -----------------------------------------------------------------------------
export function buildConfirmedEmail(input: OrderConfirmedInput): RenderedEmail {
  const safeOrigin = sanitizeSiteUrl(input.siteUrl);
  const safeCta = input.cta ? sanitizeHref(input.cta.href, safeOrigin) : null;
  const greeting = input.recipientName.trim() ? `Hello ${input.recipientName.trim()},` : 'Hello,';

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.55;color:${BRAND_TEXT};">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.55;color:${BRAND_MUTED};">${escapeHtml(input.summary)}</p>
    ${renderDetailsHtml(input.details)}
    ${
      input.note
        ? `<p style="margin:12px 0 0 0;font-size:13px;line-height:1.5;color:${BRAND_MUTED};">${escapeHtml(input.note)}</p>`
        : ''
    }
  `;

  const eyebrowMap: Record<OrderConfirmedInput['kind'], string> = {
    reservation: 'Reservation Confirmed',
    test_drive: 'Test Drive Confirmed',
    sell_request: 'Sell Request Received',
    inquiry: 'Inquiry Received',
  };

  const subject = `${eyebrowMap[input.kind]} — ${input.reference}`;
  const html = renderEmailShell({
    eyebrow: eyebrowMap[input.kind],
    title: input.headline,
    bodyHtml,
    cta: input.cta,
    siteUrl: safeOrigin,
  });

  const textParts = [
    BRAND_NAME,
    `${eyebrowMap[input.kind]}: ${input.headline}`,
    '',
    greeting,
    input.summary,
    '',
    renderDetailsText(input.details),
    ...(input.note ? ['', input.note] : []),
    ...(safeCta && input.cta ? ['', `${input.cta.label}: ${safeCta}`] : []),
    '',
    'Lusaka · Kitwe · Ndola, Zambia | +260 767486515 | sales@chembecars.zm',
  ];

  return { subject, html, text: textParts.join('\n') };
}

// -----------------------------------------------------------------------------
// Template 2: Status update
// -----------------------------------------------------------------------------
export function buildStatusUpdateEmail(input: StatusUpdateInput): RenderedEmail {
  const safeOrigin = sanitizeSiteUrl(input.siteUrl);
  const safeCta = input.cta ? sanitizeHref(input.cta.href, safeOrigin) : null;
  const greeting = input.recipientName.trim() ? `Hello ${input.recipientName.trim()},` : 'Hello,';
  const formatStatus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const statusLine = input.previousStatus
    ? `${formatStatus(input.previousStatus)} -> ${formatStatus(input.newStatus)}`
    : formatStatus(input.newStatus);

  const rows: EmailDetailRow[] = [
    { label: 'Reference', value: input.reference },
    { label: 'Item', value: input.itemLabel },
    { label: 'Status', value: statusLine },
    ...(input.details ?? []),
  ];

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.55;color:${BRAND_TEXT};">${escapeHtml(greeting)}</p>
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.55;color:${BRAND_MUTED};">Your ${escapeHtml(input.kindLabel.toLowerCase())} status is now <strong style="color:${BRAND_NAVY};">${escapeHtml(formatStatus(input.newStatus))}</strong>.</p>
    ${renderDetailsHtml(rows)}
    <p style="margin:12px 0 0 0;font-size:14px;line-height:1.55;color:${BRAND_TEXT};"><strong>What happens next:</strong> ${escapeHtml(input.nextStep)}</p>
  `;

  const subject = `${input.kindLabel} Update (${formatStatus(input.newStatus)}) — ${input.reference}`;
  const html = renderEmailShell({
    eyebrow: 'Status Update',
    title: `${input.kindLabel} is now ${formatStatus(input.newStatus)}`,
    bodyHtml,
    cta: input.cta,
    siteUrl: safeOrigin,
  });

  const textParts = [
    BRAND_NAME,
    `Status Update: ${input.kindLabel} is now ${formatStatus(input.newStatus)}`,
    '',
    greeting,
    `Your ${input.kindLabel.toLowerCase()} status changed to ${formatStatus(input.newStatus)}.`,
    '',
    renderDetailsText(rows),
    '',
    `What happens next: ${input.nextStep}`,
    ...(safeCta && input.cta ? ['', `${input.cta.label}: ${safeCta}`] : []),
    '',
    'Lusaka · Kitwe · Ndola, Zambia | +260 767486515 | sales@chembecars.zm',
  ];

  return { subject, html, text: textParts.join('\n') };
}

// -----------------------------------------------------------------------------
// Template 3: Activity notification
// -----------------------------------------------------------------------------
export function buildActivityEmail(input: ActivityInput): RenderedEmail {
  const safeOrigin = sanitizeSiteUrl(input.siteUrl);
  const safeCta = input.cta ? sanitizeHref(input.cta.href, safeOrigin) : null;

  const rows: EmailDetailRow[] = [
    ...(input.reference ? [{ label: 'Reference', value: input.reference }] : []),
    { label: 'Item', value: input.itemLabel },
    { label: 'By', value: input.actorLabel },
    ...(input.details ?? []),
  ];

  const bodyHtml = `
    <p style="margin:0 0 12px 0;font-size:15px;line-height:1.55;color:${BRAND_TEXT};"><strong>${escapeHtml(input.actorLabel)}</strong> ${escapeHtml(input.actionSummary)}.</p>
    ${renderDetailsHtml(rows)}
  `;

  const subject = input.reference
    ? `Activity: ${input.itemLabel} (${input.reference})`
    : `Activity: ${input.itemLabel}`;

  const html = renderEmailShell({
    eyebrow: 'Activity Notification',
    title: input.itemLabel,
    bodyHtml,
    cta: input.cta,
    siteUrl: safeOrigin,
  });

  const textParts = [
    BRAND_NAME,
    `Activity Notification: ${input.itemLabel}`,
    '',
    `${input.actorLabel} ${input.actionSummary}.`,
    '',
    renderDetailsText(rows),
    ...(safeCta && input.cta ? ['', `${input.cta.label}: ${safeCta}`] : []),
    '',
    'Lusaka · Kitwe · Ndola, Zambia | +260 767486515 | sales@chembecars.zm',
  ];

  return { subject, html, text: textParts.join('\n') };
}
