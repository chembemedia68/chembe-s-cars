// Single shared server-side Resend sender for chembe's cars ltd.
// Runs exclusively inside Supabase Edge Functions (Deno runtime).

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  type RenderedEmail,
  type TransactionalEmailType,
  isValidEmailAddress,
  normalizeEmail,
  sanitizeSiteUrl,
} from './templates.ts';

// Verified sending domain in Resend: chembe-s-cars.vercel.app
export const VERIFIED_FROM_ADDRESS = "chembe's cars ltd <email@chembe-s-cars.vercel.app>";
export const FALLBACK_ADMIN_RECIPIENTS = [
  'chembemulila89@gmail.com',
  'mulilachembe@yahoo.com',
];

const RESEND_API_URL = 'https://api.resend.com/emails';

export interface SendTransactionalEmailParams {
  eventKey: string;
  emailType: TransactionalEmailType;
  sourceTable: string;
  sourceId: string;
  to: string;
  rendered: RenderedEmail;
  adminClient?: SupabaseClient | null;
}

export interface SendTransactionalEmailResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  resendId?: string;
  error?: string;
}

export function getSiteUrl(): string {
  return sanitizeSiteUrl(Deno.env.get('SITE_URL'), 'https://chembe-s-cars.vercel.app');
}

export function createServiceRoleClient(): SupabaseClient | null {
  const url = Deno.env.get('SUPABASE_URL')?.trim();
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export interface ResolvedRecipient {
  userId: string | null;
  email: string;
  name: string;
}

export async function lookupUserEmailById(
  adminClient: SupabaseClient | null,
  userId: string | null | undefined
): Promise<ResolvedRecipient | null> {
  if (!adminClient || !userId) return null;
  try {
    const { data: profile } = await adminClient
      .from('profiles')
      .select('user_id, email, name')
      .eq('user_id', userId)
      .maybeSingle();
    if (profile && isValidEmailAddress(profile.email)) {
      return {
        userId: String(profile.user_id ?? userId),
        email: normalizeEmail(profile.email),
        name: String(profile.name ?? '').trim(),
      };
    }

    const { data: authData } = await adminClient.auth.admin.getUserById(userId);
    const authEmail = authData?.user?.email;
    if (isValidEmailAddress(authEmail)) {
      const metaName =
        typeof authData?.user?.user_metadata?.name === 'string'
          ? authData.user.user_metadata.name.trim()
          : '';
      return {
        userId,
        email: normalizeEmail(authEmail),
        name: metaName,
      };
    }
  } catch (err) {
    console.warn('[email] Failed to look up user email:', String(err));
  }
  return null;
}

export async function lookupActiveAdmins(
  adminClient: SupabaseClient | null
): Promise<ResolvedRecipient[]> {
  if (adminClient) {
    try {
      const { data } = await adminClient
        .from('profiles')
        .select('user_id, email, name')
        .eq('role', 'admin')
        .eq('status', 'active');

      const seen = new Set<string>();
      const admins: ResolvedRecipient[] = [];
      for (const row of data ?? []) {
        if (!isValidEmailAddress(row.email)) continue;
        const email = normalizeEmail(row.email);
        if (seen.has(email)) continue;
        seen.add(email);
        admins.push({
          userId: row.user_id ? String(row.user_id) : null,
          email,
          name: String(row.name ?? 'Admin').trim(),
        });
      }
      if (admins.length > 0) return admins;
    } catch (err) {
      console.warn('[email] Failed to query active admins:', String(err));
    }
  }

  return FALLBACK_ADMIN_RECIPIENTS.map((email) => ({
    userId: null,
    email: normalizeEmail(email),
    name: 'Admin',
  }));
}

export async function sendTransactionalEmail(
  params: SendTransactionalEmailParams
): Promise<SendTransactionalEmailResult> {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!apiKey) {
    console.warn('[email] RESEND_API_KEY is not configured; skipping send for', params.eventKey);
    return { ok: false, skipped: true, reason: 'RESEND_API_KEY not configured' };
  }

  if (!isValidEmailAddress(params.to)) {
    return { ok: false, skipped: true, reason: 'Invalid recipient email address' };
  }

  const recipientEmail = normalizeEmail(params.to);
  const adminClient = params.adminClient ?? null;
  let logRowId: string | null = null;

  // Step 1: Reserve event_key in email_notifications before sending to prevent duplicate sends.
  if (adminClient) {
    const { data: inserted, error: insertError } = await adminClient
      .from('email_notifications')
      .insert({
        event_key: params.eventKey,
        email_type: params.emailType,
        source_table: params.sourceTable,
        source_id: params.sourceId,
        recipient_email: recipientEmail,
        subject: params.rendered.subject,
        status: 'pending',
      })
      .select('id')
      .maybeSingle();

    if (insertError) {
      if (insertError.code === '23505') {
        return { ok: true, skipped: true, reason: 'Already processed (duplicate event_key)' };
      }
      // Log missing-table or transient DB error without silently blocking delivery if the table is absent.
      console.warn('[email] Could not write idempotency row:', insertError.code, insertError.message);
    } else if (inserted?.id) {
      logRowId = String(inserted.id);
    }
  }

  // Step 2: Send via Resend API using the exact verified sender & Idempotency-Key header.
  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': params.eventKey.slice(0, 256),
      },
      body: JSON.stringify({
        from: VERIFIED_FROM_ADDRESS,
        to: [recipientEmail],
        subject: params.rendered.subject,
        html: params.rendered.html,
        text: params.rendered.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      name?: string;
    };

    if (!response.ok) {
      const errMsg = data?.message || data?.name || `Resend returned HTTP ${response.status}`;
      console.error('[email] Resend send failed:', params.eventKey, errMsg);
      if (adminClient && logRowId) {
        await adminClient
          .from('email_notifications')
          .update({ status: 'failed', error_message: errMsg.slice(0, 500) })
          .eq('id', logRowId);
      }
      return { ok: false, error: errMsg };
    }

    const resendId = typeof data?.id === 'string' ? data.id : undefined;
    if (adminClient && logRowId) {
      await adminClient
        .from('email_notifications')
        .update({
          status: 'sent',
          resend_id: resendId ?? null,
          error_message: null,
          sent_at: new Date().toISOString(),
        })
        .eq('id', logRowId);
    }

    return { ok: true, resendId };
  } catch (err) {
    const errMsg = String(err);
    console.error('[email] Resend request error:', params.eventKey, errMsg);
    if (adminClient && logRowId) {
      await adminClient
        .from('email_notifications')
        .update({ status: 'failed', error_message: errMsg.slice(0, 500) })
        .eq('id', logRowId);
    }
    return { ok: false, error: errMsg };
  }
}
