import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { PaymentMethod } from '../../types';

import {
  ShieldCheck,
  Tag,
  ArrowLeft,
  Lock,
  Copy,
  Check,
} from 'lucide-react';

const SHOP_BKASH_NUMBER = '01911561232';
const SHOP_BKASH_TYPE = 'Personal';
const SHOP_NAGAD_NUMBER = '01XXXXXXXXX';
const SHOP_NAGAD_TYPE = 'Personal';

const PAY_TONES = {
  bKash: {
    box: 'bg-pink-50/60 border-pink-200',
    title: 'text-pink-950',
    text: 'text-pink-800',
    input: 'border-pink-300 focus:border-pink-600',
    badge: 'bg-pink-600',
  },
  Nagad: {
    box: 'bg-orange-50/60 border-orange-200',
    title: 'text-orange-950',
    text: 'text-orange-800',
    input: 'border-orange-300 focus:border-orange-500',
    badge: 'bg-orange-500',
  },
};

interface PaymentInstructionProps {
  brand: 'bKash' | 'Nagad';
  shopNumber: string;
  shopType: string;
  amount: number;
  senderNumber: string;
  onSenderChange: (v: string) => void;
  trxId: string;
  onTrxChange: (v: string) => void;
  copied: boolean;
  onCopy: () => void;
}

const PaymentInstruction: React.FC<PaymentInstructionProps> = ({
  brand,
  shopNumber,
  shopType,
  amount,
  senderNumber,
  onSenderChange,
  trxId,
  onTrxChange,
  copied,
  onCopy,
}) => {
  const t = PAY_TONES[brand];
  return (
    <div className={`mt-4 p-4 rounded-xl border text-xs space-y-3 ${t.box}`}>
      <span className={`font-bold block ${t.title}`}>{brand} এ টাকা পাঠানোর নিয়ম</span>

      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white border border-slate-200">
        <div className="min-w-0">
          <span className="text-[11px] text-slate-500 block">
            {brand} {shopType} নম্বর
          </span>
          <span className="font-mono text-base font-extrabold text-slate-900 tracking-wide">
            {shopNumber}
          </span>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-[11px] font-bold cursor-pointer ${t.badge}`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'কপি হয়েছে' : 'কপি'}
        </button>
      </div>

      <ol className={`list-decimal pl-4 space-y-1 ${t.text}`}>
        <li>
          {brand} অ্যাপ খুলে <strong>Send Money</strong> এ যান
        </li>
        <li>
          উপরের নম্বরে <strong>৳{amount.toLocaleString()}</strong> পাঠান
        </li>
        <li>
          পাঠানোর পর পাওয়া <strong>TrxID</strong> ও আপনার নম্বর নিচে লিখুন
        </li>
      </ol>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <span className={`font-bold block mb-1 ${t.title}`}>যে নম্বর থেকে পাঠিয়েছেন</span>
          <input
            type="tel"
            value={senderNumber}
            onChange={(e) => onSenderChange(e.target.value)}
            placeholder="01XXXXXXXXX"
            className={`w-full px-3 py-2 text-xs rounded-lg border bg-white focus:outline-none ${t.input}`}
          />
        </div>
        <div>
          <span className={`font-bold block mb-1 ${t.title}`}>Transaction ID (TrxID)</span>
          <input
            type="text"
            value={trxId}
            onChange={(e) => onTrxChange(e.target.value.toUpperCase())}
            placeholder="যেমন 9X29A88L1"
            className={`w-full px-3 py-2 text-xs rounded-lg border bg-white font-mono focus:outline-none ${t.input}`}
          />
        </div>
      </div>
      <p className={`text-[11px] ${t.text}`}>আমরা TrxID মিলিয়ে আপনার অর্ডার কনফার্ম করব।</p>
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    products,
    cartSubtotal,
    cartDiscount,
    cartShippingFee,
    cartTotal,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    placeOrder,
    setActiveCustomerPage,
    setQuickViewProduct,
    showToast,
  } = useStore();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'Bangladesh',
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [bkashNumber, setBkashNumber] = useState('');
  const [nagadNumber, setNagadNumber] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [bkashTrxId, setBkashTrxId] = useState('');
  const [nagadTrxId, setNagadTrxId] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const copyNumber = async (num: string, key: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      showToast('কপি করা যায়নি, নম্বরটি হাতে লিখে নিন।', 'error');
    }
  };

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900 mb-2">Your cart is empty</h2>
        <p className="text-xs text-slate-500 mb-6">
          You don&apos;t have any products ready for checkout.
        </p>
        <button
          onClick={() => setActiveCustomerPage('catalog')}
          className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
        >
          Browse Products
        </button>
      </div>
    );
  }

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    if (!couponInput.trim()) return;
    const res = applyCoupon(couponInput);
    if (!res.success) {
      setCouponError(res.message);
    } else {
      setCouponInput('');
    }
  };

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone || !formData.address) {
      showToast('Please fill in your delivery contact details.', 'error');
      return;
    }

    if (paymentMethod === 'bkash' && (!bkashNumber.trim() || !bkashTrxId.trim())) {
      showToast('বিকাশের নম্বর ও TrxID দিন।', 'error');
      return;
    }
    if (paymentMethod === 'nagad' && (!nagadNumber.trim() || !nagadTrxId.trim())) {
      showToast('নগদের নম্বর ও TrxID দিন।', 'error');
      return;
    }
    if (paymentMethod === 'card' && (!cardNumber.trim() || !cardExpiry.trim() || !cardCvc.trim())) {
      showToast('Please fill in your card details.', 'error');
      return;
    }

    setIsSubmitting(true);

    const orderItems = cart.map((item) => {
      const p = products.find((prod) => prod.id === item.productId);
      const varNotes = [
        item.selectedSize ? `Size: ${item.selectedSize}` : null,
        item.selectedColor ? `Color: ${item.selectedColor}` : null,
      ]
        .filter(Boolean)
        .join(', ');

      return {
        productId: item.productId,
        title: p?.title || 'Product',
        image: p?.images[0] || '',
        price: item.unitPrice,
        quantity: item.quantity,
        variations: varNotes || undefined,
      };
    });

    const paymentNote =
      paymentMethod === 'bkash'
        ? `bKash নম্বর: ${bkashNumber.trim()}, TrxID: ${bkashTrxId.trim()}`
        : paymentMethod === 'nagad'
        ? `Nagad নম্বর: ${nagadNumber.trim()}, TrxID: ${nagadTrxId.trim()}`
        : undefined;

    setTimeout(() => {
      placeOrder({
        customer: { ...formData, email: formData?.email ?? formData.email },
        items: orderItems,
        subtotal: cartSubtotal,
        discount: cartDiscount,
        shippingFee: cartShippingFee,
        total: cartTotal,
        couponCode: appliedCoupon?.code,
        paymentMethod,
        paymentNote,
        paymentStatus: 'pending',
        orderStatus: 'Pending',
      });

      // 📱 সরাসরি ক্লায়েন্টের WhatsApp-এ অর্ডারের তথ্য পাঠানোর লিঙ্ক ওপেন করা (Click-to-Chat)
      const clientPhone = '8801743204914';
      const itemsText = orderItems
        .map((i) => `• ${i.title} (${i.quantity} pcs) - ৳${i.price * i.quantity}`)
        .join('\n');

      const whatsappMessage = `🚨 *নতুন অর্ডার কনফার্ম হয়েছে!* (ShopZone)\n\n` +
        `👤 *কাস্টমার:* ${formData.name}\n` +
        `📞 *ফোন:* ${formData.phone}\n` +
        `📍 *ঠিকানা:* ${formData.address}, ${formData.city}\n\n` +
        `🛒 *পণ্যসমূহ:*\n${itemsText}\n\n` +
        `💵 *মোট টাকা:* ৳${cartTotal}\n` +
        `💳 *পেমেন্ট পদ্ধতি:* ${paymentMethod.toUpperCase()}\n` +
        (paymentNote ? `📝 *পেমেন্ট নোট/TrxID:* ${paymentNote}` : '');

      const waUrl = `https://wa.me/${clientPhone}?text=${encodeURIComponent(whatsappMessage)}`;
      window.open(waUrl, '_blank');

      setIsSubmitting(false);
    }, 700);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <button
        onClick={() => setActiveCustomerPage('catalog')}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-indigo-600 transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Continue Shopping</span>
      </button>

      <h1 className="text-2xl font-extrabold text-slate-950 mb-8 tracking-tight">
        Secure Checkout & Order Review
      </h1>

      <form onSubmit={handleConfirmOrder}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <h2 className="text-sm font-bold text-slate-950 mb-1 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                  1
                </span>
                <span>Delivery Address & Recipient Details</span>
              </h2>
              <p className="text-xs text-slate-500 mb-5 pl-7">
                Your order will be dispatched to this location with live SMS courier tracking.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="আপনার পুরো নাম"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Phone Number (SMS alerts) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                {/*<div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Email Address (optional)
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-600"
                  />
                </div> */}

                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Street Address & House / Flat No. *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="বাসা/ফ্ল্যাট নং, রোড, এলাকা"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">City / District *</label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="ঢাকা"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={formData.postalCode}
                    onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                    placeholder="1200"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <h2 className="text-sm font-bold text-slate-950 mb-1 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center">
                  2
                </span>
                <span>Select Payment Gateway</span>
              </h2>
              <p className="text-xs text-slate-500 mb-5 pl-7">
                All digital transactions are encrypted with 256-bit bank-grade SSL security.
              </p>

              <div className="space-y-3">
                <label
                  className={`flex items-start justify-between p-4 rounded-xl border-2 transition-all cursor-pointer ${
                    paymentMethod === 'bkash'
                      ? 'border-pink-600 bg-pink-50/30'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'bkash'}
                      onChange={() => setPaymentMethod('bkash')}
                      className="mt-0.5 accent-pink-600"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">bKash Mobile Payment</span>
                      <span className="text-[11px] text-slate-500">
                        Pay instantly via bKash personal or merchant account. Instant settlement.
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-pink-100 text-pink-700">
                    bKash
                  </span>
                </label>

                <label
                  className={`flex items-start justify-between p-4 rounded-xl border-2 transition-all cursor-pointer ${
                    paymentMethod === 'nagad'
                      ? 'border-orange-500 bg-orange-50/30'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'nagad'}
                      onChange={() => setPaymentMethod('nagad')}
                      className="mt-0.5 accent-orange-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Nagad Digital Wallet</span>
                      <span className="text-[11px] text-slate-500">
                        Fast and secure payment with Nagad account pin confirmation.
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-700">
                    Nagad
                  </span>
                </label>

                <label
                  className={`flex items-start justify-between p-4 rounded-xl border-2 transition-all cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-0.5 accent-slate-900"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Cash on Delivery (COD)</span>
                      <span className="text-[11px] text-slate-500">
                        Pay cash to the delivery rider after inspecting your package.
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                    COD
                  </span>
                </label>
              </div>

              {paymentMethod === 'bkash' && (
                <PaymentInstruction
                  brand="bKash"
                  shopNumber={SHOP_BKASH_NUMBER}
                  shopType={SHOP_BKASH_TYPE}
                  amount={cartTotal}
                  senderNumber={bkashNumber}
                  onSenderChange={setBkashNumber}
                  trxId={bkashTrxId}
                  onTrxChange={setBkashTrxId}
                  copied={copiedKey === 'bkash'}
                  onCopy={() => copyNumber(SHOP_BKASH_NUMBER, 'bkash')}
                />
              )}

              {paymentMethod === 'nagad' && (
                <PaymentInstruction
                  brand="Nagad"
                  shopNumber={SHOP_NAGAD_NUMBER}
                  shopType={SHOP_NAGAD_TYPE}
                  amount={cartTotal}
                  senderNumber={nagadNumber}
                  onSenderChange={setNagadNumber}
                  trxId={nagadTrxId}
                  onTrxChange={setNagadTrxId}
                  copied={copiedKey === 'nagad'}
                  onCopy={() => copyNumber(SHOP_NAGAD_NUMBER, 'nagad')}
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-950">
                  অর্ডারের আইটেম সমূহ ({cart.length} টি)
                </h2>
                <span className="text-[10px] text-violet-600 font-semibold bg-violet-50 px-2 py-0.5 rounded-full">
                  ক্লিক করে বিস্তারিত দেখুন 👁️
                </span>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.map((item) => {
                  const p = products.find((prod) => prod.id === item.productId);
                  if (!p) return null;

                  return (
                    <div
                      key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                      onClick={() => setQuickViewProduct(p)}
                      className="group flex items-center gap-3 text-xs p-2 rounded-xl hover:bg-violet-50/60 border border-transparent hover:border-violet-100 transition-all cursor-pointer"
                      title="পণ্যটির ছবি ও বিবরণ দেখতে ক্লিক করুন"
                    >
                      <div className="relative shrink-0 overflow-hidden rounded-lg">
                        <img
                          src={p.images[0]}
                          alt={p.title}
                          className="w-14 h-14 rounded-lg object-contain border border-slate-200/80 bg-white p-1 transition-transform group-hover:scale-105"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 group-hover:text-violet-700 transition-colors line-clamp-1">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          পরিমাণ: {item.quantity}{' '}
                          {item.selectedSize && `· Size: ${item.selectedSize}`}{' '}
                          {item.selectedColor && `· Color: ${item.selectedColor}`}
                        </p>
                      </div>
                      <span className="font-extrabold text-violet-700 shrink-0 font-mono text-xs">
                        ৳{(item.unitPrice * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100">
                {appliedCoupon ? (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <div className="flex items-center gap-2">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-bold text-emerald-900">{appliedCoupon.code}</span>
                      <span className="text-emerald-700">(-৳{cartDiscount.toLocaleString()})</span>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Coupon code"
                        className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 uppercase bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-600"
                      />
                      <button
                        type="button"
                        onClick={handleCouponSubmit}
                        className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-xl cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && <p className="text-[11px] text-rose-600">{couponError}</p>}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>৳{cartSubtotal.toLocaleString()}</span>
                </div>
                {cartDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount Coupon</span>
                    <span>-৳{cartDiscount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Standard Shipping</span>
                  <span>{cartShippingFee === 0 ? 'FREE' : `৳${cartShippingFee.toLocaleString()}`}</span>
                </div>
                <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-950">
                  <span>Total Amount</span>
                  <span>৳{cartTotal.toLocaleString()}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                <Lock className="w-4 h-4 text-blue-100" />
                <span>{isSubmitting ? 'Verifying & Placing Order...' : 'Confirm Order & Pay'}</span>
              </button>

              <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>30-Day Money Back Guarantee · Encrypted Checkout</span>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};