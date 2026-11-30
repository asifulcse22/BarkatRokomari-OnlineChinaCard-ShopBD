export interface WhatsAppOrderPayload {
  id?: string;
  orderNumber?: string;
  createdAt?: string;
  customer: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  items: Array<{
    productId?: string;
    title?: string;
    quantity?: number;
    price?: number;
    variations?: string;
  }>;
  subtotal?: number;
  discount?: number;
  shippingFee?: number;
  total?: number;
  couponCode?: string;
  paymentMethod?: string;
  paymentNote?: string;
  trackingHistory?: Array<{
    status?: string;
    timestamp?: string;
    note?: string;
  }>;
}

export interface WhatsAppNotifyResult {
  sent: boolean;
  provider?: string;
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

/**
 * Formats Bangladeshi or international phone numbers to digits-only format
 * suitable for WhatsApp APIs and wa.me links (e.g. 017XXXXXXXX -> 88017XXXXXXXX).
 */
export function formatWhatsAppPhone(rawPhone?: string): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('01')) {
    return `88${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `880${digits}`;
  }
  return digits;
}

export function buildOrderWhatsAppMessage(order: WhatsAppOrderPayload): {
  message: string;
  customerPhoneDigits: string;
  customerWhatsappUrl: string;
} {
  const customerName = order.customer?.name || 'Customer';
  const rawCustomerPhone = order.customer?.phone || '';
  const customerPhoneDigits = formatWhatsAppPhone(rawCustomerPhone);

  const orderNum = order.orderNumber || order.id || 'N/A';
  const greetingText = `আসসালামু আলাইকুম ${customerName}, ShopZone থেকে আপনার অর্ডার (${orderNum}) কনফার্মেশনের জন্য যোগাযোগ করছি।`;
  const customerWhatsappUrl = customerPhoneDigits
    ? `https://wa.me/${customerPhoneDigits}?text=${encodeURIComponent(greetingText)}`
    : '';

  const addressParts = [
    order.customer?.address,
    order.customer?.city,
    order.customer?.postalCode,
  ].filter(Boolean);

  const itemsText = (order.items || [])
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const price = Number(item.price || 0);
      const variationText = item.variations ? ` [${item.variations}]` : '';
      return `• ${item.title || 'Product'}${variationText} × ${qty} = ৳${(price * qty).toLocaleString()}`;
    })
    .join('\n');

  const paymentMethod = String(order.paymentMethod || 'cod').toUpperCase();
  const noteFromHistory = order.trackingHistory?.[0]?.note || '';
  const paymentDetails = order.paymentNote || noteFromHistory;

  const rawLines: Array<string | null> = [
    `🚨 *নতুন অর্ডার কনফার্ম হয়েছে!* (ShopZone)`,
    ``,
    `🧾 *অর্ডার নম্বর:* ${orderNum}`,
    `👤 *কাস্টমার:* ${customerName}`,
    `📞 *ফোন:* ${rawCustomerPhone || 'N/A'}`,
    order.customer?.email ? `✉️ *ইমেইল:* ${order.customer.email}` : null,
    `📍 *ঠিকানা:* ${addressParts.join(', ') || 'N/A'}`,
    ``,
    `🛒 *অর্ডারকৃত পণ্য:*`,
    itemsText || '• N/A',
    ``,
    order.discount && order.discount > 0
      ? `🏷️ *ডিসকাউন্ট:* -৳${Number(order.discount).toLocaleString()}`
      : null,
    `🚚 *ডেলিভারি চার্জ:* ${Number(order.shippingFee || 0) === 0 ? 'FREE' : `৳${Number(order.shippingFee).toLocaleString()}`}`,
    `💵 *সর্বমোট বিল:* ৳${Number(order.total || 0).toLocaleString()}`,
    `💳 *পেমেন্ট পদ্ধতি:* ${paymentMethod}`,
    paymentDetails ? `📝 *নোট/TrxID:* ${paymentDetails}` : null,
    ``,
    customerWhatsappUrl
      ? `💬 *কাস্টমারের সাথে WhatsApp-এ যোগাযোগ করুন:*\n${customerWhatsappUrl}`
      : null,
  ];

  const lines = rawLines.filter((line): line is string => line !== null);

  return {
    message: lines.join('\n'),
    customerPhoneDigits,
    customerWhatsappUrl,
  };
}

/**
 * Sends a real-time WhatsApp notification to the store owner/client when an order is placed.
 * Supports CallMeBot, UltraMsg, Green-API, Meta WhatsApp Cloud API, and custom Webhook URLs.
 */
export async function sendWhatsAppOrderNotification(
  order: WhatsAppOrderPayload,
  env?: Record<string, string | undefined>
): Promise<WhatsAppNotifyResult> {
  const clientPhone = formatWhatsAppPhone(
    getEnvValue('CLIENT_WHATSAPP_NUMBER', env) || '8801743204914'
  );

  if (!clientPhone) {
    return { sent: false, reason: 'CLIENT_WHATSAPP_NUMBER is not configured' };
  }

  const { message, customerPhoneDigits, customerWhatsappUrl } =
    buildOrderWhatsAppMessage(order);

  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(5000)
      : undefined;

  // 1. Custom Webhook (n8n, Make, Zapier, Evolution API, custom gateway)
  const webhookUrl = getEnvValue('WHATSAPP_WEBHOOK_URL', env);
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: clientPhone,
          message,
          customerPhone: customerPhoneDigits || order.customer?.phone || '',
          customerWhatsappUrl,
          order,
        }),
        signal,
      });
      if (res.ok) {
        console.log(`[WhatsApp Notify] Sent real-time alert via Webhook to ${clientPhone}`);
        return { sent: true, provider: 'webhook' };
      }
      console.warn(`[WhatsApp Notify] Webhook returned HTTP ${res.status}`);
    } catch (err) {
      console.warn('[WhatsApp Notify] Webhook error:', err);
    }
  }

  // 2. CallMeBot (Free WhatsApp API)
  const callmebotKey = getEnvValue('CALLMEBOT_API_KEY', env);
  if (callmebotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(clientPhone)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(callmebotKey)}`;
      const res = await fetch(url, { method: 'GET', signal });
      if (res.ok) {
        console.log(`[WhatsApp Notify] Sent real-time alert via CallMeBot to ${clientPhone}`);
        return { sent: true, provider: 'callmebot' };
      }
      const bodyText = await res.text().catch(() => '');
      console.warn(`[WhatsApp Notify] CallMeBot error (${res.status}): ${bodyText}`);
    } catch (err) {
      console.warn('[WhatsApp Notify] CallMeBot error:', err);
    }
  }

  // 3. UltraMsg API
  const ultramsgInstance = getEnvValue('ULTRAMSG_INSTANCE_ID', env);
  const ultramsgToken = getEnvValue('ULTRAMSG_TOKEN', env);
  if (ultramsgInstance && ultramsgToken) {
    try {
      const url = `https://api.ultramsg.com/${encodeURIComponent(ultramsgInstance)}/messages/chat`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: ultramsgToken,
          to: `+${clientPhone}`,
          body: message,
        }),
        signal,
      });
      if (res.ok) {
        console.log(`[WhatsApp Notify] Sent real-time alert via UltraMsg to ${clientPhone}`);
        return { sent: true, provider: 'ultramsg' };
      }
      console.warn(`[WhatsApp Notify] UltraMsg error (${res.status})`);
    } catch (err) {
      console.warn('[WhatsApp Notify] UltraMsg error:', err);
    }
  }

  // 4. Green-API
  const greenId = getEnvValue('GREEN_API_ID_INSTANCE', env);
  const greenToken = getEnvValue('GREEN_API_TOKEN', env);
  const greenBaseUrl = (
    getEnvValue('GREEN_API_URL', env) || 'https://api.green-api.com'
  ).replace(/\/+$/, '');
  if (greenId && greenToken) {
    try {
      const url = `${greenBaseUrl}/waInstance${encodeURIComponent(greenId)}/sendMessage/${encodeURIComponent(greenToken)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: `${clientPhone}@c.us`,
          message,
        }),
        signal,
      });
      if (res.ok) {
        console.log(`[WhatsApp Notify] Sent real-time alert via Green-API to ${clientPhone}`);
        return { sent: true, provider: 'green-api' };
      }
      const errText = await res.text().catch(() => '');
      console.warn(`[WhatsApp Notify] Green-API error (${res.status}): ${errText}`);
    } catch (err) {
      console.warn('[WhatsApp Notify] Green-API error:', err);
    }
  }

  // 5. Meta WhatsApp Cloud API
  const metaToken = getEnvValue('WHATSAPP_CLOUD_TOKEN', env);
  const metaPhoneId = getEnvValue('WHATSAPP_PHONE_NUMBER_ID', env);
  if (metaToken && metaPhoneId) {
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(metaPhoneId)}/messages`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: clientPhone,
          type: 'text',
          text: {
            preview_url: true,
            body: message,
          },
        }),
        signal,
      });
      if (res.ok) {
        console.log(`[WhatsApp Notify] Sent real-time alert via Meta Cloud API to ${clientPhone}`);
        return { sent: true, provider: 'meta-cloud' };
      }
      const errText = await res.text().catch(() => '');
      console.warn(`[WhatsApp Notify] Meta Cloud API error (${res.status}): ${errText}`);
    } catch (err) {
      console.warn('[WhatsApp Notify] Meta Cloud API error:', err);
    }
  }

  console.info(
    `[WhatsApp Notify] Order ${order.orderNumber || ''} saved. No WhatsApp API provider configured yet (set CALLMEBOT_API_KEY, ULTRAMSG_INSTANCE_ID+ULTRAMSG_TOKEN, GREEN_API_ID_INSTANCE+GREEN_API_TOKEN, WHATSAPP_CLOUD_TOKEN+WHATSAPP_PHONE_NUMBER_ID, or WHATSAPP_WEBHOOK_URL).`
  );
  return {
    sent: false,
    reason: 'No WhatsApp API provider configured',
  };
}
