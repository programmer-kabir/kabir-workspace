import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Category, Product } from '@/types';
import ProductCard from '@/components/ProductCard';

interface CatalogClientProps {
  products: Product[];
  categories: Category[];
  activeCategorySlug?: string;
  initialSearch?: string;
  initialSourcing?: string;
  initialSort?: string;
  initialMinPrice?: string;
  initialMaxPrice?: string;
  totalItems: number;
  basePath?: string;
}

export default function CatalogClient({
  products,
  categories,
  activeCategorySlug = '',
  initialSearch = '',
  initialSourcing = '',
  initialSort = 'featured',
  initialMinPrice = '',
  initialMaxPrice = '',
  totalItems,
  basePath = '/products',
}: CatalogClientProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState(initialSearch);
  const [sourcing, setSourcing] = useState(initialSourcing);
  const [sort, setSort] = useState(initialSort);
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);

  useEffect(() => {
    setSearch(initialSearch);
    setSourcing(initialSourcing);
    setSort(initialSort);
    setMinPrice(initialMinPrice);
    setMaxPrice(initialMaxPrice);
  }, [initialSearch, initialSourcing, initialSort, initialMinPrice, initialMaxPrice]);

  const applyFilters = (overrides: Record<string, string> = {}) => {
    const params = new URLSearchParams();
    const nextSearch = overrides.search !== undefined ? overrides.search : search;
    const nextSourcing = overrides.sourcing !== undefined ? overrides.sourcing : sourcing;
    const nextSort = overrides.sort !== undefined ? overrides.sort : sort;
    const nextMin = overrides.minPrice !== undefined ? overrides.minPrice : minPrice;
    const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
    const nextCat = overrides.categorySlug !== undefined ? overrides.categorySlug : activeCategorySlug;

    if (nextSearch.trim()) params.set('search', nextSearch.trim());
    if (nextSourcing) params.set('sourcing_type', nextSourcing);
    if (nextSort && nextSort !== 'featured') params.set('sort', nextSort);
    if (nextMin) params.set('min_price', nextMin);
    if (nextMax) params.set('max_price', nextMax);

    const targetPath = basePath === '/products' && nextCat ? `/category/${nextCat}` : basePath;
    const qs = params.toString();
    navigate(qs ? `${targetPath}?${qs}` : targetPath);
  };

  const resetFilters = () => {
    setSearch('');
    setSourcing('');
    setSort('featured');
    setMinPrice('');
    setMaxPrice('');
    navigate(basePath);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <aside className="lg:col-span-3 space-y-6">
        <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-store-primary" />
              <span>ফিল্টার (Filters)</span>
            </h3>
            {(search || sourcing || minPrice || maxPrice || sort !== 'featured') && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1"
              >
                <X size={12} /> রিসেট
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
            className="space-y-2"
          >
            <label className="text-xs font-bold text-gray-700 block">পণ্য খুঁজুন</label>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম লিখুন..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-store-primary"
              />
              <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
            </div>
          </form>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">ক্যাটাগরি</label>
            <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
              <Link
                to="/products"
                className={`block px-3 py-2 rounded-xl text-xs font-medium transition ${
                  !activeCategorySlug
                    ? 'bg-emerald-50 text-store-primary font-bold'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                সকল ক্যাটাগরি
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition ${
                    activeCategorySlug === cat.slug
                      ? 'bg-emerald-50 text-store-primary font-bold'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <span>{cat.image || '📦'}</span>
                  <span className="truncate">{cat.name_bn}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">পণ্যের ধরন (Sourcing)</label>
            <div className="space-y-1.5 text-xs">
              {[
                { value: '', label: 'সব ধরনের পণ্য' },
                { value: 'LOCAL_MARKET', label: '🐟 সকালের তাজা বাজার (মাছ/মাংস/সবজি)' },
                { value: 'OWN_STOCK', label: '🏪 নিজস্ব ওয়্যারহাউজ স্টক (মুদি)' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSourcing(opt.value);
                    applyFilters({ sourcing: opt.value });
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl transition ${
                    sourcing === opt.value
                      ? 'bg-emerald-50 text-store-primary font-bold border border-emerald-200'
                      : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">মূল্য সীমা (৳ BDT)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="সর্বনিম্ন"
                className="px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none font-sans"
              />
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="সর্বোচ্চ"
                className="px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl outline-none font-sans"
              />
            </div>
            <button
              type="button"
              onClick={() => applyFilters()}
              className="w-full py-2 bg-store-primary hover:bg-store-primaryHover text-white rounded-xl text-xs font-bold transition"
            >
              ফিল্টার প্রয়োগ করুন
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:col-span-9 space-y-6">
        <div className="bg-white px-5 py-4 rounded-2xl border border-gray-100 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-gray-600 font-medium">
            মোট <strong className="text-gray-900 font-sans">{totalItems}</strong> টি পণ্য পাওয়া গেছে
          </p>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">সাজান (Sort):</span>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                applyFilters({ sort: e.target.value });
              }}
              className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl font-semibold text-gray-800 outline-none"
            >
              <option value="featured">জনপ্রিয় আগে (Featured)</option>
              <option value="newest">নতুন পণ্য (Newest)</option>
              <option value="price_asc">দাম: কম থেকে বেশি</option>
              <option value="price_desc">দাম: বেশি থেকে কম</option>
            </select>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center space-y-3">
            <span className="text-5xl block">🔍</span>
            <h3 className="font-bold text-gray-900 text-base">কোনো পণ্য পাওয়া যায়নি</h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              আপনার সার্চ বা ফিল্টার অনুযায়ী কোনো পণ্য খুঁজে পাওয়া যায়নি। অন্য কিছু লিখে চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 bg-store-primary text-white rounded-full text-xs font-bold"
            >
              সব পণ্য দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
