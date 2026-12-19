import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, userApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';

interface CatalogProduct {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  category_name: string | null;
  unit_name: string | null;
  price: number;
  stock_qty: number;
  enable_stock: number;
}

interface CartItem extends CatalogProduct {
  qty: number;
}

type PayMethod = 'cash' | 'bkash' | 'nagad' | 'bank_transfer';

export function OrderTab({ onOrderSuccess }: { onOrderSuccess: () => void }) {
  const qc = useQueryClient();
  const { isApprovedInvestor, investorDiscountPercent } = useAuth();
  const { lang } = useLang();
  const bn = lang === 'bn';

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PayMethod>('cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['portal-catalog', search, categoryId],
    queryFn: () => {
      const qs = new URLSearchParams({
        ...(search ? { search } : {}),
        ...(categoryId ? { category_id: categoryId } : {}),
      });
      return userApi<{
        products: CatalogProduct[];
        categories: Array<{ id: number; name: string }>;
      }>(`/portal/catalog.php?${qs.toString()}`);
    },
  });

  const products = data?.products ?? [];
  const categories = data?.categories ?? [];

  const getCartQty = (variationId: number) =>
    cart.find((c) => c.variation_id === variationId)?.qty ?? 0;

  const addToCart = (prod: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.variation_id === prod.variation_id);
      if (existing) {
        if (prod.enable_stock === 1 && existing.qty >= prod.stock_qty) {
          return prev;
        }
        return prev.map((c) =>
          c.variation_id === prod.variation_id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { ...prod, qty: 1 }];
    });
  };

  const updateQty = (variationId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.variation_id !== variationId) return c;
          const next = c.qty + delta;
          if (next <= 0) return null;
          if (delta > 0 && c.enable_stock === 1 && next > c.stock_qty) return c;
          return { ...c, qty: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const totalItems = cart.reduce((acc, c) => acc + c.qty, 0);
  const cartTotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  const invDiscPct = isApprovedInvestor ? investorDiscountPercent || 2 : 0;
  const invDiscAmt = isApprovedInvestor ? Math.round(cartTotal * (invDiscPct / 100) * 100) / 100 : 0;
  const netPayable = Math.max(0, Math.round((cartTotal - invDiscAmt) * 100) / 100);

  const paymentOptions: Array<[PayMethod, string]> = bn
    ? [
        ['cash', 'ক্যাশ (COD)'],
        ['bkash', 'বিকাশ'],
        ['nagad', 'নগদ'],
        ['bank_transfer', 'ব্যাংক'],
      ]
    : [
        ['cash', 'Cash (COD)'],
        ['bkash', 'bKash'],
        ['nagad', 'Nagad'],
        ['bank_transfer', 'Bank'],
      ];

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await userApi<{ order: { invoice_no: string; final_total: number } }>(
        '/portal/place-order.php',
        {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map((c) => ({ variation_id: c.variation_id, quantity: c.qty })),
            delivery_address: address,
            note,
            payment_method: paymentMethod,
            payment_ref: paymentRef,
          }),
        }
      );
      setCart([]);
      setNote('');
      setPaymentRef('');
      setCartOpen(false);
      setFeedback({
        type: 'ok',
        text: bn
          ? `অর্ডার #${res.order.invoice_no} (${formatMoney(res.order.final_total)}) সফলভাবে জমা হয়েছে!`
          : `Order #${res.order.invoice_no} (${formatMoney(res.order.final_total)}) placed!`,
      });
      await qc.invalidateQueries({ queryKey: ['portal-overview'] });
      await qc.invalidateQueries({ queryKey: ['portal-purchases'] });
      await qc.invalidateQueries({ queryKey: ['portal-dues'] });
      await qc.invalidateQueries({ queryKey: ['portal-catalog'] });
      setTimeout(() => onOrderSuccess(), 1200);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to place order.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Product Catalog */}
      <div className="space-y-4 lg:col-span-8">
        {feedback && (
          <div
            className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-xs ${
              feedback.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {isApprovedInvestor && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {bn
                ? `অভিনন্দন! আপনার প্রতিটি অর্ডারে অটোমেটিক ${invDiscPct}% অতিরিক্ত ইনভেস্টর ছাড় যুক্ত হবে।`
                : `Approved Investor perk: Extra ${invDiscPct}% discount applies automatically at checkout!`}
            </span>
          </div>
        )}

        {/* Unified Search & Category Filter Pills Card */}
        <div className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={bn ? 'পণ্য খুঁজুন (নাম বা SKU)...' : 'Search products by name or SKU...'}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {categories.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setCategoryId('')}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  categoryId === ''
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {bn ? 'সব পণ্য' : 'All'} ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(String(cat.id))}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    categoryId === String(cat.id)
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-3xl bg-slate-200/70" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 bg-white p-12 text-center">
            <Package className="mx-auto mb-2 h-9 w-9 text-slate-300" />
            <div className="text-sm font-semibold text-slate-500">
              {bn ? 'কোনো পণ্য পাওয়া যায়নি।' : 'No matching products found.'}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const outOfStock = p.enable_stock === 1 && p.stock_qty <= 0;
              const lowStock = p.enable_stock === 1 && p.stock_qty > 0 && p.stock_qty <= 10;
              const inCartQty = getCartQty(p.variation_id);

              return (
                <div
                  key={p.variation_id}
                  className={`group flex flex-col justify-between rounded-3xl border bg-white p-4 shadow-xs transition-all duration-150 ${
                    inCartQty > 0
                      ? 'border-indigo-400 ring-2 ring-indigo-500/15 shadow-sm'
                      : 'border-slate-200/80 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                        {p.sku}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          outOfStock
                            ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200'
                            : lowStock
                              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {outOfStock
                          ? bn
                            ? 'স্টক শেষ'
                            : 'Out of stock'
                          : `${p.stock_qty} ${p.unit_name ?? ''}`}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-start gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl transition ${
                          inCartQty > 0
                            ? 'bg-indigo-600 text-white'
                            : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                        }`}
                      >
                        <Package className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                          {p.name}
                        </h4>
                        {p.category_name && (
                          <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                            {p.category_name}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div>
                      <div className="text-base font-extrabold tabular-nums text-indigo-700">
                        {formatMoney(p.price)}
                      </div>
                    </div>

                    {inCartQty > 0 ? (
                      <div className="flex items-center gap-1 rounded-2xl bg-indigo-50 p-1 ring-1 ring-indigo-200">
                        <button
                          type="button"
                          onClick={() => updateQty(p.variation_id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-xl bg-white text-indigo-700 shadow-2xs transition hover:bg-indigo-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[24px] text-center text-xs font-extrabold tabular-nums text-indigo-900">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          disabled={p.enable_stock === 1 && inCartQty >= p.stock_qty}
                          onClick={() => addToCart(p)}
                          className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(p)}
                        className="inline-flex items-center gap-1 rounded-2xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-indigo-600 active:scale-95 disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {bn ? 'যোগ করুন' : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Sticky Cart Panel */}
      <div className="hidden lg:col-span-4 lg:block">
        <div className="sticky top-24 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShoppingCart className="h-4 w-4" />
              </div>
              <span className="text-sm font-extrabold text-slate-900">
                {bn ? 'অর্ডার কার্ট' : 'Order Cart'}
              </span>
            </div>
            <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
              {totalItems}
            </span>
          </div>

          {cart.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-300">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <div className="text-sm font-bold text-slate-600">
                {bn ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {bn ? 'বাম পাশের তালিকা থেকে পণ্য যোগ করুন' : 'Tap "+ Add" on any product to start'}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {cart.map((c) => (
                  <div
                    key={c.variation_id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-slate-900">{c.name}</div>
                      <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {formatMoney(c.price)} × {c.qty} ={' '}
                        <span className="text-indigo-700">{formatMoney(c.price * c.qty)}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(c.variation_id, -c.qty)}
                        className="ml-0.5 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Payment Method Tiles */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-bold text-slate-600">
                  {bn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {paymentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                        paymentMethod === val
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/10'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'cash' && (
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={bn ? 'TxID / রেফারেন্স (ঐচ্ছিক)' : 'TxID / Reference (optional)'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                  />
                )}
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery address (optional)'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={bn ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              {/* Totals Breakdown */}
              <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(cartTotal)}</span>
                </div>
                {invDiscAmt > 0 && (
                  <div className="flex items-center justify-between font-bold text-emerald-700">
                    <span>
                      {bn ? `ইনভেস্টর ছাড় (${invDiscPct}%)` : `Investor Discount (${invDiscPct}%)`}
                    </span>
                    <span className="tabular-nums">-{formatMoney(invDiscAmt)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                  <span className="text-sm font-bold text-slate-700">
                    {bn ? 'সর্বমোট' : 'Total'}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-indigo-700">
                    {formatMoney(netPayable)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="w-full rounded-2xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
              >
                {submitting
                  ? bn
                    ? 'অর্ডার হচ্ছে...'
                    : 'Placing Order...'
                  : bn
                    ? 'অর্ডার কনফার্ম করুন'
                    : 'Place Order'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Floating Cart Bar & Bottom Sheet (APK Friendly) */}
      {cart.length > 0 && (
        <div className="fixed inset-x-3 bottom-20 z-30 lg:hidden">
          {cartOpen && (
            <div className="mb-2 rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-slate-200">
              <div className="mb-3 flex items-center justify-between text-sm font-extrabold">
                <span>
                  {bn ? `আপনার কার্ট (${totalItems})` : `Your Cart (${totalItems})`}
                </span>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
                >
                  {bn ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
              <div className="max-h-40 space-y-2 overflow-y-auto text-xs">
                {cart.map((c) => (
                  <div key={c.variation_id} className="flex items-center justify-between">
                    <span className="truncate pr-2 font-semibold text-slate-800">{c.name}</span>
                    <span className="shrink-0 font-bold tabular-nums text-indigo-700">
                      {c.qty} × {formatMoney(c.price)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {paymentOptions.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPaymentMethod(val)}
                      className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                        paymentMethod === val
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {paymentMethod !== 'cash' && (
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={bn ? 'TxID / রেফারেন্স (ঐচ্ছিক)' : 'TxID / Reference (optional)'}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                )}
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery address (optional)'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={bn ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between rounded-2xl bg-slate-950 px-4 py-3 text-white shadow-xl">
            <button
              type="button"
              onClick={() => setCartOpen((o) => !o)}
              className="text-left"
            >
              <div className="text-[10px] font-medium text-slate-400">
                {totalItems} {bn ? 'টি পণ্য' : 'items'}
                {invDiscAmt > 0 ? ` · Investor -${invDiscPct}%` : ''}
              </div>
              <div className="text-base font-extrabold tabular-nums">{formatMoney(netPayable)}</div>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handlePlaceOrder}
              className="rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 disabled:opacity-60"
            >
              {submitting
                ? bn
                  ? 'হচ্ছে...'
                  : 'Placing...'
                : bn
                  ? 'অর্ডার করুন →'
                  : 'Place Order →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
