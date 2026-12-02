import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';
import { DeliveryZone } from '@/types';
import CheckoutClient from '@/components/CheckoutClient';

export default function CheckoutPage() {
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi<DeliveryZone[]>('/delivery-zones')
      .then((res) => {
        if (Array.isArray(res.data)) setZones(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div>
        <span className="text-xs font-bold text-store-primary uppercase tracking-wider block">
          FAST &amp; SECURE CHECKOUT
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
          অর্ডার সম্পন্ন করুন (Checkout)
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          সুনামগঞ্জ সদরে দ্রুততম ক্যাশ অন ডেলিভারি সেবা
        </p>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-gray-500">ডেলিভারি জোন লোড হচ্ছে...</div>
      ) : (
        <CheckoutClient zones={zones} />
      )}
    </div>
  );
}
