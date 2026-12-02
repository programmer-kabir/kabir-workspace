import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  User,
  Phone,
  MapPin,
  Truck,
  Menu,
  X,
  LogOut,
  Package,
} from 'lucide-react';
import CategoryDropdown from '@/components/CategoryDropdown';
import { Category } from '@/types';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { formatBDT } from '@/lib/api';

export default function Navbar({ categories }: { categories: Category[] }) {
  const navigate = useNavigate();
  const { itemCount, subtotal, openDrawer, location, isHydrated } = useCart();
  const { user, openAuthModal, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      navigate(`/products?search=${encodeURIComponent(q)}`);
      setMobileMenuOpen(false);
    } else {
      navigate('/products');
    }
  };

  return (
    <>
      <div className="bg-store-dark text-white text-[12px] py-2 px-4 sm:px-8 border-b border-white/10 w-full">
        <div className="max-w-[1720px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-medium truncate">
            <Truck size={14} className="text-emerald-400 flex-shrink-0" />
            <span className="truncate">
              সুনামগঞ্জ সদরে মাত্র ৳৩০ থেকে দ্রুত হোম ডেলিভারি (সর্বনিম্ন অর্ডার ৳২০০)
            </span>
          </div>

          <div className="hidden md:flex items-center gap-5 text-[11px] text-gray-300 font-sans flex-shrink-0">
            <div className="flex items-center gap-1 text-emerald-300 font-bangla">
              <MapPin size={12} />
              <span>{isHydrated ? location.areaName : 'সুনামগঞ্জ সদর'}</span>
            </div>

            <a
              href="tel:+8801700000000"
              className="flex items-center gap-1.5 text-emerald-400 font-semibold font-bangla hover:underline"
            >
              <Phone size={12} />
              <span>হেল্পলাইন: 01700-000000</span>
            </a>

            {user ? (
              <div className="flex items-center gap-3">
                <Link
                  to="/account"
                  className="flex items-center gap-1.5 text-white hover:text-emerald-300 transition font-semibold font-bangla"
                >
                  <User size={13} />
                  <span>{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="text-gray-400 hover:text-rose-300 transition flex items-center gap-1"
                  title="লগআউট"
                >
                  <LogOut size={12} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="flex items-center gap-1.5 hover:text-white transition font-medium cursor-pointer"
              >
                <User size={13} />
                <span className="font-bangla">লগইন / রেজিস্টার</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm transition-all w-full">
        <div className="max-w-[1720px] mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 text-gray-700 hover:bg-gray-100 rounded-xl transition"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-store-primary group-hover:scale-105 transition shadow-sm">
                <ShoppingBag size={22} className="text-store-primary" />
              </div>
              <div>
                <span className="text-xl sm:text-2xl font-black tracking-tight text-gray-900 block leading-tight font-sans">
                  SUNAM <span className="text-store-primary">SHOP</span>
                </span>
                <span className="text-[10px] text-gray-400 block -mt-0.5 tracking-widest font-sans uppercase font-bold">
                  GROCERY & FRESH MARKET
                </span>
              </div>
            </Link>
          </div>

          <nav className="hidden xl:flex items-center gap-6 text-[13px] font-semibold text-gray-700 font-sans">
            <Link to="/" className="hover:text-store-primary transition pb-1 font-bold">
              হোম (Home)
            </Link>
            <Link to="/products" className="hover:text-store-primary transition pb-1">
              সকল পণ্য (Shop)
            </Link>
            <CategoryDropdown categories={categories} />
            <Link
              to="/products?sourcing_type=LOCAL_MARKET"
              className="hover:text-store-primary transition pb-1"
            >
              তাজা বাজার (Fresh Market)
            </Link>
            <Link to="/orders/track" className="hover:text-store-primary transition pb-1">
              অর্ডার ট্র্যাক (Track)
            </Link>
            <Link to="/contact" className="hover:text-store-primary transition pb-1">
              যোগাযোগ (Contact)
            </Link>
          </nav>

          <form onSubmit={handleSearch} className="hidden lg:flex items-center relative flex-1 max-w-sm">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="পণ্য খুঁজুন... যেমন: রুই মাছ, চাল, তেল"
              className="w-full pl-9 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-full focus:bg-white focus:border-store-primary focus:ring-2 focus:ring-emerald-100 transition-all outline-none"
            />
            <button type="submit" className="absolute left-3.5 text-gray-400 hover:text-store-primary">
              <Search size={14} />
            </button>
          </form>

          <div className="flex items-center gap-2.5 sm:gap-3.5 flex-shrink-0">
            <Link
              to="/orders/track"
              className="hidden sm:flex p-2 text-gray-600 hover:text-store-primary hover:bg-gray-50 rounded-full transition"
              title="অর্ডার ট্র্যাক করুন"
            >
              <Package size={20} />
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              className="flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100/90 border border-emerald-200/80 rounded-full text-store-primary font-bold text-xs transition shadow-sm cursor-pointer"
            >
              <div className="relative">
                <ShoppingBag size={18} />
                <span className="w-4 h-4 rounded-full bg-store-primary text-white text-[10px] font-bold flex items-center justify-center absolute -top-1.5 -right-2 font-sans">
                  {isHydrated ? itemCount : 0}
                </span>
              </div>
              <span className="hidden sm:inline font-sans font-bold text-gray-900">
                {isHydrated ? formatBDT(subtotal) : '৳0.00'}
              </span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-4">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="পণ্য খুঁজুন..."
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-full outline-none"
              />
              <Search size={14} className="absolute left-3.5 top-3 text-gray-400" />
            </form>

            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <Link
                to="/products"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-gray-50 hover:bg-emerald-50 text-gray-800"
              >
                🛍️ সকল পণ্য
              </Link>
              <Link
                to="/categories"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-gray-50 hover:bg-emerald-50 text-gray-800"
              >
                📦 ক্যাটাগরি
              </Link>
              <Link
                to="/orders/track"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-gray-50 hover:bg-emerald-50 text-gray-800"
              >
                🚚 অর্ডার ট্র্যাক
              </Link>
              {user ? (
                <Link
                  to="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2.5 rounded-xl bg-emerald-50 text-store-primary"
                >
                  👤 {user.full_name}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal();
                  }}
                  className="p-2.5 rounded-xl bg-emerald-50 text-store-primary text-left"
                >
                  🔑 লগইন / রেজিস্টার
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
