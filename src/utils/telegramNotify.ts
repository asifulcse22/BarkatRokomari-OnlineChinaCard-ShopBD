import type { WhatsAppOrderPayload } from './whatsappNotify';

export interface TelegramNotifyResult {
  sent: boolean;
  reason?: string;
}

function getEnvValue(
  key: string,
  env?: Record<string, string | undefined>
): string {
  if (env?.[key]) return String(env[key]).trim();
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return String(process.env[key]).trim();
  }
  return '';
}

/** Sends an order alert to the Telegram chat configured on the server. */
export async function sendTelegramOrderNotification(
  order: WhatsAppOrderPayload,
  env?: Record<string, string | undefined>
): Promise<TelegramNotifyResult> {
  const token = getEnvValue('TELEGRAM_BOT_TOKEN', env);
  const chatId = getEnvValue('TELEGRAM_CHAT_ID', env);

  if (!token || !chatId) {
    console.warn('[Telegram] Bot token or chat ID is not configured.');
    return { sent: false, reason: 'missing_configuration' };
  }

  const items = (order.items || []).map((item) => {
    const quantity = Number(item.quantity || 1);
    const price = Number(item.price || 0);
    return `• ${item.title || 'Product'} × ${quantity} — ৳${(price * quantity).toLocaleString()}`;
  }).join('\n') || 'No item details';

  const message = [
    '🔔 নতুন অর্ডার এসেছে — ShopZone',
    '',
    `📦 অর্ডার: ${order.orderNumber || order.id || 'N/A'}`,
    `👤 গ্রাহক: ${order.customer?.name || 'N/A'}`,
    `📞 ফোন: ${order.customer?.phone || 'N/A'}`,
    `📍 ঠিকানা: ${[order.customer?.address, order.customer?.city, order.customer?.postalCode].filter(Boolean).join(', ') || 'N/A'}`,
    '',
    '🛍️ পণ্য:',
    items,
    '',
    `💵 মোট: ৳${Number(order.total || 0).toLocaleString()}`,
    `💳 পেমেন্ট: ${(order.paymentMethod || 'COD').toUpperCase()}`,
  ].join('\n');

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await response.json() as { ok?: boolean; description?: string };

    if (response.ok && result.ok) {
      console.info('[Telegram] Order notification sent.');
      return { sent: true };
    }

    console.error('[Telegram] API rejected order notification:', result.description || response.status);
    return { sent: false, reason: result.description || `http_${response.status}` };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'network_error';
    console.error('[Telegram] Could not send order notification:', reason);
    return { sent: false, reason };
  }
}