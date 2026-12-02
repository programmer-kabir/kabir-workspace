import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Package } from 'lucide-react';

export default function TrackSearchPage() {
  const navigate = useNavigate();
  const [orderNumber, setOrderNumber] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = orderNumber.trim();
    if (cleaned) {
      navigate(`/orders/${encodeURIComponent(cleaned)}/track`);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sm:p-10 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-store-primary mx-auto flex items-center justify-center">
          <Package size={32} />
        </div>

        <div>
          <h1 className="text-2xl font-black text-gray-900">অর্ডার ট্র্যাক করুন</h1>
          <p className="text-xs text-gray-500 mt-1">
            আপনার অর্ডার নম্বরটি লিখুন (যেমন: SS-20261130-XXXXX) এবং লাইভ অবস্থান দেখুন
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="অর্ডার নম্বর লিখুন..."
              className="w-full pl-11 pr-4 py-3.5 text-sm border border-gray-200 rounded-2xl focus:border-store-primary focus:ring-2 focus:ring-emerald-100 outline-none font-sans uppercase"
            />
            <Search size={18} className="absolute left-4 top-4 text-gray-400" />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-store-primary hover:bg-store-primaryHover text-white font-bold text-xs sm:text-sm rounded-full shadow-md transition"
          >
            স্ট্যাটাস দেখুন (Track Order)
          </button>
        </form>
      </div>
    </div>
  );
}
