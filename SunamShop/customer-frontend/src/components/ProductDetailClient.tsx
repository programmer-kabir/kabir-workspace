import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Minus,
  ShoppingBag,
  Scale,
  Store,
  Fish,
  Truck,
  ShieldCheck,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { ProductDetail, ProductVariant } from '@/types';
import { useCart } from '@/context/CartContext';
import { getEffectivePrice, formatBDT } from '@/lib/api';

export default function ProductDetailClient({ product }: { product: ProductDetail }) {
  const navigate = useNavigate();
  const { addItem } = useCart();

  const images = product.images?.length
    ? product.images
    : product.primary_image
    ? [{ id: 0, image_url: product.primary_image, is_primary: 1 }]
    : [];

  const [selectedImage, setSelectedImage] = useState(images[0]?.image_url || '');
  const [imgError, setImgError] = useState(false);

  const variants = product.variants || [];
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    variants.length > 0 ? variants[0] : null
  );

  useEffect(() => {
    const imgs = product.images?.length
      ? product.images
      : product.primary_image
      ? [{ id: 0, image_url: product.primary_image, is_primary: 1 }]
      : [];
    setSelectedImage(imgs[0]?.image_url || '');
    setImgError(false);
    setSelectedVariant(product.variants?.length ? product.variants[0] : null);
    setQuantity(1);
  }, [product]);

  const isVariableWeight = Boolean(product.is_variable_weight);
  const step = isVariableWeight ? 0.5 : 1;
  const [quantity, setQuantity] = useState(1);

  const regularPrice = selectedVariant
    ? Number(selectedVariant.price)
    : Number(product.selling_price);
  const activePrice = selectedVariant
    ? getEffectivePrice(selectedVariant.price, selectedVariant.discount_price)
    : getEffectivePrice(product.selling_price, product.discount_price);
  const hasDiscount = activePrice < regularPrice;
  const isOutOfStock = product.availability_status === 'OUT_OF_STOCK';

  const handleAddToCart = (goToCheckout = false) => {
    if (isOutOfStock) return;
    addItem(
      {
        product_id: product.id,
        variant_id: selectedVariant?.id ?? null,
        variant_name_bn: selectedVariant?.variant_name_bn ?? null,
        slug: product.slug,
        name_bn: product.name_bn,
        name_en: product.name_en,
        unit: selectedVariant?.unit || product.unit,
        unit_price: activePrice,
        regular_price: regularPrice,
        quantity,
        sourcing_type: product.sourcing_type,
        is_variable_weight: isVariableWeight,
        weight_tolerance_percentage: Number(product.weight_tolerance_percentage) || 10,
        image_url: selectedImage || product.primary_image || null,
      },
      !goToCheckout
    );

    if (goToCheckout) {
      navigate('/checkout');
    }
  };

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-1.5 text-xs text-gray-500 flex-wrap">
        <Link to="/" className="hover:text-store-primary">
          হোম
        </Link>
        <ChevronRight size={13} />
        <Link to="/products" className="hover:text-store-primary">
          সকল পণ্য
        </Link>
        <ChevronRight size={13} />
        <Link
          to={`/category/${(product as any).category_slug || ''}`}
          className="hover:text-store-primary"
        >
          {product.category_name_bn}
        </Link>
        <ChevronRight size={13} />
        <span className="text-gray-900 font-semibold truncate">{product.name_bn}</span>
      </nav>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-square rounded-3xl bg-[#F6F7F9] border border-gray-100 flex items-center justify-center overflow-hidden">
            {selectedImage && !imgError ? (
              <img
                src={selectedImage}
                alt={product.name_bn}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-8xl">🛒</span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setSelectedImage(img.image_url);
                    setImgError(false);
                  }}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition flex-shrink-0 ${
                    selectedImage === img.image_url ? 'border-store-primary' : 'border-gray-100'
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {product.sourcing_type === 'LOCAL_MARKET' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200/70">
                <Fish size={14} /> সকালের তাজা বাজার সংগ্রহ (Puraton / Natun Bazar)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-store-primary text-xs font-bold border border-emerald-200/70">
                <Store size={14} /> নিজস্ব ওয়্যারহাউজ স্টক (Own Stock)
              </span>
            )}

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                isOutOfStock ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {isOutOfStock ? 'স্টক আউট' : 'ইন স্টক (Available)'}
            </span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight">
              {product.name_bn}
            </h1>
            <p className="text-sm text-gray-500 font-sans mt-1">{product.name_en}</p>
            <p className="text-[11px] text-gray-400 font-sans mt-1">SKU: {product.sku}</p>
          </div>

          <div className="flex items-baseline gap-3 py-3 border-y border-gray-100">
            <span className="text-3xl font-black text-store-primary font-sans">
              {formatBDT(activePrice)}
            </span>
            {hasDiscount && (
              <span className="text-base text-gray-400 line-through font-sans">
                {formatBDT(regularPrice)}
              </span>
            )}
            <span className="text-xs font-bold text-gray-500">
              / {selectedVariant ? selectedVariant.variant_name_bn : product.unit}
            </span>
          </div>

          {variants.length > 0 && (
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-gray-700 block">
                প্যাক / ওজন নির্বাচন করুন:
              </label>
              <div className="flex flex-wrap gap-2.5">
                {variants.map((v) => {
                  const isActive = selectedVariant?.id === v.id;
                  const vPrice = getEffectivePrice(v.price, v.discount_price);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`px-4 py-2.5 rounded-2xl text-xs font-bold border transition ${
                        isActive
                          ? 'bg-emerald-50 border-store-primary text-store-primary shadow-xs'
                          : 'bg-white border-gray-200 text-gray-700 hover:border-emerald-300'
                      }`}
                    >
                      <span className="block">{v.variant_name_bn}</span>
                      <span className="text-[11px] font-sans text-gray-500">{formatBDT(vPrice)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isVariableWeight && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-3">
              <Scale size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block mb-0.5">পরিবর্তনশীল ওজন সতর্কবার্তা (Variable Weight Notice):</strong>
                তাজা মাছ, মাংস বা সবজির প্রকৃত ওজন ডিজিটাল স্কেলে মাপার পর আনুমানিক ওজন থেকে সর্বোচ্চ{' '}
                <strong>±{product.weight_tolerance_percentage || '10'}%</strong> কম-বেশি হতে পারে। নির্ধারিত সীমার বেশি হলে আপনার অনুমতি ছাড়া অতিরিক্ত চার্জ করা হবে না।
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center border border-gray-200 rounded-full bg-gray-50 p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(step, Number((q - step).toFixed(2))))}
                className="w-9 h-9 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center text-gray-700 shadow-xs"
              >
                <Minus size={15} />
              </button>
              <span className="px-5 text-sm font-black text-gray-900 font-sans">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Number((q + step).toFixed(2)))}
                className="w-9 h-9 rounded-full bg-white hover:bg-gray-100 flex items-center justify-center text-gray-700 shadow-xs"
              >
                <Plus size={15} />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => handleAddToCart(false)}
              className="flex-1 min-w-[180px] py-3.5 px-6 rounded-full bg-store-primary hover:bg-store-primaryHover disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShoppingBag size={17} />
              <span>কার্টে যোগ করুন ({formatBDT(activePrice * quantity)})</span>
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => handleAddToCart(true)}
              className="py-3.5 px-6 rounded-full bg-store-dark hover:bg-black disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>এখনই অর্ডার করুন</span>
              <ArrowRight size={16} />
            </button>
          </div>

          <div className="pt-4 border-t border-gray-100 space-y-2">
            <h3 className="font-bold text-sm text-gray-900">পণ্যের বিস্তারিত বিবরণ</h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              {product.description_bn || 'সুনামগঞ্জ সদরের সেরা মানের তাজা ও খাঁটি পণ্য।'}
            </p>
            {product.description_en && (
              <p className="text-xs text-gray-400 font-sans leading-relaxed">
                {product.description_en}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-2xl bg-[#F4F7F4] flex items-center gap-2.5 text-gray-700">
              <Truck size={16} className="text-store-primary flex-shrink-0" />
              <span>সুনামগঞ্জ সদরে ৩০-৬০ মিনিটে ডেলিভারি</span>
            </div>
            <div className="p-3 rounded-2xl bg-[#F4F7F4] flex items-center gap-2.5 text-gray-700">
              <ShieldCheck size={16} className="text-store-primary flex-shrink-0" />
              <span>হাতে পেয়ে যাচাই করে ক্যাশ অন ডেলিভারি</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
