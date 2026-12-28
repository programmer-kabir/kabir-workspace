import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Coins, Gift, Tag, Truck } from 'lucide-react';
import { CouponsTab } from './CouponsTab';
import { BxgyTab } from './BxgyTab';
import { FreeDeliveryTab } from './FreeDeliveryTab';
import { RewardCreditsTab } from './RewardCreditsTab';

type OfferTabId = 'coupons' | 'bxgy' | 'delivery' | 'rewards';

export function OffersPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const [tab, setTab] = useState<OfferTabId>('coupons');

  const tabs: Array<{ id: OfferTabId; label: string; icon: typeof Tag }> = [
    { id: 'coupons', label: isBn ? 'কুপন / প্রোমো কোড' : 'Coupons & Promo Codes', icon: Tag },
    { id: 'bxgy', label: isBn ? 'Buy X Get Y' : 'Buy X Get Y', icon: Gift },
    { id: 'delivery', label: isBn ? 'ফ্রি ডেলিভারি' : 'Free Delivery', icon: Truck },
    { id: 'rewards', label: isBn ? 'রিওয়ার্ড ক্রেডিট' : 'Reward Credits', icon: Coins },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
            {isBn ? 'অফার ও প্রোমোশন হাব' : 'Offers & Promotions Hub'}
          </h1>
          <p className="text-xs text-slate-500">
            {isBn
              ? 'কুপন কোড, Buy X Get Y ফ্রি গিফট এবং ফ্রি ডেলিভারি থ্রেশহোল্ড এক জায়গা থেকে নিয়ন্ত্রণ করুন।'
              : 'Manage coupon codes, Buy X Get Y gifts, and auto free delivery thresholds in one place.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'coupons' && <CouponsTab isBn={isBn} />}
      {tab === 'bxgy' && <BxgyTab isBn={isBn} />}
      {tab === 'delivery' && <FreeDeliveryTab isBn={isBn} />}
      {tab === 'rewards' && <RewardCreditsTab isBn={isBn} />}
    </div>
  );
}
