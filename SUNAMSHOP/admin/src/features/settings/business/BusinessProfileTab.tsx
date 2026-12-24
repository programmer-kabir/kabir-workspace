import React from 'react';
import { Building2, Calendar, Clock, Coins, Globe, Percent } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import { InfoTip } from './businessSettingsConfig';
import { BusinessProfileExtras } from './BusinessProfileExtras';

interface BusinessProfileTabProps {
  isBn: boolean;
  biz: Record<string, unknown>;
  setBiz: React.Dispatch<React.SetStateAction<Record<string, unknown>>>;
  settings: Record<string, Record<string, unknown>>;
  setSettings: React.Dispatch<React.SetStateAction<Record<string, Record<string, unknown>>>>;
  logoFile: File | null;
  setLogoFile: React.Dispatch<React.SetStateAction<File | null>>;
}

export function BusinessProfileTab({
  isBn,
  biz,
  setBiz,
  settings,
  setSettings,
  logoFile,
  setLogoFile,
}: BusinessProfileTabProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div>
        <label htmlFor="biz_name" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'ব্যবসার নাম *' : 'Business Name *'}
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
            <Building2 className="w-3.5 h-3.5" />
          </span>
          <input
            id="biz_name"
            name="business_name"
            required
            value={String(biz.name ?? '')}
            onChange={(e) => setBiz({ ...biz, name: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl"
          />
        </div>
      </div>

      <div>
        <label htmlFor="biz_start_date" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'শুরুর তারিখ (Start Date)' : 'Start Date'}
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
            <Calendar className="w-3.5 h-3.5" />
          </span>
          <input
            id="biz_start_date"
            name="start_date"
            type="date"
            value={String(biz.start_date ?? '')}
            onChange={(e) => setBiz({ ...biz, start_date: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num"
          />
        </div>
      </div>

      <div>
        <label htmlFor="biz_profit_pct" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'ডিফল্ট লাভের হার (%) *' : 'Default Profit Percent (%) *'}
          <InfoTip tip="নতুন পণ্য যোগ করার সময় এই লাভের হার ডিফল্ট হিসেবে ব্যবহৃত হয়।" />
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
            <Percent className="w-3.5 h-3.5" />
          </span>
          <input
            id="biz_profit_pct"
            name="default_profit_percent"
            type="number"
            step="0.01"
            value={String(biz.default_profit_percent ?? '25')}
            onChange={(e) => setBiz({ ...biz, default_profit_percent: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num font-semibold"
          />
        </div>
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'মুদ্রা (Currency)' : 'Currency'}
        </label>
        <SelectField
          value={String(biz.currency_code ?? 'BDT')}
          onChange={(val) => setBiz({ ...biz, currency_code: val })}
          icon={Coins}
          searchable={false}
          options={[
            { value: 'BDT', label: 'Bangladesh - Taka (BDT ৳)' },
            { value: 'USD', label: 'United States Dollar ($)' },
          ]}
        />
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'মুদ্রার চিহ্নের অবস্থান' : 'Currency Symbol Placement'}
          <InfoTip tip="টাকার পরিমাণের আগে না পরে মুদ্রার চিহ্ন (৳) দেখানো হবে তা নির্বাচন করুন।" />
        </label>
        <SelectField
          value={String(biz.currency_symbol_placement ?? 'before')}
          onChange={(val) => setBiz({ ...biz, currency_symbol_placement: val })}
          searchable={false}
          options={[
            { value: 'before', label: isBn ? 'টাকার আগে (৳ 100)' : 'Before amount (৳ 100)' },
            { value: 'after', label: isBn ? 'টাকার পরে (100 ৳)' : 'After amount (100 ৳)' },
          ]}
        />
      </div>

      <div>
        <label htmlFor="biz_time_zone" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'টাইম জোন' : 'Time Zone'}
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
            <Globe className="w-3.5 h-3.5" />
          </span>
          <input
            id="biz_time_zone"
            name="time_zone"
            value={String(biz.time_zone ?? 'Asia/Dhaka')}
            onChange={(e) => setBiz({ ...biz, time_zone: e.target.value })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl"
          />
        </div>
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'অর্থবছর শুরুর মাস' : 'Financial Year Start Month'}
        </label>
        <SelectField
          value={String(biz.fy_start_month ?? 1)}
          onChange={(val) => setBiz({ ...biz, fy_start_month: Number(val) })}
          searchable={false}
          options={[
            'জানুয়ারি / January',
            'ফেব্রুয়ারি / February',
            'মার্চ / March',
            'এপ্রিল / April',
            'মে / May',
            'জুন / June',
            'জুলাই / July',
            'আগস্ট / August',
            'সেপ্টেম্বর / September',
            'অক্টোবর / October',
            'নভেম্বর / November',
            'ডিসেম্বর / December',
          ].map((m, i) => ({ value: String(i + 1), label: m }))}
        />
      </div>

      <div>
        <label className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'স্টক হিসাবের পদ্ধতি *' : 'Stock Accounting Method *'}
          <InfoTip tip="বিক্রয়ের সময় কোন ব্যাচের ক্রয়মূল্য আগে হিসাব হবে (FIFO / LIFO / AVCO) তা নির্ধারণ করে।" />
        </label>
        <SelectField
          value={String(biz.accounting_method ?? 'fifo')}
          onChange={(val) => setBiz({ ...biz, accounting_method: val })}
          searchable={false}
          options={[
            { value: 'fifo', label: 'FIFO (First In First Out)' },
            { value: 'lifo', label: 'LIFO (Last In First Out)' },
            { value: 'avco', label: 'AVCO (Average Cost)' },
          ]}
        />
      </div>

      <div>
        <label htmlFor="biz_edit_days" className="block font-semibold opacity-80 mb-1.5">
          {isBn ? 'লেনদেন এডিট করার সময় (দিন) *' : 'Transaction Edit Days *'}
          <InfoTip tip="নির্ধারিত দিনের বেশি পুরনো বিক্রয়, ক্রয় বা খরচ এডিট/ডিলিট করা যাবে না।" />
        </label>
        <div className="flex">
          <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
            <Clock className="w-3.5 h-3.5" />
          </span>
          <input
            id="biz_edit_days"
            type="number"
            value={String(biz.transaction_edit_days ?? 30)}
            onChange={(e) => setBiz({ ...biz, transaction_edit_days: Number(e.target.value) })}
            className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num font-semibold"
          />
        </div>
      </div>

      <BusinessProfileExtras
        isBn={isBn}
        biz={biz}
        setBiz={setBiz}
        settings={settings}
        setSettings={setSettings}
        logoFile={logoFile}
        setLogoFile={setLogoFile}
      />
    </div>
  );
}
