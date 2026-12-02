import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Check, Scale, Store, Fish } from 'lucide-react';
import { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { getEffectivePrice, formatBDT } from '@/lib/api';

export default function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [imgError, setImgError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const regularPrice = Number(product.selling_price) || 0;
  const activePrice = getEffectivePrice(product.selling_price, product.discount_price);
  const hasDiscount = activePrice < regularPrice;
  const isOutOfStock = product.availability_status === 'OUT_OF_STOCK';

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    addItem({
      product_id: product.id,
      slug: product.slug,
      name_bn: product.name_bn,
      name_en: product.name_en,
      unit: product.unit,
      unit_price: activePrice,
      regular_price: regularPrice,
      quantity: 1,
      sourcing_type: product.sourcing_type,
      is_variable_weight: Boolean(product.is_variable_weight),
      weight_tolerance_percentage: Number(product.weight_tolerance_percentage) || 10,
      image_url: product.primary_image || null,
    });

    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <div className="bg-white border border-gray-100 hover:border-emerald-300 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:shadow-lg transition-all group relative">
      <div className="flex items-center justify-between w-full mb-2 gap-1">
        {product.sourcing_type === 'LOCAL_MARKET' ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 font-bold text-[9px] rounded-full border border-amber-200/70">
            <Fish size={10} /> সকালের বাজার
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-store-primary font-bold text-[9px] rounded-full border border-emerald-100">
            <Store size={10} /> নিজস্ব স্টক
          </span>
        )}

        {hasDiscount && (
          <span className="px-2 py-0.5 bg-rose-50 text-rose-600 font-bold text-[9px] rounded-full font-sans">
            -{Math.round(((regularPrice - activePrice) / regularPrice) * 100)}%
          </span>
        )}
      </div>

      <Link
        to={`/products/${product.slug}`}
        className="w-full aspect-square bg-[#F8F9FA] rounded-2xl flex items-center justify-center my-2 overflow-hidden relative group-hover:scale-[1.03] transition-transform duration-300"
      >
        {product.primary_image && !imgError ? (
          <img
            src={product.primary_image}
            alt={product.name_bn}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-6xl filter drop-shadow-md">🛒</span>
        )}

        {Boolean(product.is_variable_weight) && (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-xs text-[9px] font-bold text-gray-700 border border-gray-200 flex items-center gap-1">
            <Scale size={10} className="text-store-primary" /> ±১০% ওজন
          </span>
        )}
      </Link>

      <div className="space-y-1.5 pt-2 flex-1 flex flex-col justify-between">
        <div>
          <span className="text-[10px] text-gray-400 font-medium block font-sans">
            {product.category_name_bn} • {product.unit}
          </span>
          <Link to={`/products/${product.slug}`}>
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 group-hover:text-store-primary transition line-clamp-2 leading-snug mt-0.5">
              {product.name_bn}
            </h3>
          </Link>
          <span className="text-[10px] text-gray-400 font-sans block truncate mt-0.5">
            {product.name_en}
          </span>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-gray-50 mt-2">
          <div>
            <span className="text-base font-black text-gray-900 block leading-tight font-sans">
              {formatBDT(activePrice)}
            </span>
            {hasDiscount && (
              <span className="text-[10px] text-gray-400 line-through font-sans">
                {formatBDT(regularPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition shadow-sm font-bold ${
              isOutOfStock
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : justAdded
                ? 'bg-store-accent text-white'
                : 'bg-emerald-50 hover:bg-store-primary text-store-primary hover:text-white'
            }`}
            title={isOutOfStock ? 'স্টকে নেই' : 'কার্টে যোগ করুন'}
          >
            {justAdded ? <Check size={16} /> : <Plus size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
