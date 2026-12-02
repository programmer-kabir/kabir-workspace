import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchApi } from '@/lib/api';
import { Product, ProductDetail } from '@/types';
import ProductDetailClient from '@/components/ProductDetailClient';
import ProductCard from '@/components/ProductCard';

export default function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFoundError(false);
    fetchApi<ProductDetail>(`/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.success || !res.data || Array.isArray(res.data)) {
          setNotFoundError(true);
          return;
        }
        setProduct(res.data);
        const relRes = await fetchApi<Product[]>(
          `/products?category_id=${res.data.category_id}&limit=5`
        );
        if (Array.isArray(relRes.data)) {
          setRelatedProducts(relRes.data.filter((p) => p.id !== res.data.id).slice(0, 4));
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-12">
        <div className="bg-white rounded-3xl h-96 animate-pulse border border-gray-100" />
      </div>
    );
  }

  if (notFoundError || !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <span className="text-5xl block">🔍</span>
        <h1 className="text-2xl font-black text-gray-900">পণ্যটি খুঁজে পাওয়া যায়নি</h1>
        <Link
          to="/products"
          className="inline-block px-6 py-3 bg-store-primary text-white text-xs font-bold rounded-full"
        >
          সব পণ্য দেখুন
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-12">
      <ProductDetailClient product={product} />

      {relatedProducts.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl font-black text-gray-900">
            এই ক্যাটাগরির আরও কিছু পণ্য (Related Products)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
