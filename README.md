<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/1006a987-b20c-4a83-ba4c-f814565846ea

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Order notifications

Telegram and Web Push are sent independently when an order is placed. For Web Push:

1. Run `npm run generate:vapid` locally and copy the three generated variables into your ignored local `.env` file. Never commit or share `WEB_PUSH_VAPID_PRIVATE_KEY`.
2. In Cloudflare Pages, add `WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`, and `WEB_PUSH_VAPID_SUBJECT` under **Settings → Variables and Secrets**. Store the private key as a secret, then redeploy.
3. Sign in as an admin on each phone, open the admin dashboard, press **চালু করুন**, and allow notifications. Use **টেস্ট** to verify delivery.
4. On iPhone, open the site in Safari, use **Share → Add to Home Screen**, open the installed site, then enable notifications from the admin dashboard. Android can use Chrome and allow the notification prompt.

Push subscriptions are stored in the Neon `admin_push_subscriptions` table. The app creates it automatically when push is enabled; it is also included in `neon-schema.sql`.
