import {
  buildPushPayload,
  type PushSubscription,
  type VapidKeys,
} from '@block65/webcrypto-web-push';
import type { WhatsAppOrderPayload } from './whatsappNotify';

export interface WebPushResult {
  sent: boolean;
  delivered: number;
  failed: number;
  reason?: string;
}

export interface WebPushMessage {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

type SqlClient = ((strings: TemplateStringsArray, ...values: any[]) => Promise<any[]>) | null;

function getEnvValue(key: string, env?: Record<string, string | undefined>): string {
  if (env?.[key]) return String(env[key]).trim();
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return String(process.env[key]).trim();
  }
  return '';
}

export function getWebPushVapidKeys(env?: Record<string, string | undefined>): VapidKeys {
  return {
    subject: getEnvValue('WEB_PUSH_VAPID_SUBJECT', env),
    publicKey: getEnvValue('WEB_PUSH_VAPID_PUBLIC_KEY', env),
    privateKey: getEnvValue('WEB_PUSH_VAPID_PRIVATE_KEY', env),
  };
}

export async function ensureWebPushSubscriptionsTable(sql: SqlClient): Promise<void> {
  if (!sql) throw new Error('Database is not configured.');
  await sql`
    CREATE TABLE IF NOT EXISTS admin_push_subscriptions (
      endpoint TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      subscription JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
}

export async function sendAdminWebPushNotification(
  message: WebPushMessage,
  sql: SqlClient,
  env?: Record<string, string | undefined>
): Promise<WebPushResult> {
  if (!sql) return { sent: false, delivered: 0, failed: 0, reason: 'database_unavailable' };

  const vapid = getWebPushVapidKeys(env);
  if (!vapid.subject || !vapid.publicKey || !vapid.privateKey) {
    console.warn('[Web Push] VAPID configuration is missing.');
    return { sent: false, delivered: 0, failed: 0, reason: 'missing_vapid_configuration' };
  }

  try {
    await ensureWebPushSubscriptionsTable(sql);
    const subscriptions = await sql`
      SELECT endpoint, subscription FROM admin_push_subscriptions;
    `;
    if (!subscriptions.length) {
      console.warn('[Web Push] No subscribed devices. Sign in on the phone and enable push from the admin dashboard.');
      return { sent: false, delivered: 0, failed: 0, reason: 'no_subscriptions' };
    }

    const results = await Promise.all(subscriptions.map(async (row: any) => {
      const subscription = (typeof row.subscription === 'string'
        ? JSON.parse(row.subscription)
        : row.subscription) as PushSubscription;

      try {
        const request = await buildPushPayload({
          data: { ...message },
          options: { ttl: 60 * 60, urgency: 'high' },
        }, subscription, vapid);
        const response = await fetch(subscription.endpoint || row.endpoint, {
          ...request,
          signal: AbortSignal.timeout(10_000),
        });

        if (response.ok) return { delivered: true, stale: false };
        if (response.status === 404 || response.status === 410) {
          await sql`DELETE FROM admin_push_subscriptions WHERE endpoint = ${row.endpoint};`;
          return { delivered: false, stale: true };
        }
        console.warn('[Web Push] Push service returned status', response.status);
        return { delivered: false, stale: false };
      } catch (error) {
        console.error('[Web Push] Could not send notification:', error instanceof Error ? error.message : 'unknown error');
        return { delivered: false, stale: false };
      }
    }));

    const delivered = results.filter((result: { delivered: boolean }) => result.delivered).length;
    const failed = results.length - delivered;
    return { sent: delivered > 0, delivered, failed };
  } catch (error) {
    console.error('[Web Push] Notification dispatch failed:', error instanceof Error ? error.message : 'unknown error');
    return { sent: false, delivered: 0, failed: 0, reason: 'dispatch_failed' };
  }
}

export async function sendAdminOrderWebPushNotification(
  order: WhatsAppOrderPayload,
  sql: SqlClient,
  env?: Record<string, string | undefined>
): Promise<WebPushResult> {
  return sendAdminWebPushNotification({
    title: `নতুন অর্ডার ${order.orderNumber || ''}`.trim(),
    body: 'ShopZone-এ নতুন অর্ডার এসেছে। বিস্তারিত দেখতে চাপ দিন।',
    url: '/?view=admin',
    tag: `shopzone-order-${order.orderNumber || order.id || Date.now()}`,
  }, sql, env);
}
