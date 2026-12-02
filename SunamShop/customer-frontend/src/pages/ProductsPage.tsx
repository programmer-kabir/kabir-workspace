import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchApi } from '@/lib/api';
import { Category, Product } from '@/types';
import CatalogClient from '@/components/CatalogClient';

export default function ProductsPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get('search') || '';
  const sourcingType = searchParams.get('sourcing_type') || '';
  const sort = searchParams.get('sort') || 'featured';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams();
    query.set('limit', '24');
    if (search) query.set('search', search);
    if (sourcingType) query.set('sourcing_type', sourcingType);
    if (sort) query.set('sort', sort);
    if (minPrice) query.set('min_price', minPrice);
    if (maxPrice) query.set('max_price', maxPrice);

    Promise.all([
      fetchApi<Product[]>(`/products?${query.toString()}`),
      fetchApi<Category[]>('/categories'),
    ])
      .then(([prodRes, catRes]) => {
        const list = Array.isArray(prodRes.data) ? prodRes.data : [];
        setProducts(list);
        setTotalItems(prodRes.meta?.pagination?.total_items ?? list.length);
        if (Array.isArray(catRes.data)) setCategories(catRes.data);
      })
      .finally(() => setLoading(false));
  }, [search, sourcingType, sort, minPrice, maxPrice]);

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="bg-white rounded-3xl p-7 sm:p-10 border border-gray-100 shadow-sm">
        <span className="text-xs font-bold text-store-primary uppercase tracking-wider block mb-1">
          SUNAM SHOP CATALOG
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
          {search ? `"${search}"-এর সার্চ ফলাফল` : 'সকল পণ্য ও তাজা বাজার'}
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          সুনামগঞ্জ সদরের খাঁটি মুদি পণ্য ও সকালের তাজা মাছ-মাংস-সবজি ব্রাউজ করুন
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white rounded-3xl h-72 animate-pulse border border-gray-100" />
          ))}
        </div>
      ) : (
        <CatalogClient
          products={products}
          categories={categories}
          initialSearch={search}
          initialSourcing={sourcingType}
          initialSort={sort}
          initialMinPrice={minPrice}
          initialMaxPrice={maxPrice}
          totalItems={totalItems}
          basePath="/products"
        />
      )}
    </div>
  );
}
