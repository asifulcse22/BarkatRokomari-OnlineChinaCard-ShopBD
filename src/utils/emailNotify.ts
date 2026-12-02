import { formatWhatsAppPhone, WhatsAppOrderPayload } from './whatsappNotify';

export interface EmailNotifyResult {
  sent: boolean;
  provider?: 'webhook' | 'brevo' | 'resend';
  status?: number;
  reason?: string;
}

function getEnvValue(
  key: string,
  env?: Record<string, string | undefined>
): string {
  if (env && env[key]) return String(env[key]).trim();
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return String(process.env[key]).trim();
  }
  return '';
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOrderEmailContent(order: WhatsAppOrderPayload): {
  subject: string;
  html: string;
  orderNumber: string;
  waPhone: string;
  customerWaLink: string;
} {
  const rawPhone = order.customer?.phone || '';
  const waPhone = formatWhatsAppPhone(rawPhone);
  const orderNumber = order.orderNumber || order.id || 'N/A';
  const customerName = order.customer?.name || 'Customer';

  const customerWaLink = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `আসসালামু আলাইকুম ${customerName}, ShopZone থেকে আপনার অর্ডার (${orderNumber}) নিয়ে যোগাযোগ করছি।`
      )}`
    : '';

  const itemsHtml = (order.items || [])
    .map(
      (i) =>
        `<tr><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;">${escapeHtml(
          i.title || 'Product'
        )}${
          i.variations
            ? ` <span style="color:#94a3b8">[${escapeHtml(i.variations)}]</span>`
            : ''
        }</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:center;">${Number(
          i.quantity || 1
        )}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;">৳${(
          Number(i.price || 0) * Number(i.quantity || 1)
        ).toLocaleString()}</td></tr>`
    )
    .join('');

  const paymentNote =
    order.paymentNote || order.trackingHistory?.[0]?.note || '';

  const addressParts = [order.customer?.address, order.customer?.city]
    .filter(Boolean)
    .map((p) => escapeHtml(p))
    .join(', ');

  const subject = `🚨 নতুন অর্ডার: ${orderNumber} — ৳${Number(
    order.total || 0
  ).toLocaleString()}`;

  const html = `<!DOCTYPE html><html><body style="font-family:Inter,Arial,sans-serif;background:#f8fafc;margin:0;padding:24px;">
<div style="max-width:580px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
  <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:24px 28px;">
    <h1 style="color:#fff;margin:0;font-size:18px;">🚨 নতুন অর্ডার — ShopZone</h1>
    <p style="color:#c7d2fe;margin:4px 0 0;font-size:13px;">Order ${escapeHtml(
      orderNumber
    )} · এইমাত্র কনফার্ম হয়েছে</p>
  </div>
  <div style="padding:24px 28px;">
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;background:#f8fafc;border-radius:10px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr><td style="padding:8px 14px;color:#64748b;font-weight:600;">👤 নাম</td><td style="padding:8px 14px;font-weight:700;">${escapeHtml(
        customerName
      )}</td></tr>
      <tr style="background:#fff;"><td style="padding:8px 14px;color:#64748b;font-weight:600;">📞 ফোন</td><td style="padding:8px 14px;">${escapeHtml(
        rawPhone
      )}</td></tr>
      <tr><td style="padding:8px 14px;color:#64748b;font-weight:600;">📍 ঠিকানা</td><td style="padding:8px 14px;">${
        addressParts || 'N/A'
      }</td></tr>
      <tr style="background:#fff;"><td style="padding:8px 14px;color:#64748b;font-weight:600;">💳 পেমেন্ট</td><td style="padding:8px 14px;text-transform:uppercase;font-weight:700;">${escapeHtml(
        order.paymentMethod || 'cod'
      )}</td></tr>
      ${
        paymentNote
          ? `<tr><td style="padding:8px 14px;color:#64748b;font-weight:600;">📝 নোট/TrxID</td><td style="padding:8px 14px;font-family:monospace;">${escapeHtml(
              paymentNote
            )}</td></tr>`
          : ''
      }
    </table>
    <h3 style="font-size:13px;font-weight:700;color:#1e293b;margin:0 0 10px;">🛒 অর্ডারকৃত পণ্য</h3>
    <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <thead><tr style="background:#f1f5f9;"><th style="padding:8px 12px;text-align:left;color:#64748b;">পণ্য</th><th style="padding:8px 12px;text-align:center;color:#64748b;">পরিমাণ</th><th style="padding:8px 12px;text-align:right;color:#64748b;">মূল্য</th></tr></thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div style="margin-top:16px;padding:14px 16px;background:#f0fdf4;border-radius:10px;border:1px solid #bbf7d0;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:13px;color:#166534;font-weight:600;">💵 সর্বমোট বিল</span>
      <span style="font-size:18px;font-weight:800;color:#15803d;">৳${Number(
        order.total || 0
      ).toLocaleString()}</span>
    </div>
    ${
      customerWaLink
        ? `<div style="margin-top:20px;text-align:center;"><a href="${customerWaLink}" style="display:inline-block;background:#25d366;color:#fff;font-weight:700;font-size:14px;padding:12px 28px;border-radius:12px;text-decoration:none;">💬 কাস্টমারকে WhatsApp করুন</a></div>`
        : ''
    }
  </div>
  <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#94a3b8;">ShopZone Admin Notification System</div>
</div>
</body></html>`;

  return { subject, html, orderNumber, waPhone, customerWaLink };
}

function parseNotifyEmails(
  env?: Record<string, string | undefined>
): string[] {
  const rawList = [
    getEnvValue('CLIENT_NOTIFY_EMAIL', env),
    getEnvValue('CLIENT_NOTIFY_EMAIL_2', env),
  ]
    .filter(Boolean)
    .join(',');

  const unique = new Set<string>();
  for (const part of rawList.split(/[,;\s]+/)) {
    const email = part.trim();
    if (email && email.includes('@')) {
      unique.add(email);
    }
  }
  return Array.from(unique);
}

async function sendEmailToRecipient(
  recipientEmail: string,
  content: {
    subject: string;
    html: string;
    orderNumber: string;
    waPhone: string;
    customerWaLink: string;
  },
  orderTotal: number,
  config: {
    webhookUrl: string;
    brevoKey: string;
    resendKey: string;
    env?: Record<string, string | undefined>;
  }
): Promise<EmailNotifyResult> {
  const { subject, html, orderNumber, waPhone, customerWaLink } = content;
  const { webhookUrl, brevoKey, resendKey, env } = config;

  let lastResult: EmailNotifyResult = {
    sent: false,
    reason: 'No email provider succeeded',
  };

  // 1. Direct Gmail via Google Apps Script / custom email webhook
  if (webhookUrl) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        body: JSON.stringify({
          to: recipientEmail,
          subject,
          html,
          orderNumber,
          total: orderTotal,
          customerPhone: waPhone,
          whatsappUrl: customerWaLink,
        }),
      });

      const bodyText = await response.text().catch(() => '');
      let parsedOk = !bodyText.trim().startsWith('<');
      try {
        const json = JSON.parse(bodyText);
        if (json && json.ok === false) parsedOk = false;
      } catch {
        // Non-JSON 2xx non-HTML response is fine if response.ok
      }

      if (response.ok && parsedOk) {
        console.log(`[Email] Webhook notification sent to ${recipientEmail}`);
        return { sent: true, provider: 'webhook', status: response.status };
      }

      console.error(
        `[Email] Webhook error (${response.status}):`,
        bodyText
      );
      lastResult = {
        sent: false,
        provider: 'webhook',
        status: response.status,
        reason: bodyText || `HTTP ${response.status}`,
      };
    } catch (err: any) {
      console.warn('[Email] Webhook request failed:', err);
      lastResult = {
        sent: false,
        provider: 'webhook',
        reason: err?.message || 'Webhook fetch error',
      };
    }
  }

  // 2. Direct Email via Brevo API (works without custom domain)
  if (brevoKey) {
    const senderEmail =
      getEnvValue('BREVO_SENDER_EMAIL', env) || recipientEmail;
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'ShopZone Orders', email: senderEmail },
          to: [{ email: recipientEmail }],
          subject,
          htmlContent: html,
        }),
      });

      if (response.ok) {
        console.log(`[Email] Brevo notification sent to ${recipientEmail}`);
        return { sent: true, provider: 'brevo', status: response.status };
      }

      const errText = await response.text().catch(() => '');
      console.error(`[Email] Brevo API error (${response.status}):`, errText);
      lastResult = {
        sent: false,
        provider: 'brevo',
        status: response.status,
        reason: errText,
      };
    } catch (err: any) {
      console.warn('[Email] Brevo fetch failed:', err);
      lastResult = {
        sent: false,
        provider: 'brevo',
        reason: err?.message || 'Brevo fetch error',
      };
    }
  }

  // 3. Direct Email via Resend API
  if (resendKey) {
    const fromEmail =
      getEnvValue('RESEND_FROM_EMAIL', env) ||
      'ShopZone Orders <onboarding@resend.dev>';
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipientEmail],
          subject,
          html,
        }),
      });

      if (response.ok) {
        console.log(`[Email] Resend notification sent to ${recipientEmail}`);
        return { sent: true, provider: 'resend', status: response.status };
      }

      const errText = await response.text().catch(() => '');
      console.error(`[Email] Resend API error (${response.status}):`, errText);
      lastResult = {
        sent: false,
        provider: 'resend',
        status: response.status,
        reason: errText,
      };
    } catch (err: any) {
      console.warn('[Email] Resend fetch failed:', err);
      lastResult = {
        sent: false,
        provider: 'resend',
        reason: err?.message || 'Resend fetch error',
      };
    }
  }

  return lastResult;
}

export async function sendOrderEmailNotification(
  order: WhatsAppOrderPayload,
  env?: Record<string, string | undefined>
): Promise<EmailNotifyResult> {
  const recipients = parseNotifyEmails(env);
  if (recipients.length === 0) {
    return { sent: false, reason: 'Missing CLIENT_NOTIFY_EMAIL' };
  }

  const webhookUrl = getEnvValue('EMAIL_WEBHOOK_URL', env);
  const brevoKey = getEnvValue('BREVO_API_KEY', env);
  const resendKey = getEnvValue('RESEND_API_KEY', env);

  if (!webhookUrl && !brevoKey && !resendKey) {
    return {
      sent: false,
      reason: 'Missing EMAIL_WEBHOOK_URL, BREVO_API_KEY, or RESEND_API_KEY',
    };
  }

  const content = buildOrderEmailContent(order);
  const results = await Promise.all(
    recipients.map((email) =>
      sendEmailToRecipient(email, content, Number(order.total || 0), {
        webhookUrl,
        brevoKey,
        resendKey,
        env,
      })
    )
  );

  const firstSuccess = results.find((r) => r.sent);
  return firstSuccess || results[results.length - 1];
}
