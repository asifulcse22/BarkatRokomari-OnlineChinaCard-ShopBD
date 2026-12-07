import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, LoaderCircle, Send } from 'lucide-react';

type PushState = 'checking' | 'unsupported' | 'subscribed' | 'not-subscribed';

function decodeVapidPublicKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes.buffer;
}

async function responseMessage(response: Response): Promise<string> {
  const body: any = await response.json().catch(() => ({}));
  return body.message || body.error || 'অনুরোধটি সম্পন্ন করা যায়নি।';
}

export const PushNotificationControl: React.FC = () => {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isIOS, setIsIOS] = useState(false);

  const syncExistingSubscription = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setState('unsupported');
      return;
    }

    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent));
    if (Notification.permission !== 'granted') {
      setState('not-subscribed');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        setState('not-subscribed');
        return;
      }

      const response = await fetch('/api/push/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error(await responseMessage(response));
      setState('subscribed');
    } catch (error) {
      setState('not-subscribed');
      setMessage(error instanceof Error ? error.message : 'Push subscription যাচাই করা যায়নি।');
    }
  }, []);

  useEffect(() => {
    void syncExistingSubscription();
  }, [syncExistingSubscription]);

  const enablePush = async () => {
    setBusy(true);
    setMessage('');
    try {
      if (!window.isSecureContext) throw new Error('Push notification চালাতে সাইটটি HTTPS-এ খুলুন।');
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error(permission === 'denied'
          ? 'ফোনের browser settings থেকে ShopZone notification Allow করুন।'
          : 'Notification permission দেওয়া হয়নি।');
      }

      const keyResponse = await fetch('/api/push/vapid-public-key');
      if (!keyResponse.ok) throw new Error(await responseMessage(keyResponse));
      const keyData: any = await keyResponse.json();
      if (!keyData.publicKey) throw new Error('Push notification server সেটআপ সম্পূর্ণ নয়।');

      const registration = await navigator.serviceWorker.register('/sw.js');
      const subscription = await registration.pushManager.getSubscription()
        || await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidPublicKey(keyData.publicKey),
        });

      const saveResponse = await fetch('/api/push/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!saveResponse.ok) throw new Error(await responseMessage(saveResponse));

      setState('subscribed');
      setMessage('এই ফোনে অর্ডার notification চালু হয়েছে।');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Push notification চালু করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const disablePush = async () => {
    setBusy(true);
    setMessage('');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch('/api/push/subscriptions', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error(await responseMessage(response));
        await subscription.unsubscribe();
      }
      setState('not-subscribed');
      setMessage('এই ফোনে order push বন্ধ করা হয়েছে।');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Push notification বন্ধ করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/push/test', { method: 'POST' });
      if (!response.ok) throw new Error(await responseMessage(response));
      setMessage('Test notification পাঠানো হয়েছে—ফোনের notification tray দেখুন।');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Test notification পাঠানো যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
      <div className="flex items-center gap-2">
        {state === 'subscribed'
          ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          : <Bell className="h-4 w-4 shrink-0 text-indigo-600" />}
        <span className="text-xs font-semibold text-slate-700">
          {state === 'checking' && 'Push status দেখছি…'}
          {state === 'unsupported' && 'এই browser-এ Push সমর্থিত নয়'}
          {state === 'subscribed' && 'এই ফোনে Push চালু'}
          {state === 'not-subscribed' && 'অর্ডার Push বন্ধ'}
        </span>
        {state === 'checking' ? (
          <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" />
        ) : state === 'subscribed' ? (
          <>
            <button
              type="button"
              onClick={sendTest}
              disabled={busy}
              className="ml-auto inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              <Send className="h-3 w-3" /> টেস্ট
            </button>
            <button
              type="button"
              onClick={disablePush}
              disabled={busy}
              aria-label="এই ফোনে push বন্ধ করুন"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
            </button>
          </>
        ) : state === 'not-subscribed' ? (
          <button
            type="button"
            onClick={enablePush}
            disabled={busy}
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy && <LoaderCircle className="h-3 w-3 animate-spin" />}
            <Bell className="h-3 w-3" /> চালু করুন
          </button>
        ) : null}
      </div>
      {message && <p className="mt-1.5 max-w-xs text-[11px] text-slate-500">{message}</p>}
      {isIOS && state !== 'unsupported' && (
        <p className="mt-1 text-[11px] text-slate-500">iPhone হলে Safari থেকে Add to Home Screen করে চালু করুন।</p>
      )}
    </div>
  );
};
