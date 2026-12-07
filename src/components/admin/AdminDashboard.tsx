import React from 'react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { ProductManagement } from './ProductManagement';
import { OrderManagement } from './OrderManagement';
import { CouponManagement } from './CouponManagement';
import { PushNotificationControl } from './PushNotificationControl';
import {
  Package,
  ShoppingBag,
  Tag,
  Banknote,
  Clock,
  ArrowLeft,
  LogOut,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    activeAdminTab,
    setActiveAdminTab,
    setViewMode,
    orders,
    products,
  } = useStore();
  const { user, logout } = useAuth();

  const totalGrossRevenue = orders
    .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned')
    .reduce((sum, o) => sum + o.total, 0);
  const pendingOrdersCount = orders.filter((o) => o.orderStatus === 'Pending').length;
  const currentTab =
    activeAdminTab === 'products' || activeAdminTab === 'coupons'
      ? activeAdminTab
      : 'orders';

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Clean Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950 tracking-tight">
            অ্যাডমিন ড্যাশবোর্ড
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {user?.name ? `${user.name} (${user.email})` : 'অর্ডার, কাস্টমার যোগাযোগ ও পণ্য ম্যানেজমেন্ট'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <PushNotificationControl />
          <button
            onClick={() => setViewMode('customer')}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400" />
            <span>দোকানে ফিরুন</span>
          </button>

          <button
            onClick={() => logout()}
            className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      {/* Clean KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">
              মোট বিক্রি
            </span>
            <span className="text-lg font-extrabold text-slate-950">
              ৳{totalGrossRevenue.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">
              মোট অর্ডার
            </span>
            <span className="text-lg font-extrabold text-slate-950">
              {orders.length}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">
              পেন্ডিং অর্ডার
            </span>
            <span className="text-lg font-extrabold text-amber-600">
              {pendingOrdersCount}
            </span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3.5">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 block">
              মোট পণ্য
            </span>
            <span className="text-lg font-extrabold text-slate-950">
              {products.length}
            </span>
          </div>
        </div>
      </div>

      {/* Simple 3-Tab Navigation */}
      <div className="flex border-b border-slate-200 gap-6 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveAdminTab('orders')}
          className={`pb-3 text-xs font-bold transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            currentTab === 'orders'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>অর্ডার তালিকা ({orders.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('products')}
          className={`pb-3 text-xs font-bold transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            currentTab === 'products'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>পণ্য ম্যানেজমেন্ট ({products.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('coupons')}
          className={`pb-3 text-xs font-bold transition-colors border-b-2 flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            currentTab === 'coupons'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>কুপন ও ছাড়</span>
        </button>
      </div>

      {/* Selected Admin View */}
      {currentTab === 'orders' && <OrderManagement />}
      {currentTab === 'products' && <ProductManagement />}
      {currentTab === 'coupons' && <CouponManagement />}
    </div>
  );
};
