import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchApi } from '@/lib/api';
import { Category, Product } from '@/types';
import CatalogClient from '@/components/CatalogClient';

export default function CategoryPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const sourcingType = searchParams.get('sourcing_type') || '';
  const sort = searchParams.get('sort') || 'featured';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams();
    query.set('category_slug', slug);
    query.set('limit', '24');
    if (search) query.set('search', search);
    if (sourcingType) query.set('sourcing_type', sourcingType);
    if (sort) query.set('sort', sort);
    if (minPrice) query.set('min_price', minPrice);
    if (maxPrice) query.set('max_price', maxPrice);

    Promise.all([
      fetchApi<Category[]>('/categories'),
      fetchApi<Product[]>(`/products?${query.toString()}`),
    ])
      .then(([catRes, prodRes]) => {
        if (Array.isArray(catRes.data)) setCategories(catRes.data);
        const list = Array.isArray(prodRes.data) ? prodRes.data : [];
        setProducts(list);
        setTotalItems(prodRes.meta?.pagination?.total_items ?? list.length);
      })
      .finally(() => setLoading(false));
  }, [slug, search, sourcingType, sort, minPrice, maxPrice]);

  const activeCategory = categories.find((c) => c.slug === slug);

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="bg-[#F4F7F4] rounded-3xl p-7 sm:p-10 border border-[#E2EAE2] flex items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-white border border-emerald-100 flex items-center justify-center text-4xl shadow-xs">
          {activeCategory?.image || '📦'}
        </div>
        <div>
          <span className="text-xs font-bold text-store-primary uppercase tracking-wider block">
            {activeCategory?.name_en || slug}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            {activeCategory?.name_bn || slug}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            সুনামগঞ্জ সদরের তাজা ও বাছাইকৃত পণ্যসমূহ
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-3xl h-72 animate-pulse border border-gray-100" />
          ))}
        </div>
      ) : (
        <CatalogClient
          products={products}
          categories={categories}
          activeCategorySlug={slug}
          initialSearch={search}
          initialSourcing={sourcingType}
          initialSort={sort}
          initialMinPrice={minPrice}
          initialMaxPrice={maxPrice}
          totalItems={totalItems}
          basePath={`/category/${slug}`}
        />
      )}
    </div>
  );
}
