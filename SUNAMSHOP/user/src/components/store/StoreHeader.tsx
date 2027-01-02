import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Folder,
  Gift,
  Globe,
  Heart,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  Truck,
  User,
  X,
} from 'lucide-react';
import {
  fmtBDT,
  resolveStoreImg,
  type StoreCat,
  type StoreCoupon,
  type StoreDeliveryOffer,
  type StoreRewardCredit,
} from './storeTypes';

interface StoreHeaderProps {
  bn: boolean;
  toggleLang: () => void;
  userName: string | null;
  categories: StoreCat[];
  deliveryOffer: StoreDeliveryOffer;
  rewardCredit: StoreRewardCredit;
  coupons: StoreCoupon[];
  cartCount: number;
  cartSubtotal: number;
  wishlistCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  onPickCategory: (id: number | null) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onNavigate: (path: string) => void;
}

export function StoreHeader({
  bn,
  toggleLang,
  userName,
  categories,
  deliveryOffer,
  rewardCredit,
  coupons,
  cartCount,
  cartSubtotal,
  wishlistCount,
  search,
  onSearchChange,
  onSearchSubmit,
  onPickCategory,
  onOpenCart,
  onOpenWishlist,
  onNavigate,
}: StoreHeaderProps) {
  const [hoveredCatId, setHoveredCatId] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpandedId, setMobileExpandedId] = useState<number | null>(null);
  const [cartBump, setCartBump] = useState(false);

  useEffect(() => {
    if (cartCount <= 0 && cartSubtotal <= 0) return;
    setCartBump(true);
    const t = setTimeout(() => setCartBump(false), 450);
    return () => clearTimeout(t);
  }, [cartCount, cartSubtotal]);

  const mainCats = useMemo(() => categories.filter((c) => c.parent_id === 0), [categories]);
  const topNavCats = (mainCats.length > 0 ? mainCats : categories).slice(0, 5);

  const subsOf = (parentId: number) => categories.filter((c) => c.parent_id === parentId);

  const hoveredCat = topNavCats.find((c) => c.id === hoveredCatId) ?? null;
  const hoveredSubs = hoveredCat ? subsOf(hoveredCat.id) : [];

  // Dynamic Admin-Controlled Announcement Bar (Priority 1 -> 4)
  const announcement = useMemo(() => {
    if (deliveryOffer.free_delivery_enabled) {
      return {
        icon: Truck,
        text: bn
          ? `${fmtBDT(deliveryOffer.free_delivery_min_amount)}+ অর্ডারে সম্পূর্ণ ফ্রি হোম ডেলিভারি!`
          : `FREE home delivery on orders of ${fmtBDT(deliveryOffer.free_delivery_min_amount)}+!`,
      };
    }
    if (coupons.length > 0) {
      const cp = coupons[0];
      const off =
        cp.discount_type === 'percentage'
          ? `${cp.discount_value}%`
          : fmtBDT(cp.discount_value);
      return {
        icon: Tag,
        text: bn
          ? `কুপন ${cp.code} ব্যবহার করুন — পান ${off} ছাড়!`
          : `Use coupon ${cp.code} for ${off} OFF your order!`,
      };
    }
    if (rewardCredit.enabled) {
      return {
        icon: Gift,
        text: bn
          ? `প্রতি ${fmtBDT(rewardCredit.earn_per_amount)} কেনাকাটায় ${rewardCredit.earn_credits} Reward Credit!`
          : `Earn ${rewardCredit.earn_credits} Reward Credit per ${fmtBDT(rewardCredit.earn_per_amount)} spent!`,
      };
    }
    return {
      icon: Sparkles,
      text: bn
        ? 'সুনামগঞ্জের বিশ্বস্ত অনলাইন সুপারশপ — প্রতিদিন সকাল ৯টা থেকে রাত ১০টা'
        : 'Sunamganj’s Trusted Online Supermarket — Open Daily 9 AM to 10 PM',
    };
  }, [bn, deliveryOffer, coupons, rewardCredit]);

  const AnnIcon = announcement.icon;

  return (
    <header
      className="sticky top-0 z-40 w-full bg-white"
      onMouseLeave={() => setHoveredCatId(null)}
    >
      {/* 1. Dynamic Announcement Bar (#106030 Deep Forest Green + #F89810 Sun Orange icon) */}
      <div className="bg-gradient-to-r from-[#0B4823] via-[#106030] to-[#0B4823] text-white text-[11px] font-bold tracking-wide">
        <div className="w-full flex items-center justify-between gap-4 px-4 py-2 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 hover:text-[#F89810] cursor-pointer transition shrink-0"
            >
              <Globe className="h-3 w-3" />
              <span>{bn ? 'ENGLISH' : 'বাংলা'}</span>
            </button>
            <span className="h-3 w-px bg-white/25 shrink-0" />
            <div className="flex items-center gap-1.5 min-w-0">
              <AnnIcon className="h-3.5 w-3.5 text-[#F89810] shrink-0" />
              <span className="truncate tracking-wide">{announcement.text}</span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-4 shrink-0 text-[10.5px] uppercase tracking-[0.08em]">
            <a
              href="/#offers"
              onClick={(e) => {
                if (window.location.pathname !== '/') {
                  e.preventDefault();
                  onNavigate('/');
                  setTimeout(() => document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth' }), 120);
                }
              }}
              className="hover:text-[#F89810] transition"
            >
              {bn ? 'অফার ও কুপন' : 'OFFERS'}
            </a>
            <span className="h-3 w-px bg-white/25" />
            <a
              href="/#faq"
              onClick={(e) => {
                if (window.location.pathname !== '/') {
                  e.preventDefault();
                  onNavigate('/');
                  setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 120);
                }
              }}
              className="hover:text-[#F89810] transition"
            >
              {bn ? 'সাহায্য ও FAQ' : 'FAQS'}
            </a>
          </div>
        </div>
      </div>

      {/* 2. Pro Sticky Single-Row Navbar (Matches Reference Screenshot Layout) */}
      <div className="relative border-b border-[#E5EBE7] bg-white/95 backdrop-blur-xl shadow-[0_6px_24px_-18px_rgba(16,96,48,0.22)]">
        <div className="w-full flex items-center justify-between gap-4 px-4 h-[74px] sm:px-8 lg:px-12 xl:px-16">
          {/* Logo ONLY (No text beside it) */}
          <button
            type="button"
            onClick={() => {
              onPickCategory(null);
              onSearchChange('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0 flex items-center cursor-pointer"
            aria-label="SunamShop Home"
          >
            <img src="/favicon.png" alt="SunamShop" className="h-11 sm:h-12 w-auto object-contain" />
          </button>

          {/* Center Categories Navigation with Hover Sub-category Dropdown */}
          <nav className="hidden xl:flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                onPickCategory(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#106030] hover:text-[#F89810] cursor-pointer transition whitespace-nowrap"
            >
              {bn ? 'হোম' : 'HOME'}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="relative inline-flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.06em] text-[#18201C] hover:text-[#106030] cursor-pointer transition whitespace-nowrap"
            >
              <span>{bn ? 'শপ' : 'SHOP'}</span>
              <span className="absolute -top-3.5 -right-2.5 rounded-[2px] bg-[#F89810] px-1 py-px text-[8px] font-black leading-none text-white tracking-wider">
                HOT
              </span>
            </button>

            {topNavCats.map((cat) => {
              const hasSubs = subsOf(cat.id).length > 0;
              const isOpen = hoveredCatId === cat.id;
              return (
                <div
                  key={cat.id}
                  onMouseEnter={() => setHoveredCatId(cat.id)}
                  className="relative py-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onPickCategory(cat.id);
                      setHoveredCatId(null);
                      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1 text-[12px] font-bold tracking-[0.03em] cursor-pointer transition whitespace-nowrap ${
                      isOpen ? 'text-[#106030]' : 'text-[#18201C] hover:text-[#106030]'
                    }`}
                  >
                    <span>{cat.name.split('(')[0].trim()}</span>
                    {hasSubs && (
                      <ChevronDown className={`h-3.5 w-3.5 opacity-60 transition ${isOpen ? 'rotate-180 text-[#F89810]' : ''}`} />
                    )}
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Right Action Cluster (Reference Style: ACCOUNT · 🔍 · ♡ · 🛒0 ৳0.00) */}
          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            {userName ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#106030] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-[#0B4823] cursor-pointer transition shadow-sm"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span className="max-w-[96px] truncate">{bn ? 'ড্যাশবোর্ড' : 'DASHBOARD'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#18201C] hover:text-[#106030] cursor-pointer transition whitespace-nowrap"
              >
                <User className="h-4 w-4 stroke-[1.8]" />
                <span>{bn ? 'লগইন / রেজিস্টার' : 'YOUR ACCOUNT'}</span>
              </button>
            )}

            {/* Icon-only Search Trigger */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                setHoveredCatId(null);
              }}
              aria-label="Search Products"
              className="inline-flex items-center justify-center text-[#18201C] hover:text-[#106030] cursor-pointer transition"
            >
              {searchOpen ? <X className="h-5 w-5 stroke-[1.8]" /> : <Search className="h-5 w-5 stroke-[1.8]" />}
            </button>

            {/* Wishlist Icon (NO login required — opens Wishlist Drawer) */}
            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label="Wishlist"
              className="relative inline-flex items-center justify-center text-[#18201C] hover:text-[#F89810] cursor-pointer transition"
            >
              <Heart className="h-5 w-5 stroke-[1.8]" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F89810] px-1 text-[9px] font-black text-white">
                  {wishlistCount}
                </span>
              )}
            </button>

            {/* Cart Icon + #F89810 Badge + Live Subtotal */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Open Cart"
              className="inline-flex items-center gap-2 text-[#18201C] hover:text-[#106030] cursor-pointer transition"
            >
              <span className={`relative inline-flex ${cartBump ? 'ss-cart-bump' : ''}`}>
                <ShoppingCart className="h-5 w-5 stroke-[1.8]" />
                <span className="absolute -top-2 -right-2 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#F89810] px-1 text-[9.5px] font-black text-white shadow-xs">
                  {cartCount}
                </span>
              </span>
              <span className="hidden sm:inline text-[12px] font-extrabold text-[#18201C] tabular-nums">
                {fmtBDT(cartSubtotal)}
              </span>
            </button>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="xl:hidden inline-flex items-center justify-center text-[#18201C] p-1"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Hover Sub-category 3D Mega Dropdown Panel */}
        {hoveredCat && (
          <div className="hidden xl:block absolute inset-x-0 top-full border-t border-[#E5EBE7] bg-white shadow-[0_24px_50px_-20px_rgba(11,72,35,0.22)] z-50 ss-menu-drop">
            <div className="w-full px-12 xl:px-16 py-7 grid grid-cols-12 gap-8 items-start">
              <div className="col-span-8 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E5EBE7] pb-2.5">
                  <div className="text-sm font-black text-[#106030]">{hoveredCat.name}</div>
                  <button
                    type="button"
                    onClick={() => {
                      onPickCategory(hoveredCat.id);
                      setHoveredCatId(null);
                      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#F89810] hover:underline cursor-pointer"
                  >
                    {bn ? 'সব পণ্য দেখুন →' : 'VIEW ALL →'}
                  </button>
                </div>

                {hoveredSubs.length === 0 ? (
                  <p className="text-xs text-[#5E6B64]">
                    {bn
                      ? 'এই ক্যাটাগরির সব পণ্য দেখতে উপরে ক্লিক করুন।'
                      : 'Click above to browse all products in this category.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {hoveredSubs.map((sub) => {
                      const subImg = resolveStoreImg(sub.image);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onPickCategory(sub.id);
                            setHoveredCatId(null);
                            document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="group flex items-center gap-3 rounded-xl border border-[#E5EBE7] bg-[#FAF9F5] p-2.5 text-left hover:border-[#106030] hover:bg-[#F2F6F3] cursor-pointer transition"
                        >
                          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-white border border-[#E5EBE7] flex items-center justify-center">
                            {subImg ? (
                              <img src={subImg} alt={sub.name} className="h-full w-full object-cover" />
                            ) : (
                              <Folder className="h-4 w-4 text-[#106030]/50" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-[#18201C] truncate group-hover:text-[#106030]">
                              {sub.name.split('(')[0].trim()}
                            </div>
                            <div className="text-[10.5px] text-[#5E6B64]">
                              {sub.product_count} {bn ? 'টি পণ্য' : 'items'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Category Feature Banner Image */}
              <div className="col-span-4">
                <button
                  type="button"
                  onClick={() => {
                    onPickCategory(hoveredCat.id);
                    setHoveredCatId(null);
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group relative block w-full overflow-hidden rounded-2xl aspect-[16/9] bg-[#F2F6F3] shadow-md cursor-pointer"
                >
                  {hoveredCat.image ? (
                    <img
                      src={resolveStoreImg(hoveredCat.image) ?? ''}
                      alt={hoveredCat.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#106030]/20 font-black text-2xl">
                      SUNAMSHOP
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E2216]/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 text-left text-white">
                    <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#F89810]">
                      {hoveredCat.product_count} {bn ? 'টি পণ্য' : 'PRODUCTS'}
                    </div>
                    <div className="text-sm font-black">{hoveredCat.name.split('(')[0].trim()}</div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Slide-down Clean Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E5EBE7] bg-[#FAF9F5] ss-menu-drop">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchOpen(false);
                onSearchSubmit();
              }}
              className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3.5 sm:px-6"
            >
              <Search className="h-4 w-4 text-[#106030] shrink-0" />
              <input
                autoFocus
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={bn ? 'চাল, ডাল, তেল, সাবান বা SKU লিখে খুঁজুন...' : 'Search rice, oil, lentils, or SKU...'}
                className="w-full bg-transparent text-sm text-[#18201C] placeholder:text-[#5E6B64]/70 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#106030] px-5 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-[#0B4823] cursor-pointer transition"
              >
                {bn ? 'খুঁজুন' : 'Search'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Mobile Drawer with Accordion Categories */}
      {mobileOpen && (
        <div className="xl:hidden border-b border-[#E5EBE7] bg-white max-h-[75vh] overflow-y-auto px-4 pb-5 pt-3 space-y-2 shadow-xl">
          {(mainCats.length > 0 ? mainCats : categories).map((cat) => {
            const subs = subsOf(cat.id);
            const exp = mobileExpandedId === cat.id;
            return (
              <div key={cat.id} className="border-b border-[#F2F6F3] pb-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      onPickCategory(cat.id);
                      setMobileOpen(false);
                      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="py-2 text-xs font-bold text-[#18201C] text-left flex-1"
                  >
                    {cat.name}
                  </button>
                  {subs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMobileExpandedId(exp ? null : cat.id)}
                      className="p-2 text-[#5E6B64]"
                      aria-label="Toggle subcategories"
                    >
                      <ChevronDown className={`h-4 w-4 transition ${exp ? 'rotate-180 text-[#F89810]' : ''}`} />
                    </button>
                  )}
                </div>
                {exp && subs.length > 0 && (
                  <div className="pl-3 space-y-1 pb-1">
                    {subs.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          onPickCategory(sub.id);
                          setMobileOpen(false);
                          document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="block w-full py-1.5 text-left text-[12px] text-[#5E6B64] hover:text-[#106030]"
                      >
                        ↳ {sub.name} ({sub.product_count})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate(userName ? '/dashboard' : '/login');
            }}
            className="mt-2 w-full rounded-xl bg-[#106030] py-3 text-xs font-bold uppercase tracking-[0.08em] text-white"
          >
            {userName ? (bn ? 'ড্যাশবোর্ডে যান' : 'GO TO DASHBOARD') : bn ? 'লগইন / রেজিস্টার' : 'LOGIN / REGISTER'}
          </button>
        </div>
      )}
    </header>
  );
}
