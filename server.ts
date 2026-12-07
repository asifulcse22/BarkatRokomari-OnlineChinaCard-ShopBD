import 'dotenv/config';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  initializeNeonDatabase,
  isNeonConfigured,
  sql,
  mapRowToProduct,
  mapRowToOrder,
} from './src/db/neon';
import { INITIAL_PRODUCTS } from './src/data/mockData';
import { authRouter, ensureUsersTable, getAuthUser, requireAdmin } from './src/db/auth';
import { sendWhatsAppOrderNotification } from './src/utils/whatsappNotify';
import { sendOrderEmailNotification } from './src/utils/emailNotify';
import { sendTelegramOrderNotification } from './src/utils/telegramNotify';
import {
  ensureWebPushSubscriptionsTable,
  getWebPushVapidKeys,
  sendAdminOrderWebPushNotification,
  sendAdminWebPushNotification,
} from './src/utils/webPushNotify';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

// Login / Register / Logout / Me
app.use('/api/auth', authRouter);

// AI রুটগুলো শুধু অ্যাডমিনের জন্য
app.use('/api/ai', requireAdmin);

// Initialize server-side Gemini SDK client
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Helper: safe Gemini call with fallback logic
async function callGemini(prompt: string, systemInstruction?: string): Promise<string | null> {
  if (!ai || !geminiApiKey) {
    return null;
  }
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: systemInstruction
        ? {
            systemInstruction,
            temperature: 0.7,
          }
        : {
            temperature: 0.7,
          },
    });
    return response.text || null;
  } catch (err) {
    console.warn('Gemini call warning (will use analytical fallback):', err);
    return null;
  }
}

// 1. AI Business Overview Endpoint
app.post('/api/ai/business-overview', async (req: Request, res: Response) => {
  const { metrics, topProducts, lowStockItems } = req.body;

  const prompt = `
Analyze the following e-commerce store snapshot for "ShopZone":
Store Metrics:
- Total Revenue: $${metrics?.totalRevenue ?? 0}
- Total Orders: ${metrics?.totalOrders ?? 0}
- Average Order Value: $${metrics?.avgOrderValue ?? 0}
- Low Stock Items: ${metrics?.lowStockCount ?? 0}
- Active Products: ${metrics?.productCount ?? 0}

Top Products:
${JSON.stringify(topProducts?.slice(0, 5) || [])}

Provide an executive business analysis in JSON format with:
{
  "executiveSummary": "string",
  "healthScore": number,
  "keyObservations": ["string", "string"],
  "revenueCommentary": "string",
  "prioritizedActions": [{"title": "string", "impact": "High" | "Medium", "category": "string", "description": "string", "recommendedAction": "string"}]
}
Return only valid JSON.
`;

  const aiResult = await callGemini(prompt, 'You are an expert e-commerce business analyst.');
  if (aiResult) {
    try {
      const cleanJson = aiResult.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return res.json({ success: true, data: parsed, source: 'gemini' });
    } catch {}
  }

  return res.json({
    success: true,
    data: {
      executiveSummary: `ShopZone is operating with solid momentum across verified orders.`,
      healthScore: 88,
      keyObservations: ['Electronics & Gadgets account for high revenue.', 'AOV is healthy.'],
      revenueCommentary: 'Growth is driven by quality products.',
      prioritizedActions: [],
    },
    source: 'fallback',
  });
});

app.post('/api/ai/product-advisor', async (_req: Request, res: Response) => {
  return res.json({ success: true, data: {}, source: 'fallback' });
});

app.post('/api/ai/stock-assistant', async (_req: Request, res: Response) => {
  return res.json({ success: true, data: {}, source: 'fallback' });
});

app.post('/api/ai/marketing-studio', async (_req: Request, res: Response) => {
  return res.json({ success: true, data: {}, source: 'fallback' });
});

app.post('/api/ai/ask-assistant', async (_req: Request, res: Response) => {
  return res.json({ success: true, answer: 'ShopZone AI is ready.', source: 'fallback' });
});

app.post('/api/ai/customer-insights', async (_req: Request, res: Response) => {
  return res.json({ success: true, data: {}, source: 'fallback' });
});

// Database & Product APIs
app.get('/api/db/status', async (_req: Request, res: Response) => {
  if (!isNeonConfigured || !sql) {
    return res.json({ connected: false, status: 'unconfigured' });
  }
  try {
    const result = await sql`SELECT NOW() as server_time;`;
    return res.json({ connected: true, status: 'active', serverTime: result[0]?.server_time });
  } catch (err: any) {
    return res.status(500).json({ connected: false, message: err.message });
  }
});

app.get('/api/products', async (_req: Request, res: Response) => {
  if (sql) {
    try {
      const rows = await sql`SELECT * FROM products ORDER BY created_at DESC;`;
      return res.json({ success: true, source: 'neon', data: rows.map(mapRowToProduct) });
    } catch (err) {
      return res.json({ success: true, source: 'fallback', data: INITIAL_PRODUCTS });
    }
  }
  return res.json({ success: true, source: 'mock', data: INITIAL_PRODUCTS });
});

app.post('/api/products', requireAdmin, async (req: Request, res: Response) => {
  const p = req.body;
  if (!p || !p.title) return res.status(400).json({ error: 'Title required' });
  const id = p.id || `prod-${Date.now()}`;
  const slug = p.slug || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  if (sql) {
    try {
      await sql`
        INSERT INTO products (
          id, title, slug, sku, category, brand, description, specifications,
          regular_price, sale_price, stock, rating, review_count, images,
          variations, featured, is_new, is_bestseller, tags, sales_count, created_at
        ) VALUES (
          ${id}, ${p.title}, ${slug}, ${p.sku || ''}, ${p.category || 'Electronics'},
          ${p.brand || 'ShopZone'}, ${p.description || ''}, ${JSON.stringify(p.specifications || [])},
          ${p.regularPrice || 0}, ${p.salePrice ?? null}, ${p.stock || 0},
          ${p.rating || 5.0}, ${p.reviewCount || 0}, ${JSON.stringify(p.images || [])},
          ${JSON.stringify(p.variations || {})}, ${p.featured ?? false},
          ${p.isNew ?? true}, ${p.isBestSeller ?? false},
          ${JSON.stringify(p.tags || [])}, ${p.salesCount || 0}, ${p.createdAt || new Date().toISOString()}
        );
      `;
      return res.json({ success: true, source: 'neon', id });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  return res.json({ success: true, source: 'mock', id });
});

app.put('/api/products/:id', requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const p = req.body;
  if (sql) {
    try {
      await sql`
        UPDATE products SET
          title = ${p.title}, regular_price = ${p.regularPrice}, sale_price = ${p.salePrice ?? null},
          stock = ${p.stock}, category = ${p.category}, brand = ${p.brand}, description = ${p.description},
          images = ${JSON.stringify(p.images || [])}
        WHERE id = ${id};
      `;
      return res.json({ success: true, source: 'neon' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  return res.json({ success: true, source: 'mock' });
});

app.delete('/api/products/:id', requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  if (sql) {
    try {
      await sql`DELETE FROM products WHERE id = ${id};`;
      return res.json({ success: true, source: 'neon' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  return res.json({ success: true, source: 'mock' });
});

app.get('/api/orders', async (req: Request, res: Response) => {
  const authUser = await getAuthUser(req);
  if (!authUser || authUser.role !== 'admin') {
    return res.json({ success: true, source: 'auth', data: [] });
  }

  if (sql) {
    try {
      const rows = await sql`SELECT * FROM orders ORDER BY created_at DESC;`;
      return res.json({ success: true, source: 'neon', data: rows.map(mapRowToOrder) });
    } catch (err) {
      return res.json({ success: true, source: 'fallback', data: [] });
    }
  }
  return res.json({ success: true, source: 'mock', data: [] });
});

app.get('/api/orders/track', async (req: Request, res: Response) => {
  const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
  const digits = String(req.query.phone || '').replace(/\D/g, '');
  const notFound = { success: false, message: 'কোনো অর্ডার পাওয়া যায়নি।' };

  if (!orderNumber || digits.length < 10 || !sql) {
    return res.status(404).json(notFound);
  }

  try {
    const rows = await sql`SELECT * FROM orders WHERE upper(order_number) = ${orderNumber} LIMIT 1;`;
    const order = rows[0] ? mapRowToOrder(rows[0]) : null;
    const orderDigits = String(order?.customer?.phone || '').replace(/\D/g, '');

    if (!order || orderDigits.slice(-10) !== digits.slice(-10)) {
      return res.status(404).json(notFound);
    }
    return res.json({ success: true, order });
  } catch (err) {
    return res.status(404).json(notFound);
  }
});

app.get('/api/push/vapid-public-key', async (req: Request, res: Response) => {
  const user = await getAuthUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ success: false, message: 'অ্যাডমিন হিসেবে লগইন করুন।' });
  }
  const publicKey = getWebPushVapidKeys().publicKey;
  if (!publicKey) {
    return res.status(503).json({ success: false, message: 'Web Push server configuration সম্পূর্ণ নয়।' });
  }
  return res.json({ success: true, publicKey });
});

app.post('/api/push/subscriptions', async (req: Request, res: Response) => {
  const user = await getAuthUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ success: false, message: 'অ্যাডমিন হিসেবে লগইন করুন।' });
  }
  if (!sql) return res.status(503).json({ success: false, message: 'Push subscription সংরক্ষণে ডাটাবেস দরকার।' });

  const subscription = req.body;
  const endpoint = String(subscription?.endpoint || '').trim();
  if (!endpoint.startsWith('https://') || endpoint.length > 3000 || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return res.status(400).json({ success: false, message: 'Push subscription তথ্য সঠিক নয়।' });
  }

  try {
    await ensureWebPushSubscriptionsTable(sql as any);
    await sql`
      INSERT INTO admin_push_subscriptions (endpoint, user_id, subscription, updated_at)
      VALUES (${endpoint}, ${user.id}, ${JSON.stringify(subscription)}::jsonb, NOW())
      ON CONFLICT (endpoint) DO UPDATE SET
        user_id = EXCLUDED.user_id,
        subscription = EXCLUDED.subscription,
        updated_at = NOW();
    `;
    return res.json({ success: true });
  } catch (error) {
    console.error('[Web Push] Could not save subscription:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ success: false, message: 'Push subscription সংরক্ষণ করা যায়নি।' });
  }
});

app.delete('/api/push/subscriptions', async (req: Request, res: Response) => {
  const user = await getAuthUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ success: false, message: 'অ্যাডমিন হিসেবে লগইন করুন।' });
  }
  if (!sql) return res.status(503).json({ success: false, message: 'ডাটাবেস কানেক্টেড নেই।' });
  const endpoint = String(req.body?.endpoint || '').trim();
  if (!endpoint.startsWith('https://') || endpoint.length > 3000) {
    return res.status(400).json({ success: false, message: 'Push endpoint সঠিক নয়।' });
  }

  try {
    await ensureWebPushSubscriptionsTable(sql as any);
    await sql`DELETE FROM admin_push_subscriptions WHERE endpoint = ${endpoint} AND user_id = ${user.id};`;
    return res.json({ success: true });
  } catch (error) {
    console.error('[Web Push] Could not remove subscription:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ success: false, message: 'Push notification বন্ধ করা যায়নি।' });
  }
});

app.post('/api/push/test', async (req: Request, res: Response) => {
  const user = await getAuthUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(401).json({ success: false, message: 'অ্যাডমিন হিসেবে লগইন করুন।' });
  }
  const result = await sendAdminWebPushNotification({
    title: 'ShopZone test notification',
    body: 'আপনার ফোনে order push notification ঠিকভাবে চালু হয়েছে।',
    url: '/?view=admin',
    tag: 'shopzone-push-test',
  }, sql as any);
  if (!result.sent) {
    const message = result.reason === 'missing_vapid_configuration'
      ? 'সার্ভারে Web Push VAPID configuration নেই।'
      : result.reason === 'no_subscriptions'
        ? 'কোনো ফোনে Push চালু করা নেই। এই ফোনে admin dashboard থেকে চালু করুন।'
        : 'Test notification পাঠানো যায়নি। Push subscription ও notification permission পরীক্ষা করুন।';
    return res.status(503).json({ success: false, message });
  }
  return res.json({ success: true, delivered: result.delivered });
});

// =====================================================================
// 📦 POST Create an Order (Telegram Notification Integrated)
// =====================================================================
app.post('/api/orders', async (req: Request, res: Response) => {
  const authUser = await getAuthUser(req);
  const o = req.body;

  if (!o || !o.items || !o.customer) {
    return res.status(400).json({ error: 'Order items and customer details are required' });
  }
  if (!o.customer.name || !o.customer.phone || !o.customer.address) {
    return res.status(400).json({ error: 'নাম, মোবাইল নম্বর ও ঠিকানা দিন।' });
  }

  const customer = { ...o.customer, email: authUser?.email ?? o.customer.email ?? '' };
  const id = o.id || `ord-${Date.now()}`;
  const orderNumber = o.orderNumber || `SZ-${Math.floor(100000 + Math.random() * 900000)}`;

  const orderNotificationPayload = {
    ...o,
    id,
    orderNumber,
    customer,
  };

  if (sql) {
    try {
      await sql`
        INSERT INTO orders (
          id, order_number, created_at, customer, items, subtotal,
          discount, shipping_fee, total, coupon_code, payment_method,
          payment_status, order_status, tracking_history, cancellation_reason, return_reason
        ) VALUES (
          ${id}, ${orderNumber}, ${o.createdAt || new Date().toISOString()},
          ${JSON.stringify(customer)}, ${JSON.stringify(o.items)},
          ${o.subtotal || 0}, ${o.discount || 0}, ${o.shippingFee || 0}, ${o.total || 0},
          ${o.couponCode || null}, ${o.paymentMethod || 'cod'}, ${o.paymentStatus || 'pending'},
          ${o.orderStatus || 'Pending'}, ${JSON.stringify(o.trackingHistory || [])},
          ${o.cancellationReason || null}, ${o.returnReason || null}
        );
      `;
      
      // WhatsApp, Email এবং Telegram নোটিফিকেশন একসাথে ট্রিগার হবে
      const [waResult, emailResult, telegramResult, pushResult] = await Promise.all([
        sendWhatsAppOrderNotification(orderNotificationPayload),
        sendOrderEmailNotification(orderNotificationPayload),
        sendTelegramOrderNotification(orderNotificationPayload),
        sendAdminOrderWebPushNotification(orderNotificationPayload, sql as any),
      ]);

      return res.json({
        success: true,
        source: 'neon',
        id,
        orderNumber,
        whatsappNotified: waResult.sent,
        emailNotified: emailResult.sent,
        telegramNotified: telegramResult.sent,
        webPushNotified: pushResult.sent,
      });
    } catch (err: any) {
      console.error('[Neon DB Error in POST /api/orders]:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  const [waResult, emailResult, telegramResult, pushResult] = await Promise.all([
    sendWhatsAppOrderNotification(orderNotificationPayload),
    sendOrderEmailNotification(orderNotificationPayload),
    sendTelegramOrderNotification(orderNotificationPayload),
    sendAdminOrderWebPushNotification(orderNotificationPayload, sql as any),
  ]);

  return res.json({
    success: true,
    source: 'mock',
    id,
    orderNumber,
    whatsappNotified: waResult.sent,
    emailNotified: emailResult.sent,
    telegramNotified: telegramResult.sent,
    webPushNotified: pushResult.sent,
  });
});

app.patch('/api/orders/:id/status', requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, trackingStep } = req.body;

  if (sql) {
    try {
      if (trackingStep) {
        await sql`
          UPDATE orders 
          SET order_status = ${status},
              tracking_history = tracking_history || ${JSON.stringify([trackingStep])}::jsonb
          WHERE id = ${id};
        `;
      } else {
        await sql`UPDATE orders SET order_status = ${status} WHERE id = ${id};`;
      }
      return res.json({ success: true, source: 'neon' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  return res.json({ success: true, source: 'mock' });
});

app.delete('/api/orders/:id', requireAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  if (sql) {
    try {
      await sql`DELETE FROM orders WHERE id = ${id};`;
      return res.json({ success: true, source: 'neon' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
  return res.json({ success: true, source: 'mock' });
});

app.post('/api/db/seed', requireAdmin, async (_req: Request, res: Response) => {
  const result = await initializeNeonDatabase();
  return res.json(result);
});

try {
  await ensureUsersTable();
  if (sql) console.log('[Auth] users table ready.');
} catch (err) {
  console.error('[Auth] users table error:', err);
}

if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (_req: Request, res: Response) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ShopZone Server running on port ${PORT}`);
});