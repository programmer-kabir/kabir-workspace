import { useEffect, useState } from 'react';
import {
  Save,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  CreditCard,
  Award,
  ListChecks,
  FileText,
  LayoutTemplate,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

const SECTIONS = [
  { key: 'hero', label: 'হিরো ব্যানার', icon: LayoutTemplate },
  { key: 'demo_card', label: 'ডেমো কার্ড', icon: CreditCard },
  { key: 'about_capital', label: 'সুবিধা ও মূলধন', icon: Award },
  { key: 'steps_authority', label: '৪ ধাপ ও পর্ষদ', icon: ListChecks },
  { key: 'lead_form', label: 'আগ্রহী ফর্ম', icon: FileText },
  { key: 'brand', label: 'ব্র্যান্ড ও ফুটার', icon: Sparkles },
];

const inputCls =
  'w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none';

function Field({ label, value, onChange, multiline = false, type = 'text', min, max }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
      {multiline ? (
        <textarea
          rows={3}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} resize-y`}
        />
      ) : (
        <input
          type={type}
          min={min}
          max={max}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={inputCls}
        />
      )}
    </div>
  );
}

export default function SiteContentEditor({ initialContent, defaultContent, onSaved }) {
  const [content, setContent] = useState(() => initialContent || defaultContent || {});
  const [section, setSection] = useState('hero');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (initialContent) {
      setContent(initialContent);
    }
  }, [initialContent]);

  const setField = (group, key, value) => {
    setContent((prev) => ({
      ...prev,
      [group]: {
        ...(prev[group] || {}),
        [key]: value,
      },
    }));
  };

  const setListItem = (group, listKey, index, fieldKey, value) => {
    setContent((prev) => {
      const grp = prev[group] || {};
      const list = Array.isArray(grp[listKey]) ? [...grp[listKey]] : [];
      list[index] = { ...(list[index] || {}), [fieldKey]: value };
      return {
        ...prev,
        [group]: { ...grp, [listKey]: list },
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch('/api/admin/settings.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_site_content',
          site_content: content,
        }),
      });
      if (res.site_content) {
        setContent(res.site_content);
      }
      setMsg(res.message || 'সাইটের লেখা সফলভাবে আপডেট হয়েছে।');
      if (onSaved) onSaved(res.site_content);
    } catch (error) {
      setErr(error.message || 'কনটেন্ট সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch('/api/admin/settings.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_site_content' }),
      });
      if (res.site_content) {
        setContent(res.site_content);
      }
      setConfirmReset(false);
      setMsg(res.message || 'ডিফল্ট টেক্সটে ফিরিয়ে আনা হয়েছে।');
      if (onSaved) onSaved(res.site_content);
    } catch (error) {
      setErr(error.message || 'রিসেট করা যায়নি।');
    } finally {
      setResetting(false);
    }
  };

  const hero = content.hero || {};
  const demoCard = content.demo_card || {};
  const about = content.about || {};
  const capital = content.capital || {};
  const steps = content.steps || {};
  const authority = content.authority || {};
  const leadForm = content.lead_form || {};
  const brand = content.brand || {};

  return (
    <form
      onSubmit={handleSave}
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            লাইভ সাইট কনটেন্ট ও ব্যানার এডিটর
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            এখান থেকে ইউজার সাইটের ব্যানার, ডেমো কার্ড, সুবিধা, মূলধন বণ্টন ও পর্ষদের লেখা সরাসরি পরিবর্তন করুন — কোনো কোড বা বিল্ড লাগবে না।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-rose-800">ডিফল্টে ফেরাবেন?</span>
              <button
                type="button"
                disabled={resetting}
                onClick={handleReset}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {resetting ? 'রিসেট হচ্ছে...' : 'হ্যাঁ, রিসেট'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                না
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
              ডিফল্টে ফিরুন
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{err}</span>
        </div>
      )}

      {/* Section Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-1.5">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const active = section === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setSection(s.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Hero Banner Section */}
      {section === 'hero' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="উপরের ব্যাজ টেক্সট"
              value={hero.badge}
              onChange={(v) => setField('hero', 'badge', v)}
            />
            <Field
              label="মূল হিরো শিরোনাম"
              value={hero.title}
              onChange={(v) => setField('hero', 'title', v)}
            />
          </div>

          <Field
            label="ব্যানার বিবরণ"
            multiline
            value={hero.description}
            onChange={(v) => setField('hero', 'description', v)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="প্রাইমারি বাটন টেক্সট"
              value={hero.primary_cta}
              onChange={(v) => setField('hero', 'primary_cta', v)}
            />
            <Field
              label="সেকেন্ডারি বাটন টেক্সট"
              value={hero.secondary_cta}
              onChange={(v) => setField('hero', 'secondary_cta', v)}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">হিরো ৪টি মূল তথ্য কার্ড</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(hero.highlights || []).map((item, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <Field
                    label={`কার্ড ${idx + 1} লেবেল`}
                    value={item.label}
                    onChange={(v) => setListItem('hero', 'highlights', idx, 'label', v)}
                  />
                  <Field
                    label={`কার্ড ${idx + 1} মান`}
                    value={item.value}
                    onChange={(v) => setListItem('hero', 'highlights', idx, 'value', v)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Demo Membership Card */}
      {section === 'demo_card' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="কার্ড ব্র্যান্ড"
            value={demoCard.brand}
            onChange={(v) => setField('demo_card', 'brand', v)}
          />
          <Field
            label="কোম্পানির নাম"
            value={demoCard.company}
            onChange={(v) => setField('demo_card', 'company', v)}
          />
          <Field
            label="ডিসকাউন্ট ব্যাজ"
            value={demoCard.badge}
            onChange={(v) => setField('demo_card', 'badge', v)}
          />
          <Field
            label="নমুনা স্লট আইডি"
            value={demoCard.slot_code}
            onChange={(v) => setField('demo_card', 'slot_code', v)}
          />
          <Field
            label="নমুনা সদস্যের নাম"
            value={demoCard.full_name}
            onChange={(v) => setField('demo_card', 'full_name', v)}
          />
          <Field
            label="শেয়ার ব্যাজ টেক্সট"
            value={demoCard.share_label}
            onChange={(v) => setField('demo_card', 'share_label', v)}
          />
          <Field
            label="নমুনা মোবাইল নম্বর"
            value={demoCard.phone}
            onChange={(v) => setField('demo_card', 'phone', v)}
          />
          <Field
            label="QR লেবেল"
            value={demoCard.qr_label}
            onChange={(v) => setField('demo_card', 'qr_label', v)}
          />
          <Field
            label="লেজার বক্স শিরোনাম"
            value={demoCard.ledger_title}
            onChange={(v) => setField('demo_card', 'ledger_title', v)}
          />
          <div className="sm:col-span-2 lg:col-span-3">
            <Field
              label="লেজার নিচের নোট"
              value={demoCard.ledger_note}
              onChange={(v) => setField('demo_card', 'ledger_note', v)}
            />
          </div>
        </div>
      )}

      {/* 3. About & Capital Allocation */}
      {section === 'about_capital' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-900">সুবিধা সেকশন</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="সেকশন শিরোনাম"
                value={about.title}
                onChange={(v) => setField('about', 'title', v)}
              />
              <Field
                label="সেকশন উপ-শিরোনাম"
                multiline
                value={about.subtitle}
                onChange={(v) => setField('about', 'subtitle', v)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {(about.benefits || []).map((b, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <Field
                    label={`সুবিধা ${idx + 1} শিরোনাম`}
                    value={b.title}
                    onChange={(v) => setListItem('about', 'benefits', idx, 'title', v)}
                  />
                  <Field
                    label={`সুবিধা ${idx + 1} বিবরণ`}
                    multiline
                    value={b.description}
                    onChange={(v) => setListItem('about', 'benefits', idx, 'description', v)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-5">
            <h4 className="text-sm font-bold text-slate-900">মূলধন বণ্টন সেকশন</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field
                label="ছোট কিকার"
                value={capital.kicker}
                onChange={(v) => setField('capital', 'kicker', v)}
              />
              <Field
                label="মূলধন শিরোনাম"
                value={capital.title}
                onChange={(v) => setField('capital', 'title', v)}
              />
              <Field
                label="ব্যাজ টেক্সট"
                value={capital.badge}
                onChange={(v) => setField('capital', 'badge', v)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {(capital.items || []).map((item, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <Field
                    label={`খাত ${idx + 1} শিরোনাম`}
                    value={item.title}
                    onChange={(v) => setListItem('capital', 'items', idx, 'title', v)}
                  />
                  <Field
                    label={`খাত ${idx + 1} বিবরণ`}
                    value={item.subtitle}
                    onChange={(v) => setListItem('capital', 'items', idx, 'subtitle', v)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Field
                      label="পরিমাণ"
                      value={item.amount}
                      onChange={(v) => setListItem('capital', 'items', idx, 'amount', v)}
                    />
                    <Field
                      label="শতাংশ (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={item.percent}
                      onChange={(v) => setListItem('capital', 'items', idx, 'percent', Number(v) || 0)}
                    />
                  </div>
                  <Field
                    label="বার লেবেল"
                    value={item.short_label}
                    onChange={(v) => setListItem('capital', 'items', idx, 'short_label', v)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. Steps & Authority */}
      {section === 'steps_authority' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-900">৪টি ধাপ সেকশন</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="ধাপ সেকশন শিরোনাম"
                value={steps.title}
                onChange={(v) => setField('steps', 'title', v)}
              />
              <Field
                label="ধাপ সেকশন উপ-শিরোনাম"
                value={steps.subtitle}
                onChange={(v) => setField('steps', 'subtitle', v)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(steps.items || []).map((st, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <Field
                    label="নম্বর"
                    value={st.num}
                    onChange={(v) => setListItem('steps', 'items', idx, 'num', v)}
                  />
                  <Field
                    label="ধাপের নাম"
                    value={st.title}
                    onChange={(v) => setListItem('steps', 'items', idx, 'title', v)}
                  />
                  <Field
                    label="বিবরণ"
                    multiline
                    value={st.description}
                    onChange={(v) => setListItem('steps', 'items', idx, 'description', v)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-5">
            <h4 className="text-sm font-bold text-slate-900">পরিচালনা পর্ষদ</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field
                label="কিকার টেক্সট"
                value={authority.kicker}
                onChange={(v) => setField('authority', 'kicker', v)}
              />
              <Field
                label="প্রতিষ্ঠানের নাম"
                value={authority.company}
                onChange={(v) => setField('authority', 'company', v)}
              />
              <Field
                label="বিবরণ"
                value={authority.subtitle}
                onChange={(v) => setField('authority', 'subtitle', v)}
              />
              <Field
                label="চেয়ারম্যান পদবি লেবেল"
                value={authority.chairman_label}
                onChange={(v) => setField('authority', 'chairman_label', v)}
              />
              <Field
                label="চেয়ারম্যান নাম"
                value={authority.chairman_name}
                onChange={(v) => setField('authority', 'chairman_name', v)}
              />
              <Field
                label="এমডি পদবি লেবেল"
                value={authority.md_label}
                onChange={(v) => setField('authority', 'md_label', v)}
              />
              <Field
                label="ব্যবস্থাপনা পরিচালকের নাম"
                value={authority.md_name}
                onChange={(v) => setField('authority', 'md_name', v)}
              />
            </div>
          </div>
        </div>
      )}

      {/* 5. Lead Form Section */}
      {section === 'lead_form' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="বাম পাশের ব্যাজ"
              value={leadForm.badge}
              onChange={(v) => setField('lead_form', 'badge', v)}
            />
            <Field
              label="বাম পাশের শিরোনাম"
              value={leadForm.title}
              onChange={(v) => setField('lead_form', 'title', v)}
            />
          </div>
          <Field
            label="বাম পাশের বিবরণ"
            multiline
            value={leadForm.subtitle}
            onChange={(v) => setField('lead_form', 'subtitle', v)}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="ডান পাশের ফর্ম শিরোনাম"
              value={leadForm.form_title}
              onChange={(v) => setField('lead_form', 'form_title', v)}
            />
            <Field
              label="ডান পাশের ফর্ম উপ-শিরোনাম"
              value={leadForm.form_subtitle}
              onChange={(v) => setField('lead_form', 'form_subtitle', v)}
            />
            <Field
              label="সাবমিট বাটন টেক্সট"
              value={leadForm.submit_label}
              onChange={(v) => setField('lead_form', 'submit_label', v)}
            />
            <Field
              label="ফর্ম নিচের যোগাযোগ নোট"
              value={leadForm.footer_note}
              onChange={(v) => setField('lead_form', 'footer_note', v)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {(leadForm.features || []).map((f, idx) => (
              <div key={idx} className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                <Field
                  label={`তথ্য কার্ড ${idx + 1} শিরোনাম`}
                  value={f.title}
                  onChange={(v) => setListItem('lead_form', 'features', idx, 'title', v)}
                />
                <Field
                  label={`তথ্য কার্ড ${idx + 1} বিবরণ`}
                  value={f.description}
                  onChange={(v) => setListItem('lead_form', 'features', idx, 'description', v)}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Brand & Footer */}
      {section === 'brand' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="ন্যাভবার সাইটের নাম"
            value={brand.site_name}
            onChange={(v) => setField('brand', 'site_name', v)}
          />
          <Field
            label="ন্যাভবার কোম্পানির নাম"
            value={brand.navbar_company}
            onChange={(v) => setField('brand', 'navbar_company', v)}
          />
          <Field
            label="মোবাইল ন্যাভবার ব্যাজ"
            value={brand.navbar_mobile_trust}
            onChange={(v) => setField('brand', 'navbar_mobile_trust', v)}
          />
          <Field
            label="ফুটার ব্র্যান্ড নাম"
            value={brand.footer_brand}
            onChange={(v) => setField('brand', 'footer_brand', v)}
          />
          <Field
            label="ফুটার ব্যাজ"
            value={brand.footer_badge}
            onChange={(v) => setField('brand', 'footer_badge', v)}
          />
          <Field
            label="কপিরাইট টেক্সট"
            value={brand.copyright}
            onChange={(v) => setField('brand', 'copyright', v)}
          />
          <div className="sm:col-span-2">
            <Field
              label="ফুটার ট্যাগলাইন"
              value={brand.footer_tagline}
              onChange={(v) => setField('brand', 'footer_tagline', v)}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <p className="text-[11px] text-slate-500">
          সেভ করার সাথে সাথেই পাবলিক ল্যান্ডিং পেজে নতুন লেখা প্রদর্শিত হবে।
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সাইট কনটেন্ট সংরক্ষণ করুন'}
        </button>
      </div>
    </form>
  );
}
