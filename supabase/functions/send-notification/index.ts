// Supabase Edge Function: send-notification
// Deploy with:
//   supabase secrets set RESEND_API_KEY=your_resend_key
//   supabase secrets set NOTIFY_FROM_EMAIL="Chembe's Cars <onboarding@resend.dev>"
//   supabase functions deploy send-notification
//
// Accepts POST JSON:
//   { type: 'inquiry' | 'reservation' | 'test_drive' | 'sell_request', payload: { ... } }

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const ADMIN_RECIPIENTS = ['chembemulila89@gmail.com', 'mulilachembe@yahoo.com'];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail =
    Deno.env.get('NOTIFY_FROM_EMAIL') ?? "Chembe's Cars <onboarding@resend.dev>";

  if (!resendApiKey) {
    return new Response(
      JSON.stringify({ ok: false, skipped: true, reason: 'RESEND_API_KEY not configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = await req.json();
    const type = String(body?.type ?? '');
    const p = (body?.payload ?? {}) as Record<string, unknown>;

    let subject = "Chembe's Cars Notification";
    let html = '<p>New activity received.</p>';
    const recipients = [...ADMIN_RECIPIENTS];

    if (type === 'inquiry') {
      subject = `New Inquiry #${escapeHtml(p.id)} from ${escapeHtml(p.name)}`;
      html = `
        <h2>New Customer Inquiry</h2>
        <p><strong>ID:</strong> ${escapeHtml(p.id)}</p>
        <p><strong>Name:</strong> ${escapeHtml(p.name)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(p.phone)}</p>
        <p><strong>Vehicle:</strong> ${escapeHtml(p.vehicleId || 'General')}</p>
        <p><strong>Message:</strong><br/>${escapeHtml(p.message)}</p>
      `;
    } else if (type === 'reservation') {
      subject = `New Reservation ${escapeHtml(p.reference)} (${escapeHtml(p.customerName)})`;
      html = `
        <h2>Vehicle Hold Reservation Confirmed</h2>
        <p><strong>Reference:</strong> ${escapeHtml(p.reference)}</p>
        <p><strong>Customer:</strong> ${escapeHtml(p.customerName)} (${escapeHtml(p.customerEmail)})</p>
        <p><strong>Total Value:</strong> ZMW ${escapeHtml(p.totalZmw)}</p>
        <p><strong>Hold Until:</strong> ${escapeHtml(p.holdUntil)}</p>
        <p><strong>Deposit Method:</strong> ${escapeHtml(p.depositMethod || 'Pay after inspection')}</p>
        ${p.depositReference ? `<p><strong>Deposit Ref:</strong> ${escapeHtml(p.depositReference)}</p>` : ''}
      `;
      if (typeof p.customerEmail === 'string' && p.customerEmail.includes('@')) {
        recipients.push(p.customerEmail);
      }
    } else if (type === 'test_drive') {
      subject = `Test Drive Scheduled: ${escapeHtml(p.vehicleTitle)}`;
      html = `
        <h2>Test Drive Booking</h2>
        <p><strong>Vehicle:</strong> ${escapeHtml(p.vehicleTitle)}</p>
        <p><strong>Yard:</strong> ${escapeHtml(p.yard)}</p>
        <p><strong>Date & Time:</strong> ${escapeHtml(p.date)} at ${escapeHtml(p.timeSlot)}</p>
        <p><strong>Customer:</strong> ${escapeHtml(p.name)} (${escapeHtml(p.phone)})</p>
      `;
    } else if (type === 'sell_request') {
      subject = `New Sell Your Car Request #${escapeHtml(p.id)}: ${escapeHtml(p.year)} ${escapeHtml(p.make)} ${escapeHtml(p.model)}`;
      html = `
        <h2>New Sell Your Car Request</h2>
        <p><strong>Request ID:</strong> ${escapeHtml(p.id)}</p>
        <p><strong>Seller:</strong> ${escapeHtml(p.sellerName)} (${escapeHtml(p.sellerPhone)})</p>
        ${p.sellerEmail ? `<p><strong>Email:</strong> ${escapeHtml(p.sellerEmail)}</p>` : ''}
        <p><strong>Vehicle:</strong> ${escapeHtml(p.year)} ${escapeHtml(p.make)} ${escapeHtml(p.model)} (${escapeHtml(p.category)})</p>
        <p><strong>Yard:</strong> ${escapeHtml(p.yard)}</p>
        <p><strong>Asking Price:</strong> ZMW ${escapeHtml(p.askingPriceZmw)}</p>
        <p><strong>Mileage:</strong> ${escapeHtml(p.mileageKm)} km</p>
        <p><strong>Notes:</strong><br/>${escapeHtml(p.description || 'None provided')}</p>
      `;
    } else {
      return new Response(JSON.stringify({ error: 'Unknown notification type' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        subject,
        html,
      }),
    });

    const data = await res.json();
    return new Response(JSON.stringify({ ok: res.ok, data }), {
      status: res.ok ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
