import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchApi } from '@/lib/api';
import { Category } from '@/types';
import { Layers, ChevronRight } from 'lucide-react';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi<Category[]>('/categories')
      .then((res) => {
        if (Array.isArray(res.data)) setCategories(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-store-primary uppercase tracking-wider mb-1">
            <Layers size={14} /> সকল ক্যাটাগরি
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            সুনাম শপের পণ্য ক্যাটাগরিসমূহ
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            প্রয়োজনীয় ক্যাটাগরি বেছে নিয়ে আপনার বাজার শুরু করুন
          </p>
        </div>

        <Link
          to="/products"
          className="px-6 py-3 bg-store-primary hover:bg-store-primaryHover text-white text-xs font-bold rounded-full transition shadow-sm"
        >
          সব পণ্য একসাথে দেখুন
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-3xl h-28 animate-pulse border border-gray-100" />
            ))
          : categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group bg-white border border-gray-100 hover:border-emerald-300 rounded-3xl p-6 flex items-center justify-between shadow-sm hover:shadow-md transition"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#F4F7F4] flex items-center justify-center text-4xl group-hover:scale-110 transition-transform">
                    {cat.image || '📦'}
                  </div>
                  <div>
                    <h2 className="font-bold text-base text-gray-900 group-hover:text-store-primary transition">
                      {cat.name_bn}
                    </h2>
                    <p className="text-xs text-gray-400 font-sans">{cat.name_en}</p>
                  </div>
                </div>
                <ChevronRight size={20} className="text-gray-300 group-hover:text-store-primary transition" />
              </Link>
            ))}
      </div>
    </div>
  );
}
