import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchApi, formatBDT } from '@/lib/api';
import { Category, DeliveryZone, Product } from '@/types';
import ProductCard from '@/components/ProductCard';
import {
  Truck,
  ShieldCheck,
  RotateCcw,
  CreditCard,
  ChevronRight,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchApi<Category[]>('/categories'),
      fetchApi<DeliveryZone[]>('/delivery-zones'),
      fetchApi<Product[]>('/products?limit=12&sort=featured'),
    ])
      .then(([catRes, zoneRes, prodRes]) => {
        if (Array.isArray(catRes?.data)) setCategories(catRes.data);
        if (Array.isArray(zoneRes?.data)) setZones(zoneRes.data);
        if (Array.isArray(prodRes?.data)) setProducts(prodRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-12 pb-24 w-full">
      {/* 1. HERO BANNER */}
      <section className="max-w-[1720px] mx-auto px-4 sm:px-8 pt-6">
        <div className="bg-[#F4F7F4] rounded-3xl sm:rounded-[2.5rem] p-8 sm:p-14 lg:p-16 border border-[#E2EAE2] relative overflow-hidden shadow-sm w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-14">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/90 text-store-primary text-xs font-bold font-sans tracking-wide">
                <Sparkles size={14} className="text-store-primary" />
                <span>সুনামগঞ্জ সদর বিশেষ হোম ডেলিভারি | Sunamganj Sadar Service</span>
              </div>

              <div className="space-y-2">
                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-gray-900 tracking-tight leading-[1.12]">
                  Fresh Groceries, <br />
                  <span className="text-store-accent">Delivered to You</span>
                </h1>
                <p className="text-lg sm:text-xl font-bold text-gray-800 font-bangla pt-1">
                  আপনার বাজার, এখন আপনার হাতেই — তাজা ও খাঁটি পণ্যের বিশ্বস্ত ঠিকানা
                </p>
              </div>

              <p className="text-gray-600 text-xs sm:text-sm leading-relaxed max-w-xl">
                সুনামগঞ্জ সদরের পুরাতন বাজার ও নতুন বাজার থেকে প্রতিদিন সকালে সংগৃহীত টাটকা মাছ, মাংস, শাকসবজি এবং মানসম্মত মুদি পণ্য সবচেয়ে দ্রুততম সময়ে সরাসরি আপনার ঘরে পৌঁছে দিচ্ছে সুনাম শপ।
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Link
                  to="/products"
                  className="px-9 py-4 bg-store-primary hover:bg-store-primaryHover text-white text-xs sm:text-sm font-bold rounded-full shadow-lg transition flex items-center gap-2.5 group"
                >
                  <span>SHOP NOW (বাজার শুরু করুন)</span>
                  <ArrowRight size={16} className="group-hover:translate-x-1.5 transition" />
                </Link>

                <Link
                  to="/categories"
                  className="px-7 py-4 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 text-xs sm:text-sm font-bold rounded-full transition shadow-sm"
                >
                  ক্যাটাগরি দেখুন (View Categories)
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 relative flex justify-center items-center">
              <div className="absolute -top-4 right-2 sm:right-6 bg-white/95 backdrop-blur-md border border-emerald-100 shadow-lg rounded-2xl p-3 flex items-center gap-2.5 z-10">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-store-primary flex items-center justify-center font-bold text-xl">
                  🌿
                </div>
                <div>
                  <span className="text-xs font-black text-gray-900 block leading-tight font-sans">
                    100% FRESH
                  </span>
                  <span className="text-[10px] text-gray-500 block uppercase tracking-wider font-semibold">
                    GUARANTEE
                  </span>
                </div>
              </div>

              <div className="w-full max-w-md aspect-square bg-gradient-to-b from-emerald-100/70 to-emerald-200/50 rounded-3xl sm:rounded-[2.5rem] p-8 flex flex-col items-center justify-center border border-emerald-200/60 shadow-inner group">
                <div className="text-9xl filter drop-shadow-lg group-hover:scale-105 transition-transform duration-300">
                  🧺
                </div>
                <div className="mt-4 px-5 py-1.5 bg-store-primary text-white rounded-full text-xs font-bold tracking-widest font-sans uppercase shadow-md">
                  SUNAM SHOP FRESH CRATE
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VALUE PROPS ROW */}
      <section className="max-w-[1720px] mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-store-primary flex items-center justify-center flex-shrink-0">
              <Truck size={24} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 leading-tight">Same Day Delivery</h4>
              <p className="text-[11px] text-gray-500 mt-0.5 font-bangla">সুনামগঞ্জ সদর পৌর শহর (৩০-৬০ মিনিট)</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-store-primary flex items-center justify-center flex-shrink-0">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 leading-tight">Fresh Guarantee</h4>
              <p className="text-[11px] text-gray-500 mt-0.5 font-bangla">হাওর ও নদীর তাজা মাছ এবং খাঁটি পণ্য</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-store-primary flex items-center justify-center flex-shrink-0">
              <CreditCard size={24} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 leading-tight">Secure Payments</h4>
              <p className="text-[11px] text-gray-500 mt-0.5 font-bangla">ক্যাশ অন ডেলিভারি (Cash on Delivery)</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-gray-100 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-store-primary flex items-center justify-center flex-shrink-0">
              <RotateCcw size={24} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900 leading-tight">Easy Returns</h4>
              <p className="text-[11px] text-gray-500 mt-0.5 font-bangla">পণ্য অপছন্দ হলে তাৎক্ষণিক পরিবর্তন</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SHOP BY CATEGORY */}
      <section id="categories" className="max-w-[1720px] mx-auto px-4 sm:px-8 pt-2">
        <div className="flex items-center justify-between mb-6 pb-2 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-store-primary"></span>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 font-sans tracking-tight uppercase">
                SHOP BY CATEGORY | পণ্য ক্যাটাগরি
              </h2>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              প্রয়োজনীয় ক্যাটাগরি অনুযায়ী সাজানো তাজা বাজার ও মুদি সামগ্রী
            </p>
          </div>
          <Link
            to="/categories"
            className="text-xs font-bold text-store-primary hover:text-store-primaryHover flex items-center gap-1 transition font-sans uppercase tracking-wider"
          >
            <span>সকল ক্যাটাগরি (VIEW ALL)</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-9 gap-4">
          {loading
            ? Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="bg-gray-100 animate-pulse rounded-2xl aspect-[4/5]" />
              ))
            : categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="group bg-[#F6F7F9] hover:bg-white border border-transparent hover:border-emerald-300 rounded-2xl p-4 text-center flex flex-col items-center justify-between transition-all duration-200 shadow-sm hover:shadow-md aspect-[4/5]"
                >
                  <div className="w-full flex-1 flex items-center justify-center">
                    <span className="text-5xl group-hover:scale-110 transition-transform duration-300 filter drop-shadow-sm">
                      {cat.image || '📦'}
                    </span>
                  </div>

                  <div className="mt-2 w-full">
                    <h3 className="font-bold text-xs sm:text-sm text-gray-900 group-hover:text-store-primary transition leading-snug truncate">
                      {cat.name_bn}
                    </h3>
                    <span className="text-[10px] text-gray-400 font-sans block truncate mt-0.5">
                      {cat.name_en}
                    </span>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* 4. FEATURED PRODUCTS */}
      <section id="best-sellers" className="max-w-[1720px] mx-auto px-4 sm:px-8 pt-4">
        <div className="flex items-center justify-between mb-6 pb-2 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-store-accent"></span>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 font-sans tracking-tight uppercase">
                FEATURED PRODUCTS | সেরা পণ্যসমূহ
              </h2>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              সুনামগঞ্জ সদরের সবচেয়ে জনপ্রিয় তাজা মাছ, মাংস ও গ্রোসারি পণ্য
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs font-bold text-store-primary hover:text-store-primaryHover flex items-center gap-1 transition font-sans uppercase tracking-wider"
          >
            <span>সব পণ্য দেখুন (VIEW ALL)</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-5">
          {loading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="bg-white border border-gray-100 rounded-3xl h-72 animate-pulse" />
              ))
            : products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      {/* 5. DELIVERY NETWORK */}
      <section id="delivery-info" className="max-w-[1720px] mx-auto px-4 sm:px-8 pt-6">
        <div className="bg-[#F4F7F4] rounded-3xl p-8 sm:p-12 border border-[#E2EAE2]">
          <div className="max-w-3xl mb-8">
            <span className="text-xs font-bold text-store-primary uppercase tracking-wider block mb-1">
              ডেলিভারি নেটওয়ার্ক | DELIVERY NETWORK
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              সুনামগঞ্জ সদর পৌর এলাকা ও উপ-শহরের প্রতিটি কোণায় আমাদের সেবা
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1.5 leading-relaxed">
              সকাল ৭:০০টা থেকে রাত ৯:০০টা পর্যন্ত আপনার অর্ডারের সর্বোচ্চ ৬০ মিনিটের মধ্যে তাজা মাছ, শাকসবজি ও গ্রোসারি পৌঁছে দিচ্ছে সুনাম শপ রাইডার টিম।
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {zones.map((zone, idx) => (
              <div
                key={zone.id}
                className="bg-white p-7 rounded-2xl border border-gray-100 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-gray-900 text-base">{zone.zone_name_bn}</h4>
                    <p className="text-xs text-gray-500 mt-0.5">
                      আনুমানিক সময়: {zone.estimated_delivery_time} | সর্বনিম্ন অর্ডার:{' '}
                      {formatBDT(zone.min_order_amount)}
                    </p>
                  </div>
                  <span
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold text-white flex-shrink-0 ${
                      idx === 0 ? 'bg-store-primary' : 'bg-gray-800'
                    }`}
                  >
                    চার্জ {formatBDT(zone.delivery_charge)}
                  </span>
                </div>
                <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2 text-xs text-gray-700">
                  {zone.areas?.map((area) => (
                    <span
                      key={area.id}
                      className="px-3 py-1 bg-gray-100 rounded-lg font-medium"
                    >
                      {area.area_name_bn} ({area.area_name_en})
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
